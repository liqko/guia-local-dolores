import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {isDeepStrictEqual} from 'node:util';
const {GoogleAuth}=createRequire(import.meta.url)('google-auth-library');
const base='875af9f982864e33e3d094b7342f7475ea022f74';
const candidate='4702288d787a6a9696b904b578e0dfeca7b4b1c6';
const site='sites/anunciantes-guialocal', origin='https://anunciantes-guialocal.web.app';
const expected='sites/anunciantes-guialocal/versions/0422e28535c830da';
const stage=process.env.RUNNER_TEMP+'/gld-224-overlay';
const sha=b=>createHash('sha256').update(b).digest('hex');
const hash=b=>sha(gzipSync(b));
const token=await new GoogleAuth({credentials:JSON.parse(process.env.GLD_HOSTING_CREDENTIALS),scopes:['https://www.googleapis.com/auth/firebase.hosting']}).getAccessToken();
async function api(path){const r=await fetch('https://firebasehosting.googleapis.com/v1beta1/'+path,{headers:{Authorization:'Bearer '+token},redirect:'error'});if(!r.ok)throw Error('GET '+path+' '+r.status);return r.json();}
async function latest(){return (await api(site+'/channels/live/releases?pageSize=1')).releases[0].version.name;}
async function inventory(version){const out={};let page='';do{const j=await api(version+'/files?pageSize=1000&status=ACTIVE'+(page?'&pageToken='+encodeURIComponent(page):''));for(const {path,hash} of j.files??[]){if(Object.hasOwn(out,path)||!/^[a-f0-9]{64}$/.test(hash))throw Error('Inventario inválido '+path);out[path]=hash;}page=j.nextPageToken;}while(page);return out;}
const active=await latest();if(active!==expected)throw Error('Cambió la edición activa: '+active);
const old=await inventory(active);
const versionConfig=(await api(active)).config;
const manifest={base:active,old,config:versionConfig,delta:{}};
async function live(path,optional=false){
 const aliases=(versionConfig.rewrites??[]).filter(r=>r.path===path&&typeof r.glob==='string'&&!r.glob.includes('*')).map(r=>r.glob);
 const choices=[...new Set([path,...aliases,...(path.endsWith('.html')?[path.slice(0,-5)]:[])])];
 let last,hasReader=false;
 for(const url of choices){const r=await fetch(origin+url,{headers:{'Accept-Encoding':'identity','Cache-Control':'no-cache'},redirect:'follow'});if(!r.ok||new URL(r.url).origin!==origin)continue;const b=Buffer.from(await r.arrayBuffer());last=hash(b);hasReader ||= /paquete-ciudad\.js/.test(b.toString());if(last===old[path])return b;}
 if(optional&&!hasReader&&!/paquete-ciudad\.js/.test(source(candidate,path).toString())){console.log('Ruta ajena conservada sin descarga verificable: '+path);return null;}
 throw Error('La huella del recurso servido no coincide con Firebase: '+path+' '+last+' != '+old[path]);}
