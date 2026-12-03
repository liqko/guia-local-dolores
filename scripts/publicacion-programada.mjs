// Un único ejecutor lógico del corte. Las dependencias son el publicador común y el DO existente.
import {cutDue} from './publicacion-coordinador.mjs';
/** @import {GLDHostingCutPart231} from './publicacion-coordinador.mjs' */
/**
 * @preserve
 * @typedef {{base:string,version:string,phase:'draft'|'finalized'}} GLDHostingCheckpoint231
 * @typedef {{phase:string,attempts:number,nextAt:number,checkpoint?:GLDHostingCheckpoint231,mode?:'data'|'watermark'|'none',verify?:boolean}} GLDDailyPublicPart231
 * @typedef {{private:GLDHostingCutPart231,public:GLDDailyPublicPart231}} GLDDailyState231
 * @typedef {[string,string][]} GLDDailyFiles231
 * @typedef {{files:GLDDailyFiles231,mode:'data'|'watermark'|'none',verify:boolean}} GLDDailyStage231
 * @typedef {{busy:true}|{busy?:false,token:string}} GLDDailyClaim231
 * @typedef {{'status':{state:GLDDailyState231},'private-claim':GLDDailyClaim231,'private-done':unknown,'private-fail':unknown,'acquire':GLDDailyClaim231,'public-start':{busy:true}|{busy?:false,state:GLDDailyState231},'save-stage':{state:GLDDailyState231},'read-stage':{files:GLDDailyFiles231},'renew':unknown,'checkpoint':unknown,'activate':unknown,'published':{state:GLDDailyState231},'public-done':unknown,'public-fail':unknown,'release':unknown}} GLDDailyReplies231
 * @typedef {<A extends keyof GLDDailyReplies231>(input:{action:A}&Record<string,unknown>)=>Promise<GLDDailyReplies231[A]>} GLDDailyCoordinator231
 * @typedef {{files:GLDDailyFiles231,mode?:'data'|'watermark',resume?:GLDHostingCheckpoint231,checkpoint:(value:GLDHostingCheckpoint231)=>Promise<unknown>,release:(value:{expected:string,version:string})=>Promise<unknown>}} GLDDailyDeploy231
 * @typedef {{cutoff:number,coord:GLDDailyCoordinator231,privateCut:(cutoff:number)=>Promise<void>,prepare:(cutoff:number)=>Promise<GLDDailyStage231>,deploy:(options:GLDDailyDeploy231)=>Promise<{version:string|null}>,confirm:(options:{cutoff:number,files:GLDDailyFiles231,verify?:boolean})=>Promise<unknown>,now?:()=>number,alert?:(part:'private'|'public',error:unknown)=>void,historical?:boolean}} GLDDailyOptions231
 */
/**
 * @preserve
 * @param {unknown} error
 */
const errorMessage=error=>String(error!==null&&(typeof error==='object'||typeof error==='function')&&'message' in error&&error.message||error);
/**
 * @preserve
 * @param {GLDDailyOptions231} options
 */
export async function executeDaily223({cutoff,coord,privateCut,prepare,deploy,confirm,now=Date.now,alert=(_part,_error)=>{},historical=false}){
 const status=await coord({action:'status',cutoff});
 const report={cutoff,private:status.state.private.phase,public:status.state.public.phase};
 const runPrivate=async()=>{
  if(historical||!cutDue(status.state.private,now()))return;
  const claim=await coord({action:'private-claim',cutoff});if(claim.busy===true)return;
  try{await privateCut(cutoff);await coord({action:'private-done',cutoff,token:claim.token});report.private='done';}
  catch(error){await coord({action:'private-fail',cutoff,token:claim.token,error:errorMessage(error)});report.private='pending';alert('private',error);}
 };
 const runPublic=async()=>{
  if(!cutDue(status.state.public,now())||historical&&status.state.public.phase!=='released')return;
  const lease=await coord({action:'acquire',owner:'daily:'+cutoff});if(lease.busy===true)return;
  /**
   * @preserve
   * @template {keyof GLDDailyReplies231} A
   * @param {A} action
   * @param {Record<string,unknown>} [args]
   */
  const call=(action,args={})=>coord({action,cutoff,token:lease.token,...args});
  try{
   // public-start comprueba fase y vigencia bajo el mismo lease.
   const started=await call('public-start',{historical});if(started.busy===true)return;let part=started.state.public;
   let files;
   if(part.phase==='pending'){
    const prepared=await prepare(cutoff);
    part=(await call('save-stage',prepared)).state.public;
    files=prepared.files; // Persistido; sólo releer al recuperar otro intento.
   }else ({files}=await call('read-stage'));
   if(part.phase!=='released'){
    if(part.mode!=='none')await call('renew');
    const result=part.mode==='none'?{version:null}:await deploy({files,mode:part.mode,resume:part.checkpoint,checkpoint:c=>call('checkpoint',{checkpoint:c}),release:args=>call('activate',args)});
    part=(await call('published',{version:result.version})).state.public;
   }
   await call('renew');await confirm({cutoff,files,verify:part.verify});await call('public-done');report.public='done';
  }catch(error){
   const message=errorMessage(error);
   const rebase=(error!==null&&(typeof error==='object'||typeof error==='function')&&'code' in error&&error.code==='HOSTING_STALE_BASE')||/Cambió el índice de Hosting|Cambió el catálogo territorial/.test(message);
   // 4xx de Hosting (salvo 408/409/429) no se corrige reintentando; red, 5xx y cambios de base sí.
   const status=error!==null&&typeof error==='object'&&'status' in error?Number(error.status):0;
   const permanent=!rebase&&status>=400&&status<500&&![408,409,429].includes(status);
   await call('public-fail',{error:message,rebase,permanent});report.public='pending';alert('public',error);
  }finally{await call('release');}
 };
 const settled=await Promise.allSettled([runPrivate(),runPublic()]);
 for(const [i,result] of settled.entries())if(result.status==='rejected'){alert(i?'public':'private',result.reason);report[i?'public':'private']='pending';}
 return report;
}
