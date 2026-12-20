import {DatabaseSync} from 'node:sqlite';
import {GldPublicCache119,exportCityBookCut} from '../guia/worker-instrumentado.mjs';
import {createWebPublisher} from '../../scripts/publicacion-runtime-web.mjs';
export function sqliteNamespace(env,Actor=GldPublicCache119){
 const actors=new Map(),states=new Map(),counts={calls:0,read:0,written:0,sqlRead:0,sqlWritten:0,storageGets:0,storagePuts:0,alarmSets:0,alarmCancels:0};let fail=false,failSql=null;
 function create(){
  const database=new DatabaseSync(':memory:');let tail=Promise.resolve();
  const sql={exec(sql,...args){
   if(failSql?.(sql))throw Error('Injected selected SQL failure');
   if(fail&&/^(INSERT|UPDATE)/.test(sql))throw Error('Injected public SQL failure');
   const stmt=database.prepare(sql);let rows=[],changed=0;
   if(stmt.columns().length)rows=stmt.all(...args);else {const result=stmt.run(...args);changed=/^(INSERT|UPDATE|DELETE|REPLACE)/.test(sql.trim())?Number(result.changes):0;}
   counts.read+=rows.length;counts.written+=changed;counts.sqlRead+=rows.length;counts.sqlWritten+=changed;
   return Object.assign(rows,{rowsRead:rows.length,rowsWritten:changed});
  }};
  const values=new Map();let alarm=null;
  const state={storage:{sql,async get(key){counts.storageGets++;return structuredClone(values.get(key));},async put(key,value){counts.storagePuts++;values.set(key,structuredClone(value));counts.written++;},async delete(key){const removed=values.delete(key);if(removed)counts.written++;return removed;},async setAlarm(value){counts.alarmSets++;alarm=value;},async deleteAlarm(){counts.alarmCancels++;alarm=null;},async getAlarm(){return alarm;},transactionSync(fn){database.exec('BEGIN');try{const out=fn();database.exec('COMMIT');return out;}catch(e){database.exec('ROLLBACK');throw e;}}},blockConcurrencyWhile(fn){const next=tail.then(fn);tail=next.catch(()=>{});return next;}};
  return {state,actor:new Actor(state,env)};
 }
 return {async businessJob(key){return (await states.get(key)?.storage.get('business-intent-v143'))?.pending||null},async businessReceipts(key){return (await states.get(key)?.storage.get('business-intent-v143'))?.receipts||[]},async alarmAt(key){return states.get(key)?.storage.getAlarm()},counts,set fail(value){fail=value;},set failSql(value){failSql=value;},idFromName:key=>key,get(key){if(!actors.has(key)){const created=create();states.set(key,created.state);actors.set(key,created.actor);}return {async fetch(request){counts.calls++;return actors.get(key).fetch(request);}};},async runAlarms(){for(const [key,state]of states)if(await state.storage.getAlarm()!==null){await state.storage.deleteAlarm();await actors.get(key).alarm();}},evict(key){if(states.has(key))actors.set(key,new Actor(states.get(key),env));},async job(key){return (await states.get(key)?.storage.get('guide-intent-v132'))?.pending||undefined;}};
}

// Fixture local: sólo el productor y publicador oficiales pueden construir
// el libro que se entrega al actor de confirmación. No hay tráfico de Hosting.
export function confirmedEditionFixture(env,start=Date.now()){
 const DAY=86400000;
 let clock=start,previous={cutoff:Math.floor((start-4*3600000)/DAY)*DAY+4*3600000,manifest:{}};
 const installed=new Map(),root='plataforma/paquetes-ciudad/';
 const call=async body=>{
  const actor=env.GLD_PUBLIC_CACHE.get(env.GLD_PUBLIC_CACHE.idFromName('city-book-shared-v1'));
  const response=await actor.fetch(new Request('https://fixture.invalid',{method:'POST',body:JSON.stringify(body)}));
  const result=await response.json();
  if(!response.ok)throw Error(JSON.stringify(result));
  return result;
 };
 return {now:()=>clock,async advance(){
  const cutoff=previous.cutoff+DAY;clock=cutoff+1000;
  const source=await exportCityBookCut({env,cache:{get:async key=>{const raw=await env.GLD_CACHE_KV.get(key);return raw==null?null:JSON.parse(raw);}},after:previous.cutoff,cutoff,known:Object.keys(previous.manifest),knownSchema:previous.schema,report:{operations:{}}});
  const publisher=createWebPublisher({initial:[['/stage/plataforma/territorio-cache.js','const paquetes=/* GLD_CITY_BOOKS */ {};']]});
  const result=await publisher.aplicarCorte({previous,source,stage:'/stage',forceStage:true,ghSummaryPath:'/summary.json',
   readPublished:async path=>{if(!installed.has(path))throw Error('Paquete anterior inexistente: '+path);return JSON.parse(installed.get(path));}});
  for(const [path,body]of publisher.files())if(path.startsWith('/stage/'+root))installed.set(path.slice('/stage/'.length),body);
  const gh_summary=JSON.parse(await publisher.io.readFile('/summary.json','utf8'));
  gh_summary.manifest=result.manifest;
  for(const [city,{key,revision}]of Object.entries(result.manifest)){
   const body=installed.get(root+key+'/completo-'+revision+'.json');
   if(!body)throw Error('Falta paquete preparado');
   await call({op:'city-book-archive-save232',city,revision,body});
  }
  await call({op:'city-book-commit',cutoff,archive:true,gh_summary});
  const confirmed=await call({op:'city-book-checkpoint'});
  if(confirmed.cutoff!==cutoff)throw Error('Corte de ensayo no confirmado');
  previous={cutoff,manifest:result.manifest,schema:source.schema};
  return cutoff;
 }};
}
