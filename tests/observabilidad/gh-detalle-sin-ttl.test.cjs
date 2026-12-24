const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {webcrypto,createHash}=require('node:crypto');
const fs=require('node:fs');
const source=fs.readFileSync('worker/worker.txt','utf8');
const start=source.indexOf('function validGhDetail232(');
const end=source.indexOf('\nGldPublicCache119.prototype.commerceMaster209=',start);
const preparation=source.indexOf('GldPublicCache119.prototype.requestCommercePreparation209=');
const preparationEnd=source.indexOf('\nconst commerceMigrationBindings209=',preparation);
assert(start>0&&end>start&&preparation>0&&preparationEnd>preparation,'La copia y su preparación deben existir en el actor real');
function setup(existingStore=null){
 const store=existingStore||new Map(),calls={build:0,select:0,insert:0,delete:0,sql:0};
 let incomplete=false,relationStamp=null;
 class GldPublicCache119{}
 const stamp='2026-12-12T04:00:00.000000000Z',hash='1'.repeat(64);
 const ctx={sourceStamp119:v=>v===stamp?stamp:'',roleActor192:async(_env,body)=>body.kind==='read-relations'?{rows:[],administration:{A1:{id:'A1'}},source267:{'anunciantes_administracion/A1':relationStamp||stamp}}:{rows:[],source267:{}},
  samePublicValueInternal:(a,b)=>JSON.stringify(a)===JSON.stringify(b),
  httpError:msg=>Error(msg),GldPublicCache119,Response,JSON,String,Date,Error,Object,Array,Number,Math,
  crypto:webcrypto,TextEncoder,TextDecoder,Uint8Array,atob,btoa,
  publicationBodyDigest232:async body=>createHash('sha256').update(body).digest('hex'),
  b642:input=>Buffer.from(input).toString('base64url'),console:{log(){}},
  requestCache121:env=>env,observeKv117:env=>env,
  roleSourceDb192:db=>({...db,getVersioned:async()=>({doc:{id:'A1'},updateTime:stamp}),relationshipAuthority192:async()=>({rows:[],administration:{A1:{id:'A1'}},source267:{'anunciantes_administracion/A1':stamp}}),prepareRelationshipAuthority192:async()=>{calls.authority=(calls.authority||0)+1;}}),requestDb119:db=>db,observeDbV41:db=>db,createDb:()=>({}),
  withPrivateCacheV46:db=>db,withAuthCacheV58:db=>db,
  withPanelCacheV48:db=>({...db,flushLoginCache:async()=>{}}),
  consumption136:()=>({}),finishObservationV42:r=>r,
  GLD_BUSINESS143:{quotaError:()=>false},errorMessage227:e=>e.message,
  advertiserDetailV2:async({advertiserId})=>{calls.build++;return {success:true,id:advertiserId,revision:calls.build,revision_titularidad:hash,revision_perfil:hash,revision_comercial:hash,revision_vinculo_nuevo:hash,propietarios:[],anunciante:{id:advertiserId},administracion:incomplete?{}:{nivel:2,id:advertiserId},sedes:[],relaciones:[]};}
 };
 vm.createContext(ctx);
 const version=source.match(/^const WORKER_VERSION = .*;$/m)?.[0];
 assert(version);
 vm.runInContext(version+'\n'+source.slice(start,end)+'\n'+source.slice(preparation,preparationEnd),ctx);
 const actor=new GldPublicCache119();
 actor.env={SERVER_SECRET:'local-test-secret',GLD_CACHE_KV:{
  get:async k=>store.get(k)??null,put:async(k,v)=>store.set(k,v)
 }};
 actor.pendingRecovery268=async()=>null;
 actor.metrics={rows_read:0,rows_written:0};
 actor.repairGuide132=async()=>{};
 actor.state={storage:{transactionSync:fn=>fn(),get:async k=>store.get(k),put:async(k,v)=>store.set(k,structuredClone(v)),delete:async k=>store.delete(k),getAlarm:async()=>store.get('alarm')??null,setAlarm:async v=>store.set('alarm',v)}};
 actor.query=(sql,...params)=>{
  calls.sql++;
  if(sql.includes('sqlite_master')&&sql.includes('commerce_master209'))return store.has('master')?[{name:'commerce_master209'}]:[];
  if(sql.includes('FROM commerce_master209'))return store.has('master')?[{value:store.get('master')}]:[];
  if(sql.includes('private_backup276')){
   const fence='fence:'+params[0];
   if(sql.startsWith('CREATE '))return [];
   if(sql.startsWith('SELECT '))return store.has(fence)?[{value:store.get(fence)}]:[];
   if(sql.startsWith('INSERT ')){store.set(fence,params[1]);return [];}
   if(sql.startsWith('DELETE ')){store.delete(fence);return [];}
   if(sql.startsWith('UPDATE ')){if(store.get('fence:'+params[1])===params[2])store.set('fence:'+params[1],params[0]);return [];}
   throw Error('SQL de respaldo no esperado: '+sql);
  }
  if(sql.startsWith('SELECT ')){calls.select++;return store.has('detail')?[{value:store.get('detail')}]:[];}
  if(sql.startsWith('INSERT ')){calls.insert++;store.set('detail',params[0]);return [];}
  if(sql.startsWith('DELETE ')){calls.delete++;store.delete('detail');return [];}
  if(sql.startsWith('CREATE '))return [];
  throw Error('SQL no esperado: '+sql);
 };
 return {actor,calls,store,incomplete:v=>{incomplete=v;},changeRelation:()=>{relationStamp='2026-12-12T04:01:00.000000000Z';}};
}
async function operation(actor,op='gh-detail-read204',status=200){const response=await actor.ghDetail204({op,aid:'A1'});assert.equal(response.status,status);return response.json();}
async function prepare(actor){const absent=await operation(actor,'gh-detail-read204',503);assert.equal(absent.code,'COMMERCE_COPY_PREPARING');await actor.runCommercePreparation209();}
test('GH no prepara en la lectura; su alarma confirma una copia y la lectura de 24h no la reconstruye',async()=>{
 const {actor,calls,store}=setup();
 const absent=await operation(actor,'gh-detail-read204',503);
 assert.equal(absent.code,'COMMERCE_COPY_PREPARING');assert.equal(calls.build,0);assert.equal(calls.insert,0);assert.equal(calls.authority,undefined);
 assert.equal(store.get('commerce-preparation209').adminDetail,true);
 await actor.runCommercePreparation209();
 const first=await operation(actor);
 const clock=Date.now;
 try{Date.now=()=>clock()+86400000;const next=await operation(actor);assert.equal(next.detail.revision,first.detail.revision);}
 finally{Date.now=clock;}
 assert.equal(calls.build,1);assert.equal(calls.insert,1);assert.equal(calls.authority,1);assert.equal(calls.select,4,'Tres aperturas y comprobación de la copia previa al preparar');
});
test('GH vuelve a abrir tras reiniciarse el actor sin reconstruir ni escribir datos',async()=>{
 const first=setup();await prepare(first.actor);
 const again=setup(first.store);const value=await operation(again.actor);
 assert.equal(value.detail.revision,1);
 assert.equal(again.calls.build,0);assert.equal(again.calls.insert,0);assert.equal(again.calls.select,1);
});
test('un cambio confirmado conserva la última copia hasta que la preparación durable la reemplaza una vez',async()=>{
 const {actor,calls}=setup();await prepare(actor);
 await operation(actor,'gh-detail-invalidate204');
 const pending=await operation(actor);
 assert.equal(pending.detail.revision,1);assert.equal(pending.detail.pendiente_actualizacion,true);
 assert.equal(calls.build,1);assert.equal(calls.insert,1);assert.equal(calls.delete,0);
 await actor.runCommercePreparation209();
 const refreshed=await operation(actor);assert.equal(refreshed.detail.revision,2);
 assert.equal(refreshed.detail.pendiente_actualizacion,false);
 assert.equal(calls.build,2);assert.equal(calls.insert,2);assert.equal(calls.delete,0);
});
test('GH no confirma una ficha incompleta ni pierde la edición válida; reintenta la preparación',async()=>{
 const h=setup();await prepare(h.actor);await operation(h.actor,'gh-detail-invalidate204');h.incomplete(true);
 await h.actor.runCommercePreparation209();
 assert.equal((await operation(h.actor)).detail.revision,1);assert.equal(h.calls.insert,1);
 assert.equal(h.store.get('commerce-preparation209').attempts,1);
 h.incomplete(false);await h.actor.runCommercePreparation209();
 assert.equal((await operation(h.actor)).detail.revision,3);assert.equal(h.calls.insert,2);
});
test('la copia de GH no usa TTL120 ni la clave KV heredada',()=>{
 assert(!source.includes('GH_ADMIN_DETAIL_TTL203'));
 assert(!source.includes('admin:advertiser:detail:v203:'));
 assert(!source.includes('admin:advertiser:detail:v204:'));
 assert(source.includes('gh_advertiser_detail204'));
 for(const op of ['gh-detail-read204','gh-detail-invalidate204','gh-detail-prepare204'])assert(source.includes("'"+op+"'"));
 assert(source.includes('await ghAdminDetailInvalidate203(directoryCache102,aid,env)'));
 assert(source.includes('this.requestTail127=new Promise'),'el actor debe serializar lecturas y escrituras');
});

