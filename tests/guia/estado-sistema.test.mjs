import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {source} from '../observabilidad/worker-source.mjs';
import {aggregateConsumption276} from '../../scripts/consumos276.mjs';
const {issue2,proof281,flushGhBackup276,publicationBodyDigest232,archiveCityPath232,GldPublicCache119,PrivateDaily195,detail280,roleDetails280,hostingRecoveryRoute229,flushIndexes276,openPrivate276,systemCopies276,GLD_PUBLICADOR223,PrivateRoles192}=await import('data:text/javascript;base64,'+Buffer.from(source+'\nexport {issue2,proof281,flushGhBackup276,publicationBodyDigest232,archiveCityPath232,detail280,roleDetails280,hostingRecoveryRoute229,flushIndexes276,openPrivate276,systemCopies276,GLD_PUBLICADOR223};').toString('base64'));
test('Estado usa metadatos locales y separa ausencia de copia, respaldo inválido y edición activa',()=>{
 const db=new DatabaseSync(':memory:');
 const actor={state:{storage:{sql:{exec:(statement,...args)=>db.prepare(statement).all(...args)}}}};
 const status=()=>systemCopies276(actor,{metrics:{rows_read:0,rows_written:0}});
 assert.equal(status().copies.active,null);
 db.exec(`CREATE TABLE city_book_state(slot,cutoff);
 INSERT INTO city_book_state VALUES(1,100);
 CREATE TABLE hosting_cut_files223(cutoff,path,part,body);
 INSERT INTO hosting_cut_files223 VALUES(0,'/confirmed/previous.json',0,'{"cutoff":50}');
 CREATE TABLE gh_parts267(key,value);
 INSERT INTO gh_parts267 VALUES('fixed','{"version":169,"pending267":["catalog:segmentos/SEG2"],"private_generation267":2}');
 CREATE TABLE private_subscribers_daily195(cutoff,value,published);
 INSERT INTO private_subscribers_daily195 VALUES(90,'{"corte":90,"layout267":1,"preparado":true,"admin":{"resumen":{"anunciantes":1}}}',1);
 CREATE TABLE city_book_shared(day,kind);
 INSERT INTO city_book_shared VALUES(101,'catalog');`);
 const result=status();
 assert.deepEqual(result.copies,{active:100,backup:50,archivedAt:null,backupStructure:{state:'referencia_incompleta',cities:null,missing:null},privateReady:false,times:{},parts:null,indexes:null,pending:1,recovering:false,sharedPending:true});
 db.exec("CREATE TABLE gh_backup276(part,digest); INSERT INTO gh_backup276 VALUES('fixed','"+'z'.repeat(64)+"')");
 assert.deepEqual({...status().copies.parts},{pending:1,fixedSeal:0});
 db.exec("UPDATE gh_backup276 SET digest='"+'a'.repeat(64)+"'");
 assert.deepEqual({...status().copies.parts},{pending:0,fixedSeal:1});
 db.exec("UPDATE gh_parts267 SET value=json_set(value,'$.pending267',json('[]'))");
 assert.equal(status().copies.privateReady,true);
 assert(result.metrics.rows_read>0);
 assert.equal(result.metrics.rows_written,0);
 db.prepare("UPDATE hosting_cut_files223 SET body=? WHERE path='/confirmed/previous.json'").run(JSON.stringify({cutoff:50,gh_summary:{cutoff:50,revisions:{D:1,E:2}}}));
 const d='/confirmed/city/'+Buffer.from('D').toString('base64url')+'/1';
 const e='/confirmed/city/'+Buffer.from('E').toString('base64url')+'/2';
 const insert=db.prepare('INSERT INTO hosting_cut_files223 VALUES(0,?,?,?)');
 insert.run(d,-1,'2:1');insert.run(d,0,'{}');
 assert.deepEqual(status().copies.backupStructure,{state:'estructura_incompleta',cities:2,missing:1});
 insert.run(e,-1,'2:1');insert.run(e,0,'{}');
 assert.deepEqual(status().copies.backupStructure,{state:'estructura_presente',cities:2,missing:0});
 db.prepare('DELETE FROM hosting_cut_files223 WHERE path=? AND part=0').run(e);
 assert.equal(status().copies.backupStructure.missing,1);
 db.exec("UPDATE hosting_cut_files223 SET body='incompleto' WHERE path='/confirmed/previous.json'");
 assert.equal(status().copies.active,100);
 assert.equal(status().copies.backup,null);
 db.close();
});

