import assert from 'node:assert/strict';
import {generateKeyPairSync,createHmac} from 'node:crypto';
import {source} from '../observabilidad/worker-source.mjs';
const w=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const worker=w.default,{GldPublicCache119,PrivateDaily195}=w;
import {sqliteNamespace} from './sqlite-namespace.mjs';
const rows=new Map(),values=new Map(),calls=[],allOperations=[];let revision=0;
const nativePush=calls.push.bind(calls);calls.push=(...entries)=>{allOperations.push(...entries);return nativePush(...entries);};
const {privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const env={SERVER_SECRET:'test-only',FIREBASE_PROJECT_ID:'test',FIREBASE_CLIENT_EMAIL:'test@test.invalid',FIREBASE_PRIVATE_KEY:privateKey.export({type:'pkcs8',format:'pem'}),GLD_CACHE_KV:{async get(k){return values.get(k)??null},async put(k,v){values.set(k,v)},async delete(k){values.delete(k)},async list({prefix}){return {keys:[...values.keys()].filter(k=>k.startsWith(prefix)).map(name=>({name})),list_complete:true}}}};
function seed(c,id,data){rows.set(c+'/'+id,{id,...data});}
function encode(v){if(v===null)return {nullValue:null};if(Array.isArray(v))return {arrayValue:{values:v.map(encode)}};if(typeof v==='object')return {mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,v])=>[k,encode(v)]))}};if(typeof v==='boolean')return {booleanValue:v};if(typeof v==='number')return {integerValue:String(v)};return {stringValue:String(v)};}
function decode(v){if('mapValue'in v)return Object.fromEntries(Object.entries(v.mapValue.fields).map(([k,v])=>[k,decode(v)]));if('arrayValue'in v)return v.arrayValue.values.map(decode);if('nullValue'in v)return null;return v.stringValue??v.booleanValue??Number(v.integerValue);}
function doc(c,id,data){return {updateTime:data._version||'2026-10-12T12:00:00.000000000Z',name:'projects/test/databases/(default)/documents/'+c+'/'+id,fields:Object.fromEntries(Object.entries(data).filter(([k])=>k!=='id').map(([k,v])=>[k,encode(v)]))};}
seed('anunciantes_administracion','A',{funcionalidades:'PUBLICIDAD,FARMACIAS',turnos_farma:'*',funcionalidades_config:{PUBLICIDAD:{activas_max:3,guardadas_max:6,cambios_activos_por_dia_max:5}}});
seed('anunciantes_sedes','SED',{anunciante_id:'A',ciudad_id:'D',sede_id:'SED'});
values.set('territorio:public:v1',JSON.stringify({version:1,ciudades:[{ciudad_id:'D',ciudad_visible:'DOLORES'}]}));
values.set('catalogs:publicidad:v1',JSON.stringify({categorias:[{categoria_id:'CAT'}],ubicaciones:[{ubicacion_id:'U',modulo:'GUIA'}]}));
values.set('guide:city:v1:D',JSON.stringify({anunciantes:[{id:'A',nombre:'Farmacia Test',ciudad_id:'D',sedes:[{sede_id:'SED',ciudad_id:'D',estado:'ACTIVA'}]}]}));
values.set('admin:catalogs:v2',JSON.stringify({moderacion_18:[]}));
const original=globalThis.fetch;
globalThis.fetch=async(url,options={})=>{
 const u=new URL(String(url));if(u.host==='oauth2.googleapis.com')return Response.json({access_token:'test',expires_in:3600});assert.equal(u.host,'firestore.googleapis.com');
 const body=options.body?JSON.parse(options.body):null;
 if(u.pathname.endsWith(':batchGet')){return Response.json(body.documents.map(name=>{const path=name.split('/documents/')[1],[c,id]=path.split('/'),row=rows.get(path);calls.push({op:'GET',c,id});const readTime='2026-10-12T12:00:00.'+String(++revision).padStart(9,'0')+'Z';return row?{found:doc(c,id,row),readTime}:{missing:name,readTime};}));}
 if(u.pathname.endsWith(':commit')){
  for(const w of body.writes){const name=w.delete||w.update.name;const path=name.split('/documents/')[1];const current=rows.get(path);const pre=w.currentDocument;
   if(pre?.exists===false&&current||pre?.exists===true&&!current||pre?.updateTime&&pre.updateTime!==(current?._version||'2026-10-12T12:00:00.000000000Z'))return Response.json({error:{status:'FAILED_PRECONDITION'}},{status:409});
  }
  for(const w of body.writes){const name=w.delete||w.update.name;const path=name.split('/documents/')[1];const [c,id]=path.split('/');calls.push({op:w.delete?'DELETE':'PATCH',c,id});if(w.delete){revision++;rows.delete(path);continue;}const patch=Object.fromEntries(Object.entries(w.update.fields).map(([k,v])=>[k,decode(v)]));seed(c,id,{...rows.get(path),...patch,_version:'2026-10-12T12:00:00.'+String(++revision).padStart(9,'0')+'Z'});}
  return Response.json({writeResults:body.writes.map(w=>({updateTime:rows.get((w.delete||w.update.name).split('/documents/')[1])?._version||'2026-10-12T12:00:00.'+String(revision).padStart(9,'0')+'Z'}))});
 }
 if(u.pathname.endsWith(':runQuery')){const q=body.structuredQuery,c=q.from[0].collectionId;const f=q.where.fieldFilter;calls.push({op:'query',c});return Response.json([...rows.entries()].filter(([key,row])=>key.startsWith(c+'/')&&(f.op==='ARRAY_CONTAINS'?Array.isArray(row[f.field.fieldPath])&&row[f.field.fieldPath].includes(decode(f.value)):row[f.field.fieldPath]===decode(f.value))).slice(0,q.limit).map(([key,row])=>({document:doc(c,key.split('/')[1],row)})));}
 const path=u.pathname.split('/documents/')[1], [c,id]=path.split('/').map(decodeURIComponent);const method=options.method||'GET';calls.push({op:method,c,id});
 if(method==='GET'&&!id)return Response.json({documents:[...rows.entries()].filter(([key])=>key.startsWith(c+'/')).map(([key,row])=>doc(c,key.split('/')[1],row))});
 if(method==='PATCH'){if(u.searchParams.has('currentDocument.updateTime')&&u.searchParams.get('currentDocument.updateTime')!==(rows.get(c+'/'+id)._version||'2026-10-12T12:00:00.000000000Z'))return Response.json({error:{status:'FAILED_PRECONDITION'}},{status:409});if(u.searchParams.get('currentDocument.exists')==='false'&&rows.has(c+'/'+id))return Response.json({error:{status:'ALREADY_EXISTS'}},{status:409});const patch=Object.fromEntries(Object.entries(body.fields).map(([k,v])=>[k,decode(v)]));if(patch.vinculos_ciudades&&[...u.searchParams.getAll('updateMask.fieldPaths')].some(x=>x.startsWith('vinculos_ciudades.')))patch.vinculos_ciudades={...rows.get(c+'/'+id)?.vinculos_ciudades,...patch.vinculos_ciudades};seed(c,id,{...rows.get(c+'/'+id),...patch,_version:'2026-10-12T12:00:00.'+String(++revision).padStart(9,'0')+'Z'});return Response.json(doc(c,id,rows.get(c+'/'+id)));}
 if(method==='DELETE'){rows.delete(c+'/'+id);return new Response(null,{status:200});}
 const row=rows.get(c+'/'+id);return row?Response.json(doc(c,id,row)):Response.json({error:{message:'not found'}},{status:404});
};

