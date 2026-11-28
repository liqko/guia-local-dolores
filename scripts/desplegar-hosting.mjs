import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {readdir,readFile,appendFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import {isDeepStrictEqual} from 'node:util';

const site='sites/anunciantes-guialocal';
const api='https://firebasehosting.googleapis.com/v1beta1/';
const packageRoot='/plataforma/paquetes-ciudad/';
const manifestPath=packageRoot+'publicacion.json';
const isPublishedData=path=>path.startsWith(packageRoot)||path==='/plataforma/territorio-cache.js';
const isSeo=path=>path.startsWith('/seo/')||path==='/sitemap.xml'||path==='/robots.txt';

export function servingConfig({cleanUrls,headers=[],redirects=[],rewrites=[],...other}){
  if(Object.keys(other).some(key=>!['public','ignore'].includes(key)))throw Error('Configuración Hosting fuera del contrato del publicador.');
  return {
    cleanUrls,
    headers:headers.map(({source,headers})=>({glob:source,headers:Object.fromEntries(headers.map(({key,value})=>[key,value]))})),
    redirects:redirects.map(({source,destination,type})=>({glob:source,location:destination,statusCode:type})),
    rewrites:rewrites.map(({source,destination})=>({glob:source,path:destination})),
  };
}

async function stagePaths(stage,dir=''){
  const files=[];
  for(const entry of await readdir(join(stage,dir),{withFileTypes:true})){
    if(entry.name.startsWith('.')||entry.name==='node_modules')continue;
    const path=dir+'/'+entry.name;
    if(entry.isDirectory())files.push(...await stagePaths(stage,path));
    else if(entry.isFile())files.push(path);
    else throw Error('Archivo no publicable: '+path);
  }
  return files;
}

export async function deployHosting({stage,mode,token,read=fetch,target,expected,baseIndex,overlayPaths,observe=()=>{}}){
  if(!['code','seo','urgent','watermark','inspect','rollback','rollback-check','overlay','data'].includes(mode)||!token)throw Error('Falta modo o autorización de Hosting.');
  const rollback=mode==='rollback'||mode==='rollback-check';
  const overlay=mode==='overlay';
  const seo=mode==='seo',data=mode==='data';
  const metrics={requests:0,requestBodyBytes:0,responseBodyBytes:0,uploadBytes:0};
  const call=async(path,{method='GET',body,bytes}={})=>{
    const url=new URL(path,api);
    if(!['firebasehosting.googleapis.com','upload-firebasehosting.googleapis.com'].includes(url.hostname)||url.protocol!=='https:')throw Error('Destino Hosting inválido.');
    const payload=bytes??(body?JSON.stringify(body):undefined);
    const sent=payload?Buffer.byteLength(payload):0;
    const response=await read(url,{method,redirect:'error',signal:AbortSignal.timeout(90000),
      headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:bytes?{'Content-Type':'application/octet-stream'}:{})},
      ...(payload?{body:payload}:{})});
    const raw=await response.text();
    const received=Buffer.byteLength(raw);
    metrics.requests++;
    metrics.requestBodyBytes+=sent;
    metrics.responseBodyBytes+=received;
    if(bytes)metrics.uploadBytes+=sent;
    observe({method,path:url.pathname,status:response.status,requestBodyBytes:sent,responseBodyBytes:received,upload:Boolean(bytes)});
    if(!response.ok)throw Error('Hosting: '+method+' '+url.pathname+' respondió '+response.status);
    return raw&&!bytes?JSON.parse(raw):null;
  };
  const latest=async()=>{const release=(await call(site+'/channels/live/releases?pageSize=1')).releases?.[0];return release?.version?.name;};
  const active=await latest();
  if(!active?.startsWith(site+'/versions/'))throw Error('No se identificó la versión activa de Hosting.');
  const listFiles=async version=>{
    const files=new Map();
    let page='';
    do{
      const listed=await call(version+'/files?pageSize=1000&status=ACTIVE'+(page?'&pageToken='+encodeURIComponent(page):''));
      for(const {path,hash} of listed.files??[]){
        if(typeof path!=='string'||!path.startsWith('/')||!/^[0-9a-f]{64}$/i.test(hash)||files.has(path))throw Error('Metadatos de archivos inválidos.');
        files.set(path,hash);
      }
      page=listed.nextPageToken;
    }while(page);
    if(!files.size)throw Error('Falta el inventario de hashes de la versión.');
    return files;
  };
  if(overlay&&expected!==active)throw Error('Cambió la versión activa esperada.');
  if(rollback&&(!expected||expected!==active||!target?.startsWith(site+'/versions/')||target===active||
    !/^[A-Za-z0-9_-]+$/.test(target.slice((site+'/versions/').length))))throw Error('Indicá las dos versiones y verificá cuál está activa.');
  if(baseIndex){
    const url=new URL(manifestPath,'https://anunciantes-guialocal.web.app');
    const response=await read(url,{method:'HEAD',redirect:'error',signal:AbortSignal.timeout(30000),
      headers:{'Cache-Control':'no-cache','Accept-Encoding':'identity'}});
    observe({service:'hosting-index',method:'HEAD',path:url.pathname,status:response.status,requestBodyBytes:0,responseBodyBytes:0,upload:false});
    if(response.status!==baseIndex.status||(response.status!==404&&
      (!baseIndex.etag||response.headers.get('etag')!==baseIndex.etag))){
      throw Error('Cambió el índice de Hosting. Prepará las diferencias sobre la edición vigente.');
    }
  }
  if(seo||data){
    const response=await read(new URL('https://anunciantes-guialocal.web.app/plataforma/territorio-cache.js'),{
      method:'HEAD',redirect:'error',signal:AbortSignal.timeout(30000),headers:{'Cache-Control':'no-cache','Accept-Encoding':'identity'},
    });
    if(!baseIndex?.territoryEtag||!response.ok||response.headers.get('etag')!==baseIndex.territoryEtag)
      throw Error('Cambió el catálogo territorial durante la preparación de la edición.');
  }
  const previous=await listFiles(active);
  if(mode==='inspect')return {version:active,files:previous.size,packages:[...previous.keys()].filter(path=>path.startsWith(packageRoot)).length,metrics};
  const activate=async version=>{
    if(await latest()!==active)throw Error('Cambió Hosting durante la preparación; la edición nueva no se activó.');
    await call(site+'/channels/live/releases?versionName='+encodeURIComponent(version),{method:'POST',body:{}});
    if(await latest()!==version)throw Error('Firebase no confirmó la versión activa esperada.');
    return {previous:active,version,metrics};
  };
  if(rollback){
    const old=await listFiles(target);
    const packageEntries=files=>new Map([...files].filter(([path])=>isPublishedData(path)));
    const livePackages=packageEntries(previous),oldPackages=packageEntries(old);
    if(livePackages.size!==oldPackages.size||[...livePackages].some(([path,hash])=>oldPackages.get(path)!==hash)){
      throw Error('La reversión restauraría un índice o paquete distinto. Revertí código conservando la edición pública vigente.');
    }
    if(mode==='rollback-check')return {version:active,target,compatible:true,metrics};
    return activate(target);
  }
  const staged=await stagePaths(stage);
  const changed=new Map(), result=new Map();
  const watermark=mode==='watermark',urgent=mode==='urgent'||watermark;
  const files=staged;
  if(mode==='code'&&files.some(isSeo))throw Error('La publicación de plataforma no incluye archivos SEO.');
  if(seo&&(!baseIndex?.etag||!files.includes('/sitemap.xml')||!files.includes('/robots.txt')||files.some(path=>!isSeo(path))))
    throw Error('El bloque SEO no corresponde al índice publicado o incluye archivos ajenos.');
  if(seo)for(const [path,hash] of previous)if(!isSeo(path))result.set(path,hash);
  if(mode==='code')for(const [path,hash] of previous)
    if(isSeo(path)||path.startsWith('/__/firebase/')||path.startsWith('/plataforma/assets/app/'))result.set(path,hash);
  if(watermark&&(!baseIndex?.etag||files.length!==1||files[0]!==manifestPath))throw Error('La confirmación sin cambios sólo admite el índice vinculado a la edición activa.');
  if(overlay){
    const allowed=new Set(overlayPaths);
    if(!files.length||allowed.size!==files.length||files.some(path=>!allowed.has(path)||path.startsWith(packageRoot)||path==='/plataforma/territorio-cache.js')){
      throw Error('El bloque incluye archivos fuera del alcance autorizado.');
    }
    for(const [path,hash] of previous)result.set(path,hash);
  }
  if(urgent&&files.some(path=>!path.startsWith(packageRoot)))throw Error('La publicación urgente incluye archivos ajenos a los paquetes.');
  if (urgent) for(const [path,hash] of previous) if(watermark||!path.startsWith(packageRoot))result.set(path,hash);
  if(data){
    if(!baseIndex?.etag||!baseIndex?.territoryEtag||!files.includes(manifestPath)||!files.includes('/plataforma/territorio-cache.js')||files.some(path=>!isPublishedData(path)))throw Error('El corte sólo admite el catálogo y los paquetes preparados sobre la edición activa.');
    for(const [path,hash] of previous)if(!isPublishedData(path))result.set(path,hash);
  }
  if(!overlay&&!seo&&!files.includes(manifestPath)){
    if(urgent)throw Error('Falta la edición urgente preparada.');
    if(previous.has(manifestPath))throw Error('El despliegue perdería el índice de paquetes vigente.');
  }else if(!overlay&&!seo){
    const book=JSON.parse(await readFile(join(stage,manifestPath),'utf8'));
    if(watermark){
      const contentHash=createHash('sha256').update(JSON.stringify({manifest:book.manifest,schema:book.schema})).digest('hex');
      if(contentHash!==baseIndex.contentHash||!Number.isSafeInteger(baseIndex.cutoff)||!Number.isSafeInteger(book.cutoff)||book.cutoff<=baseIndex.cutoff)
        throw Error('El índice de vigencia cambió el contenido o no avanzó el corte.');
    }
    const expected=new Set([manifestPath]);
    for(const {key,revision,deltas} of Object.values(book.manifest)){
      for(const path of [packageRoot+key+'/completo-'+revision+'.json',...deltas.map(from=>packageRoot+key+'/cambios-'+from+'-'+revision+'.json')]){
        expected.add(path);
        const hash=previous.get(path);
        if(hash)result.set(path,hash);
        else if(!files.includes(path))throw Error('Falta el archivo y su hash publicado: '+path);
      }
    }
    if(files.some(path=>path.startsWith(packageRoot)&&!expected.has(path)))throw Error('Archivo de paquete fuera del índice.');
  }
  for(const path of files){
    const bytes=gzipSync(await readFile(join(stage,path)));
    const hash=createHash('sha256').update(bytes).digest('hex');
    result.set(path,hash);
    changed.set(hash,bytes);
  }
  const filesUnchanged=result.size===previous.size&&[...result].every(([path,hash])=>previous.get(path)===hash);
  if((urgent||seo||data)&&filesUnchanged){
    return {previous:active,version:active,metrics};
  }
  const config=urgent||overlay||seo||data?(await call(active)).config:servingConfig(JSON.parse(await readFile('firebase.json','utf8')).hosting);
  if(!config)throw Error('Falta la configuración de la edición activa.');
  if(mode==='code'&&filesUnchanged&&isDeepStrictEqual(config,(await call(active)).config))
    return {previous:active,version:active,metrics};
  const {name}=await call(site+'/versions',{method:'POST',body:{config}});
  if(!name?.startsWith(site+'/versions/'))throw Error('Firebase devolvió una versión inválida.');
  const entries=[...result];
  for(let i=0;i<entries.length;i+=1000){
    const {uploadRequiredHashes=[],uploadUrl}=await call(name+':populateFiles',{
      method:'POST',body:{files:Object.fromEntries(entries.slice(i,i+1000))},
    });
    for(const hash of uploadRequiredHashes){
      if(!changed.has(hash))throw Error('Hosting no conserva un hash publicado: '+hash);
      await call(uploadUrl+'/'+hash,{method:'POST',bytes:changed.get(hash)});
    }
  }
  await call(name+'?updateMask=status',{method:'PATCH',body:{status:'FINALIZED'}});
  return activate(name);}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const {GoogleAuth}=createRequire(import.meta.url)('google-auth-library');
  const credentials=JSON.parse(process.env.GLD_HOSTING_CREDENTIALS??'null');
  if(credentials?.type!=='service_account')throw Error('Faltan las credenciales del publicador.');
  const auth=new GoogleAuth({credentials,scopes:['https://www.googleapis.com/auth/firebase.hosting']});
  const [stage,mode,target,expected]=process.argv.slice(2);
  const steps=[];
  const baseIndex=process.env.GLD_HOSTING_PLAN?JSON.parse(await readFile(process.env.GLD_HOSTING_PLAN,'utf8')):undefined;
  const overlayPaths=mode==='overlay'?(process.env.GLD_HOSTING_FILES??'').split(','):undefined;
  const result=await deployHosting({stage,mode,target,expected,baseIndex,overlayPaths,token:await auth.getAccessToken(),observe:step=>steps.push(step)});
  result.steps=steps;
  console.log(JSON.stringify(result));
  if(process.env.GITHUB_OUTPUT)await appendFile(process.env.GITHUB_OUTPUT,'version='+result.version+'\nprevious='+(result.previous??'')+'\n');
}
