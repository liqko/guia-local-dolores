// Reintento de publicación territorial 2026-12-02 tras incidencia de Actions.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { deployHosting, githubIdentity } from './publicacion-runtime-node.mjs';

const site = 'sites/anunciantes-guialocal';
const paths = ["/plataforma/suscriptores.html"];
const publicOrigin = 'https://anunciantes-guialocal.web.app';
const worker = 'https://login.liqkoargentina.workers.dev';
const revision = '8b1fa0432fd655aa6673640762e224f0ae76ad41f5a6227a31489e5b0bb85b23';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const hostingHash = bytes => sha(gzipSync(bytes));
// Preflight local de las expresiones antes de consultar Hosting o adquirir el bloqueo.
{
  const input='<script src="/plataforma/assets/app/123abc-territorio-cache.js?v=2"></script>';
  const result=input.replace(/(\bsrc=["'])\/plataforma\/(?:assets\/app\/[a-f0-9]+-)?territorio-cache\.js(?:\?[^"']*)?(["'])/gi,'$1/plataforma/territorio-cache.js$2');
  assert.equal(result,'<script src="/plataforma/territorio-cache.js"></script>');
  const scripts=[...'<script>const x=1;</script>'.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  assert.equal(scripts.length,1);
  new Function(scripts[0][2]);
  console.log('Preflight de referencias y sintaxis: aprobado');
}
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
  assert.ok(config && paths.every(path=>files[path]));
  return { files, config };
}

async function served(path, tag) {
  const response = await fetch(publicOrigin + path + '?gld230=' + tag, {
    headers: { 'Accept-Encoding': 'identity', 'Cache-Control': 'no-cache' },
  });
  assert.ok(response.ok && new URL(response.url).origin === publicOrigin);
  const bytes=Buffer.from(await response.arrayBuffer());
  return {bytes,etag:response.headers.get('etag')};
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
  const stage = await mkdtemp(join(process.env.RUNNER_TEMP, 'overlay-contraste-'));
  const candidates = new Map();
  const intended = { ...before, files: { ...before.files } };
  async function put(path, candidate) {
    await mkdir(join(stage, path.slice(0,path.lastIndexOf('/'))), {recursive:true});
    await writeFile(join(stage,path),candidate);
    candidates.set(path,candidate);
    intended.files[path]=hostingHash(candidate);
  }
  // Apply only the approved commercial diff to the actual installed page.
  const path='/plataforma/suscriptores.html';
  const {bytes,etag}=await served(path,'before-'+process.env.GITHUB_RUN_ID);
  assert.ok(hostingHash(bytes)===before.files[path]||etag==='"'+before.files[path]+'"','Huella activa distinta: '+path);
  const source=bytes.toString('utf8');
  // Single reversible HTML change; do not alter existing scripts or authentication.
  const oldTag='<div id="auth-view">';
  const newTag='<div id="auth-view" class="hidden">';
  assert.equal(source.split(oldTag).length,2,'Ancla de inicio no única');
  const html=source.replace(oldTag,newTag);
  assert.equal(html.replace(newTag,oldTag),source,'Cambio fuera de alcance');
  const refs=v=>[...v.matchAll(/<script\b[^>]*\bsrc\s*=\s*["'][^"']+["'][^>]*>/gi)].map(m=>m[0]);
  assert.deepEqual(refs(html),refs(source));
  assert.ok(html.includes('<div id="profile-view" class="hidden">'));
  assert.ok(html.includes("el('auth-view').classList.toggle('hidden',logged);"));
  assert.ok(html.includes("el('profile-view').classList.toggle('hidden',!logged);"));
  assert.ok(html.includes('renderSession(false);'));
  for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi))if(!/\bsrc=|type=["'](?:module|application\/json)/i.test(m[1]))new Function(m[2]);
  console.log('Preflight: vista inicial oculta; referencias y sesión intactas');
  await put(path,Buffer.from(html));
  const published = await deployHosting({
    stage, mode: 'overlay', token, expected: base, overlayPaths: [...candidates.keys()],
    release: async ({ expected, version, territoryCode }) => {
      assert.equal(expected, base);
      assert.deepEqual(await manifest(version), intended, 'El borrador contiene diferencias fuera de alcance');
      await coordinate('renew', { token: lease.token });
      await coordinate('activate', { token: lease.token, expected, version, territoryCode });
    },
  });

  assert.equal(await latest(), published.version);
  assert.deepEqual(await manifest(published.version), intended);
  for(const [path,candidate] of candidates)assert.ok((await served(path,sha(candidate).slice(0,16))).bytes.equals(candidate),'Huella pública distinta: '+path);
  const afterWorker=await fetch(worker+'/__version',{cache:'no-store'});
  assert.equal(afterWorker.headers.get('x-gld-worker-revision'),revision);
  console.log(JSON.stringify({base,active:published.version,unchanged:Object.keys(before.files).filter(path=>!candidates.has(path)).length,changed:[...candidates.keys()],workerRevision:revision}));
} finally {
  await coordinate('release', { token: lease.token });
}
