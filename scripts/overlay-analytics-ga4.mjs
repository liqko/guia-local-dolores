import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { deployHosting, githubIdentity } from './publicacion-runtime-node.mjs';

const site = 'sites/anunciantes-guialocal';
const paths = ["actividades.html","anunciantes.html","carcasa.html","empleo.html","eventos.html","farma_turnos.html","privacidad.html","promos.html","empleo.js","publicidad-distribucion.js"].map(n=>"/plataforma/"+n);
const publicOrigin = 'https://anunciantes-guialocal.web.app';
const worker = 'https://login.liqkoargentina.workers.dev';
let revision;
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
revision=versionResponse.headers.get('x-gld-worker-revision');assert.match(revision,/^[a-f0-9]{64}$/);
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
  const baseCommit='3e820ec726f00748787af1948644bda6860f94a7', targetCommit='0ba2ed1804e24bb4de755ea780c2937c8c9ba592';
  const readGit=(ref,name)=>execFileSync('git',['show',ref+':plataforma/'+name],{maxBuffer:10000000});
  const analytics=await readFile('plataforma/analytics-ga4.js');new Function(analytics.toString());
  const analyticsPath='/plataforma/assets/app/'+sha(analytics).slice(0,20)+'-analytics-ga4.js';
  await put('/plataforma/analytics-ga4.js',analytics);await put(analyticsPath,analytics);
  const refs=new Map();
  async function patch(path,name){
    const {bytes,etag}=await served(path,'before-'+process.env.GITHUB_RUN_ID);
    assert.ok(hostingHash(bytes)===before.files[path]||etag==='"'+before.files[path]+'"','Huella activa distinta: '+path);
    const dir=await mkdtemp(join(process.env.RUNNER_TEMP,'gld-ga4-'));
    for(const [key,content] of [['active',bytes],['base',readGit(baseCommit,name)],['updated',readGit(targetCommit,name)]])await writeFile(join(dir,key),content);
    return execFileSync('git',['merge-file','-p',join(dir,'active'),join(dir,'base'),join(dir,'updated')],{maxBuffer:10000000});
  }
  for(const name of ['empleo.js','publicidad-distribucion.js']){
    const path='/plataforma/'+name, bytes=await patch(path,name);new Function(bytes.toString());await put(path,bytes);
    refs.set(name,'/plataforma/assets/app/'+sha(bytes).slice(0,20)+'-'+name);await put(refs.get(name),bytes);
  }
  for(const path of paths.filter(p=>p.endsWith('.html'))){
    let html=(await patch(path,path.split('/').pop())).toString();
    html=html.replaceAll('/plataforma/analytics-ga4.js?v=1',analyticsPath);
    for(const [name,ref] of refs)html=html.replace(new RegExp('(<script\\b[^>]*\\bsrc=["\'])/plataforma/(?:assets/app/[a-f0-9]+-)?'+name.replaceAll('.','\\.')+'(?:\\?[^"\']*)?(["\'])','gi'),'$1'+ref+'$2');
    for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi))if(!/\bsrc=|type=["'](?:module|application\/json)/i.test(m[1]))new Function(m[2]);
    if(!path.endsWith('/privacidad.html'))assert.ok(html.includes(analyticsPath),'Falta Analytics '+path);
    await put(path,Buffer.from(html));
  }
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
} finally {
  await coordinate('release', { token: lease.token });
}
