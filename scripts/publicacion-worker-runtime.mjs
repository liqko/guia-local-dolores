export {readPublicationResponse} from './publicacion-core.mjs';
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
 * @typedef {Pick<GLDDailyOptions231,'cutoff'|'coord'|'privateCut'|'now'|'alert'|'historical'> & {read:(url:string|URL,options?:RequestInit)=>Promise<Response>,hostingToken:(observe:GLDHostingObserver231)=>Promise<string>,observe?:GLDHostingObserver231}} GLDCloudflareCutOptions231
 */
/**
 * @preserve
 * @param {GLDCloudflareCutOptions231} options
 */
export async function runCloudflareCut223({cutoff,coord,privateCut,read,hostingToken,observe=(_step)=>{},now=Date.now,alert=(_part,_error)=>{},historical=false}){
 const identity=async()=> 'internal-scheduled';
 /**
  * @preserve
  * @returns {Promise<GLDDailyStage231>}
  */
 const prepare=async()=>{
  const w=createWebPublisher({identity});
  // Versión autenticada antes de leer: cualquier activación posterior invalida esta preparación.
  const baseVersion=await w.inspectHostingVersion({token:await hostingToken(observe),read,observe});
  const territory=await w.preparePublicTerritory({file:'/stage/plataforma/territorio-cache.js',read,scheduled:true,stageUnchanged:true,dataOnly:true,observe});
  const settings={mode:'cut',stage:'/stage',cutoff,read,privateSeparate:true,reusePublished:true,forceStage:territory.changed,planPath:'/plan.json',ghSummaryPath:'/summary.json',territoryHash:territory.territoryHash,baseVersion,observe};
  let result;
  try{result=await w.publicarPaquetes(settings);}catch(error){
   if(!/Cambió una regla pública después del cierre/.test(String(error!==null&&(typeof error==='object'||typeof error==='function')&&'message' in error&&error.message||error)))throw error;
   // Rechazo anterior a aplicar diferencias; conservar catálogo y su huella.
   result=await w.publicarPaquetes({...settings,recoverCurrent:true});
  }
  const mode=result.changed||territory.changed?'data':result.watermark?'watermark':'none';
  const files=w.files().filter(([path])=>path==='/plan.json'||path==='/summary.json'||mode==='data'&&path.startsWith('/stage/')||mode==='watermark'&&path===index);
  return {files,mode,verify:mode!=='none'};
 };
 return executeDaily223({cutoff,coord,privateCut,now,alert,historical,prepare,deploy:async({files,mode,checkpoint,resume,release})=>{
  const w=createWebPublisher({initial:files,identity});
  const baseIndex=JSON.parse(await w.io.readFile('/plan.json','utf8'));
  return w.deployHosting({stage:'/stage',mode,token:await hostingToken(observe),read,baseIndex,observe,checkpoint,resume,release});
 },confirm:async({files,verify})=>{
  const w=createWebPublisher({initial:files,identity});
  return w.publicarPaquetes({mode:'commit',stage:'/stage',cutoff,read,privateSeparate:true,verifyPublished:verify,ghSummaryPath:'/summary.json',observe});
 }});
}
