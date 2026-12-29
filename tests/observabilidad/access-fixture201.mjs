import {DatabaseSync} from 'node:sqlite';
// Uses the actual DO dispatcher and SQLite, one database per account.
export function accessBinding201(worker,env,previous,t){
 const actors=new Map(),databases=new Map(),signals=[];
 t.after(()=>{for(const db of databases.values())db.close();});
 return {idFromName:name=>name,get(name){
  if(!name.startsWith('private-access-v201:'))return previous.get(name);
  if(!actors.has(name)){
   const db=databases.get(name)||new DatabaseSync(':memory:');databases.set(name,db);
   const state={getWebSockets:tag=>tag==='gld-permissions155'?[{send:message=>signals.push({name,message})}]:[],storage:{sql:{exec(sql,...args){const p=db.prepare(sql);if(p.columns().length){const rows=p.all(...args);return Object.assign(rows,{rowsRead:rows.length,rowsWritten:0});}const r=p.run(...args);return Object.assign([],{rowsRead:0,rowsWritten:r.changes});}},transactionSync(fn){db.exec('BEGIN');try{const out=fn();db.exec('COMMIT');return out;}catch(error){db.exec('ROLLBACK');throw error;}}}};
   actors.set(name,new worker.GldPublicCache119(state,env));
  }
  return {fetch:req=>actors.get(name).fetch(req)};
 },signals,restart(){actors.clear();},seedAccess(sid,value){
  const name='private-access-v201:'+sid;
  const db=databases.get(name);
  if(!db)throw Error('Primero debe existir la autoridad de acceso');
  db.prepare('INSERT INTO private_access201(slot,value) VALUES(1,?) ON CONFLICT(slot) DO UPDATE SET value=excluded.value').run(JSON.stringify(value));
  actors.delete(name);
 }};
}

