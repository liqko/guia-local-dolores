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
const paths = ["/plataforma/login.html"];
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
  const helperPath='/plataforma/ciudad-etiqueta.js';
  assert.ok(before.files[helperPath], "Falta helper territorial activo");
  const changedScripts=[];
  const changedHtml=["login.html"];
  const scriptRefs=new Map();
  async function apply(path,source){
    const {bytes,etag}=await served(path,'before-'+process.env.GITHUB_RUN_ID);
    assert.ok(hostingHash(bytes)===before.files[path]||etag==='"'+before.files[path]+'"','Huella activa distinta: '+path);
    const old=execFileSync('git',['show','1c620668d8f98bb0976443b6b2724c5d48b4898f:plataforma/'+source],{maxBuffer:10000000}).toString();
    const updated=await readFile(resolve('plataforma',source),'utf8');
    const dir=await mkdtemp(join(process.env.RUNNER_TEMP,'gld-city-'));
    for(const [name,content] of [['active',bytes],['base',old],['updated',updated]])await writeFile(join(dir,name),content);
    try{return execFileSync('git',['merge-file','-p',join(dir,'active'),join(dir,'base'),join(dir,'updated')],{maxBuffer:10000000});}catch(e){throw Error('Conflicto: '+path);}
  }
  for(const name of changedScripts){
    const path='/plataforma/'+name;
    const bytes=await apply(path,name);new Function(bytes.toString('utf8'));await put(path,bytes);
    const immutable='/plataforma/assets/app/'+sha(bytes).slice(0,20)+'-'+name;
    if(!before.files[immutable])await put(immutable,bytes);
    scriptRefs.set(name,immutable);
  }
  for(const name of changedHtml){
    const path='/plataforma/'+name;
    // The installed catalogue URL is canonical. Normalize the source anchor before merging.
    const {bytes,etag}=await served(path,'before-'+process.env.GITHUB_RUN_ID);
    assert.ok(hostingHash(bytes)===before.files[path]||etag==='"'+before.files[path]+'"','Huella activa distinta: '+path);
    // Normalize only script URL spelling for the three-way merge, retaining installed
    // references for every resource not included in this selective publication.
    const refs=new Map();
    const scriptPattern=/(<script\b[^>]*\bsrc=["'])(\/plataforma\/(?:assets\/app\/[a-f0-9]+-)?)([^"'?\/]+\.js)(?:\?[^"']*)?(["'])/gi;
    const norm=(v,remember=false)=>v.replace(scriptPattern,(all,pre,dir,file,quote)=>{
      if(remember){const url=all.slice(pre.length,-quote.length);if(refs.has(file))assert.equal(refs.get(file),url,'Referencias ambiguas: '+file);refs.set(file,url);}
      return pre+'/plataforma/'+file+quote;
    });
    const old=norm(execFileSync('git',['show','1c620668d8f98bb0976443b6b2724c5d48b4898f:plataforma/'+name],{maxBuffer:10000000}).toString());
    const updated=norm(await readFile(resolve('plataforma',name),'utf8'));
    const dir=await mkdtemp(join(process.env.RUNNER_TEMP,'gld-city-'));
    for(const [key,content] of [['active',norm(bytes.toString('utf8'),true)],['base',old],['updated',updated]])await writeFile(join(dir,key),content);
    let html;try{html=execFileSync('git',['merge-file','-p',join(dir,'active'),join(dir,'base'),join(dir,'updated')],{maxBuffer:10000000}).toString();}catch(e){throw Error('Conflicto HTML: '+path);}
    html=html.replace(scriptPattern,(all,pre,dir,file,quote)=>{
      const target=scriptRefs.get(file)||(file==='territorio-cache.js'?'/plataforma/territorio-cache.js':refs.get(file));
      return target?pre+target+quote:all;
    });
    for(const [script,target] of scriptRefs){
      html=html.replace(/(<script\b[^>]*\bsrc=["'])(\/plataforma\/(?:assets\/app\/[a-f0-9]+-)?)([^"'?]+)(?:\?[^"']*)?(["'])/gi,(all,pre,dir,name,quote)=>name===script?pre+target+quote:all);
    }
    for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi))if(!/\bsrc=|type=["'](?:module|application\/json)/i.test(m[1]))new Function(m[2]);
    // El recurso compartido debe existir y estar enlazado una sola vez. El
    // HTML activo puede proceder de una publicación intermedia que omitió el enlace.
    const helperTag=/<script\b[^>]*\bsrc=["']\/plataforma\/(?:assets\/app\/[a-f0-9]+-)?ciudad-etiqueta\.js(?:\?[^"']*)?["'][^>]*>\s*<\/script>/gi;
    const catalogueTag=/<script\b[^>]*\bsrc=["']\/plataforma\/territorio-cache\.js(?:\?[^"']*)?["'][^>]*>\s*<\/script>/gi;
    const repairHelper=(source)=>{
      const catalogues=[...source.matchAll(catalogueTag)];
      assert.equal(catalogues.length,1,'Referencia territorial ambigua o ausente');
      const helpers=[...source.matchAll(helperTag)];
      assert.ok(helpers.length<=1,'Referencia duplicada del helper');
      if(helpers.length===1&&helpers[0].index>catalogues[0].index)return source;
      const without=helpers.length?source.slice(0,helpers[0].index)+source.slice(helpers[0].index+helpers[0][0].length):source;
      return without.replace(catalogueTag,tag=>tag+'\n<script src="'+helperPath+'"></script>');
    };
    assert.ok(updated.includes(helperPath),'El código fuente perdió el helper');
    assert.ok(before.files[helperPath],'Recurso territorial ausente en Hosting');
    const sample='<script src="/plataforma/territorio-cache.js"></script>';
    assert.equal(repairHelper(repairHelper(sample)),repairHelper(sample),'Reparación no idempotente');
    html=repairHelper(html);
    assert.equal([...html.matchAll(helperTag)].length,1,'Sin referencia única del helper');
    const expectedCalls=(updated.match(/GLD_CIUDAD_ETIQUETA\./g)||[]).length;
    assert.equal((html.match(/GLD_CIUDAD_ETIQUETA\./g)||[]).length,expectedCalls,'Diferencia de llamadas territoriales');
    for(const marker of ['gld-mis-anuncios','VOLVER / CAMBIAR DE ANUNCIANTE','IR A MI PANEL PERSONAL','btnCerrarSesionCuenta'])assert.ok(html.includes(marker),'Falta cambio comercial: '+marker);
    assert.ok(html.includes(helperPath),'Sin helper: '+path);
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
