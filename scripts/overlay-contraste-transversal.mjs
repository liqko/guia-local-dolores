import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { deployHosting, githubIdentity } from './publicacion-runtime-node.mjs';

const site = 'sites/anunciantes-guialocal';
const paths = ["/plataforma/apariencia.js","/plataforma/suscriptores.html","/plataforma/login.html"];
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
  const transforms = {
    '/plataforma/apariencia.js': source => source.replace('color-scheme:light}','color-scheme:light;--gld-theme-heading:#004d73;--gld-theme-heading-surface:#f5e1d4}').replace('--gld-theme-text:#e6edf3;','--gld-theme-heading:#a8dcff;--gld-theme-heading-surface:#283744;\n      --gld-theme-text:#e6edf3;'),
    '/plataforma/suscriptores.html': source => source.replace(/<style>([\s\S]*?)<\/style>/,(_,css)=>'<style>'+css.replace(/color:var\(--azul-oscuro\)/g,'color:var(--gld-theme-heading,var(--azul-oscuro))').replace('background:var(--gris-claro);','background:var(--gld-theme-soft,var(--gris-claro));').replace('color:#35505c;','color:var(--gld-theme-text,#35505c);').replace('background:var(--arena);','background:var(--gld-theme-heading-surface,var(--arena));')+'</style>'),
    '/plataforma/login.html': source => {
      const anchor='    label{display:block;margin:12px 0 6px;font-weight:500}';
      assert.equal(source.split(anchor).length,2);
      return source.replace(anchor,anchor+'\n    label{color:var(--gld-theme-text,#263238)}\n    input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=reset]):not([type=image]):not([type=range]):not([type=color]),textarea,select{background:var(--gld-theme-surface,#fff);color:var(--gld-theme-text,#263238)}\n    input:focus-visible,textarea:focus-visible,select:focus-visible{outline:2px solid var(--gld-theme-link,#006699);outline-offset:2px}');
    }
  };
  const appearanceRefs = new Map();
  for (const path of paths) {
    const {bytes:original,etag}=await served(path,'before-'+process.env.GITHUB_RUN_ID);
    assert.ok(hostingHash(original)===before.files[path] || etag==='"'+before.files[path]+'"', 'Huella activa distinta: '+path+' ETag='+etag);
    const source=original.toString('utf8');
    assert.ok(Buffer.from(source).equals(original));
    let next=transforms[path](source);
    assert.notEqual(next,source,'No se encontró el contexto de '+path);
    if(path.endsWith('.html')){
      const refs=[...source.matchAll(/\bsrc=["'](\/plataforma\/assets\/app\/[a-f0-9]+-apariencia\.js)["']/g)].map(m=>m[1]);
      for(const ref of refs){
        if(!appearanceRefs.has(ref)){
          const {bytes,etag}=await served(ref,'before-'+process.env.GITHUB_RUN_ID);
          assert.ok(hostingHash(bytes)===before.files[ref] || etag==='"'+before.files[ref]+'"', 'Huella activa distinta: '+ref+' ETag='+etag);
          assert.equal(sha(bytes).slice(0,20),ref.split('/').pop().split('-')[0]);
          const updated=Buffer.from(transforms[paths[0]](bytes.toString('utf8')));
          assert.ok(!updated.equals(bytes));
          const target='/plataforma/assets/app/'+sha(updated).slice(0,20)+'-apariencia.js';
          await put(target,updated);
          appearanceRefs.set(ref,target);
        }
        next=next.replaceAll(ref,appearanceRefs.get(ref));
      }
    }
    await put(path,Buffer.from(next));
  }
  // Check the actual published appearance script and unchanged non-CSS HTML.
  for(const [path,bytes] of candidates){
    if(path.endsWith('.js'))new Function(bytes.toString('utf8'));
    assert.notEqual(intended.files[path],before.files[path]);
  }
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
