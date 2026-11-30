// Un único ejecutor lógico del corte. Las dependencias son el publicador común y el DO existente.
import {cutDue} from './publicacion-coordinador.mjs';
const errorMessage=error=>String(error!==null&&(typeof error==='object'||typeof error==='function')&&'message' in error&&error.message||error);
export async function executeDaily223({cutoff,coord,privateCut,prepare,deploy,confirm,now=Date.now,alert=(_part,_error)=>{},historical=false}){
 const status=await coord({action:'status',cutoff});
 const report={cutoff,private:status.state.private.phase,public:status.state.public.phase};
 const runPrivate=async()=>{
  if(historical||!cutDue(status.state.private,now()))return;
  const claim=await coord({action:'private-claim',cutoff});if(claim.busy)return;
  try{await privateCut(cutoff);await coord({action:'private-done',cutoff,token:claim.token});report.private='done';}
  catch(error){await coord({action:'private-fail',cutoff,token:claim.token,error:errorMessage(error)});report.private='pending';alert('private',error);}
 };
 const runPublic=async()=>{
  if(!cutDue(status.state.public,now())||historical&&status.state.public.phase!=='released')return;
  const lease=await coord({action:'acquire',owner:'daily:'+cutoff});if(lease.busy)return;
  const call=(action,args={})=>coord({action,cutoff,token:lease.token,...args});
  try{
   // public-start comprueba fase y vigencia bajo el mismo lease.
   const started=await call('public-start',{historical});if(started.busy)return;let part=started.state.public;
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
