'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),crypto=require('node:crypto');
const source=fs.readFileSync(process.argv[2],'utf8');
const candidate=fs.readFileSync(process.argv[3],'utf8');
assert.equal(crypto.createHash('sha256').update(source).digest('hex'),'f14220d284e91fd57890db23a86ee2c61ec8f8ed7ff7257857c9f6b630779fa6');
function extract(n,src=source){const lines=src.split('\n');const i=lines.findIndex(l=>l.startsWith('async function '+n+'('));assert(i>=0,n);let j=i+1;while(j<lines.length&&lines[j]!=='}')j++;assert(j<lines.length,n);return lines.slice(i,j+1).join('\n')}
function make(src,n,deps){return new Function(...Object.keys(deps),src+';return '+n)(...Object.values(deps))}
function replaceOnce(src,from,to){assert.equal(src.split(from).length,2);return src.replace(from,()=>to)}
const event=extract('createEventV3'),packet=extract('gldFuncPacket166'),activity=extract('activityActionV3'),publicity=extract('publicityActiveChangeV4'),monthly=extract('publicityActiveMonthlyV101');
const op='12345678-1234-1234-1234-123456789012';
const eventLines=event.split('\n').filter(l=>l.includes('if(free&&!unlimited&&Number.isSafeInteger(policy.guardadas_max)')||l.includes("throw new Error('Alcanzaste el máximo de '+policy.guardadas_max")||l.includes('if(operation145){const prior='));
assert.equal(eventLines.length,3);
const eventCandidate=extract('createEventV3',candidate);
async function runEvent(src,operation=op,fp='fp'){
 let writes=0;const deps={freeEventProtectedV95:x=>({...x}),fieldRevisionInternal:async()=>fp,gldFuncPacket166:async()=>({}),freeEventPolicyV95:()=>({activas_max:1,guardadas_max:1}),gldFuncRules166:()=>({}),gldCupoRuntime202:x=>x,removeFreeEventLinks:()=>{},gldValidarDescripcionFree167:()=>{},freeEventValidateConfigured198:()=>{},GLD_EVENTS145:{scope:async()=>{}},validateEvent:async()=>{},quota2:async()=>({total:1,own:[{evento_id:'E1',operation_id145:op,operation_fingerprint145:'fp'}]}),httpError:(m,status)=>Object.assign(Error(m),{status})};
 const fn=make(src,'createEventV3',deps);
 try{return {result:await fn({db:{get:async()=>({}),patch:async()=>{writes++}},cache:{},advertiserId:'A1',payload:{__operation_id145:operation},max:1,level:'FREE'}),writes}}catch(e){return {error:e.message,status:e.status,writes}}
}
test('Evento Free: recuperación de alta ya confirmada con cupo completo',async()=>{
 const before=await runEvent(event),after=await runEvent(eventCandidate);
 assert.match(before.error,/máximo de 1 Eventos Free guardados/);assert.equal(before.writes,0);
 assert.equal(after.result.operation_recovered,true);assert.equal(after.result.evento_id,'E1');assert.equal(after.writes,0);
 assert.match((await runEvent(eventCandidate,'22222222-2222-2222-2222-222222222222')).error,/máximo/);
 assert.equal((await runEvent(eventCandidate,op,'otra')).status,409);
 console.log('Evento: el original rechaza la recuperación; el candidato recupera E1 sin escrituras y conserva cupos y conflicto de contenido.');
});
const activityCandidate=extract('activityActionV3',candidate);
async function runActivity(code){
 const count={admin:0,cache:0,writes:0,projections:0},row={anunciante_id:'A',actividad_id:'X',estado:'PAUSADA',activo:false,horarios_version:2};
 const db={get:async c=>c==='actividades'?row:(count.admin++,{actividades:true}),queryEqual:async()=>[row],patch:async(c,i,p)=>{count.writes++;return {...row,...p}}},cache={get:async()=>{count.cache++;return {reglas:{}}}};
 const fn=make(packet+'\n'+code,'activityActionV3',{GLD_FUNC_KEY166:'config',text61:x=>String(x??''),checkPublicationWrite:()=>{},enabled2:()=>true,bool16:Boolean,quota4:()=>2,gldFuncRules166:()=>({}),getPreparedRelationsV1:async()=>[],changedFieldsV1:(c,p)=>p,gldControlEdicion170:()=>({}),syncActivityPreparedV2:async()=>{count.projections++}});
 return {result:await fn({db,cache,advertiserId:'A',activityId:'X',action:'reanudar'}),count};
}
test('Actividades: lectura inútil en reanudación',async()=>{
 const before=await runActivity(activity),after=await runActivity(activityCandidate);
 assert.equal(before.result.success,true);assert.equal(after.result.success,true);
 assert.deepEqual(before.count,{admin:2,cache:2,writes:1,projections:1});
 assert.deepEqual(after.count,{admin:2,cache:1,writes:1,projections:1});
 console.log('Actividad: lecturas de configuración 2 → 1; escrituras y proyección iguales.');
});
const publicityCandidate=extract('publicityActiveChangeV4',candidate);
async function runPublicity(code){
 let reads=0;const p={publicidad_id:'P',estado:'ACTIVA'};
 const fn=make(packet+'\n'+monthly+'\n'+code,'publicityActiveChangeV4',{GLD_FUNC_KEY166:'config',gldFuncRules166:()=>({}),publicityContractV101:()=>({}),text:x=>String(x??''),publicationAuthority:()=>'LIBRE'});
 const result=await fn({db:{get:async()=>({}),queryEqual:async()=>[p]},cache:{get:async()=>{reads++;return {reglas:{}}}},advertiserId:'A',ids:['P'],admin:{}});
 return {reads,result};
}
test('Publicidad: una lectura sin cambios',async()=>{
 const before=await runPublicity(publicity),after=await runPublicity(publicityCandidate);
 assert.deepEqual(before.result,after.result);assert.equal(before.result.sin_cambios,true);assert.equal(before.reads,1);assert.equal(after.reads,0);
 console.log('Publicidad: lecturas de configuración 1 → 0, respuesta idéntica.');
});