test('consumos 276: intentos únicos, corte horario ART, cantidades desconocidas y tarifas explícitas',()=>{
 const a={event:'gld_firestore_observation',request_id:'a',started_at:'2026-12-22T02:59:00Z',method:'POST',path:'/commerce',action:'save_ficha',consumption:{schema:136,firestore:{read_calls:1,documents_returned:3,billed_reads:null,billed_writes:0},cloudflare:{worker_requests:1,kv:{get_calls:2},storage_bytes:10},coverage:{missing:['firestore-billed-operations']}}};
 const b={...a,request_id:'b',started_at:'2026-12-22T03:01:00Z',consumption:{...a.consumption,cloudflare:{...a.consumption.cloudflare,worker_requests:0,storage_bytes:20}}};
 const e={event:'gld_notice_emitter276',attempt_id:'c',started_at:b.started_at,operation:'prestaciones',measured:{function_invocations:1,bytes_sent:120},billed:{eventarc_events:null}};
 const result=aggregateConsumption276([a,a,b,e],{currency:'USD',tariffs:{
  'cloudflare.kv.get_calls':{domain:'worker',rate:0.001},
  'firestore.billed_reads':{domain:'worker',rate:0.002,proxy:'firestore.documents_returned'},
  'billed.eventarc_events':{domain:'emitter',rate:0.01}
 }});
 assert.equal(result.duplicates,1);
 assert.equal(result.day['2026-12-21'].attempts,1);assert.equal(result.day['2026-12-22'].attempts,2);
 const month=result.month['2026-12'];
 assert.equal(month.measured['cloudflare.worker_requests'],1);
 assert.equal(month.snapshots['cloudflare.storage_bytes'].value,20);
 assert.equal(month.unknown['firestore.billed_reads'],2);
 assert.equal(month.estimated_units['firestore.billed_reads'],6);
 assert.equal(month.estimated_cost['firestore.billed_reads'],0.012);
 assert.equal(month.missing_cost['billed.eventarc_events'],1);
 assert.equal(month.partial_subtotal,0.016);assert.equal(month.complete,false);
 assert.equal(result.operation['emisor:prestaciones'].measured['measured.function_invocations'],1);
 assert.throws(()=>aggregateConsumption276([a,{...a,action:'otra'}]),/incompatible/);
 assert.throws(()=>aggregateConsumption276([a],{currency:'USD',tariffs:{'cloudflare.storage_bytes':{domain:'worker',rate:0.01}}}),/inválido/);
});

test('costos de respaldos, recepción y reintentos sin duplicar el subtotal',()=>{
 const started_at='2026-12-22T18:00:00Z',measured={function_invocations:1};
 const io={event:'gld_private_io276',attempt_id:'kv',started_at,kind:'master',method:'put',ok:true,bytes:93,wall_ms:5};
 const first={event:'gld_notice_emitter276',operation:'empleos',attempt_id:'uno',started_at,event_key:'a',measured};
 const second={...first,attempt_id:'dos',started_at:'2026-12-22T18:00:01Z'};
 const request={request_id:'r',path:'/internal/firestore-notice',started_at,consumption:{schema:136,cloudflare:{kv:{put_calls:1}}}};
 const result=aggregateConsumption276([second,io,first,request,second,io],{currency:'USD',tariffs:{
  'cloudflare.kv.put_calls':{domain:'worker',rate:5},
  'measured.function_invocations':{domain:'emitter',rate:1}
 }});
 assert.equal(result.month['2026-12'].partial_subtotal,7);
 assert.equal(result.duplicates,2);
 const d=result.breakdown.day['2026-12-22'];
 assert.equal(d['respaldo master'].estimated_cost['cloudflare.kv.put_calls'],5);
 assert.equal(d['respaldo master'].measured.bytes,93);
 assert.equal(d['reentrega observada'].attempts,1);
 assert.equal(d['primera entrega observada'].attempts,1);
 assert.equal(d['recepción'].partial_subtotal,5);
});

function local278(t){
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 const sql={exec:(sql,...args)=>{
  const statement=db.prepare(sql);
  if(!statement.columns().length)return Object.assign([],{rowsRead:0,rowsWritten:statement.run(...args).changes});
  const rows=statement.all(...args);
  return Object.assign(rows,{rowsRead:rows.length,rowsWritten:0});
 }};
 return {sql,transactionSync:fn=>fn()};
}

