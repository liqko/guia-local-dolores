import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import * as io from 'node:fs/promises';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { createHostingCore } from './publicacion-core.mjs';
import { deployHosting, githubIdentity } from './publicacion-runtime-node.mjs';

const site = 'sites/anunciantes-guialocal';
const path = '/plataforma/administracion.html';
const publicOrigin = 'https://anunciantes-guialocal.web.app';
const worker = 'https://login.liqkoargentina.workers.dev';
const revision = '6044f38a721648c22ead70f6faa52ba26a1ad8984b86544fed51d00468e7212f';
const expectedCandidate = '1ab5694be1f7069bc241a1c45c8858dd576722c2be896367f5cfa9e7694cc830';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const hostingHash = bytes => sha(gzipSync(bytes));
const { GoogleAuth } = createRequire(import.meta.url)('google-auth-library');
const token = await new GoogleAuth({
  credentials: JSON.parse(process.env.GLD_HOSTING_CREDENTIALS),
  scopes: ['https://www.googleapis.com/auth/firebase.hosting'],
}).getAccessToken();

async function api(resource) {
  const response = await fetch('https://firebasehosting.googleapis.com/v1beta1/' + resource, {
    headers: { Authorization: 'Bearer ' + token },
    redirect: 'error',
  });
  assert.ok(response.ok, `Firebase GET ${resource}: ${response.status}`);
  return response.json();
}

async function latest() {
  const result = await api(site + '/channels/live/releases?pageSize=1');
  const version = result.releases[0].version.name;
  assert.match(version, /^sites\/anunciantes-guialocal\/versions\/[a-zA-Z0-9_-]+$/);
  return version;
}

async function manifest(version) {
  const files = {};
  let nextPageToken;
  do {
    const query = new URLSearchParams({ pageSize: '1000', status: 'ACTIVE' });
    if (nextPageToken) query.set('pageToken', nextPageToken);
    const page = await api(version + '/files?' + query);
    for (const entry of page.files ?? []) {
      assert.ok(entry.path.startsWith('/') && !Object.hasOwn(files, entry.path));
      assert.match(entry.hash, /^[a-f0-9]{64}$/);
      files[entry.path] = entry.hash;
    }
    nextPageToken = page.nextPageToken;
  } while (nextPageToken);
  const { config } = await api(version);
  assert.ok(config && files[path]);
  return { files, config };
}

async function served(tag) {
  const response = await fetch(publicOrigin + path + '?gld229=' + tag, {
    headers: { 'Accept-Encoding': 'identity', 'Cache-Control': 'no-cache' },
  });
  assert.ok(response.ok && new URL(response.url).origin === publicOrigin);
  return Buffer.from(await response.arrayBuffer());
}

const versionResponse = await fetch(worker + '/__version', { cache: 'no-store' });
assert.ok(versionResponse.ok);
assert.equal(versionResponse.headers.get('x-gld-worker-version'), '229');
assert.equal(versionResponse.headers.get('x-gld-worker-revision'), revision);
assert.equal(process.env.GLD_HOSTING_COORDINATION, '1');

const { releaseHostingVersion } = createHostingCore({ io, byteLength: Buffer.byteLength });
const identity = await githubIdentity();
async function coordinate(action, args = {}) {
  const response = await fetch(worker + '/internal/hosting-coordination', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + identity, 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, mode: 'overlay', ...args }),
    signal: AbortSignal.timeout(120000),
  });
  const result = await response.json();
  assert.ok(response.ok, `Coordinador ${action}: ${response.status} ${result.error ?? result.message ?? ''}`);
  return result;
}

const lease = await coordinate('acquire');
assert.ok(lease.token, 'Hosting ocupado');
try {
  assert.ok(!lease.resume, 'Hay una activación previa pendiente');
  const base = await latest();
  const before = await manifest(base);
  const original = await served('before-' + process.env.GITHUB_RUN_ID);
  assert.equal(hostingHash(original), before.files[path], 'El HTML servido difiere del inventario activo');
  const stage = await mkdtemp(join(process.env.RUNNER_TEMP, 'overlay-229-'));
  const fullPath = join(stage, path);
  await mkdir(join(stage, 'plataforma'));
  await writeFile(fullPath, original);
  execFileSync('git', ['apply', resolve('scripts/overlay-administracion-229.patch')], { cwd: stage, stdio: 'inherit' });
  const candidate = await readFile(fullPath);
  assert.equal(sha(candidate), expectedCandidate);
  const hash = hostingHash(candidate);
  assert.notEqual(hash, before.files[path]);
  const intended = { ...before, files: { ...before.files, [path]: hash } };

  const published = await deployHosting({
    stage, mode: 'overlay', token, expected: base, overlayPaths: [path],
    release: async ({ expected, version }) => {
      assert.equal(expected, base);
      assert.deepEqual(await manifest(version), intended, 'El borrador contiene diferencias fuera de alcance');
      await coordinate('renew', { token: lease.token });
      // The installed coordinator holds the lease. Its edge client rejects redirect:'error'
      // on its initial Firebase GET, so the existing Node transport submits the release.
      await releaseHostingVersion({
        expected, version, token,
        beforeSubmit: async () => { await coordinate('renew', { token: lease.token }); },
      });
    },
  });

  assert.equal(await latest(), published.version);
  assert.deepEqual(await manifest(published.version), intended);
  assert.ok((await served(expectedCandidate.slice(0, 16))).equals(candidate), 'La huella pública de Administración difiere');
  console.log(JSON.stringify({
    base, active: published.version, unchanged: Object.keys(before.files).length - 1,
    changed: path, sha256: expectedCandidate, hostingSha256: hash, workerRevision: revision,
  }));
} finally {
  await coordinate('release', { token: lease.token });
}
