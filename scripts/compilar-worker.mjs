import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {build} from 'esbuild';
const target=process.argv[2]??'226';
if(!['226','227','228','229','230','231','232'].includes(target))throw Error('Versión de compilación no admitida');
let worker=await readFile('worker/worker.txt','utf8');
const replace=(from,to)=>{if(worker.split(from).length!==2)throw Error('Integración no unívoca: '+from.slice(0,150));worker=worker.replace(from,()=>to);};
replace("WORKER 222","WORKER "+target);
replace("VERSIÓN 222","VERSIÓN "+target);
replace("WORKER_VERSION = '222'","WORKER_VERSION = '"+target+"'");
replace("async function cityBookIdentity(request,read=fetch,now=Date.now())","async function cityBookIdentity(request,read=fetch,now=Date.now(),allowPush=false)");
replace("!['schedule','workflow_dispatch'].includes(payload.event_name)","!(allowPush?['schedule','workflow_dispatch','push']:['schedule','workflow_dispatch']).includes(payload.event_name)");
replace("const data=await request.json(),cutoff=data?.cutoff,now=cityBookBoundary(cityBookDay(Date.now()));",`const data=await request.json();
 if(Number(WORKER_VERSION)>=232&&data.op==='commit-urgent')return json({success:false,message:'La confirmación urgente corresponde al coordinador.'},409);
 if(['urgent','commit-urgent'].includes(data.op)){
  const authorization=request.headers.get('Authorization');
  if(!authorization)return json({success:false,message:'Identidad de publicación inválida.'},401,{'Cache-Control':'no-store'});
  const claims=JSON.parse(b64decode2(authorization.split('.')[1]));
  if(claims.event_name!=='workflow_dispatch')return json({success:false,message:'Autorización urgente manual requerida.'},403);
  if(Number(WORKER_VERSION)>=232&&env.GLD_HOSTING_COORDINATION!=='1')return json({success:false,message:'Coordinación urgente no habilitada.'},503);
  if(env.GLD_HOSTING_COORDINATION==='1'){
   const owner='gh:'+claims.run_id+':urgent',token=request.headers.get('X-GLD-Hosting-Lease');
   if(!token||!/^\\d+$/.test(String(claims.run_id)))return json({success:false,message:'Falta autorización de coordinación urgente.'},409);
   try{await hostingCoord223(env,{action:'check',owner,token});}catch{return json({success:false,message:'La coordinación urgente no es vigente.'},409);}
   if(Number(WORKER_VERSION)>=232){
    try{await hostingCoord223(env,{action:'exception-scope',owner,token,cutoff:data.cutoff,scope:data.scope});}
    catch{return json({success:false,message:'El alcance urgente no tiene autorización vigente de Gran Hermano.'},403);}
   }
  }
 }
 if((Number(WORKER_VERSION)>=232||env.GLD_CUT_EXECUTOR==='cloudflare')&&!['urgent','commit-urgent'].includes(data.op))return json({success:false,message:'Corte ordinario a cargo de Cloudflare.'},409);
 return handleCityBookCut223({data,env,report});
}
/** @param {{data:GLDCityBookCutCommand231,env:GLDActorEnvironment231,report:GLDReport228}} options */
async function handleCityBookCut223({data,env,report}){
 if(!hasCityBookActor(env))throw httpError('Publicación de ciudades no habilitada.',404);
 const cutoff=data?.cutoff,now=cityBookBoundary(cityBookDay(Date.now()));`);
replace("  if(this.actions138)return this.actions138.fetch(request);","  if(this.actions138)return this.actions138.fetch(request);");
replace(" async fetch(request){\n  if(this.actions138)return this.actions138.fetch(request);",` async fetch(request){
  const internalHost=new URL(request.url).hostname;
  if(internalHost==='hosting-coordinator.internal'){
   try{const input=await request.json();return Response.json(input.action==='wake'?await hostingWake223(this):['manual-status','manual-run'].includes(input.action)?await hostingManual229(this,input):await hostingActor223(this).dispatch(input));}catch(error){return Response.json({error:errorMessage227(error),code:errorCode227(error),metrics:error&&typeof error==='object'&&'metrics' in error?error.metrics:undefined},{status:503});}
  }
  if(internalHost==='private-daily.internal'){
   if(!this.privateDaily195)this.privateDaily195=new PrivateDaily195(this.state,this.env);
   return this.privateDaily195.fetch(await request.json());
  }
  if(this.actions138)return this.actions138.fetch(request);`);
replace("  const prior=this.tail;let release=()=>{};this.tail=new Promise(resolve=>{release=()=>resolve(undefined);});await prior;\n  const metrics={rows_read:0,rows_written:0};",`  let release=()=>{};
  if(!['read','read-dashboard'].includes(body.action)){const prior=this.tail;this.tail=new Promise(resolve=>{release=()=>resolve(undefined);});await prior;}
  const metrics={rows_read:0,rows_written:0};`);