test('06/12 histórico, fallo y reintento del 29/12 sin emisor ni entregas ficticias',async t=>{
 const storage=local278(t),q=storage.sql.exec;
 const cutoff=Date.UTC(2026,11,29,4),old=Date.UTC(2026,11,6,4);
 const options={notices:true,now:()=>cutoff+60000};
 const create=()=>new GLD_PUBLICADOR223.HostingCoordinator223(storage,options);
 // Esquema 277 sin emisor, antes de que se distinguiera el historial local.
 q('CREATE TABLE hosting_notice232(seq INTEGER PRIMARY KEY,id TEXT UNIQUE,cutoff INTEGER,part TEXT,kind TEXT,at INTEGER,next INTEGER,attempts DEFAULT 0,delivered DEFAULT 0,receipt,confirmed_at)');
 for(const part of ['private','public','distribution']){
  q("INSERT INTO hosting_notice232(id,cutoff,part,kind,at,next) VALUES(?,?,?,'failed',?,?)",old+':'+part+':failed',old,part,old,old);
 }
 const actor=create();
 const dispatch=(action,data={})=>actor.dispatch({action,cutoff,...data});
 const owner='daily:'+cutoff;
 const {token}=await dispatch('acquire',{owner});
 const cause='Hosting todavía no confirma el índice del corte';
 q('INSERT INTO hosting_cut223 VALUES(?,?)',cutoff,JSON.stringify({cutoff,public:{phase:'released',attempts:1}}));
 await dispatch('public-fail',{token,error:cause});
 assert.equal((await dispatch('manual-status')).notices.incidents[0].status,'open');
 await dispatch('public-done',{token});
 const result=await dispatch('manual-status');
 assert.equal(result.metrics.rows_written,0);
 assert.equal(result.notices.incidents.length,4);
 assert.equal(result.notices.incidents[0].cause,cause);
 assert(result.notices.incidents.every(i=>i.status!=='open'));
 assert.deepEqual(Object.keys(result.notices),['incidents']);
 assert.equal(q('SELECT count(*) n FROM hosting_notice232')[0].n,4);
});
test('distribución posterior a un corte confirmado permanece abierta',async t=>{
 const storage=local278(t),cutoff=Date.UTC(2026,11,29,4);
 const actor=new GLD_PUBLICADOR223.HostingCoordinator223(storage,{notices:true,now:()=>cutoff+5000});
 const send=(action,data={})=>actor.dispatch({action,cutoff,...data});
 storage.sql.exec('INSERT INTO hosting_cut223 VALUES(?,?)',cutoff,JSON.stringify({cutoff,public:{phase:'done',confirmedAt:cutoff+1}}));
 await send('distribution-fail232');
 assert.equal((await send('manual-status')).notices.incidents[0].status,'open');
});
test('Anunciante verifica las autoridades locales sin leer origen ni escribir',async t=>{
 const storage=local278(t);
 const actor=new PrivateRoles192({storage},{},()=>assert.fail('acceso a origen'));
 const read=async()=> (await actor.fetch({kind:'system-status278'})).json();
 assert.equal((await read()).value.ready,false);
 for(const key of ['ready:relations192','ready:status267','ready:anunciantes'])storage.sql.exec("INSERT INTO gh_roles192_meta VALUES(?,'1')",key);
 const {value,metrics}=await read();
 assert.equal(value.ready,true);
 assert.equal(value.accounts,true);
 assert.equal(value.pending,0);
 assert.deepEqual(value.times,{});
 actor.put('anunciantes','A',{id:'A'});
 const updated=(await read()).value.times.roles;
 assert(updated>0);
 actor.put('anunciantes','A',{id:'A'});
 assert.equal((await read()).value.times.roles,updated);
 storage.sql.exec("INSERT INTO gh_roles192_meta VALUES('pending','[{},{}]')");
 const blocked=await read();
 assert.equal(blocked.value.pending,2);
 assert.equal(blocked.value.ready,false);
 assert.equal(blocked.metrics.rows_written,0);
 assert.equal(metrics.rows_written,0);
});

test('migración conserva la resolución original, la causa disponible y el acuse del 06/12',async t=>{
 const storage=local278(t),q=storage.sql.exec,cutoff=Date.UTC(2026,11,6,4);
 q('CREATE TABLE hosting_notice232(seq INTEGER PRIMARY KEY,id TEXT UNIQUE,cutoff INTEGER,part TEXT,kind TEXT,at INTEGER,next INTEGER,attempts DEFAULT 0,delivered DEFAULT 0,receipt,confirmed_at)');
 q('CREATE TABLE hosting_cut223(cutoff INTEGER PRIMARY KEY,value TEXT)');
 q('INSERT INTO hosting_cut223 VALUES(?,?)',cutoff,JSON.stringify({cutoff,public:{phase:'superseded',error:'causa previa'}}));
 for(const kind of ['failed','resolved']){
  q("INSERT INTO hosting_notice232(id,cutoff,part,kind,at,next,delivered,receipt,confirmed_at) VALUES(?,?,'public',?,?,?,1,?,?)",cutoff+':public:'+kind,cutoff,kind,cutoff+10,cutoff,kind,cutoff+20);
 }
 const actor=new GLD_PUBLICADOR223.HostingCoordinator223(storage,{notices:true});
 q('DELETE FROM hosting_cut223');
 const {notices}=await actor.dispatch({action:'manual-status',cutoff});
 assert.equal(notices.incidents[0].resolved_at,cutoff+10);
 assert.equal(q("SELECT receipt FROM hosting_notice232 WHERE kind='resolved'")[0].receipt,'resolved');
 assert.equal(notices.incidents[0].cause,'causa previa');
});

test('29/12 Hosting debe devolver exactamente el índice esperado antes del commit público',async()=>{
 const cutoff=Date.UTC(2026,11,29,4),expected={cutoff,manifest:{D:{revision:2}}};
 const w=GLD_PUBLICADOR223.createWebPublisher({identity:async()=>'local',initial:[['/stage/plataforma/paquetes-ciudad/publicacion.json',JSON.stringify(expected)]]});
 let installed={cutoff,manifest:{D:{revision:1}}},commits=0;
 const read=async(url,opts)=>{
  if(opts.method==='POST'){commits++;return Response.json({success:true,cutoff});}
  assert.equal(opts.cache,'no-store');
  return Response.json(installed);
 };
 const run=()=>w.publicarPaquetes({mode:'commit',stage:'/stage',cutoff,read,privateSeparate:true,verifyPublished:true});
 await assert.rejects(run(),/Hosting todavía no confirma el índice/);
 assert.equal(commits,0);
 installed=expected;
 await run();
 assert.equal(commits,1);
});

