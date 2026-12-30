import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {source} from '../observabilidad/worker-source.mjs';
import {aggregateConsumption276} from '../../scripts/consumos276.mjs';
const {systemCopies276,GLD_PUBLICADOR223,PrivateRoles192}=await import('data:text/javascript;base64,'+Buffer.from(source+'\nexport {systemCopies276,GLD_PUBLICADOR223};').toString('base64'));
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
 assert.deepEqual(result.copies,{active:100,backup:50,backupStructure:{state:'referencia_incompleta',cities:null,missing:null},privateReady:false,privateCutoff:90,parts:null,indexes:null,advertisers:1,pending:1,generation:2,recovering:false,sharedPending:true});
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
 const sql={exec:(sql,...args)=>db.prepare(sql).all(...args)};
 return {sql,transactionSync:fn=>fn()};
}

test('06/12 histórico, fallo y reintento del 29/12 sin emisor ni entregas ficticias',async t=>{
 const storage=local278(t),q=storage.sql.exec;
 const cutoff=Date.UTC(2026,11,29,4),old=Date.UTC(2026,11,6,4);
 const options={notices:true,now:()=>cutoff+60000};
 const create=delivery=>new GLD_PUBLICADOR223.HostingCoordinator223(storage,{...options,delivery});
 create(true);
 for(const part of ['private','public','distribution']){
  q("INSERT INTO hosting_notice232(id,cutoff,part,kind,at,next) VALUES(?,?,?,'failed',?,?)",old+':'+part+':failed',old,part,old,old);
 }
 const actor=create(false);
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
 assert.equal(result.notices.lastConfirmed,null);
 assert.equal(q('SELECT * FROM hosting_notice232 WHERE delivered<>2').length,0);
 assert.equal((await create(true).dispatch({action:'notice-pending'})).notice,null);
});
test('emisor configurado exige acuse y no confunde distribución posterior con corte confirmado',async t=>{
 const storage=local278(t),cutoff=Date.UTC(2026,11,29,4);
 const actor=new GLD_PUBLICADOR223.HostingCoordinator223(storage,{notices:true,delivery:true,now:()=>cutoff+5000});
 const send=(action,data={})=>actor.dispatch({action,cutoff,...data});
 storage.sql.exec('INSERT INTO hosting_cut223 VALUES(?,?)',cutoff,JSON.stringify({cutoff,public:{phase:'done',confirmedAt:cutoff+1}}));
 await send('distribution-fail232');
 const {notice}=await send('notice-pending');
 assert.equal(notice.part,'distribution');
 assert.equal((await send('manual-status')).notices.incidents[0].status,'open');
 await send('notice-ack',{noticeId:notice.id,noticeReceipt:'entregado'});
 assert.equal((await send('notice-pending')).notice,null);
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
 assert.equal(notices.lastConfirmed.receipt,'resolved');
 assert.equal(notices.incidents[0].resolved_at,cutoff+10);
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