import assert from 'node:assert/strict';
export function setupRoles192(t,implementation,versionedAccounts=false){
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 const roleSignals=[],alarms=[];const state={id:'internal-role-directory-v192',getWebSockets:tag=>tag==='gld-permissions155'?[{send:message=>roleSignals.push(message)}]:[],storage:{sql:{exec(statement,...args){const p=sql.prepare(statement);if(p.columns().length){const rows=p.all(...args);return Object.assign(rows,{rowsRead:rows.length,rowsWritten:0});}const result=p.run(...args);return Object.assign([],{rowsRead:0,rowsWritten:result.changes});}},async setAlarm(at){alarms.push(at);},async deleteAlarm(){alarms.push(null);},transactionSync(fn){sql.exec('BEGIN');try{const value=fn();sql.exec('COMMIT');return value;}catch(e){sql.exec('ROLLBACK');throw e;}}}};
 const rows={anunciantes:new Map(),configuracion:new Map(),suscriptor_anunciante:new Map(),anunciantes_administracion:new Map(),superadmins:new Map([['P',{id:'P',suscriptor_id:'P',rol:'SUPERADMIN_PRINCIPAL',activo:true}],['A',{id:'A',suscriptor_id:'A',rol:'ADMIN_LOCAL',activo:true}]]),personal_comercial:new Map(),suscriptores:new Map([['A',{id:'A',suscriptor_id:'A',nombre:'Persona A',mail:'a@example.invalid',activo:true,clave:'NO_PERSISTIR'}]])};
 for(const c of ['publicidades','publicidad_estado','eventos','actividades','promos','empleos','solicitudes_anunciante','anunciantes_sedes','farmacias_ciclos','farmacias_ciclo_sedes','farmacias_participantes','efemerides_bis'])rows[c]??=new Map();
 const calls=[],writes=[],commits=[],conditions=[];let failAfterCommit=false,failBeforeCommit=false;let pause,holdCommit;
 const db={
  async queryEqual(c,k,v){calls.push(["query",c,k,v]);return structuredClone([...rows[c].values()].filter(row=>row[k]===v));},
  async cachedSubscriberProjection(id){return rows.suscriptores.get(id)||null;},
  async get(c,id){calls.push(['get',c,id]);return structuredClone(rows[c]?.get(id)||null);},
  async getVersioned(c,id){const doc=await this.get(c,id);return {doc,updateTime:doc?(versionedAccounts&&['publicidades','publicidad_estado','eventos','actividades','promos','empleos','solicitudes_anunciante','anunciantes_sedes','farmacias_ciclos','farmacias_ciclo_sedes','farmacias_participantes','efemerides_bis','suscriptores'].includes(c)?version(c,id):c==='suscriptores'?'2026-12-12T04:00:00.000000000Z':'revision'):undefined};},
  async listCollection(c){calls.push(['list',c]);if(pause){const pending=pause;pause=null;await pending;}return [...rows[c].values()].map(x=>structuredClone(x));},
  async patch(c,id,patch){if(failBeforeCommit){failBeforeCommit=false;throw Error('Interrupción antes del commit');}writes.push(['patch',c,id]);const row={...rows[c].get(id),...patch,id};rows[c].set(id,row);if(failAfterCommit){failAfterCommit=false;throw Error('Respuesta perdida después del commit');}return structuredClone(row);},
  async delete(c,id){writes.push(['delete',c,id]);rows[c].delete(id);return true;},
  async commitPatches(entries){if(holdCommit)await holdCommit();const saved=[];for(const e of entries){if(e.remove){rows[e.collection].delete(e.id);saved.push(null);}else{const row={...rows[e.collection].get(e.id),...e.patch,id:e.id};rows[e.collection].set(e.id,row);saved.push(structuredClone(row));}}writes.push(['commit']);commits.push(entries.length);if(failAfterCommit){failAfterCommit=false;throw Error('Respuesta perdida después del commit');}return saved;}
 };
 const kv=new Map();
 const setTerritory=data=>kv.set('territorio:public:v1',JSON.stringify(data));
 let territory={paises:[{pais_id:'ARG'}],provincias:[{provincia_id:'BUE',pais_id:'ARG'}],ciudades:[{ciudad_id:'DOL',provincia_id:'BUE',pais_id:'ARG'},{ciudad_id:'BAL',provincia_id:'BUE',pais_id:'ARG'}]};
 setTerritory(territory);
 const env={SERVER_SECRET:'ensayo-aislado192',GLD_CACHE_KV:{get:async k=>kv.get(k)||null,put:async(k,v)=>kv.set(k,v),delete:async k=>kv.delete(k)}};
 let seq=0;const versions=new Map(),version=(c,id)=>{const key=c+'/'+id;if(!versions.has(key))versions.set(key,'2026-12-12T04:00:00.000000000Z');return versions.get(key);};
 const sourceFactory=report=>{
  const roleVersion=c=>c==='superadmins'||c==='configuracion';
  const publish=(c,id,change=false)=>{if(!versionedAccounts&&!roleVersion(c))return;if(change)versions.set(c+'/'+id,new Date(Date.UTC(2026,11,12,4,0,++seq)).toISOString().replace('.000Z','.000000000Z'));(report.source_versions119??={})[c+'/'+id]=version(c,id);implementation.exactProfile267?.set(report,{...report.source_versions119});};
  const check=(c,id,o={})=>{if(roleVersion(c))conditions.push({c,id,options:structuredClone(o)});if(roleVersion(c)&&o.mustNotExist)assert(!rows[c].has(id));if(o.updateTime&&(roleVersion(c)||versionedAccounts&&['suscriptores','suscriptor_favoritos','suscriptor_identidades','publicidades','publicidad_estado','eventos','actividades','promos','empleos','solicitudes_anunciante','anunciantes_sedes','farmacias_ciclos','farmacias_ciclo_sedes','farmacias_participantes','efemerides_bis'].includes(c)))assert.equal(o.updateTime,version(c,id));};
  return {...db,async listCollection(c){const result=await db.listCollection(c);for(const row of result)publish(c,row.id);return result;},async get(c,id){const row=await db.get(c,id);if(row)publish(c,id);return row;},...(versionedAccounts?{async getVersionedMany(c,ids){return Promise.all(ids.map(async id=>{const doc=await db.get(c,id);publish(c,id);return {doc,updateTime:doc?version(c,id):undefined};}));}}:{}),async patch(c,id,patch,options){check(c,id,options);const n=writes.length;try{return await db.patch(c,id,patch,options);}finally{if(writes.length>n)publish(c,id,true);}},async commitPatches(entries){for(const e of entries)check(e.collection,e.id,e.options);const n=writes.length;try{return await db.commitPatches(entries);}finally{if(writes.length>n)for(const e of entries)publish(e.collection,e.id,true);}}};
 };
 let actor=new implementation.PrivateRoles192(state,env,sourceFactory);
 const details=new Map(),detailJobs=new Map(),detailCalls=[];let failDetail=false;
 t.after(()=>{for(const value of details.values())value.sql.close();});
 env.GLD_PUBLIC_CACHE={idFromName:name=>name,get(name){
  if(name.startsWith('guide-save-v132:')){
   const aid=name.slice('guide-save-v132:'.length);
   if(!details.has(aid)){
    const detailSql=new DatabaseSync(':memory:');let detailAlarm=null;
    const storage={sql:{exec(statement,...args){const p=detailSql.prepare(statement);if(p.columns().length){const rows=p.all(...args);return Object.assign(rows,{rowsRead:rows.length,rowsWritten:0});}const result=p.run(...args);return Object.assign([],{rowsRead:0,rowsWritten:result.changes});}},transactionSync(fn){detailSql.exec('BEGIN');try{const value=fn();detailSql.exec('COMMIT');return value;}catch(error){detailSql.exec('ROLLBACK');throw error;}},
     async get(key){assert.equal(key,'commerce-preparation209');return detailJobs.get(aid);},async put(key,value){assert.equal(key,'commerce-preparation209');detailJobs.set(aid,structuredClone(value));},async delete(key){assert.equal(key,'commerce-preparation209');detailJobs.delete(aid);},async getAlarm(){return detailAlarm;},async setAlarm(at){detailAlarm=at;}};
    details.set(aid,{sql:detailSql,actor:new implementation.GldPublicCache119({id:name,storage},env)});
   }
   return {fetch:async req=>{const body=await req.json();assert.equal(body.op,'gh-detail-invalidate204');assert.equal(body.aid,aid);detailCalls.push(aid);
    if(failDetail){failDetail=false;return Response.json({error:'Interrupción de confirmación GH'},{status:503});}
    return details.get(aid).actor.ghDetail204(body);
   }};
  }
  assert.equal(name,'internal-role-directory-v192');return {fetch:async req=>actor.fetch(await req.json())};
 }};
 env.GLD_PUBLIC_CACHE=accessBinding201(implementation,env,env.GLD_PUBLIC_CACHE,t);
 const sourceDb=implementation.roleSourceDb192(db,env);
 const call=async(path,params={},auth=true,body=null,claims={})=>{
  const token=await implementation.issue2(env,{sid:'P',rol:'SUPERADMIN_PRINCIPAL',persistent:true,sv:0,...claims});
  const url=new URL('https://ensayo.invalid/superadmin/'+path);for(const[k,v]of Object.entries(params))url.searchParams.set(k,v);
  const request=new Request(url,{method:body?'POST':'GET',headers:{...(auth?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
  const report={operations:{}};env.__gldRequestReport119=report;
  const route=['roles','access'].includes(path)?implementation.roleRoutes155:implementation.rolesInternosRoute188;
  try{
   const response=await route({path:url.pathname,request,url,env,db:sourceDb,cache:{get:async key=>key==='territorio:public:v1'?structuredClone(territory):null,put:async(key,value)=>kv.set(key,JSON.stringify(value))}});
   return {status:response.status,body:await response.json(),report};
  }catch(error){if(!error.status)throw error;return {status:error.status,body:{message:error.message},report};}
 };
 return {sql,env,db,sourceDb,rows,calls,writes,commits,conditions,roleSignals,alarms,detailJobs,detailCalls,failDetailOnce(){failDetail=true;},seedPreparedRelation(c,id,row){rows[c].set(id,row);actor.put(c,id,row);const report={source_versions119:{[c+'/'+id]:version(c,id)}};implementation.exactProfile267?.set(report,report.source_versions119);actor.revision267(c,id,{__gldRequestReport119:report});},async alarm(){const durable=new implementation.GldPublicCache119(state,env);durable.privateRoles192=actor;await durable.alarm();},call,setTerritory(data){territory=structuredClone(data);setTerritory(territory);},holdCommit(fn){holdCommit=fn;},restart(){actor=new implementation.PrivateRoles192(state,env,sourceFactory);},failCommit(){failAfterCommit=true;},failBeforeCommit(){failBeforeCommit=true;},pauseReads(p){pause=p;}};
}
