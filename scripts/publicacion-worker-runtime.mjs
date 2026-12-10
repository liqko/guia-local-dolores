import cityBooks from '../plataforma/paquete-ciudad.js';
export const validCityBook=cityBooks.validBook;
import {readPublicationResponse} from './publicacion-core.mjs';
export {readPublicationResponse};
export {territoryPublicationParts} from './publicacion-core.mjs';
// Adaptador de producción de Worker. No hay disco ni lógica de proyección duplicada.
import {createWebPublisher} from './publicacion-runtime-web.mjs';
import {executeDaily223} from './publicacion-programada.mjs';
/** @import {GLDDailyOptions231,GLDDailyStage231} from './publicacion-programada.mjs' */
export {createWebPublisher};
export {HostingCoordinator223} from './publicacion-coordinador.mjs';
const index='/stage/plataforma/paquetes-ciudad/publicacion.json';
/**
 * @preserve
 * @typedef {(step:Record<string,unknown>)=>void} GLDHostingObserver231
 * @typedef {Pick<GLDDailyOptions231,'cutoff'|'coord'|'privateCut'|'now'|'alert'|'historical'> & {read:(url:string|URL,options?:RequestInit)=>Promise<Response>,hostingToken:(observe:GLDHostingObserver231)=>Promise<string>,observe?:GLDHostingObserver231,verifyFiles?:boolean,beforePrepare?:()=>Promise<void>,commercialCatalog?:()=>Promise<unknown>,verified?:Map<string,string>,verifyBase?:(path:string,hash:string,rawHash:string)=>Promise<boolean>}} GLDCloudflareCutOptions231
 */
/**
 * @preserve
 * @param {GLDCloudflareCutOptions231} options
 */
export async function runCloudflareCut223({cutoff,coord,privateCut,read,hostingToken,observe=(_step)=>{},now=Date.now,alert=(_part,_error)=>{},historical=false,verifyFiles=false,beforePrepare=async()=>{},commercialCatalog,verified,verifyBase}){
 const identity=async()=> 'internal-scheduled';
 /**
  * @preserve
  * @returns {Promise<GLDDailyStage231>}
  */
 const prepare=async()=>{
  const catalog=verifyFiles&&commercialCatalog?await commercialCatalog():undefined;
  await beforePrepare();
  const w=createWebPublisher({identity});
  // Versión autenticada antes de leer: cualquier activación posterior invalida esta preparación.
  const baseVersion=await w.inspectHostingVersion({token:await hostingToken(observe),read,observe});
  const territory=await w.preparePublicTerritory({file:'/stage/plataforma/territorio-cache.js',read,scheduled:true,stageUnchanged:true,dataOnly:true,observe});
  const settings={mode:'cut',stage:'/stage',cutoff,read,privateSeparate:true,reusePublished:true,forceStage:territory.changed,planPath:'/plan.json',ghSummaryPath:'/summary.json',territoryHash:territory.territoryHash,territoryRawHash:territory.territoryRawHash,baseVersion,observe};
  const result=await w.publicarPaquetes(settings);
  const mode=result.changed||territory.changed?'data':result.watermark?'watermark':'none';
  if(verifyFiles){
   const summary=JSON.parse(await w.io.readFile('/summary.json','utf8'));
   summary.territory=territory.snapshot;
   if(commercialCatalog)summary.catalog=catalog;
   await w.io.writeFile('/summary.json',JSON.stringify(summary));
  }
  const files=w.files().filter(([path])=>path==='/plan.json'||path==='/summary.json'||mode==='data'&&path.startsWith('/stage/')||mode==='watermark'&&path===index);
  return {files,mode,verify:mode!=='none'};
 };
 return executeDaily223({cutoff,coord,privateCut,now,alert,historical,prepare,deploy:async({files,mode,checkpoint,resume,release})=>{
  const w=createWebPublisher({initial:files,identity});
  if(verifyFiles&&commercialCatalog&&!Object.hasOwn(JSON.parse(await w.io.readFile('/summary.json','utf8')),'catalog'))
   throw Object.assign(Error('La etapa anterior no contiene catálogo comercial.'),{code:'HOSTING_STALE_BASE'});
  const baseIndex=JSON.parse(await w.io.readFile('/plan.json','utf8'));
  return w.deployHosting({stage:'/stage',mode,token:await hostingToken(observe),read,baseIndex,observe,checkpoint,resume,release,verifyBase});
 },confirm:async({files,verify})=>{
  const w=createWebPublisher({initial:files,identity});
  if(verify&&verifyFiles){
   const changed=files.filter(([path])=>path.startsWith('/stage/')&&path!==index);
   for(let start=0;start<changed.length;start+=4){
    await Promise.all(changed.slice(start,start+4).map(async ([path,expected])=>{
     const target=new URL(path.slice('/stage'.length),'https://anunciantes-guialocal.web.app');
     const {response,raw}=await readPublicationResponse(read,target,{cache:'no-store',signal:AbortSignal.timeout(12000)},
      (response,body,complete)=>observe({service:'hosting',method:'GET',path:target.pathname,status:response?.status??null,responseBodyBytes:body===undefined?null:new TextEncoder().encode(body).byteLength,complete,verification:true}));
     if(!response.ok||raw!==expected)throw Error('Hosting todavía no sirve el archivo preparado: '+target.pathname);
     verified?.set(target.pathname,raw);
    }));
   }
  }
  return w.publicarPaquetes({mode:'commit',stage:'/stage',cutoff,read,privateSeparate:true,verifyPublished:verify,ghSummaryPath:'/summary.json',observe});
 }});
}
