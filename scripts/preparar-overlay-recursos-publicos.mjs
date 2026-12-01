// Preparación exclusivamente de lectura: no crea versiones ni activa releases.
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {cp,mkdtemp,readFile,writeFile,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {versionarRecursos} from './versionar-recursos-publicos.mjs';
const {GoogleAuth}=createRequire(import.meta.url)('google-auth-library');
const auth=new GoogleAuth({credentials:JSON.parse(process.env.GLD_HOSTING_CREDENTIALS),scopes:['https://www.googleapis.com/auth/firebase.hosting.readonly']});
const token=await auth.getAccessToken();
const site='sites/anunciantes-guialocal',origin='https://anunciantes-guialocal.web.app';
const sha=b=>createHash('sha256').update(b).digest('hex');
const firebaseHash=b=>sha(gzipSync(b));
// Firebase puede conservar un hash de transporte de una compresión distinta.
const matchesInventory=(bytes,hash)=>sha(bytes)===hash||Array.from({length:10},(_,level)=>sha(gzipSync(bytes,{level}))).includes(hash);
const api=async path=>{
 const r=await fetch('https://firebasehosting.googleapis.com/v1beta1/'+path,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(30000)});
 assert(r.ok,'GET Hosting '+r.status+' '+path);return r.json();
};
const latest=async()=> (await api(site+'/channels/live/releases?pageSize=1')).releases?.[0]?.version?.name;
const live=await latest();assert(live?.startsWith(site+'/versions/'));
const cfg=(await api(live)).config;assert(cfg);
const immutable=cfg.headers?.find(h=>h.glob==='/plataforma/assets/app/**')?.headers?.['Cache-Control'];
assert(/max-age=31536000.*immutable/i.test(immutable||''),'Falta regla immutable instalada');
const previous=new Map();let next='';
do{
 const data=await api(live+'/files?pageSize=1000&status=ACTIVE'+(next?'&pageToken='+encodeURIComponent(next):''));
 for(const {path,hash} of data.files??[]){assert(!previous.has(path)&&/^[a-f0-9]{64}$/i.test(hash));previous.set(path,hash);}
 next=data.nextPageToken;
}while(next);
assert(previous.size>0);
const out='test-results/overlay-recursos',stage=await mkdtemp(join(tmpdir(),'gld-overlay-brand-'));
const report={live,activeFiles:previous.size,configHash:sha(JSON.stringify(cfg)),immutable,paths:[],observations:[],status:'preparing'};
const brandTag=/<script\b[^>]*\bsrc=["']\/plataforma\/(?:assets\/app\/[a-f0-9]+-)?marca-global\.js(?:\?[^"']*)?["'][^>]*>/gi;
const footerPattern=/<footer\b[\s\S]*?<\/footer>/i;
const attrs=/\s+data-gld-(?:marca-css|pie-css|pie|logo|fondo)\s*=\s*(?:"[^"]*"|'[^']*')/gi;
const src=/\bsrc=(["'])([^"']+)\1/i;
const get=async(path,method='GET')=>{
 const response=await fetch(origin+path,{method,headers:{'Accept-Encoding':'identity','Cache-Control':'no-cache'},signal:AbortSignal.timeout(30000)});
 assert(response.ok,'HTTP '+response.status+' '+path);
 return {body:method==='HEAD'?null:Buffer.from(await response.arrayBuffer()),cache:response.headers.get('cache-control'),age:response.headers.get('age'),etag:response.headers.get('etag'),length:response.headers.get('content-length')};
};
const exact=async path=>{
 const response=await get(path);
 const inventory=previous.get(path);
 if(!matchesInventory(response.body,inventory)){
  // El ETag fuerte de Firebase identifica la misma huella del inventario, aunque
  // los bytes descomprimidos no reproduzcan la compresión original.
  if(response.etag==='"'+inventory+'"'){
   report.strongEtagMatches??=[];report.strongEtagMatches.push({path,installedHash:inventory,servedHash:sha(response.body),etag:response.etag});
  }else{
   report.hashMismatches??=[];report.hashMismatches.push({path,installedHash:inventory,servedHash:sha(response.body),computedGzip:firebaseHash(response.body),etag:response.etag});
  }
 }
 return response.body;
};
const staged=new Map();
const add=async(path,bytes)=>{
 assert(!path.startsWith('/plataforma/paquetes-ciudad/')&&path!=='/plataforma/territorio-cache.js');
 const hash=firebaseHash(bytes);
 if(previous.get(path)===hash)return;
 if(path.startsWith('/plataforma/assets/app/')&&previous.has(path)){
  const actual=await get(path);
  assert.deepEqual(actual.body,bytes,'Colisión de contenido inmutable: '+path);
  report.reusedImmutable??=[];report.reusedImmutable.push({path,installedHash:previous.get(path),decodedHash:sha(bytes)});
  return;
 }
 staged.set(path,{bytes,hash});
};
try{
 await cp('plataforma',join(stage,'plataforma'),{recursive:true});
 const built=await versionarRecursos(stage);
 const permanent=Object.entries(built.files).filter(([p])=>p.startsWith('/plataforma/assets/marca/')||['/plataforma/marca-global.js','/plataforma/marca-global.css','/plataforma/pie.css','/plataforma/pie-componente.txt'].includes(p));
 for(const [,target] of permanent) await add(target,await readFile(join(stage,target)));
 const targetBrand=built.files['/plataforma/marca-global.js'];
 const brandBytes=await readFile(join(stage,targetBrand));
 const checkedScripts=new Map();
 const priority=['inicio.html','carcasa.html','suscriptores.html','login.html','administracion.html','pie.html'];
 for(const page of [...new Set([...priority,...built.pages])]){
  const path='/plataforma/'+page;if(!previous.has(path))continue;
  const candidate=await readFile(join(stage,path),'utf8');
  const target=[...candidate.matchAll(brandTag)];
  if(page!=='pie.html'&&!target.length)continue;
  const original=(await exact(path)).toString('utf8');
  let html=original;
  if(target.length){
   const matches=[...original.matchAll(brandTag)];assert.equal(matches.length,1,'Marca instalada '+path);assert.equal(target.length,1);
   const oldTag=matches[0][0],newTag=target[0][0],oldSrc=oldTag.match(src)[2];
   if(!checkedScripts.has(oldSrc)){
    const current=await get(oldSrc);
    assert.deepEqual(current.body,brandBytes,'Lógica institucional instalada distinta de main: '+oldSrc);
    checkedScripts.set(oldSrc,true);
   }
   const logo=oldTag.match(/data-gld-logo=["']([^"']+)["']/i)?.[1]||'/plataforma/assets/marca/logo-guia-local.png';
   const fondo=oldTag.match(/data-gld-fondo=["']([^"']+)["']/i)?.[1]||'/plataforma/assets/marca/fondo-ciudad.jpg';
   report.observations.push({path,oldSrc,logo,fondo});
   // Mantener los atributos funcionales del tag instalado, sólo sustituir src y datos de marca.
   const nextTag=oldTag.replace(attrs,'').replace(src,'src="'+targetBrand+'"'+[...newTag.matchAll(attrs)].map(m=>m[0]).join(''));
   html=html.replace(oldTag,nextTag);
  }
  if(page==='pie.html'){
   const oldFooter=original.match(footerPattern)?.[0],newFooter=candidate.match(footerPattern)?.[0];assert(oldFooter&&newFooter);
   // Comparar el texto y estructura descontando exclusivamente revisiones de recursos.
   const normalize=markup=>markup.replace(/\/plataforma\/assets\/app\/[a-f0-9]{20}-(pie-[^"']+)/g,'/plataforma/assets/marca/$1');
   assert.equal(normalize(oldFooter),normalize(newFooter),'El pie instalado tiene cambios de contenido no integrados');
   html=html.replace(oldFooter,newFooter).replace(/\bhref=(["'])\/plataforma\/(?:assets\/app\/[a-f0-9]+-)?pie\.css(?:\?[^"']*)?\1/g,'href="'+built.files['/plataforma/pie.css']+'"');
  }
  if(html!==original&&!report.hashMismatches?.some(x=>x.path===path))await add(path,Buffer.from(html));
 }
 // Metadatos del origen CDN, no una prueba de reutilización de caché local.
 report.publicAliases=[];
 for(const host of [origin,'https://guialocal.ar']){
  for(const path of ['/','/descubrir']){
   try{
    const response=await fetch(host+path,{headers:{'Accept-Encoding':'identity','Cache-Control':'no-cache'},signal:AbortSignal.timeout(30000)});
    const html=await response.text(),tag=[...html.matchAll(brandTag)][0]?.[0];
    const data={host,path,status:response.status,url:response.url,etag:response.headers.get('etag'),cache:response.headers.get('cache-control'),sha256:sha(html),brandTag:tag??null};
    report.publicAliases.push(data);
   }catch(e){report.publicAliases.push({host,path,error:String(e)});}
  }
 }
 const observed=new Set(report.observations.flatMap(o=>[o.logo,o.fondo]));
 report.liveResourceHeaders=[];
 for(const path of observed){const {body,...headers}=await get(path,'HEAD');report.liveResourceHeaders.push({path,...headers});}
 assert.equal(await latest(),live,'Cambió la edición activa durante el cotejo; repetir sobre la nueva base');
 assert(!report.hashMismatches?.length,'No se pudo vincular la totalidad de los cuerpos HTTP con el inventario activo; no se genera overlay.');
 const result=new Map(previous);
 for(const [path,entry] of staged)result.set(path,entry.hash);
 assert([...previous].every(([path,hash])=>staged.has(path)||result.get(path)===hash));
 assert(![...staged.keys()].some(p=>p.startsWith('/plataforma/paquetes-ciudad/')||p==='/plataforma/territorio-cache.js'));
 report.paths=[...staged.keys()].sort();report.replaced=report.paths.filter(p=>previous.has(p));report.added=report.paths.filter(p=>!previous.has(p));report.preserved=previous.size-report.replaced.length;
 report.status='prepared_read_only';
 for(const [path,{bytes}] of staged){const file=join(out,'stage',path);await mkdir(dirname(file),{recursive:true});await writeFile(file,bytes);}
 report.base=live;
 report.hashes=Object.fromEntries([...staged].map(([p,v])=>[p,v.hash]));
 console.log('OVERLAY_RECURSOS '+JSON.stringify(report));
}catch(e){report.status='blocked';report.error=String(e);console.error('OVERLAY_RECURSOS '+JSON.stringify(report));throw e;}
finally{await mkdir(out,{recursive:true});await writeFile(join(out,'preflight.json'),JSON.stringify(report,null,2));await rm(stage,{recursive:true,force:true});}
