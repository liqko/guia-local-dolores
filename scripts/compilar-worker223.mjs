import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {build} from 'esbuild';
let worker=await readFile('worker/worker206.txt','utf8');
const replace=(from,to)=>{if(worker.split(from).length!==2)throw Error('Integración no unívoca: '+from.slice(0,150));worker=worker.replace(from,()=>to);};
replace("WORKER_VERSION = '222'","WORKER_VERSION = '223'");
replace("async function cityBookIdentity(request,read=fetch,now=Date.now())","async function cityBookIdentity(request,read=fetch,now=Date.now(),allowPush=false)");
replace("!['schedule','workflow_dispatch'].includes(payload.event_name)","!(allowPush?['schedule','workflow_dispatch','push']:['schedule','workflow_dispatch']).includes(payload.event_name)");
replace("const data=await request.json(),cutoff=data?.cutoff,now=cityBookBoundary(cityBookDay(Date.now()));",`const data=await request.json();
 if(env.GLD_CUT_EXECUTOR==='cloudflare'&&data.op!=='urgent')return json({success:false,message:'Corte ordinario a cargo de Cloudflare.'},409);
 return handleCityBookCut223({data,env,report});
}
async function handleCityBookCut223({data,env,report}){
 const cutoff=data?.cutoff,now=cityBookBoundary(cityBookDay(Date.now()));`);
replace("  if(this.actions138)return this.actions138.fetch(request);","  if(this.actions138)return this.actions138.fetch(request);");
replace(" async fetch(request){\n  if(this.actions138)return this.actions138.fetch(request);",` async fetch(request){
  const internalHost=new URL(request.url).hostname;
  if(internalHost==='hosting-coordinator.internal'){
   if(!this.hostingCoordinator223)this.hostingCoordinator223=new GLD_PUBLICADOR223.HostingCoordinator223(this.state.storage,{releaseVersion:async options=>GLD_PUBLICADOR223.createWebPublisher().releaseHostingVersion({...options,token:await hostingToken223(this.env)})});
   try{return Response.json(await this.hostingCoordinator223.dispatch(await request.json()));}catch(error){return Response.json({error:String(error.message||error),code:error.code},{status:503});}
  }
  if(internalHost==='private-daily.internal'){
   if(!this.privateDaily195)this.privateDaily195=new PrivateDaily195(this.state,this.env);
   return this.privateDaily195.fetch(await request.json());
  }
  if(this.actions138)return this.actions138.fetch(request);`);
replace("  const prior=this.tail;let release=()=>{};this.tail=new Promise(resolve=>{release=()=>resolve(undefined);});await prior;\n  const metrics={rows_read:0,rows_written:0},report={operations:{}};",`  let release=()=>{};
  if(!['read','read-dashboard'].includes(body.action)){const prior=this.tail;this.tail=new Promise(resolve=>{release=()=>resolve(undefined);});await prior;}
  const metrics={rows_read:0,rows_written:0},report={operations:{}};`);
replace("var app_main_v35_default = {\n  async fetch","var app_main_v35_default = {\n  async scheduled(controller,env){return scheduledCut223(controller,env);},\n  async fetch");
replace("if(path==='/internal/city-books')return await traced(await routeCityBookCut({request,env,report}));","if(path==='/internal/hosting-coordination')return await traced(await hostingExternal223(request,env));\n      if(path==='/internal/city-books')return await traced(await routeCityBookCut({request,env,report}));");
const bundled=await build({entryPoints:['scripts/publicacion-worker-runtime.mjs'],bundle:true,write:false,format:'iife',globalName:'GLD_PUBLICADOR223',platform:'browser',target:'es2022'});
await mkdir('entregas',{recursive:true});
await writeFile('entregas/worker223.mjs',worker+'\n'+await readFile('scripts/publicacion-worker-bridge.txt','utf8')+'\n'+bundled.outputFiles[0].text);
console.log('Worker 223 compilado: GH222 + núcleo único + coordinación y scheduled desactivado por defecto.');
