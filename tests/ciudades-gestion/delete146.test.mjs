// P4-0007 (definición 28/11): eliminación territorial integral sobre el Worker único vigente.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import {DatabaseSync} from 'node:sqlite';
const w=fs.readFileSync(new URL('../../worker/worker.txt',import.meta.url),'utf8');
const src=w.slice(w.indexOf('const CITY_PURGE146='),w.indexOf('async function rebuildTerritoryRaw138('));
const J=v=>JSON.parse(JSON.stringify(v));
const CITY='C-X',OTHER='C-Y';
function seed(){return {
 ciudades:[{ciudad_id:CITY,ciudad_visible:'Ciudad X',activa:false}],
 eventos:[{evento_id:'E1',ciudad_id:CITY},{evento_id:'E2',ciudad_id:CITY},{evento_id:'E3',ciudad_id:OTHER,programacion_version:2,programacion:[{ciudad_id:CITY,fecha:'2026-12-01'},{ciudad_id:OTHER,fecha:'2026-12-02'}]},{evento_id:'E4',ciudad_id:OTHER}],
 evento_programacion:[{evento_programacion_id:'P1',evento_id:'E1',ciudad_id:CITY},{evento_programacion_id:'P2',evento_id:'E1',ciudad_id:''},{evento_programacion_id:'P3',evento_id:'E2',ciudad_id:CITY},{evento_programacion_id:'P4',evento_id:'E2',ciudad_id:OTHER},{evento_programacion_id:'P5',evento_id:'E4',ciudad_id:OTHER}],
 actividades:[{actividad_id:'A1',ciudad_id:CITY,horarios_version:2,horarios:[{ciudad_id:CITY}]},{actividad_id:'A2',ciudad_id:CITY}],
 actividad_horarios:[{actividad_horario_id:'H1',actividad_id:'A2',ciudad_id:CITY},{actividad_horario_id:'H2',actividad_id:'A2',ciudad_id:OTHER}],
 promos:[{promo_id:'PR1',ciudad_id:CITY},{promo_id:'PR2',ciudad_id:OTHER}],
 publicidades:[{publicidad_id:'PU1',ciudad_id:CITY,anunciante_id:'ANU-1'},{publicidad_id:'PU2',ciudad_id:OTHER,anunciante_id:'ANU-3',relaciones_version:2,segmentacion:[{ciudad_id:CITY},{ciudad_id:OTHER}],media:[]}],
 publicidad_segmentacion:[{segmentacion_id:'S1',publicidad_id:'PU1',ciudad_id:CITY}],
 publicidad_media:[{media_id:'M1',publicidad_id:'PU1'}],
 publicidad_estado:[{anunciante_id:'ANU-1',activas:['PU1'],guardadas:['PU1']}],
 farmacias_ciclos:[{ciclo_id:'F1',ciudad_id:CITY}],
 farmacias_ciclo_sedes:[{id:'F1__SD-X',ciclo_id:'F1',sede_id:'SD-X',ciudad_id:CITY}],
 efemerides_bis:[{efemeride_id:'EF1',tipo:'LOCAL',ciudad_id:CITY}],
 empleos:[{empleo_id:'J1',ciudad_id:CITY,ciudad_ids:[CITY,OTHER]},{empleo_id:'J2',ciudad_id:CITY,ciudad_ids:[CITY]}],
 lugares:[{lugar_id:'L1',ciudad_id:CITY}],
 anunciantes_sedes:[{sede_id:'SD-X',anunciante_id:'ANU-1',ciudad_id:CITY},{sede_id:'SD-Y',anunciante_id:'ANU-1',ciudad_id:OTHER},{sede_id:'SD-X2',anunciante_id:'ANU-2',ciudad_id:CITY}],
 anunciantes:[{anunciante_id:'ANU-1',ciudad_id:CITY},{anunciante_id:'ANU-2',ciudad_id:CITY},{anunciante_id:'ANU-3',ciudad_id:OTHER,ciudad_ids:[OTHER,CITY]}],
 suscriptores:[{suscriptor_id:'U1',ciudad_predeterminada_id:CITY},{suscriptor_id:'U2',ciudad_origen_id:CITY}],
 solicitudes_soporte:[{solicitud_id:'SS1',ciudad_id:CITY}],solicitudes_anunciante:[{solicitud_id:'SA1',ciudad_id:CITY}]
};}
const IDF={ciudades:'ciudad_id',eventos:'evento_id',evento_programacion:'evento_programacion_id',actividades:'actividad_id',actividad_horarios:'actividad_horario_id',promos:'promo_id',publicidades:'publicidad_id',publicidad_segmentacion:'segmentacion_id',publicidad_media:'media_id',publicidad_estado:'anunciante_id',farmacias_ciclos:'ciclo_id',farmacias_ciclo_sedes:'id',efemerides_bis:'efemeride_id',empleos:'empleo_id',lugares:'lugar_id',anunciantes_sedes:'sede_id',anunciantes:'anunciante_id',suscriptores:'suscriptor_id',solicitudes_soporte:'solicitud_id',solicitudes_anunciante:'solicitud_id'};
function setup({rol='SUPERADMIN_PRINCIPAL',data=seed(),rebuildOk=true,failOnce=null,onSync=null,loseAck=[]}={}){
 // Firestore confirma la escritura pero la respuesta se pierde (una vez por documento): la marca «aplicado» no llega a registrarse.
 const lost=new Set(loseAck),ack=key=>{if(lost.delete(key))throw Error('respuesta perdida tras confirmar '+key);};
 const tick=()=>new Promise(r=>setImmediate(r));
 const store=new Map(Object.entries(data).map(([c,rows])=>[c,new Map(rows.map(r=>[r[IDF[c]],J(r)]))]));
 const col=c=>{if(!store.has(c))store.set(c,new Map());return store.get(c);};
 const log={writes:[],deletes:[],reads:0,synced:[],rebuilds:0,invalid:[]};
 const kv=new Map([
  ['territorio:admin:v1',{ciudades:[{ciudad_id:CITY}]}],
  ['events:city:v2:'+CITY,{events:[{evento_id:'E1'},{evento_id:'E2'},{evento_id:'E3'}]}],
  ['activities:city:v2:'+CITY,{actividades:[{actividad_id:'A1'}]}],
  ['publicity:city:v2:'+CITY,{publicidades:[{publicidad_id:'PU2'}]}],
  ['guide:city:v1:'+CITY,{anunciantes:[{anunciante_id:'ANU-1'},{anunciante_id:'ANU-3'}]}],
  ['promos:city:v1:'+CITY,{promos:[{promo_id:'PR1'}]}]
 ]);
 const drop=(key,field,idf,id)=>{const p=kv.get(key);if(p)kv.set(key,{...p,[field]:p[field].filter(r=>r[idf]!==id)});};
 let failed=false;
 const sync=(name,fn=()=>{})=>async a=>{if(failOnce&&!failed&&failOnce(name,a)){failed=true;throw Error('corte simulado');}if(onSync)onSync(name,a,col);log.synced.push([name,J(a.next===undefined?null:a.next)?.[Object.keys(a).find(k=>k.endsWith('Id'))]??a.advertiserId??a.cycleId??a.efemerideId??a.publicityId??a.activityId??(a.current?.evento_id||a.next?.evento_id||a.current?.promo_id||a.current?.empleo_id)]);fn(a);};
 const ctx={json:(body,status=200)=>({status,ok:status<400,body:J(body)}),text3:v=>String(v??'').trim(),packet:v=>({ciudades:v?.ciudades||[]}),active:r=>r.activa!==false,ADMIN_KEY:'territorio:admin:v1',C:{ciudades:'ciudades'},
  guideCityKey2:c=>'guide:city:v1:'+c,promoCityKey:c=>'promos:city:v1:'+c,eventsCityKey:c=>'events:city:v2:'+c,activityCityKeyV2:c=>'activities:city:v2:'+c,publicityCityKey:c=>'publicity:city:v1:'+c,publicityCityKeyV2:c=>'publicity:city:v2:'+c,efemCityKey:c=>'efemerides:city:v1:'+c,efemCityKeyV2:c=>'efemerides:city:v2:'+c,farmCityKey:c=>'farmacias:city:v1:'+c,farmCityKeyV2:c=>'farmacias:city:v2:'+c,
  authOr401:async()=>({ok:true,rol,email:'admin@test'}),GLD_ACTIONS138:{readJson:async r=>J(r.body||{})},Response:class{},URL,crypto:globalThis.crypto,TextEncoder,
  Request:class{constructor(u,o){this.url=u;this.method=o.method;}},
  rebuildTerritory:async({request})=>{log.rebuilds++;assert.match(request.url,/\/superadmin\/territory\/rebuild-cache$/);return {ok:rebuildOk};},
  syncEventV2:sync('event',a=>{const id=a.next?.evento_id||a.current?.evento_id;if(!a.next||!(a.programacion||[]).some(p=>(p.ciudad_id||a.next.ciudad_id)===CITY))drop('events:city:v2:'+CITY,'events','evento_id',id);}),
  syncActivityPreparedV2:sync('activity',a=>drop('activities:city:v2:'+CITY,'actividades','actividad_id',a.activityId)),
  syncPublicityPreparedV2:sync('publicity',a=>drop('publicity:city:v2:'+CITY,'publicidades','publicidad_id',a.publicityId)),
  syncPromo:sync('promo'),syncEfemeridePreparedV2:sync('efem'),syncEmpleo109:sync('job'),syncFarmCyclePreparedV2:sync('farm'),
  syncGuideAdvertiserV2:sync('guide',a=>drop('guide:city:v1:'+CITY,'anunciantes','anunciante_id',a.advertiserId)),
  syncAdvertiserIndexV2:sync('index'),syncSubscriberDirectory195:async(env,prev,next)=>{log.synced.push(['subscriber',next.suscriptor_id]);},
  invalidateGhDetailsFromWrites210:async(env,entries)=>{for(const e of entries)log.invalid.push(e.collection+'/'+e.id);},
  publicityStateV101:async(db,aid)=>({state:J(col('publicidad_estado').get(aid)||{activas:[],guardadas:[]}),options:{}}),
  publicityCommitV101:async(db,cache,aid,state,options,changes)=>{await db.commitPatches([{collection:'publicidad_estado',id:aid,patch:state},...changes]);}};
 Object.assign(ctx,{PUBLICATION_AUTHORITY_WRITE:Symbol('publication'),CITY_PURGE_WRITE146:Symbol('purge'),publicationAuthority:r=>r?.administracion_publicacion?.estado||'LIBRE'});
 vm.createContext(ctx);vm.runInContext(src,ctx);
 // Firestore simulado con latencia: sin exclusión mutua, dos ejecuciones se intercalan y lo delatan.
 const db={
  get:async(c,id)=>{await tick();log.reads++;const d=col(c).get(id);return d?J(d):null;},
  getVersioned:async(c,id)=>{await tick();log.reads++;const d=col(c).get(id);return {doc:d?J(d):null,updateTime:d?'t1':undefined};},
  queryEqual:async(c,f,v,n)=>{await tick();log.reads++;return J([...col(c).values()].filter(r=>r[f]===v).slice(0,n));},
  delete:async(c,id)=>{await tick();log.deletes.push(c+'/'+id);log.writes.push('delete '+c+'/'+id);col(c).delete(id);ack(c+'/'+id);},
  patch:async(c,id,p,o={})=>{await tick();if(o.mustExist&&!col(c).has(id))throw Object.assign(Error('missing'),{status:409});log.writes.push('patch '+c+'/'+id);const next={...(col(c).get(id)||{}),...J(p)};col(c).set(id,next);ack(c+'/'+id);return J(next);},
  commitPatches:async entries=>{await tick();for(const e of entries){if(e.remove){log.deletes.push(e.collection+'/'+e.id);log.writes.push('delete '+e.collection+'/'+e.id);col(e.collection).delete(e.id);}else{log.writes.push('patch '+e.collection+'/'+e.id);col(e.collection).set(e.id,{...(col(e.collection).get(e.id)||{}),...J(e.patch)});}}for(const e of entries)ack(e.collection+'/'+e.id);return [];}
 };
 const cache={get:async k=>{await tick();return kv.has(k)?J(kv.get(k)):null;},put:async(k,v)=>{kv.set(k,J(v));},del:async k=>{kv.delete(k);}};
 // Coordinador territorial real del Worker (GLD_ACTIONS138.Coordinator) sobre SQLite real; sólo se simulan Firestore y KV.
 const conc={active:0,max:0};
 const sql=new DatabaseSync(':memory:'),alarms=[];
 const state={storage:{sql:{exec(q,...a){const st=sql.prepare(q);if(/^\s*SELECT/i.test(q)){const rows=st.all(...a).map(r=>({...r}));return Object.assign(rows,{rowsRead:rows.length,rowsWritten:0});}st.run(...a);return Object.assign([],{rowsRead:0,rowsWritten:1});}},
  setAlarm:async t=>{alarms.push(t);},deleteAlarm:async()=>{alarms.push('cancel');},put:async()=>{},get:async()=>null}};
 const G=coordinatorModule({cityDelete146Core:async args=>{conc.active++;conc.max=Math.max(conc.max,conc.active);try{return await ctx.cityDelete146Core(args);}finally{conc.active--;}},
  cityDelete146Recover:a=>ctx.cityDelete146Recover(a),createDb:()=>db,createCache:()=>cache});
 const adapter={identify:G.identify,authorize:a=>a?.ok===true&&['SUPERADMIN_PRINCIPAL','SUPERADMIN'].includes(a.rol),
  bootstrap:async()=>({admin:{ciudades:[{ciudad_id:CITY}]},public:{ciudades:[]}}),
  prepare:async c=>{assert.equal(c.path,'/superadmin/territory/rebuild-cache');log.rebuilds++;return {status:rebuildOk?200:503,result:{success:rebuildOk},writes:[],updates:[]};}};
 const coord=new G.Coordinator(state,{},adapter);
 const command=body=>({path:'/superadmin/cities/'+CITY+'/eliminacion',method:'POST',body,auth:{ok:true,rol,email:'admin@test',sid:'S1'},key:'',fingerprint:''});
 const call=async body=>{const r=await coord.fetch(null,{command:command(body)});const o=await r.json();return {status:o.status,body:o.result};};
 const direct=body=>{coord.metrics={rows_read:0,rows_written:0};return coord.cityDelete146(command(body),CITY,{env:{},report:{operations:{}}}).then(o=>({status:o.status,body:o.result}));};
 const stored=k=>{coord.metrics??={rows_read:0,rows_written:0};return coord.cityStore146().get(k);};
 const ids=c=>[...col(c).keys()].sort();
 return {log,kv,store,col,ids,call,direct,coord,conc,alarms,job:()=>stored('job:'+CITY),plan:()=>stored('plan:'+CITY),putPlan:v=>coord.cityStore146().put('plan:'+CITY,v),setRebuild:v=>{rebuildOk=v;}};
}
function coordinatorModule(stubs){
 const start=w.indexOf('var GLD_ACTIONS138 = (() => {'),end=w.indexOf('})();',w.indexOf(' return {readJson,authenticate,changed,equal,actorName,Coordinator,route',start))+5;
 const body=w.slice(start,end).replace(' return {readJson,authenticate,',' return {identify,readJson,authenticate,');
 const G={WORKER_VERSION:'test',errorCode227:e=>e?.code,errorStatus227:e=>e?.status,errorMessage227:e=>e?.message,requestCache121:e=>e,observeKv117:e=>e,observeDbV41:d=>d,coordinatedCities119:e=>e,requestDb119:d=>d,roleSourceDb192:d=>d,withPanelCacheV48:d=>d,withPrivateCacheV46:d=>d,...stubs};
 return Function('G','with(G){'+body+'\nreturn GLD_ACTIONS138;}')(new Proxy(G,{has:(t,k)=>k in t,get:(t,k)=>t[k]}));
}
const EXEC=plan=>({modo:'ejecutar',plan_id:plan,confirmacion:'Ciudad X'});
async function runAll(x,plan,max=60){let r;for(let i=0;i<max;i++){r=await x.call(EXEC(plan));if(r.body.eliminada||r.status!==200)return r;}return r;}
test('tres instancias: rol principal, ciudad suspendida, inventario vigente y nombre exacto; sin escrituras al rechazar',async()=>{
 let x=setup({rol:'SUPERADMIN'});assert.equal((await x.call({modo:'simular'})).status,403);
 const act=seed();act.ciudades[0].activa=true;x=setup({data:act});
 assert.equal((await x.call({modo:'simular'})).body.code,'CITY_MUST_BE_SUSPENDED');assert.equal((await x.call({modo:'ejecutar'})).body.code,'CITY_MUST_BE_SUSPENDED');
 x=setup();assert.equal((await x.call(EXEC('nada'))).body.code,'CITY_PLAN_REQUIRED');
 const sim=await x.call({modo:'simular'});assert.equal(sim.status,200);assert.equal(sim.body.consumo.firestore_escrituras,0);
 assert.equal(sim.body.inventario['eventos.ciudad_id'],2);assert.equal(sim.body.inventario['publicados:events'],3);assert.equal(sim.body.inventario['anunciantes_sedes.ciudad_id'],2);
 assert.equal(sim.body.conservados['solicitudes_soporte.ciudad_id'],1);assert.equal(sim.body.confirmacion_requerida,'Ciudad X');
 assert.equal((await x.call({...EXEC(sim.body.plan_id),confirmacion:'ciudad x'})).body.code,'CITY_CONFIRMATION_MISMATCH');
 x.putPlan({...x.plan(),creado:Date.now()-864e5-1});
 assert.equal((await x.call(EXEC(sim.body.plan_id))).body.code,'CITY_PLAN_REQUIRED','plan vencido');
 assert.deepEqual(x.log.writes,[],'ningún rechazo escribe en Firestore');assert.equal(x.job(),null);
});
function emptyCity(options={}){
 const x=setup({data:{ciudades:seed().ciudades},...options});
 for(const key of x.kv.keys())if(!key.startsWith('territorio:'))x.kv.delete(key);
 return x;
}
test('252: no hay cascadas ni cambios de historial, proyecciones o cuentas con dependencias',async()=>{
 const x=setup(),before=structuredClone(x.store),pub=structuredClone(x.kv);
 const sim=await x.call({modo:'simular'});
 const result=await x.call(EXEC(sim.body.plan_id));
 assert.equal(result.status,409);assert.equal(result.body.code,'CITY_DEPENDENCIES');
 assert.deepEqual(new Map([...x.store].filter(([k,v])=>v.size||before.has(k))),before);assert.deepEqual(x.kv,pub);
 assert.deepEqual(x.log.writes,[]);assert.deepEqual(x.log.synced,[]);
});
test('recuperación de proyección territorial sin repetir la baja',async()=>{
 const y=emptyCity({rebuildOk:false});const s2=await y.call({modo:'simular'});const fail=await runAll(y,s2.body.plan_id);assert.equal(fail.status,503);
 assert.equal(y.col('ciudades').get(CITY).eliminada,true);assert.ok(y.job(),'falló el catálogo: se conserva el avance');
 const writes=y.log.writes.length;y.setRebuild(true);const ok=await y.call(EXEC(s2.body.plan_id));
 assert.equal(ok.body.eliminada,true);assert.equal(y.log.writes.length,writes,'completar el catálogo no reescribe datos');assert.equal(y.job(),null);
});
test('respuesta perdida después de escribir el cerco y reintento sin borrar vinculaciones',async()=>{
 const x=emptyCity({loseAck:['ciudades/'+CITY]}),sim=await x.call({modo:'simular'});
 const plan=EXEC(sim.body.plan_id);assert.equal((await x.call(plan)).status,503);
 assert.equal((await x.call(plan)).body.eliminada,true);
 assert.deepEqual(x.log.deletes,[]);
});
test('una alarma después de un corte no puede eliminar datos',async()=>{
 const x=emptyCity({loseAck:['ciudades/'+CITY]}),sim=await x.call({modo:'simular'});
 await x.call(EXEC(sim.body.plan_id));const writes=x.log.writes.length;
 await x.coord.alarm();assert.equal(x.log.writes.length,writes);assert.deepEqual(x.log.deletes,[]);
});
test('concurrencia de bajas serializada, sin duplicar escrituras',async()=>{
 const x=emptyCity(),sim=await x.call({modo:'simular'});
 const result=await Promise.all([1,2].map(()=>x.call(EXEC(sim.body.plan_id))));
 assert.equal(x.conc.max,1);assert.ok(result.every(r=>r.body.eliminada));
 assert.equal(x.log.writes.length,2);assert.deepEqual(x.log.deletes,[]);
});
test('una dependencia publicada impide la baja aun sin registros directos',async()=>{
 const x=emptyCity();x.kv.set('events:city:v2:'+CITY,{events:[{evento_id:'E1'}]});
 const sim=await x.call({modo:'simular'});
 assert.equal((await x.call(EXEC(sim.body.plan_id))).status,409);assert.deepEqual(x.log.writes,[]);
});
// Cerco real de createDb y del mismo coordinador territorial, sin lecturas de documentos de ciudad.
function firestoreDb(t){
 const start=w.indexOf('function httpError(message, status) {'),end=w.indexOf('\n}\n',w.indexOf('function createDb(env) {'))+3;
 const pubStart=w.indexOf('const PUBLICATION_COLLECTIONS = new Set(');
 assert.ok(start>0&&pubStart>start&&end>pubStart);
 const docs=new Map(),txs=new Map(),log={commits:[],batchGets:0,rollbacks:0,begins:0};let version=1,hook=null,lost=false,rollbackFail=false;
 const P='https://firestore.googleapis.com/v1/projects/p/databases/(default)/documents';
 const name=(c,id)=>'projects/p/databases/(default)/documents/'+c+'/'+id;
 const put=(n,fields)=>{docs.set(n,{name:n,fields:J(fields),updateTime:'v'+(++version)});};
 const resp=(status,body)=>new Response(body==null?'':JSON.stringify(body),{status});
 const fetch=async(url,o={})=>{
  await new Promise(r=>setImmediate(r));const b=o.body?JSON.parse(o.body):{};
  if(url===P+':beginTransaction'){const tx='tx'+log.begins++;txs.set(tx,new Map());return resp(200,{transaction:tx});}
  if(url===P+':rollback'){log.rollbacks++;if(rollbackFail)return resp(503,{});txs.delete(b.transaction);return resp(200,{});}
  if(url===P+':batchGet'){log.batchGets++;return resp(200,b.documents.map(n=>{const d=docs.get(n);if(b.transaction)txs.get(b.transaction).set(n,d?.updateTime||null);return d?{found:J(d)}:{missing:n,readTime:'r'};}));}
  if(url===P+':commit'){
   if(hook){const h=hook;hook=null;await h();}
   if(b.transaction){if(!txs.has(b.transaction))return resp(409,{error:{status:'ABORTED'}});txs.delete(b.transaction);}
   for(const wr of b.writes){const n=wr.update?.name||wr.delete,cur=docs.get(n),pre=wr.currentDocument;
    if(pre?.exists===false&&cur||pre?.exists===true&&!cur||pre?.updateTime&&cur?.updateTime!==pre.updateTime)return resp(400,{error:{status:'FAILED_PRECONDITION'}});}
   for(const wr of b.writes){if(wr.delete)docs.delete(wr.delete);else{const n=wr.update.name,fields={...(docs.get(n)?.fields||{})};for(const f of wr.updateMask.fieldPaths)if(wr.update.fields[f])fields[f]=wr.update.fields[f];else delete fields[f];put(n,fields);}}
   log.commits.push(b);if(lost){lost=false;throw Error('respuesta perdida');}return resp(200,{writeResults:b.writes.map(()=>({updateTime:'v'+version})),commitTime:'v'+version});
  }
  const path=decodeURIComponent(url.slice(P.length+1).split('?')[0]),n='projects/p/databases/(default)/documents/'+path;
  if((o.method||'GET')==='GET'){const d=docs.get(n);return d?resp(200,d):resp(404,{});}
  if(o.method==='PATCH'){const qs=new URL(url).searchParams,fields={...(docs.get(n)?.fields||{})};for(const f of qs.getAll('updateMask.fieldPaths'))fields[f]=b.fields[f];put(n,fields);return resp(200,docs.get(n));}
  throw Error('fetch no simulado '+url);
 };
 const error=(message,status)=>Object.assign(Error(message),{status});
 const actions=coordinatorModule({fetch,base:()=>P,token:async()=>'t',text:String,httpError:error,errorStatus227:e=>e.status,errorMessage227:e=>e.message,errorCode227:e=>e.code,sourceStamp119:s=>typeof s==='string'&&s.endsWith('Z')?s:''});
 const G={sourceStamp119:s=>s||'',fetch,token:async()=>'t',RECOVERABLE119:new Set(),noteSource119:()=>{},invalidateGhDetailsFromWrites210:async()=>{},tokenCache:{},GLD_ACTIONS138:actions};
 const mod=Function('G','with(G){'+w.slice(start,end).replace('async function token(env) {','async function tokenReal(env) {')+'\nreturn {createDb,toFs};}')(new Proxy(G,{has:(t,k)=>k in t,get:(t,k)=>t[k]}));
 const report={operations:{}};
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 const state={storage:{sql:{exec(q,...a){const st=sql.prepare(q);if(st.columns().length){const rows=st.all(...a);return Object.assign(rows,{rowsRead:rows.length,rowsWritten:0});}const result=st.run(...a);return Object.assign([],{rowsRead:0,rowsWritten:result.changes});}},async put(){},async setAlarm(){},async deleteAlarm(){}}};
 const env={FIREBASE_PROJECT_ID:'p',__gldRequestReport119:report};
 let coord=new actions.Coordinator(state,env);
 env.GLD_PUBLIC_CACHE={idFromName:n=>n,get:n=>{assert.equal(n,actions.actorName);return {fetch:r=>coord.fetch(r)};}};
 const db=mod.createDb(env),stamp='2026-12-12T04:00:00.000000000Z';
 const seedDoc=(c,id,v)=>{
  put(name(c,id),Object.fromEntries(Object.entries(v).map(([k,x])=>[k,mod.toFs(x)])));
  if(c==='ciudades'){
   const snapshot=coord.readSnapshot267(),admin=snapshot.packets?.admin||{ciudades:[],catalog_complete267:['ciudades'],catalog_source_versions267:{}};
   admin.ciudades=admin.ciudades.filter(row=>row.ciudad_id!==id);if(!v.eliminada)admin.ciudades.push(v);
   admin.catalog_source_versions267['ciudades/'+id]=stamp;
   coord.persist({...snapshot,packets:{admin,public:{ciudades:[]}}});
  }
 };
 const has=(c,id)=>docs.has(name(c,id));
 const fence=()=>coord.serialized(async()=>{await coord.recoverFence267();seedDoc('ciudades',CITY,{ciudad_id:CITY,activa:false,eliminacion_en_curso:true});});
 return {db,log,report,seedDoc,has,fence,mod,onCommit:h=>{hook=h;},loseAck(){lost=true;},failRollback(v){rollbackFail=v;},restart(){coord=new actions.Coordinator(state,env);},pending(){return coord.cityStore146().get('@fence267');}};
}
test('cerco coordinado: ninguna escritura nueva en la ciudad entre la verificación final y la lápida',async t=>{
 const f=firestoreDb(t);f.seedDoc('ciudades',CITY,{ciudad_id:CITY,activa:false});f.seedDoc('ciudades',OTHER,{ciudad_id:OTHER,activa:true});
 f.seedDoc('suscriptores','U1',{suscriptor_id:'U1',nombre:'Ana'});
 await f.db.commitPatches([{collection:'promos',id:'PR1',patch:{promo_id:'PR1',ciudad_id:CITY},options:{mustNotExist:true}}]);
 assert.ok(f.has('promos','PR1'));assert.equal(f.log.commits.at(-1).transaction,'tx0','la escritura territorial se confirma dentro de la transacción');
 // La eliminación no puede intercalarse entre autorización y commit:
 // la escritura en vuelo termina primero, y la comprobación de dependencias
 // del mismo coordinador podrá observarla antes de la lápida.
 let closing;f.onCommit(()=>{closing=f.fence();});
 await f.db.commitPatches([{collection:'promos',id:'PR9',patch:{promo_id:'PR9',ciudad_id:CITY},options:{mustNotExist:true}}]);
 await closing;assert.equal(f.has('promos','PR9'),true);
 assert.equal(f.log.batchGets,0,'la exclusión no consulta documentos de ciudad');
 // Ya cercada: se rechaza antes del commit, también por PATCH y por listas de ciudades.
 const commits=f.log.commits.length;
 await f.db.getVersioned('suscriptores','U1');
 for(const write of [()=>f.db.commitPatches([{collection:'eventos',id:'E9',patch:{evento_id:'E9',ciudad_id:OTHER,programacion_version:2,programacion:[{ciudad_id:CITY}]},options:{mustNotExist:true}}]),
  ()=>f.db.patch('suscriptores','U1',{ciudad_predeterminada_id:CITY}),()=>f.db.patch('empleos','J9',{empleo_id:'J9',ciudad_ids:[OTHER,CITY]},{mustNotExist:true})])
  await assert.rejects(write(),e=>e.status===409&&e.code==='CITY_DELETION_IN_PROGRESS');
 assert.equal(f.log.commits.length,commits);assert.equal(f.has('eventos','E9'),false);assert.equal(f.has('empleos','J9'),false);
 assert.equal(f.log.rollbacks,0,'el rechazo territorial no abre una transacción');
 // Otras ciudades y escrituras sin ciudad no se afectan.
 const u=await f.db.patch('suscriptores','U1',{ciudad_predeterminada_id:OTHER});assert.equal(u.nombre,'Ana');assert.equal(u.ciudad_predeterminada_id,OTHER);
 await f.db.commitPatches([{collection:'promos',id:'PR2',patch:{promo_id:'PR2',ciudad_id:OTHER},options:{mustNotExist:true}}]);assert.ok(f.has('promos','PR2'));
 const gets=f.log.batchGets;await f.db.patch('suscriptores','U1',{nombre:'Ana B'});assert.equal(f.log.batchGets,gets,'sin ciudad no agrega lecturas');
 // La propia eliminación sí escribe (sus escrituras nunca agregan la ciudad cercada).
 await f.db.commitPatches([{collection:'anunciantes',id:'ANU-2',patch:{anunciante_id:'ANU-2',ciudad_id:'',ciudad_eliminada_id:CITY},options:{}}]);assert.ok(f.has('anunciantes','ANU-2'));
 // Retirada: no puede volver a asignarse como ciudad principal; una lista antigua que aún la nombra sigue editable.
 f.seedDoc('ciudades',CITY,{ciudad_id:CITY,activa:false,eliminada:true,eliminacion_en_curso:true});
 await f.db.getVersioned('suscriptores','U1');
 await assert.rejects(f.db.patch('suscriptores','U1',{ciudad_origen_id:CITY}),e=>e.status===409);
 await f.db.commitPatches([{collection:'empleos',id:'J1',patch:{empleo_id:'J1',ciudad_id:OTHER,ciudad_ids:[OTHER,CITY]},options:{mustNotExist:true}}]);assert.ok(f.has('empleos','J1'));
});
test('ruta, lápida y catálogos',()=>{
 assert.match(w,/if\(purge&&method==='POST'\)return \{kind:'city-delete',id:decodeURIComponent\(purge\[1\]\)\};/,'la ruta la atiende el coordinador territorial');
 assert.match(w,/if\(purge146\?\.kind==='city-delete'\)return this\.cityDelete146\(command,purge146\.id,res\);/);
 assert.ok(!/deleteCity146\(|lease_hasta|territorio:baja146/.test(w),'sin bloqueo ni avance en KV');
 assert.match(w,/if\(refs.length\)committed119=await GLD_ACTIONS138\.commitSource267\(env,refs,writes\);/);assert.ok(!w.includes('async function cityFence146('));
 const saveCity=w.slice(w.indexOf('async function saveCity('),w.indexOf('async function rebuildTerritory('));
 assert.match(saveCity,/const prior146 = await db\.get\(C\.ciudades, id4\);[\s\S]*?if \(prior146\?\.eliminada === true\) return json\(\{ success: false, code: "CITY_ID_RETIRED"/);
 assert.match(saveCity,/prior146\?\.eliminacion_en_curso === true\) return json\(\{ success: false, code: "CITY_DELETION_IN_PROGRESS"/);
 const read=saveCity.indexOf('const prior146 = await db.get(C.ciudades, id4)'),retired=saveCity.indexOf('code: "CITY_ID_RETIRED"'),deleting=saveCity.indexOf('code: "CITY_DELETION_IN_PROGRESS"'),resolve=saveCity.indexOf('await cityCoordinatePatch259('),write=saveCity.indexOf('await db.patch(C.ciudades, id4');
 assert.ok(read>=0&&read<retired&&retired<deleting&&deleting<resolve&&resolve<write,'Ambas prohibiciones se verifican antes de geocodificar o escribir');
 assert.equal((w.match(/db\.listCollection\(C\.ciudades\)\.then\(\(?\s*(?:\/\*\* @type \{[^}\r\n]+\} \*\/\s*)?rows\)? ?=> ?rows\.filter\(\(?\s*(?:\/\*\* @type \{[^}\r\n]+\} \*\/\s*)?c\)? ?=> ?c\.eliminada ?!== ?true\)\)/g)||[]).length,2);
 const v=w.match(/WORKER_VERSION = '(\d+)'/)[1];assert.match(w.slice(0,400),new RegExp('WORKER '+v));assert.match(w.slice(0,400),new RegExp('VERSIÓN '+v));
});

test('inventario vencido: contenido agregado después de simular exige simular de nuevo, sin borrar nada',async()=>{
 const x=emptyCity();const sim=await x.call({modo:'simular'});
 x.col('eventos').set('E-NUEVO',{evento_id:'E-NUEVO',ciudad_id:CITY});
 const before=x.ids('eventos');
 const r=await x.call(EXEC(sim.body.plan_id));
 assert.equal(r.status,409);assert.equal(r.body.code,'CITY_PLAN_STALE');
 assert.deepEqual(x.ids('eventos'),before,'no se borró nada');
 assert.equal(x.col('ciudades').get(CITY).eliminacion_en_curso,false,'se levanta el cerco');
 const again=await x.call({modo:'simular'});assert.equal(again.status,200);
 const done=await runAll(x,again.body.plan_id);assert.equal(done.status,409);assert.equal(x.ids('eventos').includes('E-NUEVO'),true,'el contenido nuevo impide eliminar');
});

test('inventario vencido con los mismos totales: un registro modificado después de simular también exige simular de nuevo',async()=>{
 const x=setup();const sim=await x.call({modo:'simular'});
 x.col('eventos').set('E1',{...x.col('eventos').get('E1'),titulo:'cambiado tras simular'});
 const before=x.ids('eventos');
 const r=await x.call(EXEC(sim.body.plan_id));
 assert.equal(r.status,409);assert.equal(r.body.code,'CITY_DEPENDENCIES');assert.deepEqual(x.ids('eventos'),before);
});

test('267: cerco territorial mide commits sin batchGet ni escrituras artificiales y recupera incertidumbre',async t=>{
 const f=firestoreDb(t);
 await assert.rejects(f.db.commitPatches([{collection:'empleos',id:'NO-READY',patch:{empleo_id:'NO-READY',ciudad_id:CITY},options:{mustNotExist:true}}]),e=>e.status===503);
 assert.equal(f.log.begins,0);
 f.seedDoc('ciudades',CITY,{ciudad_id:CITY,activa:true});f.seedDoc('ciudades',OTHER,{ciudad_id:OTHER,activa:true});
 const write=(id,city)=>f.db.commitPatches([{collection:'promos',id,patch:{promo_id:id,ciudad_id:city},options:{mustNotExist:true}}]);
 await write('P-METER',CITY);
 assert.equal(f.log.batchGets,0);assert.equal(f.log.commits.at(-1).writes.length,1);
 assert.equal(f.report.action_store138.transaction_begin_calls,1);assert.equal(f.report.action_store138.transaction_commit_calls,1);
 f.loseAck();f.failRollback(true);
 await assert.rejects(write('P-LOST',CITY),e=>e.status===503);
 assert(f.pending());assert(f.has('promos','P-LOST'));const committed=f.log.commits.length;
 f.restart();
 await assert.rejects(f.fence(),e=>e.status===503);
 await assert.rejects(write('P-WAIT',OTHER),e=>e.status===503);
 assert.equal(f.log.commits.length,committed);
 f.failRollback(false);await f.fence();assert.equal(f.pending(),null);
 await assert.rejects(write('P-CLOSED',CITY),e=>e.status===409&&e.code==='CITY_DELETION_IN_PROGRESS');
 assert.equal(f.log.commits.length,committed);
 await write('P-OTHER',OTHER);
 assert.equal(f.log.commits.length,committed+1);assert.equal(f.log.batchGets,0);
 const begins=f.log.begins;
 await f.db.commitPatches([{collection:'promos',id:'P-NOCITY',patch:{promo_id:'P-NOCITY'},options:{mustNotExist:true}}]);
 assert.equal(f.log.begins,begins,'sin referencias no interviene el coordinador');
});


test('267: alta territorial declarada sin lectura previa y con precondición de ausencia',async t=>{
 const f=firestoreDb(t);
 f.seedDoc('ciudades',CITY,{ciudad_id:CITY,activa:true});
 const row=await f.db.patch('anunciantes_sedes','S-NEW',{sede_id:'S-NEW',anunciante_id:'A',ciudad_id:CITY},{newDocument:true});
 assert.equal(row.ciudad_id,CITY);
 assert.equal(f.log.batchGets,0);
 assert.deepEqual(f.log.commits.at(-1).writes[0].currentDocument,{exists:false});
});

test('267: edición territorial directa y anidada conserva revisión, datos y conflicto',async t=>{
 for(const patch of [{ciudad_id:CITY},{horarios:[{ciudad_id:CITY}]}]){
  const f=firestoreDb(t);f.seedDoc('ciudades',CITY,{ciudad_id:CITY,activa:true});
  f.seedDoc('lugares','L',{nombre:'Nombre'});
  await assert.rejects(f.db.patch('lugares','L',patch),/revisión territorial/);
  const v=await f.db.getVersioned('lugares','L'),reads=f.log.batchGets;
  const saved=await f.db.patch('lugares','L',patch,{mustExist:true});
  assert.equal(saved.nombre,'Nombre');assert.equal(f.log.batchGets,reads);
  assert.equal(f.log.commits.at(-1).writes[0].currentDocument.updateTime,v.updateTime);
  await f.db.getVersioned('lugares','L');
  f.seedDoc('lugares','L',{nombre:'Otro'});
  await assert.rejects(f.db.patch('lugares','L',patch));
 }
});

test('267: la máscara anidada conserva vínculos ajenos y no elude el cerco',async t=>{
 const f=firestoreDb(t);
 f.seedDoc('ciudades',CITY,{ciudad_id:CITY,activa:true});
 f.seedDoc('suscriptores','S',{vinculos_ciudades:{OTRA:{condicion:'VISITANTE'}}});
 const version=await f.db.getVersioned('suscriptores','S');
 const fieldPaths=['vinculos_ciudades.`'+CITY+'`'];
 const saved=await f.db.patch('suscriptores','S',{vinculos_ciudades:{[CITY]:{condicion:'RESIDENTE'}}},{fieldPaths,updateTime:version.updateTime});
 assert.equal(saved.vinculos_ciudades.OTRA.condicion,'VISITANTE');
 assert.equal(saved.vinculos_ciudades[CITY].condicion,'RESIDENTE');
 const last=f.log.commits.at(-1);
 assert.ok(last.transaction);assert.deepEqual(last.writes[0].updateMask.fieldPaths,fieldPaths);
 assert.equal(last.writes[0].currentDocument.updateTime,version.updateTime);
});

test('267: roles y cerco concurrentes terminan, respetan la lápida y no repiten el commit',{timeout:4000},async t=>{
 const {setupRoles192}=await import('../observabilidad/access-fixture201.mjs');
 const worker=await import('data:text/javascript;base64,'+Buffer.from(w+'\nexport {roleActor192,exactProfile267};').toString('base64'));
 const h=setupRoles192(t,worker,true),f=firestoreDb(t);
 f.seedDoc('ciudades',CITY,{ciudad_id:CITY,activa:true});
 await worker.roleActor192(h.env,{kind:'prepare-publication-records267'});
 const reads=h.calls.length;
 h.db.commitPatches=async entries=>{
  const saved=await f.db.commitPatches(entries);
  h.writes.push(['commit']);
  for(const row of saved)h.rows.promos.set(row.id,row);
  return saved;
 };
 const write=id=>h.sourceDb.commitPatches([{collection:'promos',id,patch:{promo_id:id,ciudad_id:CITY},options:{mustNotExist:true}}]);
 let enter,resume;
 const entered=new Promise(resolve=>enter=resolve),release=new Promise(resolve=>resume=resolve);
 f.onCommit(async()=>{enter();await release;});
 const first=write('P1');await entered;
 const block=f.fence(),second=write('P2');
 const done=Promise.allSettled([first,block,second]);resume();
 const [saved,closed,denied]=await done;
 assert.equal(saved.status,'fulfilled',saved.reason?.message);
 assert.equal(closed.status,'fulfilled');
 assert.equal(denied.status,'rejected');assert.match(denied.reason.message,/ciudad/i);
 assert(f.has('promos','P1'));assert(!f.has('promos','P2'));
 assert.equal(f.log.batchGets,0);assert.equal(h.calls.length,reads);
 h.restart();await h.alarm();
 assert.equal(f.log.commits.length,1);assert.equal(h.calls.length,reads+1);
});