test('reincidencia del mismo corte conserva episodios, causas y claves independientes',async t=>{
 const storage=local278(t),cutoff=Date.UTC(2026,11,29,4);
 let now=cutoff+1;
 const actor=new GLD_PUBLICADOR223.HostingCoordinator223(storage,{notices:true,now:()=>now});
 const send=(action,data={})=>actor.dispatch({action,cutoff,...data});
 const {token}=await send('acquire',{owner:'daily:'+cutoff});
 const q=storage.sql.exec;
 for(const error of ['primera','segunda']){
  q('INSERT OR REPLACE INTO hosting_cut223 VALUES(?,?)',cutoff,JSON.stringify({cutoff,public:{phase:'released',attempts:1}}));
  await send('public-fail',{token,error});
  await send('public-fail',{token,error:'reintento'});
  const {notices}=await send('manual-status');
  assert.equal(notices.incidents.filter(i=>i.status==='open').length,1);
  assert.equal(notices.incidents[0].cause,error);
  now++;
  await send('public-done',{token});
 }
 assert.deepEqual((await send('manual-status')).notices.incidents.map(i=>[i.cause,i.status]),[['segunda','resolved'],['primera','resolved']]);
 const ids=q('SELECT id FROM hosting_notice232 ORDER BY seq').map(r=>r.id);
 assert.equal(new Set(ids).size,2);
});
test('ventana de 30 antecedentes conserva el archivo y muestra el fallo abierto anterior',async t=>{
 const storage=local278(t),cutoff=Date.UTC(2026,11,29,4);
 const actor=new GLD_PUBLICADOR223.HostingCoordinator223(storage,{notices:true});
 await actor.dispatch({action:'distribution-fail232',cutoff});
 for(let i=1;i<=500;i++)storage.sql.exec("INSERT INTO hosting_notice232(id,cutoff,part,kind,at,next,closed_at,delivered) VALUES(?,?,'public','failed',?,?,?,2)",String(i),cutoff-i,cutoff,cutoff,cutoff+1);
 const {notices,metrics}=await actor.dispatch({action:'manual-status',cutoff});
 assert.equal(notices.incidents.length,31);
 assert.equal(notices.incidents.at(-1).status,'open');
 assert.equal(metrics.rows_written,0);
 assert.equal(storage.sql.exec('SELECT count(*) n FROM hosting_notice232')[0].n,501);
});