seed('anunciantes','A',{anunciante_id:'A',nombre:'Comercio',ciudad_ids:['D']});
const migrationIds=['B','C','D','E','F'];
for(const id of migrationIds){
 seed('anunciantes',id,{anunciante_id:id,nombre:id,ciudad_ids:['D']});
 seed('anunciantes_administracion',id,{nivel:'3',aprobado:true,funcionalidades:[]});
}
seed('publicidad_estado','B',{anunciante_id:'B',cambios_activos:0});
values.set('catalogs:publicidad:v1',JSON.stringify({categorias:[{categoria_id:'CAT',ubicacion_id:'U',nombre:'Deportes'}],ubicaciones:[{ubicacion_id:'U',modulo:'GUIA',nombre:'Guía'}]}));

const territory={ciudades:[{ciudad_id:'D',ciudad_visible:'Dolores',provincia_id:'BA',pais_id:'AR',latitud:0,longitud:0}]};
const fixed={version:169,private_generation267:1,reglas:{revision:1,reglas:{PUBLICIDAD:{activo:true,contratable:true,niveles_habilitados:[6],distribucion:{GUIA:{habilitado:true,cada_tarjetas:1,ciudades:{}}}}}},precios:{revision:1,precios:{niveles:{6:{importe:100}},funcionalidades:{publicidad_imagen:{importe:50}},adicionales:{}}},coeficientes:{revision:1,topes:{individual:100,cantidad:100,importe:100,total:100},progresivo:null},cobertura_publicidad_destinos:[]};
seed('anunciantes_administracion','A',{nivel:'3',aprobado:true,funcionalidades:[]});
seed('configuracion_plataforma','PUBLICIDAD_COMPROMISOS',{rights:[]});
for(const [key,value] of [['admin:commercial-coefficients:v173',fixed.coeficientes],['admin:functional-settings:v1',fixed.reglas],['catalogs:planes-prices:v1',fixed.precios]])
 values.set(key,JSON.stringify({...value,source_update_time:'2026-11-01T00:00:00.000000000Z'}));