function source(rev,path){return execFileSync('git',['show',rev+':'+path.slice(1)],{maxBuffer:5*1024*1024});}
async function put(path,b){const buf=Buffer.isBuffer(b)?b:Buffer.from(b);const h=hash(buf);if(old[path]===h)return;const target=join(stage,path);await mkdir(dirname(target),{recursive:true});await writeFile(target,buf);manifest.delta[path]={before:old[path]??null,after:h,rawSha256:sha(buf)};}
function one(s,a,b,label){if(!a||s.split(a).length!==2)throw Error('Contexto no único '+label);return s.replace(a,b);}
function diffOnly(oldText,newText,path){const a=oldText.toString(),b=newText.toString();if(a===b)return;const file=join(process.env.RUNNER_TEMP,'diff-'+sha(path).slice(0,10));return writeFile(file+'.old',a).then(()=>writeFile(file+'.new',b)).then(()=>{let result;try{result=execFileSync('diff',['-u',file+'.old',file+'.new'],{encoding:'utf8'});}catch(e){if(e.status!==1)throw e;result=e.stdout;}console.log('DELTA '+path+'\n'+result.slice(0,20000));});}
const gh='/plataforma/administracion.html',reader='/plataforma/paquete-ciudad.js';
const allowed=new Set([gh,reader]);
const expectedRaw={
 [gh]:'aada86f227462f6faab06a7ca0cf16b27b68805c7a6b505fe5a32018fe190e84',
 [reader]:'9cf8f149446578a4ee4899e25ecdd2effb476cdc4be63141d8b70ba2aded5138'
};
// Aplicar solamente los hunks autorizados de main a la edición activa, sin fuzz ni sustitución global.
function applyDelta(path,liveBytes){
 const oldSource=source(base,path),newSource=source(candidate,path);
 const patch=execFileSync('git',['diff','--no-ext-diff','--no-color','--unified=3',base,candidate,'--',path.slice(1)],{encoding:'utf8',maxBuffer:5*1024*1024});
 function apply(original){
  const lines=original.toString().split('\n'); const hunks=[];
  let current;
  for(const line of patch.split('\n')){
   if(line.startsWith('@@ ')){current=[];hunks.push(current);continue;}
   if(current&&[' ','+','-'].includes(line[0]))current.push(line);
   else if(current&&line.startsWith('\\'))throw Error('Formato no previsto '+path);
  }
  if(!hunks.length)throw Error('Delta vacío '+path);
  for(const h of hunks){
   const before=h.filter(l=>l[0]!=='+').map(l=>l.slice(1)),after=h.filter(l=>l[0]!=='-').map(l=>l.slice(1));
   const matches=[];
   for(let i=0;i<=lines.length-before.length;i++)if(before.every((l,j)=>lines[i+j]===l))matches.push(i);
   if(matches.length!==1){
    const changed=h.filter(l=>l[0]==='-').map(l=>l.slice(1));
    console.log('HUNK NO APLICADO '+path+'\n'+h.join('\n'));
    for(const line of changed.slice(0,3)){
     const ix=lines.findIndex(l=>l===line);
     if(ix>=0)console.log('CONTEXTO ACTIVO '+ix+'\n'+lines.slice(Math.max(0,ix-4),ix+5).join('\n'));
    }
    throw Error('Contexto ausente o ambiguo '+path+' coincidencias='+matches.length);
   }
   lines.splice(matches[0],before.length,...after);
  }
  return Buffer.from(lines.join('\n'));
 }
 if(!apply(oldSource).equals(newSource))throw Error('No se reproduce exactamente el candidato '+path);
 return apply(liveBytes);
}
for(const path of allowed){
 const b=await live(path);
 if(sha(b)!==expectedRaw[path])throw Error('Edición servida distinta a la verificada 223: '+path);
 if(path===gh){
  const t=b.toString(),a=t.indexOf('const GH_CITY_EDIT_PENDING='),z=t.indexOf('function ghRenderTodo()',a);
  if(a<0||z<a)throw Error('Editor territorial no encontrado');
  console.log('EDITOR ACTIVO\n'+t.slice(a,z));
  await diffOnly(source(base,gh),b,gh+'-comparacion-base');
 }
 const after=applyDelta(path,b);
 await diffOnly(b,after,path);
 await put(path,after);
}
if(Object.keys(manifest.delta).length!==2||Object.keys(manifest.delta).some(p=>!allowed.has(p)))throw Error('Delta fuera de alcance');
const version=await fetch('https://login.liqkoargentina.workers.dev/__version',{cache:'no-store',signal:AbortSignal.timeout(10000)});
if(!version.ok||!/\b224\b/.test(await version.text()))throw Error('Worker 224 no confirmado');
if(process.env.GLD_PUBLISH!=='1')execFileSync(process.execPath,['--check',join(stage,reader)],{stdio:'inherit'});
// Prueba afectada sobre los bytes preparados para producción; fetch simulado, ciudad ficticia.
if(process.env.GLD_PUBLISH!=='1')execFileSync(process.execPath,[join(process.cwd(),'tests/ciudades-gestion/run.mjs')],{cwd:stage,stdio:'inherit'});
const deltaDigest=sha(JSON.stringify(Object.entries(manifest.delta).sort(([a],[b])=>a.localeCompare(b))));
manifest.deltaDigest=deltaDigest;
await writeFile('manifiesto-overlay224.json',JSON.stringify(manifest,null,2));
console.log(JSON.stringify({base:active,files:Object.keys(old).length,delta:manifest.delta,deltaDigest,coordination:process.env.GLD_HOSTING_COORDINATION,executor:process.env.GLD_CUT_EXECUTOR}));
if(process.env.GLD_PUBLISH!=='1')process.exit(0);
if(process.env.GLD_EXPECTED_DELTA!==deltaDigest)throw Error('No coincide el manifiesto previamente comprobado');
if(process.env.GLD_CUT_EXECUTOR==='cloudflare'&&process.env.GLD_HOSTING_COORDINATION!=='1')throw Error('Coordinación obligatoria con ejecutor Cloudflare');
const paths=Object.keys(manifest.delta).sort();
execFileSync(process.execPath,['scripts/desplegar-hosting.mjs',stage,'overlay','',active],{stdio:'inherit',env:{...process.env,GLD_HOSTING_FILES:paths.join(',')}});
const published=await latest();const after=await inventory(published),config=(await api(published)).config;
const expectedFiles={...old,...Object.fromEntries(paths.map(p=>[p,manifest.delta[p].after]))};
if(!isDeepStrictEqual(after,expectedFiles)||!isDeepStrictEqual(config,versionConfig))throw Error('La edición activa no coincide exactamente con el manifiesto autorizado');
for(const p of paths){const r=await fetch(origin+p+'?gld224='+manifest.delta[p].rawSha256.slice(0,12),{headers:{'Accept-Encoding':'identity','Cache-Control':'no-cache'}});if(!r.ok||sha(Buffer.from(await r.arrayBuffer()))!==manifest.delta[p].rawSha256)throw Error('Huella servida distinta '+p);}
console.log(JSON.stringify({published,files:Object.keys(after).length,unchanged:Object.keys(old).filter(p=>!paths.includes(p)).length,verified:paths,configUnchanged:true}));
await writeFile('resultado-overlay224.json',JSON.stringify({published,after,config,unchanged:Object.keys(old).filter(p=>!paths.includes(p)).length,verified:paths},null,2));
