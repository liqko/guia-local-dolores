import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { deployHosting, githubIdentity } from './publicacion-runtime-node.mjs';

const site = 'sites/anunciantes-guialocal';
const paths = ["/plataforma/inicio.html","/plataforma/territorio-cache.js"];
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
  const canonical='/plataforma/territorio-cache.js';
  const catalog=await served(canonical,'catalog-'+process.env.GITHUB_RUN_ID);
  assert.ok(hostingHash(catalog.bytes)===before.files[canonical]||catalog.etag==='"'+before.files[canonical]+'"','Huella de catálogo distinta');
  const snapshot=catalog.bytes.toString('utf8').match(/const published = (\{[^\n]+\});/);
  assert.ok(snapshot,'Falta instantánea territorial');
  const data=JSON.parse(snapshot[1]).data;
  assert.ok(data.success&&Array.isArray(data.ciudades));
  console.log('Catálogo canónico:',data.ciudades.map(c=>c.ciudad_visible).join(', '));
  const htmlPaths=Object.keys(before.files).filter(path=>/^\/plataforma\/[^/]+\.html$/.test(path)||/^\/[^/]+\.html$/.test(path));
  const refPattern=/(<script\b[^>]*\bsrc=["'])\/plataforma\/(?:assets\/app\/[a-f0-9]+-)?territorio-cache\.js(?:\?[^"']*)?(["'])/gi;
  const seen=[];
  for(const path of htmlPaths){
    const {bytes:original,etag}=await served(path,'before-'+process.env.GITHUB_RUN_ID);
    const active=original.toString('utf8');
    const refs=[...active.matchAll(refPattern)].map(m=>m[0]);
    if(!refs.length)continue;
    const next=active.replace(refPattern,'$1'+canonical+'$2');
    seen.push(path);
    if(next===active)continue;
    assert.ok(hostingHash(original)===before.files[path]||etag==='"'+before.files[path]+'"','Huella activa distinta: '+path);
    console.log('Referencia antigua:',path,JSON.stringify(refs));
    await put(path,Buffer.from(next));
  }
  assert.ok(seen.includes('/plataforma/inicio.html')&&seen.includes('/plataforma/suscriptores.html'),'Faltan pantallas territoriales');
  console.log('Pantallas territoriales verificadas:',JSON.stringify(seen));
  if(!candidates.size){console.log('Todas las referencias ya son canónicas');}else{
  const published = await deployHosting({
    stage, mode: 'overlay', token, expected: base, overlayPaths: [...candidates.keys()],
    release: async ({ expected, version }) => {
      assert.equal(expected, base);
      assert.deepEqual(await manifest(version), intended, 'El borrador contiene diferencias fuera de alcance');
      await coordinate('renew', { token: lease.token });
      await coordinate('activate', { token: lease.token, expected, version });
    },
  });

  assert.equal(await latest(), published.version);
  assert.deepEqual(await manifest(published.version), intended);
  for(const [path,candidate] of candidates)assert.ok((await served(path,sha(candidate).slice(0,16))).bytes.equals(candidate),'Huella pública distinta: '+path);
  const afterWorker=await fetch(worker+'/__version',{cache:'no-store'});
  assert.equal(afterWorker.headers.get('x-gld-worker-revision'),revision);
  console.log(JSON.stringify({base,active:published.version,unchanged:Object.keys(before.files).filter(path=>!candidates.has(path)).length,changed:[...candidates.keys()],workerRevision:revision}));
  }
} finally {
  await coordinate('release', { token: lease.token });
}