const card={id:'A',nombre:'Comercio',ciudad_id:'D',aprobado:true,nivel:'3',estado_moderacion:'PUBLICADO'};
const baseKey='guide:advertiser:v2:A',cityKey='guide:city:v1:D',aid='guide-save-v132:A',shared='city-book-shared-v1';
values.set('territorio:public:v1',JSON.stringify(territory));
values.set('catalogs:commerce:v1',JSON.stringify({}));
values.set('catalogs:publicidad:v1',JSON.stringify({ubicaciones:[{ubicacion_id:'GUIA',modulo:'GUIA',nombre:'Guía',activo:true}]}));
values.set(cityKey,JSON.stringify({version:2,ciudad_id:'D',anunciantes:[card]}));
values.set(baseKey,JSON.stringify({version:2,anunciante_id:'A',ciudades:['D'],template:card,cards:[card]}));
// Seed only the already-confirmed private edition. All mutations, alarms and projections
// go through the production implementation, with real SQLite and simulated provider I/O.
let roleState,detailState,migrationState,interruptMigration=false;
const actorStates=new Map(),migrationVisits=[];
class Actor extends GldPublicCache119 {
 async fetch(req){
  const command=await req.clone().json().catch(()=>({}));
  if(command.op==='private-roles192')roleState=this.state;
  if(command.aid)actorStates.set(command.aid,this.state);
  if(command.op==='gh-detail-prepare204'){
   detailState=this.state;
   if(command.ensure&&interruptMigration&&command.aid==='B'){
    interruptMigration=false;
    return Response.json({error:'Injected interruption after prior cursor checkpoint',code:'COMMERCE_COPY_PREPARING'},{status:503});
   }
   if(command.ensure)migrationVisits.push(command.aid);
  }
  if(command.op==='commerce-migration-start209')migrationState=this.state;
  if(new URL(req.url).hostname==='private-daily.internal'&&!this.privateDaily195){
   this.privateDaily195=new PrivateDaily195(this.state,this.env);
   const q=(sql,...args)=>this.state.storage.sql.exec(sql,...args);
   if(![...q('SELECT cutoff FROM private_subscribers_daily195 WHERE published=1')].length){
    const head={corte:1,layout267:1,preparado:true,admin:{resumen:{anunciantes:1,suscriptores:0}}};
    q('INSERT INTO private_subscribers_daily195(cutoff,value,published) VALUES(?,?,1)',1,JSON.stringify(head));
    q('INSERT INTO gh_parts267(key,value) VALUES(?,?)','fixed',JSON.stringify(fixed));
    q('INSERT INTO gh_parts267(key,value) VALUES(?,?)','territory',JSON.stringify({territory_public:territory}));
    q('INSERT INTO gh_advertisers267(id,value) VALUES(?,?)','A',JSON.stringify({id:'A',nombre:'Comercio',nivel:'3',ciudad_ids:['D']}));
   }
  }
  return super.fetch(req);
 }
}
env.GLD_PUBLIC_CACHE=sqliteNamespace(env,Actor);
env.GLD_PUBLIC_CACHE_MIGRATION='source-bootstrap';
const physical={get:0,put:0,delete:0,list:0},physicalErrors={put:0};let interrupted=false;
for(const method of Object.keys(physical)){
 const original=env.GLD_CACHE_KV[method].bind(env.GLD_CACHE_KV);
 env.GLD_CACHE_KV[method]=async(...args)=>{physical[method]++;if(method==='put'&&interrupted&&args[0]===baseKey){physicalErrors.put++;throw Error('Injected failure after confirmed sale');}return original(...args);};
}
const sign=p=>{const b=Buffer.from(JSON.stringify(p)).toString('base64url');return b+'.'+createHmac('sha256',env.SERVER_SECRET).update(b).digest('base64url');};
const token=sign({sid:'ADMIN',rol:'SUPERADMIN_PRINCIPAL',persistent:true,sv:0});
const reports=[],log=console.log;
console.log=(...args)=>{for(const x of args){if(typeof x==='string'&&x.startsWith('{'))try{const report=JSON.parse(x);if(report.operations&&report.totals)reports.push(report);}catch{}}};
async function actorCall(name,host,body){
 const r=await env.GLD_PUBLIC_CACHE.get(name).fetch(new Request('https://'+host+'/',{method:'POST',body:JSON.stringify(body)}));
 const data=await r.json();assert.equal(r.status,200,JSON.stringify(data));return data;
}
const role=body=>actorCall('internal-role-directory-v192','private-roles.internal',{op:'private-roles192',...body});
const daily=body=>actorCall(shared,'private-daily.internal',{op:'private-subscribers-daily195',...body});
const call=async(path,body)=>{
 const r=await worker.fetch(new Request('https://test.invalid'+path,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)}),env);
 return {status:r.status,body:await r.json(),headers:r.headers};
};
const snapshot=()=>({calls:allOperations.length,physical:{...physical},reports:reports.length,sql:{...env.GLD_PUBLIC_CACHE.counts}});
const delta=(a,b)=>Object.fromEntries(Object.keys(a).map(k=>[k,b[k]-a[k]]));
function measured(before,after,label){
 const relevant=reports.slice(before.reports,after.reports),kv=delta(before.physical,after.physical);
 const operations=allOperations.slice(before.calls,after.calls);
 const totals=relevant.reduce((a,r)=>({read:a.read+r.totals.read_calls,write:a.write+r.totals.write_calls}),{read:0,write:0});
 const billed=Object.fromEntries(Object.keys(kv).map(k=>[k,relevant.reduce((n,r)=>n+(r.kv?.[k+'_calls']||0),0)]));
 log(JSON.stringify({label,kv,reported:billed,source:operations,totals,sql:delta(before.sql,after.sql),components:relevant.map(r=>({event:r.event,source:r.source,kv:r.kv,public_store:r.public_store,admin_store:r.admin_store126,commerce:r.commerce_store209,detail:r.gh_detail_store204}))}));
 return {operations,totals,kv,billed,relevant};
}
try{
 await role({kind:'prepare-relations'});
 await role({kind:'prepare-publication-relations267'});
 const rs=roleState.storage.sql;
 rs.exec("DELETE FROM gh_roles192_meta WHERE key=?", 'anunciantes_administracion/A');
 rs.exec("UPDATE gh_roles192_meta SET value='1' WHERE key='ready:relations192'");
 let start=allOperations.length;
 const missing=await env.GLD_PUBLIC_CACHE.get('internal-role-directory-v192').fetch(new Request('https://private-roles.internal/',{method:'POST',body:JSON.stringify({op:'private-roles192',kind:'version267',collection:'anunciantes_administracion',id:'A'})}));
 assert.equal(missing.status,503);assert.equal(allOperations.length,start);
 await role({kind:'prepare-relations'});
 assert.deepEqual(allOperations.slice(start),[{op:'GET',c:'anunciantes_administracion',id:'A'}]);
 rs.exec("DELETE FROM gh_roles192_meta WHERE key=?", 'anunciantes_sedes/SED');
 rs.exec("UPDATE gh_roles192_meta SET value='1' WHERE key='ready:anunciantes_sedes'");
 start=allOperations.length;
 await role({kind:'prepare-publication-relations267'});
 assert.deepEqual(allOperations.slice(start),[{op:'GET',c:'anunciantes_sedes',id:'SED'}]);
 start=allOperations.length;
 await role({kind:'prepare-relations'});await role({kind:'prepare-publication-relations267'});
 assert.equal(allOperations.length,start);
 log('PASS legacy private revision recovery; targeted reads only; repeated preparation without source access.');
 await role({kind:'commerce267',action:'recover',input:{}});
 await actorCall(aid,'commerce-master.internal',{op:'commerce-master-prepare209',aid:'A'});
 const preparedDetail=await actorCall(aid,'commerce-master.internal',{op:'gh-detail-prepare204',aid:'A'});
 assert.equal(preparedDetail.detail.success,true);assert.ok(preparedDetail.detail.source267['anunciantes/A']);
 assert.ok(preparedDetail.detail.source267['anunciantes_administracion/A']);assert.ok(preparedDetail.detail.source267['anunciantes_sedes/SED']);
 const ds=detailState.storage.sql;
 const incomplete=structuredClone(preparedDetail.detail);delete incomplete.source267['anunciantes_sedes/SED'];
 ds.exec('UPDATE gh_advertiser_detail204 SET value=? WHERE slot=1',JSON.stringify(incomplete));
 start=allOperations.length;
 const restored=await actorCall(aid,'commerce-master.internal',{op:'gh-detail-prepare204',aid:'A',ensure:true});
 assert.ok(restored.detail.source267['anunciantes_sedes/SED']);assert.equal(allOperations.length,start);
 log('PASS administrative copy recovery without source access for confirmed profile and seats.');
 await daily({action:'advertisers',input:{id:'A'}});
 // Warm authorization and actual guide city before measuring the sale.
 const body={anunciante_id:'A',operacion_id:'CT_INTEGRAL_267_PRUEBA',nivel:6,ciudades_ids:['D'],funcionalidades:{},formatos_publicidad:{publicidad_imagen:1},adicionales:{}};
 const quote=await call('/superadmin/sales/quote',body);
 assert.equal(quote.status,200,JSON.stringify(quote.body));assert.equal(quote.body.disponible,true,JSON.stringify(quote.body));
 Object.assign(body,{revision_precios:quote.body.revision_precios,revision_tarifaria:quote.body.revision_comercial,revision_reglas:quote.body.revision_reglas});
 const before=snapshot();interrupted=true;
 const failed=await call('/superadmin/sales/contracts/close',body);const failedAt=snapshot();
 log('SALE FAILED RESPONSE '+JSON.stringify(failed.body));assert.equal(failed.status,503,JSON.stringify(failed.body));
 const admin=rows.get('anunciantes_administracion/A'),inventory=rows.get('configuracion_plataforma/PUBLICIDAD_COMPROMISOS');
 assert.equal(admin.contratacion_actual.operacion_id,body.operacion_id);assert.equal(inventory.rights.length,1);assert.equal(inventory.rights[0].aid,'A');
 assert(await env.GLD_PUBLIC_CACHE.job(aid));
 // An ordinary retry must not run the pending journal, even when its actor
 // has restarted. The existing alarm remains the sole owner of recovery.
 const pendingAlarm=await actorStates.get('A').storage.getAlarm();
 interrupted=false;env.GLD_PUBLIC_CACHE.evict(aid);
 const blockedStart=allOperations.length;
 const blocked=await call('/superadmin/sales/contracts/close',body);
 assert.equal(blocked.status,503);assert.equal(blocked.body.previous_operation_pending,true);
 assert.equal(allOperations.length,blockedStart);
 assert.equal(await actorStates.get('A').storage.getAlarm(),pendingAlarm);
 assert.ok(await env.GLD_PUBLIC_CACHE.job(aid));
 log('PASS pending Guide journal blocks ordinary retry without source I/O or alarm changes.');
 const sale=measured(before,failedAt,'sale');
 assert.equal(sale.operations.filter(x=>x.op==='PATCH').length,2);
 assert.equal(sale.operations.filter(x=>x.op!=='PATCH').length,0);
 interrupted=false;env.GLD_PUBLIC_CACHE.evict(aid);env.GLD_PUBLIC_CACHE.evict('internal-role-directory-v192');
 const recoveryStart=snapshot();await env.GLD_PUBLIC_CACHE.runAlarms();const recoveryEnd=snapshot();
 const recovery=measured(recoveryStart,recoveryEnd,'recovery');
 assert.equal(await env.GLD_PUBLIC_CACHE.job(aid),undefined);
 assert.equal(recovery.operations.length,0,'Confirmed source must not be accessed during recovery');
 assert.equal(JSON.parse(values.get(baseKey)).cards[0].nivel,'6');
 const city=await actorCall('public-city-v119:'+cityKey,'public-cache.internal',{op:'get',key:cityKey});
 assert.equal(city.value.anunciantes.find(x=>x.id==='A').nivel,'6');
 const index=await daily({action:'advertisers',input:{id:'A'}});
 assert.equal(String(index.value.results[0].nivel),'6');assert.deepEqual(index.value.results[0].ciudad_ids,['D']);
 const ledger=await role({kind:'commerce267',action:'inventory',input:{}});
 assert.deepEqual(ledger.value.doc.rights,inventory.rights);
 const master=await actorCall(aid,'commerce-master.internal',{op:'commerce-master-read209',aid:'A'});
 assert.equal(master.response.advertiser.administracion.contratacion_actual.operacion_id,body.operacion_id);
 const repeatedStart=snapshot();const repeated=await call('/superadmin/sales/contracts/close',body);const repeatedEnd=snapshot();
 assert.equal(repeated.status,200,JSON.stringify(repeated.body));assert.equal(repeated.body.updated,false);
 const retry=measured(repeatedStart,repeatedEnd,'retry');assert.equal(retry.operations.length,0);
 for(const result of [sale,recovery,retry]){
  assert.deepEqual(result.billed,result.kv,'Indirect KV counters differ from provider calls');
  assert.equal(result.totals.read,result.operations.filter(x=>x.op==='GET'||x.op==='query').length);
  assert.equal(result.totals.write,result.operations.filter(x=>x.op==='PATCH').length);
 }
 log('PASS integrated sale, restart, recovery, inventory, Guide, territorial index and indirect consumption.');
 const migration='commerce-migration-v209';
 await actorCall(migration,'commerce-migration.internal',{op:'commerce-migration-start209'});
 await migrationState.storage.put('commerce-migration209',{ids:['A'],cursor:1,done:true,attempts:0,adminDetails232:true});
 start=allOperations.length;
 const resumed=await actorCall(migration,'commerce-migration.internal',{op:'commerce-migration-start209'});
 assert.equal(resumed.done,false);assert.equal(resumed.prepared,0);assert.equal(allOperations.length,start);
 assert.equal((await migrationState.storage.get('commerce-migration209')).recovery268,true);
 log('PASS legacy done marker invalidated; durable verification cursor initialized without Firestore access.');
 // Add five already indexed historical advertisers and run the actual alarm
 // across an interruption/restart, not merely the start command.
 await daily({action:'advertisers',input:{changes:migrationIds.map(id=>({id,row:{id,nombre:'Z'+id,nivel:'3',ciudad_ids:['D']}}))}});
 interruptMigration=true;
 const migrationStart=snapshot();
 await env.GLD_PUBLIC_CACHE.runAlarms();
 let progress=await migrationState.storage.get('commerce-migration209');
 log('MIGRATION CHECKPOINT '+JSON.stringify(progress));
 assert.equal(progress.cursor,1);assert.equal(progress.done,false);
 assert.ok(progress.last_error.includes('Injected interruption'));assert.equal(progress.ids.length,6);
 const firstCopies=structuredClone(migrationVisits);
 env.GLD_PUBLIC_CACHE.evict(migration);
 await env.GLD_PUBLIC_CACHE.runAlarms();
 progress=await migrationState.storage.get('commerce-migration209');
 log('MIGRATION FINISHED '+JSON.stringify(progress));
 assert.equal(progress.cursor,6);assert.equal(progress.done,true);
 assert.deepEqual(migrationVisits.slice(firstCopies.length),migrationIds);
 assert.equal(allOperations.slice(migrationStart.calls).filter(x=>x.op==='PATCH'||x.op==='DELETE').length,0);
 // Each new root was fetched once; a confirmed root was not fetched again.
 const rootReads=allOperations.slice(migrationStart.calls).filter(x=>x.op==='GET'&&x.c==='anunciantes'&&x.id).map(x=>x.id).sort();
 assert.deepEqual(rootReads,migrationIds);
 const doneStart=snapshot(),doneVisits=migrationVisits.length;
 env.GLD_PUBLIC_CACHE.evict(migration);
 const done=await actorCall(migration,'commerce-migration.internal',{op:'commerce-migration-start209'});
 assert.equal(done.done,true);assert.equal(done.prepared,6);assert.equal(done.total,6);
 assert.equal(await migrationState.storage.getAlarm(),null);
 await env.GLD_PUBLIC_CACHE.runAlarms();
 assert.equal(migrationVisits.length,doneVisits);assert.equal(allOperations.length,doneStart.calls);
 assert.equal(env.GLD_PUBLIC_CACHE.counts.written,doneStart.sql.written);
 // A truthy legacy flag or a duplicate identity is not a completion proof.
 const validJob=structuredClone(progress);
 await migrationState.storage.put('commerce-migration209',{...validJob,relationsReady192:'yes'});
 assert.equal((await actorCall(migration,'commerce-migration.internal',{op:'commerce-migration-start209'})).done,false);
 await migrationState.storage.put('commerce-migration209',{...validJob,ids:['A','A'],cursor:2});
 const invalidIds=await actorCall(migration,'commerce-migration.internal',{op:'commerce-migration-start209'});
 assert.equal(invalidIds.done,false);assert.equal(invalidIds.prepared,0);
 assert.equal(allOperations.length,doneStart.calls);
 await migrationState.storage.put('commerce-migration209',validJob);
 await migrationState.storage.deleteAlarm();
 log('PASS actual migration alarm, interruption, restart, six complete copies, five exact source root reads, repeated start zero source I/O and writes.');
 // A pending publication journal is also never executed by an ordinary
 // business save or a Guide save, even after actor eviction.
 const bState=actorStates.get('B'),bActor='guide-save-v132:B';
 const pendingBusiness={aid:'B',key:'RECOVERY_B',fingerprint:'test',observation:{},action:'actualizar_activos',kind:'publicidades',refs:[{collection:'publicidad_estado',id:'B',before:{id:'B'},checks:[]}],attempts:6};
 await bState.storage.put('business-intent-v143',{pending:pendingBusiness,receipts:[]});
 await bState.storage.deleteAlarm();
 env.GLD_PUBLIC_CACHE.evict(bActor);
 const pendingStart=allOperations.length;let rearmed=null;
 for(const op of ['business-save143','guide-save132']){
  const response=await env.GLD_PUBLIC_CACHE.get(bActor).fetch(new Request('https://business.internal/',{method:'POST',body:JSON.stringify({op,aid:'B',url:'https://test.invalid/commerce',headers:[],body:{}})}));
  assert.equal(response.status,503);assert.equal((await response.json()).previous_operation_pending,true);
  const alarm=await bState.storage.getAlarm();assert.ok(alarm);
  if(rearmed===null)rearmed=alarm;else assert.equal(alarm,rearmed);
 }
 assert.equal((await bState.storage.get('business-intent-v143')).pending.attempts,6);
 assert.equal(allOperations.length,pendingStart);assert.ok((await bState.storage.get('business-intent-v143')).pending);
 await env.GLD_PUBLIC_CACHE.runAlarms();
 assert.equal((await bState.storage.get('business-intent-v143')).pending,null);
 assert.equal(allOperations.slice(pendingStart).filter(x=>x.op==='PATCH'||x.op==='DELETE').length,0);
 log('PASS pending publication journal recovered by alarm only; no repeated source mutation.');
}finally{globalThis.fetch=original;console.log=log;}