test('el respaldo independiente sólo restaura la edición confirmada y rechaza una anterior tras invalidación',async()=>{
 const h=setup();await prepare(h.actor);
 const key='private:backup:v276:detail:A1',archived=h.store.get(key);
 assert(archived);assert(!archived.includes('revision_titularidad'));
 h.store.delete('detail');
 const restored=await operation(h.actor);
 assert.equal(restored.restored276,true);assert.equal(restored.detail.revision,1);assert.equal(h.calls.build,1);
 await operation(h.actor,'gh-detail-invalidate204');await h.actor.runCommercePreparation209();
 assert.equal((await operation(h.actor)).detail.revision,2);
 h.store.set(key,archived);h.store.delete('detail');
 const rejected=await operation(h.actor,'gh-detail-read204',503);assert.equal(rejected.code,'COMMERCE_COPY_PREPARING');
 assert(!h.store.has('detail'));
 await h.actor.runCommercePreparation209();assert.equal((await operation(h.actor)).detail.revision,3);
 // Una revocación/invalidez confirmada elimina el manifiesto, no restaura por antigüedad.
 // Incluso si aún no se recibió la invalidación de la proyección, una
 // revisión privada distinta impide restaurar los vínculos anteriores.
 h.changeRelation();h.store.delete('detail');
 await operation(h.actor,'gh-detail-read204',503);assert(!h.store.has('detail'));
 await operation(h.actor,'gh-detail-invalidate204');
 assert(!h.store.has('fence:detail'));
});

 test('Una baja confirmada cancela la preparación sin releer ni restaurar la ficha anterior',async()=>{
 const h=setup();await prepare(h.actor);
 await operation(h.actor,'gh-detail-invalidate204');
 h.store.set('master',JSON.stringify({success:false,error:'anunciante_no_encontrado',noticeCursor276:{token:'2026-12-12T04:00:00.000000000ZZ'}}));
 h.store.delete('detail');h.store.delete('fence:detail');
 assert.equal(await h.actor.runCommercePreparation209(),true);
 assert.equal(h.store.has('commerce-preparation209'),false);
 await operation(h.actor,'gh-detail-read204',404);
 assert.equal(h.calls.build,1);
 assert.equal(h.store.has('commerce-preparation209'),false);
 });