const response=(body,status=200)=>Response.json(body,{status});
const badBodies=['null','[]','42','"texto"','{'];
const guardRoutes=[
 ['routeSupportConversationV74','/support/reply',{}],
 ['routeEmpleo109','/empleo',{}],
 ['routeEmpleo109','/empleo/admin',{requireAdmin:async()=>({rol:'SUPERADMIN_PRINCIPAL'}),isTopAdmin2:()=>true}],
 ['routeModeratorsV72','/superadmin/moderators',{verifyAdmin:async()=>({ok:true,rol:'SUPERADMIN_PRINCIPAL',sid:'S'})}],
 ['routeModeratorsV72','/superadmin/free-event-exceptions',{verifyAdmin:async()=>({ok:true,rol:'SUPERADMIN_PRINCIPAL',sid:'S'}),ADMIN_ADVERTISERS_KEY:'index'}]
];
async function invoke(src,name,path,deps,body){
 const url=new URL('https://example.test'+path);let writes=0;const forbidden=async()=>{writes++;throw Error('unexpected storage operation')};
 const ctx={path,url,request:new Request(url,{method:'POST',body}),env:{},db:{get:forbidden,patch:forbidden,getVersioned:forbidden,queryEqual:forbidden},cache:{get:async()=>({results:[{id:'A'}]}),put:forbidden}};
 const fn=make(extract(name,src),name,{json:response,httpError:(message,status)=>Object.assign(Error(message),{status}),...deps});
 let status;try{status=(await fn(ctx)).status}catch(e){status=e.status||500;}return {status,writes};
}
for(const [name,path,deps] of guardRoutes){
 test('JSON inválido '+path,async()=>{
  const old=await invoke(source,name,path,deps,'null');assert.equal(old.status,500);
  for(const body of badBodies)assert.deepEqual(await invoke(candidate,name,path,deps,body),{status:400,writes:0});
 });
}
test('Solicitud inválida no elude autorización de moderación',async()=>{
 for(const [path,deps] of [['/superadmin/moderators',{verifyAdmin:async()=>({ok:false,message:'sesión inválida'})}],['/superadmin/moderators',{verifyAdmin:async()=>({ok:true,rol:'ADMIN_LOCAL'})}]]){
  const result=await invoke(candidate,'routeModeratorsV72',path,deps,'null');assert.equal(result.status,(await deps.verifyAdmin()).ok?403:401);assert.equal(result.writes,0);
 }
});
