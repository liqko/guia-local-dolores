// Un único ejecutor lógico del corte. Las dependencias son el publicador común y el DO existente.
import {cutDue} from './publicacion-coordinador.mjs';
export async function executeDaily223({cutoff,coord,privateCut,prepare,deploy,confirm,now=Date.now,alert=(_part,_error)=>{},historical=false}){
 const status=await coord({action:'status',cutoff});
 const report={cutoff,private:status.state.private.phase,public:status.state.public.phase};
 const runPrivate=async()=>{
  if(historical||!cutDue(status.state.private,now()))return;
  const claim=await coord({action:'private-claim',cutoff});if(claim.busy)return;
  try{await privateCut(cutoff);await coord({action:'private-done',cutoff,token:claim.token});report.private='done';}
  catch(error){await coord({action:'private-fail',cutoff,token:claim.token,error:String(error?.message||error)});report.private='pending';alert('private',error);}
 };
 const runPublic=async()=>{
  if(!cutDue(status.state.public,now())||historical&&status.state.public.phase!=='released')return;
  const lease=await coord({action:'acquire',owner:'daily:'+cutoff});if(lease.busy)return;
  const call=(action,args={})=>coord({action,cutoff,token:lease.token,...args});
  try{
   // Releer dentro de la exclusión: otra ejecución pudo haber concluido.
   let part=(await coord({action:'status',cutoff})).state.public;
   if(!cutDue(part,now())||historical&&part.phase!=='released')return;
   const started=await call('public-start');if(started.busy)return;part=started.state.public;
   if(part.phase==='pending'){
    const prepared=await prepare(cutoff);
    part=(await call('save-stage',prepared)).state.public;
   }
   const {files}=await call('read-stage');
   if(part.phase!=='released'){
    await call('renew');
    const result=part.mode==='none'?{version:null}:await deploy({files,mode:part.mode,resume:part.checkpoint,checkpoint:c=>call('checkpoint',{checkpoint:c}),release:args=>call('activate',args)});
    part=(await call('published',{version:result.version})).state.public;
   }
   await call('renew');await confirm({cutoff,files,verify:part.verify});await call('public-done');report.public='done';
  }catch(error){
   const message=String(error?.message||error);
   const rebase=error?.code==='HOSTING_STALE_BASE'||/Cambió el índice de Hosting|Cambió el catálogo territorial/.test(message);
   await call('public-fail',{error:message,rebase});report.public='pending';alert('public',error);
  }finally{await call('release');}
 };
 const settled=await Promise.allSettled([runPrivate(),runPublic()]);
 for(const [i,result] of settled.entries())if(result.status==='rejected'){alert(i?'public':'private',result.reason);report[i?'public':'private']='pending';}
 return report;
}
