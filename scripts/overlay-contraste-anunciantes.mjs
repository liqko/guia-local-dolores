import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { deployHosting, githubIdentity } from './publicacion-runtime-node.mjs';

const site = 'sites/anunciantes-guialocal';
const path = '/plataforma/anunciantes.html';
const publicOrigin = 'https://anunciantes-guialocal.web.app';
const worker = 'https://login.liqkoargentina.workers.dev';
const revision = '8b1fa0432fd655aa6673640762e224f0ae76ad41f5a6227a31489e5b0bb85b23';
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
  const response = await fetch(publicOrigin + path + '?gld230=' + tag, {
    headers: { 'Accept-Encoding': 'identity', 'Cache-Control': 'no-cache' },
  });
  assert.ok(response.ok && new URL(response.url).origin === publicOrigin);
  return Buffer.from(await response.arrayBuffer());
}

const versionResponse = await fetch(worker + '/__version', { cache: 'no-store' });
assert.ok(versionResponse.ok);
assert.equal(versionResponse.headers.get('x-gld-worker-version'), '230');
assert.equal(versionResponse.headers.get('x-gld-worker-revision'), revision);
assert.equal(process.env.GLD_HOSTING_COORDINATION, '1');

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
  const stage = await mkdtemp(join(process.env.RUNNER_TEMP, 'overlay-230-'));
  const fullPath = join(stage, path);
  await mkdir(join(stage, 'plataforma'));
  const source = original.toString('utf8');
  assert.ok(Buffer.from(source).equals(original));
  const anchor = '/* Tipografía y contraste */';
  const rule = "\n/* Actividad y encabezado de contacto sobre fondos claros de nivel, independientes del tema global. */\n.card:is(.nivel-1,.nivel-2,.nivel-3,.nivel-4,.nivel-5) .actividad-ficha,\n.card:is(.nivel-1,.nivel-2,.nivel-3,.nivel-4,.nivel-5) .gld-sedes-titulo{\n  color:#27596b!important;\n}\n";
  assert.equal(source.split(anchor).length, 2);
  assert.ok(!source.includes(rule));
  assert.ok(source.includes('.actividad-ficha{') && source.includes('.card .gld-sedes-titulo{'));
  const candidate = Buffer.from(source.replace(anchor, anchor + rule));
  assert.equal(candidate.toString().replace(rule,''), source);
  await writeFile(fullPath, candidate);
  const expectedCandidate = sha(candidate);
  const hash = hostingHash(candidate);
  assert.notEqual(hash, before.files[path]);
  const intended = { ...before, files: { ...before.files, [path]: hash } };

  const published = await deployHosting({
    stage, mode: 'overlay', token, expected: base, overlayPaths: [path],
    release: async ({ expected, version, territoryCode }) => {
      assert.equal(expected, base);
      assert.deepEqual(await manifest(version), intended, 'El borrador contiene diferencias fuera de alcance');
      await coordinate('renew', { token: lease.token });
      await coordinate('activate', { token: lease.token, expected, version, territoryCode });
    },
  });

  assert.equal(await latest(), published.version);
  assert.deepEqual(await manifest(published.version), intended);
  assert.ok((await served(expectedCandidate.slice(0, 16))).equals(candidate), 'La huella pública de Anunciantes difiere');
  console.log(JSON.stringify({
    base, active: published.version, unchanged: Object.keys(before.files).length - 1,
    changed: path, sha256: expectedCandidate, hostingSha256: hash, workerRevision: revision,
  }));
} finally {
  await coordinate('release', { token: lease.token });
}
