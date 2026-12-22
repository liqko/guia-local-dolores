import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {source} from '../observabilidad/worker-source.mjs';
import {aggregateConsumption276} from '../../scripts/consumos276.mjs';
const {systemCopies276}=await import('data:text/javascript;base64,'+Buffer.from(source+'\nexport {systemCopies276};').toString('base64'));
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
 INSERT INTO gh_parts267 VALUES('fixed','{"pending267":["catalog:segmentos/SEG2"],"private_generation267":2}');
 CREATE TABLE private_subscribers_daily195(cutoff,value,published);
 INSERT INTO private_subscribers_daily195 VALUES(90,'{"preparado":true,"admin":{"resumen":{"anunciantes":1}}}',1);
 CREATE TABLE city_book_shared(day,kind);
 INSERT INTO city_book_shared VALUES(101,'catalog');`);
 const result=status();
 assert.deepEqual(result.copies,{active:100,backup:50,backupStructure:{state:'referencia_incompleta',cities:null,missing:null},privateReady:true,advertisers:1,pending:1,generation:2,recovering:false,sharedPending:true});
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
