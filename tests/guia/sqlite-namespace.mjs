import {DatabaseSync} from 'node:sqlite';
import {GldPublicCache119} from './worker-instrumentado.mjs';
export function sqliteNamespace(env,Actor=GldPublicCache119){
 const actors=new Map(),states=new Map(),counts={calls:0,read:0,written:0};let fail=false,failSql=null;
 function create(){
  const database=new DatabaseSync(':memory:');let tail=Promise.resolve();
  const sql={exec(sql,...args){
   if(failSql?.(sql))throw Error('Injected selected SQL failure');
   if(fail&&/^(INSERT|UPDATE)/.test(sql))throw Error('Injected public SQL failure');
   const stmt=database.prepare(sql);let rows=[],changed=0;
   if(/^SELECT/.test(sql))rows=stmt.all(...args);else{const result=stmt.run(...args);if(/^(INSERT|UPDATE|DELETE|REPLACE)/i.test(sql))changed=Number(result.changes);}
   counts.read+=rows.length;counts.written+=changed;
   return Object.assign(rows,{rowsRead:rows.length,rowsWritten:changed});
  }};
  const values=new Map();let alarm=null;
  const state={storage:{sql,async get(key){return structuredClone(values.get(key));},async put(key,value){values.set(key,structuredClone(value));counts.written++;},async delete(key){const removed=values.delete(key);if(removed)counts.written++;return removed;},async setAlarm(value){alarm=value;},async deleteAlarm(){alarm=null;},async getAlarm(){return alarm;},transactionSync(fn){database.exec('BEGIN');try{const out=fn();database.exec('COMMIT');return out;}catch(e){database.exec('ROLLBACK');throw e;}}},blockConcurrencyWhile(fn){const next=tail.then(fn);tail=next.catch(()=>{});return next;}};
  return {state,actor:new Actor(state,env)};
 }
 return {counts,set fail(value){fail=value;},set failSql(value){failSql=value;},idFromName:key=>key,get(key){if(!actors.has(key)){const created=create();states.set(key,created.state);actors.set(key,created.actor);}return {state:states.get(key),async fetch(request){counts.calls++;return actors.get(key).fetch(request);}};},async runAlarms(){for(const [key,state]of states)if(await state.storage.getAlarm()!==null){await state.storage.deleteAlarm();await actors.get(key).alarm();}},evict(key){if(states.has(key))actors.set(key,new Actor(states.get(key),env));},async stored(key,slot){return structuredClone(await states.get(key)?.storage.get(slot));},async job(key){return (await states.get(key)?.storage.get('guide-intent-v132'))?.pending||undefined;}};
}

// Explicit authority preparation for integration fixtures, separate from login.
export async function prepareRelationsFixture192(env){
 const actor=env.GLD_PUBLIC_CACHE.get(env.GLD_PUBLIC_CACHE.idFromName('internal-role-directory-v192'));
 const response=await actor.fetch(new Request('https://private-roles.internal/',{method:'POST',body:JSON.stringify({op:'private-roles192',kind:'prepare-relations'})}));
 const result=await response.json();
 if(!response.ok||result.value?.ready!==true)throw Error('Autoridad de vínculos de ensayo no preparada: '+JSON.stringify(result));
 return result.value;
}

// El REST de Firestore acepta tanto microsegundos como nanosegundos equivalentes.
export const stamp267=value=>value.replace(/(\.\d{6})000Z$/,'$1Z');
export async function prepareAdvertiserFixture267(env,aid){
 await prepareRelationsFixture192(env);
 const roles=env.GLD_PUBLIC_CACHE.get(env.GLD_PUBLIC_CACHE.idFromName('internal-role-directory-v192'));
 for(const kind of ['prepare-status267','prepare-publication-relations267','prepare-publication-records267','prepare-support267']){
  const res=await roles.fetch(new Request('https://private-roles.internal/',{method:'POST',body:JSON.stringify({op:'private-roles192',kind})}));
  if(!res.ok)throw Error(await res.text());
 }
 const actor=env.GLD_PUBLIC_CACHE.get(env.GLD_PUBLIC_CACHE.idFromName('guide-save-v132:'+aid));
 for(const op of ['commerce-master-prepare209','gh-detail-prepare204']){
  const res=await actor.fetch(new Request('https://commerce-master.internal/',{method:'POST',body:JSON.stringify({op,aid})}));
  if(!res.ok)throw Error(await res.text());
 }
}

// Simula la edición ya confirmada antes de abrir una ficha.
export async function prepareDirectoryFixture269(env,rows){
 const actor=env.GLD_PUBLIC_CACHE.get('city-book-shared-v1');
 await actor.fetch(new Request('https://private-daily.internal/',{method:'POST',body:JSON.stringify({op:'private-subscribers-daily195',action:'advertisers'})}));
 const q=(sql,...args)=>actor.state.storage.sql.exec(sql,...args);
 const advertisers=[...rows].filter(([k])=>k.startsWith('anunciantes/')).map(([,v])=>v);
 const people=[...rows].filter(([k])=>k.startsWith('suscriptores/')).map(([,v])=>v);
 const head={corte:1,layout267:1,preparado:true,admin:{resumen:{anunciantes:advertisers.length,suscriptores:people.length}}};
 q('INSERT INTO private_subscribers_daily195(cutoff,value,published) VALUES(?,?,1)',1,JSON.stringify(head));
 for(const a of advertisers)q('INSERT INTO gh_advertisers267(id,value) VALUES(?,?)',a.id,JSON.stringify(a));
 for(const a of people)q('INSERT INTO gh_directory267(id,value,stamp) VALUES(?,?,1)',a.id,JSON.stringify(a));
}
