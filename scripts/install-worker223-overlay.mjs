import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {isDeepStrictEqual} from 'node:util';
const {GoogleAuth}=createRequire(import.meta.url)('google-auth-library');
const base='8fa62df6f4ff82df4e8694dc54763d91b0bcf664';
const candidate='cffdd78305c8b90861cc9770fb40982059e9bbf5';
const site='sites/anunciantes-guialocal', origin='https://anunciantes-guialocal.web.app';
const expected='sites/anunciantes-guialocal/versions/a88bc8ed2ecc6547';
const stage=process.env.RUNNER_TEMP+'/gld-223-overlay';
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
const gh='/plataforma/administracion.html',sw='/plataforma/descubrir-sw.js',reader='/plataforma/paquete-ciudad.js';
const g=await live(gh),gtext=g.toString(),gc=source(candidate,gh).toString();
function fnBlock(s){const a=s.indexOf('function ghMostrarVigenciaInicio195('),b=s.indexOf('async function abrirApp(',a);if(a<0||b<0)throw Error('Bloque GH 220/223 no identificado');return s.slice(a,b);}
const newGh=one(gtext,fnBlock(gtext),fnBlock(gc),'funciones GH');
for(const marker of ["ghMostrarIndicadoresInicio195(j.resumen);","ghMostrarVigenciaInicio195(GH_DAILY_ENTRY195,","ghSesionConexionEstado[data-atrasada]"]){if(!newGh.includes(marker))throw Error('Falta integración GH '+marker);}
await diffOnly(g,newGh,gh);await put(gh,newGh);
for(const path of [sw,reader]){
 const b=await live(path),before=source(base,path),after=source(candidate,path);
 if(!b.equals(before)&&!b.equals(after))throw Error('El archivo activo tiene cambios ajenos que deben preservarse: '+path+' '+sha(b));
 await diffOnly(b,after,path);await put(path,after);
}
const oldReader=source(base,reader),newReader=source(candidate,reader);
const oldRawHash=sha(oldReader).slice(0,20),newRawHash=sha(newReader).slice(0,20);
const newPath='/plataforma/assets/app/'+newRawHash+'-paquete-ciudad.js';
const readerPaths=Object.keys(old).filter(p=>/^\/plataforma\/assets\/app\/[a-f0-9]{20}-paquete-ciudad\.js$/.test(p));
const replacedRefs={};
for(const path of Object.keys(old).filter(p=>p.startsWith('/plataforma/')&&p.endsWith('.html'))){
 const buf=path===gh?Buffer.from(newGh):await live(path,true);
 if(!buf)continue;
 const s=buf.toString();
 const refs=[...new Set([...s.matchAll(/\/plataforma\/assets\/app\/[a-f0-9]{20}-paquete-ciudad\.js/g)].map(m=>m[0]))];
 if(!refs.length)continue;
 let next=s;
 for(const ref of refs){
  if(ref===newPath){if(old[ref]!==hash(newReader))throw Error('Recurso inmutable nuevo con huella incompatible');continue;}
  if(!readerPaths.includes(ref)||ref!=='/plataforma/assets/app/'+oldRawHash+'-paquete-ciudad.js'||old[ref]!==hash(oldReader))throw Error('Referencia lector diferente: '+path+' '+ref);
  next=next.replaceAll(ref,newPath);(replacedRefs[path]??=[]).push(ref);
 }
 if(next!==s){await put(path,next);await diffOnly(s,next,path);}
}
if(Object.keys(replacedRefs).length){await put(newPath,newReader);}
manifest.replacedRefs=replacedRefs;
const allowed=new Set([gh,sw,reader,newPath,...Object.keys(replacedRefs)]);
for(const path of Object.keys(manifest.delta)){if(!allowed.has(path)||path.includes('/marca/')||path.includes('/paquetes-ciudad/'))throw Error('Fuera del alcance '+path);}
if(!manifest.delta[gh]||!manifest.delta[sw])throw Error('No se prepararon GH y SW');
const deltaDigest=sha(JSON.stringify(Object.entries(manifest.delta).sort(([a],[b])=>a.localeCompare(b))));
manifest.deltaDigest=deltaDigest;
await writeFile('manifiesto-overlay223.json',JSON.stringify(manifest,null,2));
console.log(JSON.stringify({base:active,files:Object.keys(old).length,delta:manifest.delta,deltaDigest,replacedRefs,coordination:process.env.GLD_HOSTING_COORDINATION,executor:process.env.GLD_CUT_EXECUTOR}));
if(process.env.GLD_PUBLISH!=='1')process.exit(0);
if(process.env.GLD_EXPECTED_DELTA!==deltaDigest)throw Error('No coincide el manifiesto previamente comprobado');
if(process.env.GLD_CUT_EXECUTOR==='cloudflare'&&process.env.GLD_HOSTING_COORDINATION!=='1')throw Error('Coordinación obligatoria con ejecutor Cloudflare');
const paths=Object.keys(manifest.delta).sort();
execFileSync(process.execPath,['scripts/desplegar-hosting.mjs',stage,'overlay','',active],{stdio:'inherit',env:{...process.env,GLD_HOSTING_FILES:paths.join(',')}});
const published=await latest();const after=await inventory(published),config=(await api(published)).config;
const expectedFiles={...old,...Object.fromEntries(paths.map(p=>[p,manifest.delta[p].after]))};
if(!isDeepStrictEqual(after,expectedFiles)||!isDeepStrictEqual(config,versionConfig))throw Error('La edición activa no coincide exactamente con el manifiesto autorizado');
for(const p of paths){const r=await fetch(origin+p+'?gld223='+manifest.delta[p].rawSha256.slice(0,12),{headers:{'Accept-Encoding':'identity','Cache-Control':'no-cache'}});if(!r.ok||sha(Buffer.from(await r.arrayBuffer()))!==manifest.delta[p].rawSha256)throw Error('Huella servida distinta '+p);}
console.log(JSON.stringify({published,files:Object.keys(after).length,unchanged:Object.keys(old).filter(p=>!paths.includes(p)).length,verified:paths,configUnchanged:true}));
await writeFile('resultado-overlay223.json',JSON.stringify({published,after,config,unchanged:Object.keys(old).filter(p=>!paths.includes(p)).length,verified:paths},null,2));
