import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
const {GoogleAuth}=createRequire(import.meta.url)('google-auth-library');
const candidate='604837f8f2047bc687b039172f971cabada7d2f3';
const site='sites/anunciantes-guialocal', origin='https://anunciantes-guialocal.web.app';
const expected='sites/anunciantes-guialocal/versions/0422e28535c830da';
const stage=process.env.RUNNER_TEMP+'/gld-225-overlay';
const sha=b=>createHash('sha256').update(b).digest('hex');
const hash=b=>sha(gzipSync(b));
const token=await new GoogleAuth({credentials:JSON.parse(process.env.GLD_HOSTING_CREDENTIALS),scopes:['https://www.googleapis.com/auth/firebase.hosting.readonly']}).getAccessToken();
async function api(path){const r=await fetch('https://firebasehosting.googleapis.com/v1beta1/'+path,{headers:{Authorization:'Bearer '+token},redirect:'error'});if(!r.ok)throw Error('GET '+path+' '+r.status);return r.json();}
async function latest(){return (await api(site+'/channels/live/releases?pageSize=1')).releases[0].version.name;}
async function inventory(version){const out={};let page='';do{const j=await api(version+'/files?pageSize=1000&status=ACTIVE'+(page?'&pageToken='+encodeURIComponent(page):''));for(const {path,hash} of j.files??[]){if(Object.hasOwn(out,path)||!/^[a-f0-9]{64}$/.test(hash))throw Error('Inventario inválido '+path);out[path]=hash;}page=j.nextPageToken;}while(page);return out;}
const active=await latest();if(active!==expected)throw Error('Cambió la edición activa: '+active);
const old=await inventory(active);
const versionConfig=(await api(active)).config;
const manifest={base:active,old,config:versionConfig,delta:{}};
async function live(path){
 const aliases=(versionConfig.rewrites??[]).filter(r=>r.path===path&&typeof r.glob==='string'&&!r.glob.includes('*')).map(r=>r.glob);
 const choices=[...new Set([path,...aliases,...(path.endsWith('.html')?[path.slice(0,-5)]:[])])];
 let last;
 for(const url of choices){const r=await fetch(origin+url,{headers:{'Accept-Encoding':'identity','Cache-Control':'no-cache'},redirect:'follow'});if(!r.ok||new URL(r.url).origin!==origin)continue;const b=Buffer.from(await r.arrayBuffer());last=hash(b);const etag=r.headers.get('etag');if(last===old[path]||etag===JSON.stringify(old[path]))return b;}
 throw Error('La huella del recurso servido no coincide con Firebase: '+path+' '+last+' != '+old[path]);}
async function put(path,b){const buf=Buffer.isBuffer(b)?b:Buffer.from(b);const h=hash(buf);if(old[path]===h)return;const target=join(stage,path);await mkdir(dirname(target),{recursive:true});await writeFile(target,buf);manifest.delta[path]={before:old[path]??null,after:h,rawSha256:sha(buf)};}
const gh='/plataforma/administracion.html',login='/plataforma/login.html',reader='/plataforma/paquete-ciudad.js';
const form='/plataforma/assets/app/89891ff6360285970b78-commerce-form.js';
const allowed=new Set([gh,login,reader,form]);
const expectedRaw={
 [gh]:'aada86f227462f6faab06a7ca0cf16b27b68805c7a6b505fe5a32018fe190e84',
 [login]:'058474f7650887b9cc31b5d7b3877f2a7851aacb9e066180b4af5805226d3e94',
 [reader]:'9cf8f149446578a4ee4899e25ecdd2effb476cdc4be63141d8b70ba2aded5138'
};
const checkout=join(process.env.RUNNER_TEMP,'gld-225-source');
execFileSync('git',['worktree','add','--detach',checkout,candidate],{stdio:'inherit'});
execFileSync(process.execPath,[join(checkout,'scripts/versionar-recursos-publicos.mjs'),checkout],{stdio:'inherit'});
for(const path of allowed){
 if(expectedRaw[path]&&sha(await live(path))!==expectedRaw[path])throw Error('Edición servida distinta: '+path);
 if(path===form&&Object.hasOwn(old,path))throw Error('La dependencia de formulario ya estaba instalada.');
 const bytes=await readFile(join(checkout,path));
 if(path===gh||path===login){
  const html=bytes.toString();
  for(const match of html.matchAll(/(?:src|href|data-gld-(?:marca-css|pie-css|pie|logo|fondo))=["'](\/plataforma\/assets\/app\/[^"']+)["']/g)){
   const ref=match[1];
   if(!Object.hasOwn(old,ref)&&!allowed.has(ref))throw Error('Dependencia nueva fuera de alcance: '+ref);
  }
 }
 await put(path,bytes);
}
if(Object.keys(manifest.delta).length!==allowed.size||Object.keys(manifest.delta).some(p=>!allowed.has(p)))throw Error('Delta fuera de alcance');
manifest.candidate=candidate;
const version=await fetch('https://login.liqkoargentina.workers.dev/__version',{cache:'no-store',signal:AbortSignal.timeout(10000)});
if(!version.ok||!/\b224\b/.test(await version.text()))throw Error('Worker 224 no confirmado');
if(process.env.GLD_PUBLISH!=='1')execFileSync(process.execPath,['--check',join(stage,reader)],{stdio:'inherit'});
// Prueba afectada sobre los bytes preparados para producción; fetch simulado, ciudad ficticia.
if(process.env.GLD_PUBLISH!=='1')execFileSync(process.execPath,[join(checkout,'tests/ciudades-gestion/run.mjs')],{cwd:stage,stdio:'inherit'});
const deltaDigest=sha(JSON.stringify(Object.entries(manifest.delta).sort(([a],[b])=>a.localeCompare(b))));
manifest.deltaDigest=deltaDigest;
await writeFile('manifiesto-overlay224.json',JSON.stringify(manifest,null,2));
console.log(JSON.stringify({base:active,files:Object.keys(old).length,delta:manifest.delta,deltaDigest,coordination:process.env.GLD_HOSTING_COORDINATION,executor:process.env.GLD_CUT_EXECUTOR}));
if(process.env.GLD_PUBLISH==='1')throw Error('Esta ejecución sólo tiene autorización de lectura.');