for(const first of ['Cron','manual'])test('concurrencia real del coordinador con dos POST y Cron, primero '+first,{timeout:5000},async t=>{
 // Exponer el ejecutor en memoria para sustituir solo preparación, despliegue y confirmación externos.
 const code=source.replace('return {HostingCoordinator223,createWebPublisher','return {executeDaily223,HostingCoordinator223,createWebPublisher');
 const {default:worker,GldPublicCache119,hostingRecoveryRoute229,GLD_PUBLICADOR223:publisher}=await import('data:text/javascript;base64,'+Buffer.from(code+'\nexport {hostingRecoveryRoute229,GLD_PUBLICADOR223};').toString('base64'));
 const storage=local278(t);
 let alarm=null;
 Object.assign(storage,{getAlarm:async()=>alarm,setAlarm:async at=>{alarm=at;},get:async()=>null,put:async()=>{}});
 const url='https://fixture.invalid/superadmin/publication/daily-recovery',headers={Authorization:'Bearer local'};
 const env={GLD_CUT_EXECUTOR:'cloudflare',GLD_HOSTING_COORDINATION:'1',GLD_HOSTING_CLIENT_EMAIL:'local',GLD_HOSTING_PRIVATE_KEY:'local',GLD_CACHE_KV:{},
  __gldBusinessActor143:{businessCommand143:{url,headers,identity:{kind:'admin',value:{ok:true,rol:'SUPERADMIN_PRINCIPAL'}}}},
  GLD_PUBLIC_CACHE:{idFromName:id=>id,get:id=>id==='city-book-shared-v1'?actor:{fetch:async()=>Response.json({})}}};
 const actor=new GldPublicCache119({storage},env);
 const q=storage.sql.exec,keys=new Set();
 env.SERVER_SECRET='test';
 env.GLD_CACHE_KV.put=async k=>{keys.add(k);};
 q('CREATE TABLE gh_index_backup276(kind,id,generation,digest,PRIMARY KEY(kind,id))');
 q('CREATE TABLE gh_directory267(id PRIMARY KEY,stamp,value)');
 for(let i=0;i<19;i++){
  q("INSERT INTO gh_index_backup276 VALUES('directory',?,'initial',NULL)",String(i));
  if(i>=9)q("INSERT INTO gh_directory267 VALUES(?,'stamp','{}')",String(i));
 }
 const entered=Promise.withResolvers(),resume=Promise.withResolvers();
 const counts={prepare:0,deploy:0,confirm:0};
 t.mock.method(globalThis,'fetch',()=>assert.fail('red externa'));
 t.mock.method(publisher,'runCloudflareCut223',options=>publisher.executeDaily223({...options,
  prepare:async()=>{counts.prepare++;entered.resolve();await resume.promise;return {mode:'data',files:[['/summary.json','{}'],['/plan.json','{}']]};},
  deploy:async()=>{counts.deploy++;return {version:'sites/anunciantes-guialocal/versions/local'};},
  confirm:async()=>{counts.confirm++;}
 }));
 const cron=()=>worker.scheduled({},env);
 const manual=async()=>{
  const response=await hostingRecoveryRoute229(new Request(url,{method:'POST',headers,body:'{"confirmar":true}'}),env);
  const data=await response.json();
  assert.equal(response.status,200,data.message);
  return data;
 };
 const run=first==='Cron'?cron():manual();
 await Promise.race([entered.promise,run.then(()=>assert.fail('terminó antes de preparar'))]);
 const joined=first==='manual'?cron():null;
 const blocked=await Promise.all(first==='Cron'?[manual(),manual()]:[manual()]);
 resume.resolve();
 const result=await run;
 if(joined)await joined;
 assert(blocked.every(r=>r.busy===true&&r.result.ok===false));
 if(first==='manual')assert.equal(result.result.ok,true,result.result.message);
 assert.deepEqual(counts,{prepare:1,deploy:1,confirm:1});
 assert.equal(storage.sql.exec("SELECT count(*) n FROM hosting_cut223 WHERE json_extract(value,'$.public.phase')='done'")[0].n,1);
 assert.equal(storage.sql.exec('SELECT * FROM hosting_lease223').length,0);
 assert(alarm>Date.now()&&alarm<=Date.now()+60000);
 storage.get=async key=>key==='hosting-cut-wake223';
 const tick=async()=>{alarm=null;await actor.alarm();};
 await tick();
 assert.equal(keys.size,8);
 assert(alarm<=Date.now()+60000);
 await tick();
 assert.equal(keys.size,10);
 const snapshot=systemCopies276(actor,{});
 assert.deepEqual(snapshot.copies.indexes.map(i=>[i.kind,i.pending,i.missing]),[['directory',9,9]]);
 assert.equal(snapshot.metrics.rows_written,0);
 assert.equal(q('SELECT COUNT(*) AS n FROM gh_index_backup276 WHERE digest IS NULL')[0].n,9);
 assert(q("SELECT at FROM status279 WHERE name='indexesBackup'")[0].at>0);
 assert.equal(alarm,Math.floor((Date.now()-14400000)/43200000)*43200000+14400000+43200000+60000);
 assert.deepEqual(counts,{prepare:1,deploy:1,confirm:1});
});
test('canal heredado con intentos previos no pierde la cola en la migración',async t=>{
 const storage=local278(t),q=storage.sql.exec,cutoff=Date.UTC(2026,11,29,4);
 q('CREATE TABLE hosting_notice232(seq INTEGER PRIMARY KEY,id TEXT UNIQUE,cutoff INTEGER,part TEXT,kind TEXT,at INTEGER,next INTEGER,attempts DEFAULT 0,delivered DEFAULT 0,receipt,confirmed_at)');
 for(const attempts of [2,0])q("INSERT INTO hosting_notice232(id,cutoff,part,kind,at,next,attempts) VALUES(?,?,'public','failed',?,?,?)",String(attempts),cutoff-attempts,cutoff,cutoff,attempts);
 const coord=new GLD_PUBLICADOR223.HostingCoordinator223(storage,{notices:true});
 const {notices}=await coord.dispatch({action:'manual-status',cutoff});
 assert.equal(notices.incidents.length,2);
 assert.equal(q('SELECT max(attempts) n FROM hosting_notice232')[0].n,2);
 assert.equal(q('SELECT count(*) n FROM hosting_notice232 WHERE delivered=0')[0].n,2);
});

test('causa acreditada del 29/12 solo en el episodio exacto',async t=>{
 const storage=local278(t),cutoff=Date.UTC(2026,11,29,4);
 const actor=new GLD_PUBLICADOR223.HostingCoordinator223(storage,{notices:true});
 for(const c of [cutoff,cutoff+43200000])storage.sql.exec("INSERT INTO hosting_notice232(id,cutoff,part,kind,at,next,closed_at) VALUES(?,?,'public','failed',?,0,?)",String(c),c,c+52341,c+112499);
 const {notices}=await actor.dispatch({action:'manual-status',cutoff});
 assert.deepEqual(notices.incidents.map(i=>!!i.retryConfirmed),[false,true]);
 assert.deepEqual(notices.incidents.map(i=>i.cause),[null,'Hosting todavía no confirma el índice del corte']);
});