replace("GldPublicCache119.prototype.alarm=async function(){\n if(this.actions138)","GldPublicCache119.prototype.alarm=async function(){\n if(await this.state.storage.get(HOSTING_WAKE_MARK223)){if(this.env.GLD_CUT_EXECUTOR===\'cloudflare\')return hostingWake223(this,\'alarm\');await this.state.storage.deleteAlarm();await this.state.storage.delete(HOSTING_WAKE_MARK223);return;}\n if(this.actions138)");
replace("var app_main_v35_default = {","var app_main_v35_default = {\n  /** @param {unknown} controller @param {GLDHostingEnv231} env */\n  async scheduled(controller,env){return scheduledCut223(controller,env);},");
replace("if(path==='/internal/city-books')return await traced(await routeCityBookCut({request,env,report}));","if(path==='/internal/hosting-coordination')return await traced(await hostingExternal223(request,env));\n      if(path==='/internal/city-books')return await traced(await routeCityBookCut({request,env,report}));\n      if(Number(WORKER_VERSION)>=232&&path==='/superadmin/publication/exceptions')return await traced(await publicationExceptionRoute232(request,env));\n      if(Number(WORKER_VERSION)>=232&&request.method==='GET'&&['/territory/public','/empleo/catalogo'].includes(path))return await traced(await publishedTerritory232(path,env));");
replace(" if(path==='/superadmin/publications/recent'){"," if(path==='/superadmin/publication/daily-recovery')return hostingRecoveryRoute229(request,env);\n if(path==='/superadmin/publications/recent'){");
replace("book.modules&&typeof book.modules==='object';",
 "book.modules&&typeof book.modules==='object'&&(Number(WORKER_VERSION)<232||GLD_PUBLICADOR223.validCityBook(book,city));");
replace("const sharedResult=this.cityBookShared(body);return Response.json({...sharedResult,metrics:this.metrics});",
 `const sharedResult=this.cityBookShared(body);
 if(Number(WORKER_VERSION)>=232&&'failedCutoff' in sharedResult&&sharedResult.failedCutoff){
  try{await hostingActor223(this).dispatch({action:'distribution-fail232',cutoff:sharedResult.failedCutoff});}
  catch(error){console.error(JSON.stringify({event:'gld_cut223_failure',part:'distribution',cutoff:sharedResult.failedCutoff,message:errorMessage227(error)}));}
 }
 return Response.json({...sharedResult,metrics:this.metrics});`);
const runtimeOptions={entryPoints:['scripts/publicacion-worker-runtime.mjs'],bundle:true,write:false,platform:'browser',target:'es2022',legalComments:'inline'};
const browserPackage={name:'paquete-ciudad-worker',setup(plugin){
 plugin.onLoad({filter:/[\\/]plataforma[\\/]paquete-ciudad\.js$/},async({path})=>{
  const source=await readFile(path,'utf8');
  const header=/^\/\*[^*]*\*\/\s*\(function \(root\) \{\s*'use strict';/;
  const commonJs=/  if \(typeof module !== 'undefined' && module\.exports\) \{\s*module\.exports = (\{[^{}]+\});\s*return;\s*\}/;
  const branch=commonJs.exec(source);
  if(!header.test(source)||!branch||source.match(new RegExp(commonJs.source,'g')).length!==1)throw Error('Contrato de exportación del paquete de ciudad no reconocido');
  return {loader:'js',contents:source.slice(0,branch.index).replace(header,'const root=globalThis;')+'\nexport default '+branch[1]+';\n'};
 });
}};
const bundled=await build(['231','232'].includes(target)?{...runtimeOptions,format:'esm',plugins:[browserPackage]}:{...runtimeOptions,format:'iife',globalName:'GLD_PUBLICADOR223'});
let bridge=await readFile('scripts/publicacion-worker-bridge.txt','utf8');
if(target==='232'){
 const snapshot=JSON.stringify(JSON.parse(await readFile('scripts/catalogo-comercial-232-confirmado.json','utf8')));
 const digest=createHash('sha256').update(snapshot).digest('hex');
 if(!bridge.includes("const APPROVED_COMMERCIAL_DIGEST232='"+digest+"'"))throw Error('La copia comercial no coincide con la huella aprobada.');
 bridge=bridge.replace('/* GLD_APPROVED_COMMERCIAL_232 */ null',()=>snapshot);
 replace('await confirmedCommercialCatalog232(env));','await confirmedCommercialCatalog232(env,restoreApprovedCommercial232));');
}
let runtime=bundled.outputFiles[0].text;
if(['231','232'].includes(target)){
 const exports=/\nexport \{\s*HostingCoordinator223,\s*createWebPublisher,\s*readPublicationResponse,\s*runCloudflareCut223,\s*territoryPublicationParts,\s*validCityBook\s*\};\s*$/;
 if(!exports.test(runtime))throw Error('Exportaciones inesperadas en el publicador del Worker');
 runtime='var GLD_PUBLICADOR223=(()=>{\n'+runtime.replace(exports,'\nreturn {HostingCoordinator223,createWebPublisher,readPublicationResponse,runCloudflareCut223,territoryPublicationParts,validCityBook};\n')+'})();\n';
}
const revision=createHash('sha256').update(worker+'\n'+bridge+'\n'+runtime).digest('hex');
replace("'Cache-Control':'no-store'}});\n  }\n  if (path === \"/catalogs/public/guide\"", "'Cache-Control':'no-store','X-GLD-Worker-Revision':'"+revision+"'}});\n  }\n  if (path === \"/catalogs/public/guide\"");
await mkdir('entregas',{recursive:true});
await writeFile('entregas/worker'+target+'.mjs',worker+'\n'+bridge+'\n'+runtime);
console.log(`Worker ${target} compilado en entregas/worker${target}.mjs. Revisión ${revision}`);