function setup280(t){
 const storage=local278(t),q=storage.sql.exec,kv=new Map();
 const env={SERVER_SECRET:'local',GLD_CACHE_KV:{put:async(k,v)=>kv.set(k,v),get:async k=>kv.get(k)??null}};
 const actor=new GldPublicCache119({storage},env);
 new PrivateDaily195({storage},env);
 q('CREATE TABLE gh_reviews267(key TEXT PRIMARY KEY,stamp TEXT,value TEXT)');
 const read=(group,offset=0,params={})=>detail280(actor,{group,offset,...params});
 return {actor,q,env,kv,read};
}
test('280: 33 fichas, 6 cambios y 3 revisiones, identificación y apertura de cada sello',async t=>{
 const {actor,q,env,kv,read}=setup280(t);
 const stamp=new Date().toISOString(),expected=new Set();
 for(const [kind,n] of [['advertisers',33],['recent',6],['reviews',3]]){
  for(let i=0;i<n;i++){
   const id=kind==='advertisers'?'A'+i:'eventos/E'+i;
   q('INSERT INTO gh_index_backup276 VALUES(?,?,?,NULL)',kind,id,'g');
   const row={nombre:kind+i,anunciante_id:'A0',mail:'privado',clave:'secreto'};
   if(kind==='advertisers')q('INSERT INTO gh_advertisers267 VALUES(?,?)',id,JSON.stringify(row));
   if(kind==='recent')q('INSERT INTO gh_recent267 VALUES(?,?,?,?)',id,stamp,Date.parse(stamp),JSON.stringify(row));
   if(kind==='reviews')q('INSERT INTO gh_reviews267 VALUES(?,?,?)',id,stamp,JSON.stringify({row}));
  }
  const result=read(kind);
  assert.equal(result.items.length,n);
  assert.equal(result.metrics.rows_written,0);
  assert.doesNotMatch(JSON.stringify(result),/privado|secreto/);
  for(const item of result.items){assert(item.name);expected.add(kind+'/'+item.id);}
 }
 assert.equal(expected.size,42);
 const batches=[];
 do{
  const before=kv.size,more=await flushIndexes276(q,env,{operations:{}});
  batches.push(kv.size-before);
  if(!more)break;
 }while(batches.length<8);
 assert.deepEqual(batches,[8,8,8,8,8,2]);
 assert.equal(systemCopies276(actor,{}).copies.indexes.length,0);
 const reads=[];
 let cursor=0,returned=0;
 do{
  const page=await proof281(actor,'indices',cursor,0);
  assert(page.items.every(item=>item.status==='ok'));
  assert.equal(page.metrics.rows_written,0);
  returned+=page.metrics.rows_read;
  reads.push(page.reads);
  cursor=page.next;
 }while(cursor!==null&&reads.length<8);
 assert.equal(cursor,null);
 assert.deepEqual(reads,[8,8,8,8,8,2]);
 assert.equal(returned,178);
 const restored=new Set();
 for(const [key,packet] of kv){
  const digest=JSON.parse(packet).digest;
  const row=q('SELECT kind,id FROM gh_index_backup276 WHERE digest=?',digest)[0];
  const data=await openPrivate276(env,{operations:{}},key,digest);
  assert(data);
  const payload=JSON.parse(JSON.parse(data).value);
  assert.equal((payload.row||payload).nombre,row.kind+row.id.match(/\d+$/)[0]);
  restored.add(row.kind+'/'+row.id);
 }
 assert.deepEqual(restored,expected);
});
test('280: origen faltante, escritura concurrente y fallo KV permanecen pendientes',async t=>{
 const {q,env,read}=setup280(t);
 for(const id of ['A','B','C'])q("INSERT INTO gh_index_backup276 VALUES('advertisers',?,'g',NULL)",id);
 for(const id of ['A','B'])q("INSERT INTO gh_advertisers267 VALUES(?,?)",id,JSON.stringify({nombre:id}));
 let writes=0;
 env.GLD_CACHE_KV.put=async()=>{if(writes++)throw Error('sin confirmar');q("UPDATE gh_index_backup276 SET generation='nuevo' WHERE id='A'");};
 assert.equal(await flushIndexes276(q,env,{operations:{}}),true);
 assert.deepEqual(read('advertisers').items.map(r=>[r.id,r.missing]),[['A',false],['B',false],['C',true]]);
});
test('280: detalle privado por página, autoridad principal, sin mutación ni lecturas externas',async t=>{
 const {q,actor,env}=setup280(t);
 for(let i=0;i<43;i++)q("INSERT INTO gh_index_backup276 VALUES('directory',?,'g',NULL)",String(i));
 let calls=0;
 Object.assign(env,{GLD_CUT_EXECUTOR:'cloudflare',GLD_HOSTING_COORDINATION:'1',GLD_PUBLIC_CACHE:{idFromName:k=>k,get:id=>{if(id==='internal-role-directory-v192')return {fetch:async()=>Response.json({value:{roles:{ADMINISTRADOR:[]}}})};if(id.startsWith('private-access-v201:'))return {fetch:async()=>Response.json({value:{state:{version:0}}})};calls++;return actor;}}});
 const run=async(query,rol='SUPERADMIN_PRINCIPAL',method='GET')=>{
  const url='https://fixture.invalid/superadmin/publication/daily-recovery?'+query,headers={Authorization:'Bearer '+await issue2(env,{sid:'P',rol,perfil:'ADMINISTRADOR',persistent:true,sv:0})};
  env.__gldBusinessActor143={businessCommand143:{url,headers,identity:{kind:'admin',value:{ok:true,rol}}}};
  return hostingRecoveryRoute229(new Request(url,{headers,method}),env);
 };
 t.mock.method(globalThis,'fetch',()=>assert.fail('red externa'));
 assert.equal((await run('detalle=directory','ADMIN_LOCAL','POST')).status,403);
 assert.equal((await run('detalle=directory',undefined,'POST')).status,405);
 for(const bad of ['detalle=unknown','detalle=directory&desde=-1','detalle=directory&desde=1','detalle=edition&corte=NaN'])assert.equal((await run(bad)).status,400);
 assert.equal(calls,0);
 const a=await (await run('detalle=directory')).json(),b=await (await run('detalle=directory&desde=40')).json();
 assert.deepEqual([a.next,a.items.length,b.next,b.items.length,calls],[40,40,null,3,2]);
 assert.equal(new Set([...a.items,...b.items].map(r=>r.id)).size,43);
 assert.equal((await run('detalle=indices','ADMIN_LOCAL')).status,403);
 assert.equal((await run('detalle=indices',undefined,'POST')).status,405);
 const proof=await (await run('detalle=indices')).json();
 assert.deepEqual([proof.items.length,proof.reads],[8,0]);
 assert.equal((await run('detalle=mapa-desconocido')).status,400);
});
test('280: configuración, relación cuenta-ficha, ciudad y publicación sin volcar documentos',t=>{
 const {q,read}=setup280(t);
 const roles=local278(t),r=roles.sql.exec;
 new PrivateRoles192({storage:roles},{});
 r("INSERT INTO gh_roles192_meta VALUES('pending',?)",JSON.stringify([{c:'suscriptor_anunciante',id:'R'}]));
 r("INSERT INTO gh_roles192_rows VALUES('suscriptor_anunciante','R',?)",JSON.stringify({suscriptor_id:'S',anunciante_id:'A',clave:'secreto'}));
 q("INSERT INTO gh_directory267 VALUES('S','',?)",JSON.stringify({nombre:'Cuenta de prueba',mail:'privado'}));
 q("INSERT INTO gh_advertisers267 VALUES('A',?)",JSON.stringify({nombre:'Panadería',ciudad_ids:['C']}));
 q("INSERT INTO gh_parts267 VALUES('territory',?)",JSON.stringify({territory:{ciudades:[{ciudad_id:'C',nombre:'Dolores'}]}}));
 q("INSERT INTO gh_parts267 VALUES('fixed',?)",JSON.stringify({pending267:['catalog:rubros/R','otra'],catalogos:{rubros:[{id:'R',nombre:'Pan'}]},pendingSince280:{'catalog:rubros/R':123}}));
 const result=read('roles',0,{page:roleDetails280(r,'roles',0)}).items[0];
 assert.deepEqual([result.advertiser,result.account,result.cities],['Panadería','Cuenta de prueba',['Dolores']]);
 assert.doesNotMatch(JSON.stringify(result),/secreto|privado/);
 assert.deepEqual(read('fixed').items.map(i=>[i.name,i.since]),[['Pan',123],[null,null]]);
 q('CREATE TABLE hosting_cut_files223(cutoff,path,part,body)');
 q("INSERT INTO hosting_cut_files223 VALUES(100,'/summary.json',0,?)",JSON.stringify({cutoff:100,cities:{C:{eventos_free:['E'],publicidad:['P']}}}));
 assert.deepEqual(read('edition',0,{cutoff:100}).items.map(i=>[i.cities[0],i.type,i.id]),[['Dolores','eventos_free','E'],['Dolores','publicidad','P']]);
 assert.equal(read('edition',0,{cutoff:99}).items.length,0);
});

test('281: ensayo acotado de origen y recuperación, sin escritura ni datos privados',async t=>{
 const {q,env,actor,kv}=setup280(t);
 const report={operations:{}};
 for(let i=0;i<9;i++){
  q("INSERT INTO gh_advertisers267 VALUES(?,?)",'A'+i,JSON.stringify({nombre:'privado'+i}));
  q("INSERT INTO gh_index_backup276 VALUES('advertisers',?,'g',NULL)",'A'+i);
 }
 while(await flushIndexes276(q,env,report)){}
 const check=(after=0)=>proof281(actor,'indices',after,0);
 const first=await check();
 assert.deepEqual([first.items.length,first.reads,first.metrics.rows_written],[8,8,0]);
 assert(first.items.every(x=>x.primary&&x.secondary&&x.status==='ok'));
 assert.doesNotMatch(JSON.stringify(first),/privado/);
 assert.equal((await check(first.next)).reads,1);
 q("UPDATE gh_advertisers267 SET value='{}' WHERE id='A0'");
 q("DELETE FROM gh_advertisers267 WHERE id='A1'");
 const keys=[...kv.keys()];
 kv.delete(keys[2]);kv.set(keys[3],'{}');
 const bad=await check();
 assert.equal(bad.items.filter(x=>x.status!=='ok').length,4);
 assert.equal(bad.items[1].primary,false);
 assert.equal(q("SELECT * FROM gh_advertisers267 WHERE id='A1'").length,0);
 const get=env.GLD_CACHE_KV.get;
 env.GLD_CACHE_KV.get=async k=>{q("UPDATE gh_index_backup276 SET generation='otro' WHERE id='A0'");return get(k)};
 await assert.rejects(check(),/manifiesto/);
});
test('281: configuración y roles se recuperan en memoria y respetan bloqueos',async t=>{
 const {q,actor,env}=setup280(t);
 q("INSERT INTO gh_parts267 VALUES('fixed',?)",JSON.stringify({version:169,pending267:[]}));
 q("INSERT INTO gh_backup276 VALUES('fixed','g',NULL)");
 await flushGhBackup276(q,env,{operations:{}});
 assert.equal((await proof281(actor,'config',0,0)).items[0].status,'ok');
 const storage=local278(t),r=storage.sql.exec,roles=new PrivateRoles192({storage},env);
 r("INSERT INTO gh_roles192_rows VALUES('eventos','E',?)",JSON.stringify({id:'E'}));
 r("INSERT INTO gh_roles192_meta VALUES('eventos/E','2026-12-31T10:00:00.000000000Z')");
 r("INSERT INTO role_backup276 VALUES('eventos','E','g',NULL,NULL)");
 await roles.flushBackups276({operations:{}});
 const check=async()=> (await (await roles.fetch({kind:'system-status278',group:'privados'})).json()).value.items[0];
 assert.equal((await check()).status,'ok');
 r("INSERT INTO gh_roles192_meta VALUES('pending','[]')");
 assert.match((await check()).status,/bloqueada/);
});
test('281: reconstrucción de ciudad activa y anterior, huella, revisión y corte',async t=>{
 const {q,actor}=setup280(t);
 q('CREATE TABLE city_book_state(slot,cutoff)');q('INSERT INTO city_book_state VALUES(1,200)');
 q('CREATE TABLE city_book_gh_summary219(slot,metadata)');
 q('CREATE TABLE hosting_cut_files223(cutoff,path,part,body)');
 const ref=cutoff=>({cutoff,revisions:{D:cutoff}});
 q('INSERT INTO city_book_gh_summary219 VALUES(1,?)',JSON.stringify(ref(200)));
 q("INSERT INTO hosting_cut_files223 VALUES(0,'/confirmed/previous.json',0,?)",JSON.stringify({cutoff:100,gh_summary:ref(100)}));
 for(const [group,cutoff] of [['actual',200],['anterior',100]]){
  const path=archiveCityPath232('D',cutoff);
  const body=JSON.stringify({city:'D',revision:cutoff,schema:{eventos:{field:'items',id:'id',metadata:[]}},modules:{eventos:{success:true,items:[]}}});
  q('INSERT INTO hosting_cut_files223 VALUES(0,?,-1,?)',path,body.length+':2:'+await publicationBodyDigest232(body));
  q('INSERT INTO hosting_cut_files223 VALUES(0,?,0,?),(0,?,1,?)',path,body.slice(0,7),path,body.slice(7));
  const verify=async()=> (await proof281(actor,group,0,cutoff)).items[0].status;
  assert.equal(await verify(),'ok');
  await assert.rejects(proof281(actor,group,0,300));
  q("UPDATE hosting_cut_files223 SET body='1234567' WHERE path=? AND part=0",path);
  assert.match(await verify(),/Huella/);
  q("DELETE FROM hosting_cut_files223 WHERE path=? AND part=0",path);
  assert.match(await verify(),/fragmentos/);
 }
});

test('281: el recorrido inverso descubre orígenes sin referencia y excluye datos reservados',async t=>{
 const {q,actor,env}=setup280(t);
 for(let i=0;i<41;i++)q("INSERT INTO gh_advertisers267 VALUES(?,?)",'A'+i,'{}');
 const first=await proof281(actor,'mapa-advertisers',0,0);
 assert.equal(first.items.length,40);
 assert.equal(first.reads,0);
 assert.match(first.items[0].status,/Falta/);
 assert.equal((await proof281(actor,'mapa-advertisers',first.next,0)).items.length,1);
 const storage=local278(t),r=storage.sql.exec,roles=new PrivateRoles192({storage},env);
 r("INSERT INTO gh_roles192_rows VALUES('eventos','reservado',?),('eventos','E','{}')",JSON.stringify({clave:'privado'}));
 const result=await proof281(roles,'mapa-roles',0,0);
 assert.equal(result.items.length,1);
 assert.doesNotMatch(JSON.stringify(result),/reservado|privado/);
});
