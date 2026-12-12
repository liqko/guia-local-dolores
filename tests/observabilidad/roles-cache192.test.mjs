import {accessBinding201} from './access-fixture201.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
import {source} from './worker-source.mjs';
const worker=await import('data:text/javascript;base64,'+Buffer.from(source+'\nexport {ownerTeamRoute159,rolesInternosRoute188,roleRoutes155,roleActor192,issue2,issueSession,subscriberSessionState,subscriberLoginV2,verifySubscriberSessionRaw143,verifyAdminUncached138,withPrivateCacheV46,requestDb119,sessionAllows,advertiserActionGate155,advertiserActionRoute155,permissionSignalRoute155,delegableActions155,employmentScope155,roleGate155,roleCanAssign155,publicationRecentActions155,publicationRecentScope155,publicationRecentVisible155,adminEfemScope155,adminEfemVisible155,applyAdvertiserRoleCaps155,roleActionStatus155,delegatedCatalogRead155,scopedSubscriberRow155,farmAdminAllowed155};').toString('base64'));
function setup(t,implementation=worker){
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 const roleSignals=[];const state={getWebSockets:tag=>tag==='gld-permissions155'?[{send:message=>roleSignals.push(message)}]:[],storage:{sql:{exec(statement,...args){const p=sql.prepare(statement);if(p.columns().length){const rows=p.all(...args);return Object.assign(rows,{rowsRead:rows.length,rowsWritten:0});}const result=p.run(...args);return Object.assign([],{rowsRead:0,rowsWritten:result.changes});}},transactionSync(fn){sql.exec('BEGIN');try{const value=fn();sql.exec('COMMIT');return value;}catch(e){sql.exec('ROLLBACK');throw e;}}}};
 const rows={anunciantes:new Map(),configuracion:new Map(),suscriptor_anunciante:new Map(),anunciantes_administracion:new Map(),superadmins:new Map([['P',{id:'P',suscriptor_id:'P',rol:'SUPERADMIN_PRINCIPAL',activo:true}],['A',{id:'A',suscriptor_id:'A',rol:'ADMIN_LOCAL',activo:true}]]),personal_comercial:new Map(),suscriptores:new Map([['A',{id:'A',suscriptor_id:'A',nombre:'Persona A',mail:'a@example.invalid',activo:true,clave:'NO_PERSISTIR'}]])};
 const calls=[],writes=[];let failAfterCommit=false;let pause,holdCommit;
 const db={
  async queryEqual(c,k,v){calls.push(["query",c,k,v]);return structuredClone([...rows[c].values()].filter(row=>row[k]===v));},
  async cachedSubscriberProjection(id){return rows.suscriptores.get(id)||null;},
  async get(c,id){calls.push(['get',c,id]);return structuredClone(rows[c]?.get(id)||null);},
  async getVersioned(c,id){return {doc:await this.get(c,id),updateTime:'revision'};},
  async listCollection(c){calls.push(['list',c]);if(pause){const pending=pause;pause=null;await pending;}return [...rows[c].values()].map(x=>structuredClone(x));},
  async patch(c,id,patch){writes.push(['patch',c,id]);const row={...rows[c].get(id),...patch,id};rows[c].set(id,row);if(failAfterCommit){failAfterCommit=false;throw Error('Respuesta perdida después del commit');}return structuredClone(row);},
  async delete(c,id){writes.push(['delete',c,id]);rows[c].delete(id);return true;},
  async commitPatches(entries){if(holdCommit)await holdCommit();const saved=[];for(const e of entries){if(e.remove){rows[e.collection].delete(e.id);saved.push(null);}else{const row={...rows[e.collection].get(e.id),...e.patch,id:e.id};rows[e.collection].set(e.id,row);saved.push(structuredClone(row));}}writes.push(['commit']);if(failAfterCommit){failAfterCommit=false;throw Error('Respuesta perdida después del commit');}return saved;}
 };
 const kv=new Map();const env={SERVER_SECRET:'ensayo-aislado192',GLD_CACHE_KV:{get:async k=>kv.get(k)||null,put:async(k,v)=>kv.set(k,v),delete:async k=>kv.delete(k)}};
 let actor=new implementation.PrivateRoles192(state,env,()=>db);
 env.GLD_PUBLIC_CACHE={idFromName:name=>name,get(name){assert.equal(name,'internal-role-directory-v192');return {fetch:async req=>actor.fetch(await req.json())};}};
 env.GLD_PUBLIC_CACHE=accessBinding201(implementation,env,env.GLD_PUBLIC_CACHE,t);
 const sourceDb=implementation.roleSourceDb192(db,env);
 const call=async(path,params={},auth=true,body=null,claims={})=>{
  const token=await implementation.issue2(env,{sid:'P',rol:'SUPERADMIN_PRINCIPAL',persistent:true,sv:0,...claims});
  const url=new URL('https://ensayo.invalid/superadmin/'+path);for(const[k,v]of Object.entries(params))url.searchParams.set(k,v);
  const request=new Request(url,{method:body?'POST':'GET',headers:{...(auth?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
  const report={operations:{}};env.__gldRequestReport119=report;
  const route=['roles','access'].includes(path)?implementation.roleRoutes155:implementation.rolesInternosRoute188;
  try{
   const response=await route({path:url.pathname,request,url,env,db:sourceDb,cache:{get:async key=>key==='territorio:public:v1'?{ciudades:[{ciudad_id:'DOL'},{ciudad_id:'BAL'}]}:null,put:async(key,value)=>kv.set(key,JSON.stringify(value))}});
   return {status:response.status,body:await response.json(),report};
  }catch(error){if(!error.status)throw error;return {status:error.status,body:{message:error.message},report};}
 };
 return {sql,env,db,sourceDb,rows,calls,writes,roleSignals,call,holdCommit(fn){holdCommit=fn;},restart(){actor=new implementation.PrivateRoles192(state,env,()=>db);},failCommit(){failAfterCommit=true;},pauseReads(p){pause=p;}};
}
test('listado, persona, supervisor y ausencias comparten una copia durable; reapertura cero lecturas fuente',async t=>{
 const h=setup(t);
 let r=await h.call('internal-roles/list');assert.equal(r.status,200);assert.equal(h.calls.length,3);
 assert.equal(r.report.operations['listCollection:superadmins'].calls,1);
 assert.equal(r.report.operations['listCollection:personal_comercial'].calls,1);
 const before=h.calls.length;
 for(let i=0;i<2;i++){
  r=await h.call('internal-roles/person',{suscriptor_id:'A'});assert.deepEqual(r.body.roles,[{rol:'MODERADOR',activo:true}]);
  r=await h.call('commercial/personnel',{suscriptor_id:'A',rol:'SUPERVISOR'});assert.equal(r.body.personal,null);assert.deepEqual(r.body.team,[]);
 }
 assert.equal(h.calls.length,before);h.restart();await h.call('internal-roles/list');assert.equal(h.calls.length,before);
 assert(!h.calls.some(x=>x[0]==='get'&&x[1]==='personal_comercial'));
 assert(!JSON.stringify(h.sql.prepare('SELECT * FROM gh_roles192_rows').all()).includes('NO_PERSISTIR'));
});
test('persona sin roles ni suscripción: ausencia recordada, sin consultar cada asignación posible',async t=>{
 const h=setup(t);await h.call('internal-roles/person',{suscriptor_id:'NO_EXISTE'});assert.equal(h.calls.length,3);
 await h.call('internal-roles/person',{suscriptor_id:'NO_EXISTE'});assert.equal(h.calls.length,3);
 assert.deepEqual(h.calls,[['list','superadmins'],['list','personal_comercial'],['get','suscriptores','NO_EXISTE']]);
 await h.sourceDb.patch('suscriptores','NO_EXISTE',{suscriptor_id:'NO_EXISTE',nombre:'Alta',activo:true});
 const r=await h.call('internal-roles/person',{suscriptor_id:'NO_EXISTE'});assert.equal(r.body.suscriptor_activo,true);assert.equal(h.calls.length,3);
});
test('altas, cambios, bajas y asignación de equipo actualizan la misma copia sin reconstruir ni perder otro rol',async t=>{
 const h=setup(t);await h.call('internal-roles/list');const n=h.calls.length;
 await h.sourceDb.patch('personal_comercial','A__VENDEDOR',{suscriptor_id:'A',rol:'VENDEDOR',activo:true,supervisor_id:'B'});
 await h.sourceDb.patch('personal_comercial','A__SUPERVISOR',{suscriptor_id:'A',rol:'SUPERVISOR',activo:true});
 let r=await h.call('internal-roles/person',{suscriptor_id:'A'});assert.equal(r.body.roles.length,3);
 await h.sourceDb.delete('personal_comercial','A__VENDEDOR');
 r=await h.call('internal-roles/person',{suscriptor_id:'A'});assert.deepEqual(r.body.roles.map(x=>x.rol),['MODERADOR','SUPERVISOR']);
 await h.sourceDb.patch('suscriptores','A',{activo:false,nombre:'Cambio'});
 r=await h.call('internal-roles/list');assert(r.body.results.every(x=>x.activo===false&&x.nombre==='Cambio'));
 await h.sourceDb.patch('personal_comercial','C__VENDEDOR',{suscriptor_id:'C',rol:'VENDEDOR',activo:true,supervisor_id:'A'});
 r=await h.call('commercial/personnel',{suscriptor_id:'A',rol:'SUPERVISOR'});assert.equal(r.body.team[0].suscriptor_id,'C');
 await h.sourceDb.commitPatches([{collection:'personal_comercial',id:'C__VENDEDOR',patch:{supervisor_id:'B'}},{collection:'superadmins',id:'A',remove:true}]);
 r=await h.call('commercial/personnel',{suscriptor_id:'A',rol:'SUPERVISOR'});assert.deepEqual(r.body.team,[]);
 r=await h.call('internal-roles/person',{suscriptor_id:'A'});assert.deepEqual(r.body.roles.map(x=>x.rol),['SUPERVISOR']);
 assert.equal(h.calls.length,n);
});
test('respuesta de escritura perdida: reconciliar registro afectado sin repetir la escritura',async t=>{
 const h=setup(t);await h.call('internal-roles/list');const n=h.calls.length;
 h.failCommit();await assert.rejects(h.sourceDb.patch('personal_comercial','A__VENDEDOR',{suscriptor_id:'A',rol:'VENDEDOR',activo:true}));
 h.restart();let r=await h.call('internal-roles/person',{suscriptor_id:'A'});
 assert(r.body.roles.some(x=>x.rol==='VENDEDOR'));assert.equal(h.calls.length,n+1);assert.equal(h.writes.length,1);
 await h.call('internal-roles/person',{suscriptor_id:'A'});assert.equal(h.calls.length,n+1);
 assert.equal(h.sql.prepare("SELECT * FROM gh_roles192_meta WHERE key='pending'").all().length,0);
});
test('solicitudes concurrentes inicializan una vez; escritura y lectura no se intercalan en la copia',async t=>{
 const h=setup(t);let release;const paused=new Promise(resolve=>{release=resolve;});h.pauseReads(paused);
 const a=h.call('internal-roles/person',{suscriptor_id:'A'}),b=h.call('internal-roles/person',{suscriptor_id:'A'});
 await new Promise(resolve=>setImmediate(resolve));release();await Promise.all([a,b]);assert.equal(h.calls.length,3);
 await Promise.all([h.sourceDb.patch('personal_comercial','A__VENDEDOR',{suscriptor_id:'A',rol:'VENDEDOR',activo:true}),h.call('internal-roles/person',{suscriptor_id:'A'})]);
 const r=await h.call('internal-roles/person',{suscriptor_id:'A'});assert(r.body.roles.some(x=>x.rol==='VENDEDOR'));assert.equal(h.calls.length,3);
});
test('autorización se comprueba antes de acceder a la copia; sesión revocada no recibe datos',async t=>{
 const h=setup(t);let r=await h.call('internal-roles/list',{},false);assert.equal(r.status,401);assert.equal(h.calls.length,0);
 // Revocación de la cuenta principal: la copia no sustituye el estado de sesión.
 h.env.GLD_CACHE_KV.get=async key=>key==='subscriber:session-state:v1:P'?JSON.stringify({deleted:true,version:1}):null;
 r=await h.call('internal-roles/list');assert.equal(r.status,401);assert.equal(h.calls.length,0);
 const token=await worker.issue2(h.env,{sid:'P',rol:'SUPERADMIN',persistent:true,sv:0});
 const url=new URL('https://ensayo.invalid/superadmin/internal-roles/list');
 const response=await worker.rolesInternosRoute188({path:url.pathname,url,request:new Request(url,{headers:{Authorization:'Bearer '+token}}),env:h.env,db:h.sourceDb,cache:{get:async key=>key==='territorio:public:v1'?{ciudades:[{ciudad_id:'DOL'}]}:null,put:async(key,value)=>kv.set(key,JSON.stringify(value))}});
 assert([401,403].includes(response.status));assert.equal(h.calls.length,0);
});

test('guardar desde la ruta real actualiza copia y revoca sesiones sin leer ausencias en Firestore',async t=>{
 const h=setup(t);await h.call('internal-roles/list');const n=h.calls.length;
 const saved=await h.call('commercial/personnel',{},true,{suscriptor_id:'A',rol:'VENDEDOR',activo:true,comision_porcentaje:5,comision_supervision_porcentaje:0,supervisor_id:'',ciudades:[]});
 assert.equal(saved.status,200);assert.equal(h.writes.length,1);
 const state=await worker.subscriberSessionState(h.env,'A');assert.equal(state.version,1);
 const result=await h.call('internal-roles/person',{suscriptor_id:'A'});assert(result.body.roles.some(x=>x.rol==='VENDEDOR'));assert.equal(h.calls.length,n);
});
test('commit parcial no borra campos de una proyección conocida y la baja de suscriptor se refleja',async t=>{
 const h=setup(t);await h.call('internal-roles/list');const n=h.calls.length;
 const old=h.db.commitPatches;h.db.commitPatches=async entries=>{await old(entries);return entries.map(e=>({...e.patch,id:e.id}));};
 await h.sourceDb.commitPatches([{collection:'suscriptores',id:'A',patch:{activo:false}}]);
 const r=await h.call('internal-roles/list');assert(r.body.results.every(x=>x.nombre==='Persona A'&&x.activo===false));
 await h.sourceDb.delete('suscriptores','A');const gone=await h.call('internal-roles/person',{suscriptor_id:'A'});assert.equal(gone.body.suscriptor_activo,false);assert.equal(h.calls.length,n);
});

test('consolidado conserva guardado conjunto: tres roles, un commit y copia actualizada sin lecturas repetidas',async t=>{
 const h=setup(t);await h.call('internal-roles/list');const n=h.calls.length;
 const roles={MODERADOR:{activo:true,ciudades:['DOL'],permisos:{moderacion:{EVENTO:true}}},SUPERVISOR:{activo:true,ciudades:['DOL'],comision_porcentaje:2,comision_supervision_porcentaje:1},VENDEDOR:{activo:true,ciudades:['DOL'],comision_porcentaje:3,comision_supervision_porcentaje:0}};
 const result=await h.call('internal-roles/bulk',{},true,{suscriptor_id:'A',roles});
 assert.equal(result.status,200);assert.equal(result.body.actualizados,3);assert.deepEqual(h.writes,[['commit']]);
 const read=await h.call('internal-roles/person',{suscriptor_id:'A'});assert.deepEqual(read.body.roles.map(x=>x.rol),['MODERADOR','VENDEDOR','SUPERVISOR']);assert.equal(h.calls.length,n);
});

test('P4-0025: autoridad preparada de vínculos, más de 500, lectura sin Firestore y recuperación sin repetir escritura',async t=>{
 const h=setup(t);
 const prepare=()=>h.sourceDb.prepareRelationshipAuthority192(),read=filter=>h.sourceDb.relationshipAuthority192(filter);
 h.rows.anunciantes_administracion.set('A',{id:'A',revision_titularidad:'R1',nivel:3,funcionalidades:'EVENTOS'});
 for(let i=0;i<625;i++)h.rows.suscriptor_anunciante.set('R'+i,{id:'R'+i,suscriptor_id:'S'+i,anunciante_id:'A',rol:'MANAGER',activo:true,permisos:'EVENTOS'});
 await assert.rejects(read({aid:'A'}),e=>e.status===503);assert.equal(h.calls.length,0);
 const ready=await prepare();assert.equal(ready.relations,625);
 const calls=h.calls.length;
 assert.equal((await read({aid:'A'})).rows.length,625);
 assert.equal((await read({sid:'S624'})).rows.length,1);
 assert.equal((await read({sid:'NO_EXISTE'})).rows.length,0);
 h.restart();await prepare();assert.equal((await read({aid:'A'})).rows.length,625);assert.equal(h.calls.length,calls);
 await h.sourceDb.commitPatches([{collection:'suscriptor_anunciante',id:'R624',before:h.rows.suscriptor_anunciante.get('R624'),patch:{activo:false}},{collection:'anunciantes_administracion',id:'A',before:h.rows.anunciantes_administracion.get('A'),patch:{nivel:6,funcionalidades:'PROMOS',revision_titularidad:'R2'}}]);
 const result=await read({sid:'S624'});assert.equal(result.rows[0].activo,false);assert.equal(result.administration.A.nivel,6);assert.equal(result.administration.A.funcionalidades,'PROMOS');assert.equal(h.calls.length,calls);
 h.failCommit();await assert.rejects(h.sourceDb.patch('suscriptor_anunciante','R1',{activo:false}));
 const writes=h.writes.length;await assert.rejects(read({sid:'S1'}),e=>e.status===503);assert.equal(h.calls.length,calls);
 h.restart();await prepare();assert.equal((await read({sid:'S1'})).rows[0].activo,false);assert.equal(h.writes.length,writes);assert.equal(h.calls.length,calls+1);
 t.diagnostic(JSON.stringify({relations:625,source_reads_preparation:calls,source_reads_routine:0,recovery_reads:1,repeated_writes:0}));
});


test('matriz durable: revisión transaccional, revocación de sesión abierta y recuperación sin duplicar Firestore',async t=>{
 const h=setup(t),action='Eventos.aprobar';
 const prepare=()=>worker.roleActor192(h.env,{kind:'prepare-authorization'});
 assert.equal((await h.call('roles')).status,503);
 assert.equal(h.calls.length,0);
 await prepare();
 assert.deepEqual(h.calls,[['list','superadmins'],['get','configuracion','roles_permisos_v155']]);
 const first=await h.call('roles');
 assert.equal(first.status,200);
 assert.deepEqual(first.body.matriz.anunciantes.map(row=>row.rol),['PROPIETARIO','ADMINISTRADOR','MANAGER']);
 assert.deepEqual(first.body.perfiles,['SUPERADMIN','ADMINISTRADOR','LIDER_TERRITORIAL','ASESOR_COMERCIAL']);
 assert.deepEqual(first.body.perfiles_historicos,['MODERADOR','VENDEDOR']);
 const claims={sid:'A',rol:'ADMIN_LOCAL',perfil:'MODERADOR',ciudades:['DOL'],permisos:{acciones:[action]}};
 const old=await worker.issue2(h.env,{...claims,sv:0});
 const verify=async token=>worker.verifyAdminUncached138(h.env,new Request('https://ensayo.invalid/superadmin/dashboard',{headers:{Authorization:'Bearer '+token}}));
 assert.equal((await verify(old)).ok,true);
 const proposed={roles:{...first.body.roles,MODERADOR:[]},revision:first.body.revision};
 const changed=await h.call('roles',{},true,proposed);
 assert.equal(changed.status,200);assert.deepEqual(h.roleSignals,['revalidate']);
 assert.notEqual(changed.body.revision,first.body.revision);
 assert.equal((await verify(old)).ok,false);
 const writes=h.writes.length,repeat=await h.call('roles',{},true,proposed);
 assert.equal(repeat.status,200);assert.equal(h.writes.length,writes);assert.deepEqual(h.roleSignals,['revalidate']);
 assert.equal((await h.call('roles',{},true,{...proposed,roles:first.body.roles})).status,409);
 h.restart();
 assert.deepEqual((await h.call('roles')).body.roles.MODERADOR,[]);
 assert.equal(h.calls.length,2);
 h.failCommit();
 const restore={roles:first.body.roles,revision:changed.body.revision};
 assert.equal((await h.call('roles',{},true,restore)).status,503);
 assert.equal((await h.call('roles')).status,503);
 const recovered=await h.call('roles',{},true,restore);
 assert.equal(recovered.status,200);
 assert.equal(h.writes.length,writes+1);
 assert.equal(h.calls.length,3);
 assert.equal((await verify(old)).ok,false);
 t.diagnostic(JSON.stringify({policy_change:changed.report,identical:measured(repeat.report),recovery:measured(recovered.report)}));
});
function measured(report){return {operations:report.operations,admin_store126:report.admin_store126,auth_store201:report.auth_store201};}

test('asignación vigente y jurisdicción: alta, cambio, revocación, ciudades ajenas y guardado idéntico',async t=>{
 const h=setup(t);
 await worker.roleActor192(h.env,{kind:'prepare-authorization'});
 const principal={perfil:'ADMINISTRADOR',activo:true,ciudades:['DOL'],acciones:['Personal.asignar moderadores','Eventos.aprobar']};
 const grant=await h.call('access',{},true,{suscriptor_id:'A',...principal});
 assert.equal(grant.status,200);
 const row=h.rows.superadmins.get('A');
 const administrator={sid:'A',rol:'ADMIN_LOCAL',perfil:'ADMINISTRADOR',ciudades:['DOL'],permisos:{acciones:principal.acciones},access_revision:row.access_revision};
 h.rows.suscriptores.set('B',{id:'B',suscriptor_id:'B',activo:true});
 const moderator={suscriptor_id:'B',perfil:'MODERADOR',activo:true,ciudades:['BAL'],acciones:['Eventos.aprobar']};
 assert.equal((await h.call('access',{},true,moderator,administrator)).status,403);
 const allowed=await h.call('access',{},true,{...moderator,ciudades:['DOL']},administrator);
 assert.equal(allowed.status,200);
 const noOp=await h.call('access',{},true,{...moderator,ciudades:['DOL']},administrator);
 assert.equal(noOp.body.updated,false);
 const elevated=await h.call('access',{},true,{...moderator,ciudades:['DOL'],acciones:['Eventos.rechazar']},administrator);
 assert.equal(elevated.status,403);
 const previouslyAuthorized=await worker.issue2(h.env,{sid:'B',rol:'ADMIN_LOCAL',perfil:'MODERADOR',ciudades:['DOL'],permisos:{acciones:moderator.acciones},sv:0,access_revision:h.rows.superadmins.get('B').access_revision});
 assert.equal((await h.call('access',{},true,moderator)).status,200);
 assert.equal((await h.call('access',{suscriptor_id:'B'},true,null,administrator)).status,403);
 assert.equal((await worker.verifyAdminUncached138(h.env,new Request('https://ensayo.invalid/superadmin/dashboard',{headers:{Authorization:'Bearer '+previouslyAuthorized}}))).ok,false);
 assert.equal((await h.call('access',{},true,{...moderator,activo:false})).status,200);
 assert.equal(h.writes.length,4);
 t.diagnostic(JSON.stringify({assignment:measured(allowed.report),identical:measured(noOp.report)}));
});

test('circuito durable de vínculos: una revocación por persona, ingreso concurrente y recuperación tras perder el acuse',async t=>{
 const h=setup(t),sid='A',aid='NEGOCIO';
 const relation={id:'R',suscriptor_id:sid,anunciante_id:aid,rol:'MANAGER',activo:true,permisos:'EVENTOS',permisos_definidos:true};
 const admin={id:aid,funcionalidades:'EVENTOS',revision_titularidad:'r1'};
 h.rows.suscriptor_anunciante.set(relation.id,relation);h.rows.anunciantes_administracion.set(aid,admin);
 await h.sourceDb.prepareRelationshipAuthority192();
 const token=await worker.issueSession(h.env,{sid,sv:0,auth:[relation]});
 const check=token=>worker.verifySubscriberSessionRaw143(h.env,new Request('https://ensayo.invalid/commerce',{headers:{Authorization:'Bearer '+token}}));
 assert.equal((await check(token)).ok,true);
 const report={operations:{}};
 h.env.__gldRequestReport119=report;
 const db=worker.withPrivateCacheV46(worker.requestDb119(h.sourceDb,report),h.env);
 const getGeneration=()=>worker.subscriberSessionState(h.env,sid);
 const mutate=(before,config,revision,activo)=>db.commitPatches([
  {collection:'suscriptor_anunciante',id:'R',before,patch:{activo},options:{updateTime:'revision'}},
  {collection:'anunciantes_administracion',id:aid,before:config,patch:{revision_titularidad:revision},options:{updateTime:'revision'}}
 ]);
 let unblock,started;
 const entered=new Promise(resolve=>{started=resolve;});
 h.holdCommit(()=>new Promise(resolve=>{unblock=resolve;started();}));
 const pending=mutate(relation,admin,'r2',false);
 await entered;
 assert.equal((await check(token)).ok,false);
 assert.equal((await getGeneration()).version,1);
 assert.deepEqual(h.env.GLD_PUBLIC_CACHE.signals,[{name:'private-access-v201:'+sid,message:'revalidate'}]);
 let readFinished=false;
 const login=()=>worker.subscriberLoginV2({env:h.env,db:{...h.sourceDb,loginAccount:async()=>h.rows.suscriptores.get(sid)},body:{mail:'a@example.invalid',clave:'credencial-fixture'}});
 const concurrent=login().then(result=>{readFinished=true;return result;});
 await new Promise(resolve=>setImmediate(resolve));assert.equal(readFinished,false);
 unblock();await pending;
 assert.equal(report.auth_store201.rows_written,1);
 const during=await concurrent;
 assert.equal(during.success,true);
 assert.equal(worker.sessionAllows(await check(during.token),aid,'eventos'),false);
 assert.equal((await getGeneration()).version,1);
 assert.equal(h.calls.length,3);
 t.diagnostic(JSON.stringify({relation_commit:measured(report),source_writes:h.writes.length}));
 h.holdCommit(null);h.failCommit();
 await assert.rejects(mutate(h.rows.suscriptor_anunciante.get('R'),h.rows.anunciantes_administracion.get(aid),'r3',true));
 assert.equal((await getGeneration()).version,2);
 await assert.rejects(h.sourceDb.relationshipAuthority192({sid}),error=>error.status===503);
 assert.equal(h.calls.length,3);
 const writes=h.writes.length;
 h.restart();await h.sourceDb.prepareRelationshipAuthority192();
 assert.equal((await h.sourceDb.relationshipAuthority192({sid})).rows[0].activo,true);
 assert.equal((await getGeneration()).version,2);
 assert.equal(h.calls.length,5);assert.equal(h.writes.length,writes);
});

test('matriz Anunciante: cambio de facultades sobre una sesión abierta, identidad y titularidad protegidas, sin lectura fuente rutinaria',async t=>{
 const h=setup(t),sid='A',aid='NEGOCIO';
 const row={id:'R',suscriptor_id:sid,anunciante_id:aid,rol:'MANAGER',activo:true,permisos:'EVENTOS',permisos_definidos:true};
 h.rows.suscriptor_anunciante.set('R',row);h.rows.anunciantes_administracion.set(aid,{id:aid,funcionalidades:'EVENTOS'});
 await h.sourceDb.prepareRelationshipAuthority192();
 await worker.roleActor192(h.env,{kind:'prepare-authorization'});
 const initial=await h.call('roles');
 assert.equal(initial.status,200);
 const token=await worker.issueSession(h.env,{sid,sv:0,auth:[row]});
 const check=()=>worker.verifySubscriberSessionRaw143(h.env,new Request('https://ensayo.invalid/commerce',{headers:{Authorization:'Bearer '+token}}));
 const initialReads=h.calls.length;
 assert.equal(worker.sessionAllows(await check(),aid,'eventos',{write:true}),true);
 const roles=structuredClone(initial.body.advertiserRoles);
 roles.MANAGER=roles.MANAGER.filter(x=>x!=='eventos');
 const body={roles:initial.body.roles,advertiserRoles:roles,revision:initial.body.revision};
 const saved=await h.call('roles',{},true,body);
 assert.equal(saved.status,200);
 assert.equal(worker.sessionAllows(await check(),aid,'eventos',{write:true}),false);
 const count=h.writes.length,repeat=await h.call('roles',{},true,body);
 assert.equal(repeat.status,200);assert.equal(h.writes.length,count);
 const restore=await h.call('roles',{},true,{...body,advertiserRoles:initial.body.advertiserRoles,revision:saved.body.revision});
 assert.equal(restore.status,200);
 assert.equal(worker.sessionAllows(await check(),aid,'eventos',{write:true}),true);
 assert.equal(worker.sessionAllows(await check(),aid,'publicidad',{write:true}),false,'Las reglas generales no conceden permisos individuales');
 const invalid=structuredClone(initial.body.advertiserRoles);invalid.PROPIETARIO=invalid.PROPIETARIO.filter(x=>x!=='modificar_datos');
 assert.equal((await h.call('roles',{},true,{...body,advertiserRoles:invalid,revision:restore.body.revision})).status,400);
 assert.equal(h.calls.length,initialReads);
 t.diagnostic(JSON.stringify({roleChange:measured(saved.report),noOp:measured(repeat.report),sourceReadsRoutine:h.calls.length-initialReads}));
});

test('PR125: coste incremental de verificar facultades con una sesión vigente, autoridad caliente',async t=>{
 const h=setup(t),sid='A',aid='NEGOCIO';
 const relation={anunciante_id:aid,rol:'MANAGER',activo:true,permisos:'EVENTOS',permisos_definidos:true};
 await h.sourceDb.prepareRelationshipAuthority192();
 const plain=await worker.issueSession(h.env,{sid,sv:0,auth:[]});
 const linked=await worker.issueSession(h.env,{sid,sv:0,auth:[relation]});
 const n=h.calls.length,w=h.writes.length;
 const check=async token=>{
  const report={operations:{}};h.env.__gldRequestReport119=report;
  const session=await worker.verifySubscriberSessionRaw143(h.env,new Request('https://ensayo.invalid/commerce',{headers:{Authorization:'Bearer '+token}}));
  assert.equal(session.ok,true);
  return {session,report:measured(report)};
 };
 const baseline=await check(plain),candidate=await check(linked);
 assert.equal(worker.sessionAllows(candidate.session,aid,'eventos'),true);
 const a=baseline.report.admin_store126?.calls||0,b=candidate.report.admin_store126?.calls||0;
 assert.equal(b-a,1);
 assert.equal(h.calls.length,n);assert.equal(h.writes.length,w);
 assert.deepEqual(candidate.report.operations,{});
 t.diagnostic(JSON.stringify({authorizationBaselineWithoutRelations:baseline.report,authorizationWithRelations:candidate.report,additionalRoleActorCalls:b-a,sourceReads:0,sourceWrites:0}));
});

test('PR125: revocación granular con el mismo token y sin lecturas fuente',async t=>{
 const h=setup(t),aid='NEGOCIO',sid='A';
 await h.sourceDb.prepareRelationshipAuthority192();
 const initial=(await h.call('roles')).body;
 const token=await worker.issueSession(h.env,{sid,sv:0,auth:[{anunciante_id:aid,rol:'MANAGER',activo:true,permisos:'EVENTOS,PROMOS',permisos_definidos:true}]});
 const invoke=async(action,path='/events-new',extra={})=>{
  const url=new URL('https://ensayo.invalid'+path);
  return worker.advertiserActionGate155({path,url,env:h.env,request:new Request(url,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({action,advertiserId:aid,...extra})})});
 };
 assert.equal(await invoke('deletevipevent'),null);
 const rules=structuredClone(initial.advertiserActions);
 rules.MANAGER=rules.MANAGER.filter(key=>!['eventos.eliminar','promos.publicar'].includes(key));
 const before=h.calls.length;
 const saved=await h.call('roles',{},true,{roles:initial.roles,advertiserRoles:initial.advertiserRoles,advertiserActions:rules,revision:initial.revision});
 assert.equal(saved.status,200);
 assert.equal((await invoke('deletevipevent')).status,403);
 assert.equal(await invoke('createvipevent'),null);
 assert.equal(await invoke('updatevipevent'),null);
 const individualToken=await worker.issueSession(h.env,{sid,sv:0,auth:[{anunciante_id:aid,rol:'MANAGER',activo:true,permisos:'EVENTOS,PROMOS',permisos_definidos:true,permisos_accion:['eventos.consultar','eventos.editar','promos.consultar']}]});
 const individual=async(action,extra={})=>{const url=new URL('https://ensayo.invalid/events-new');return worker.advertiserActionGate155({path:url.pathname,url,env:h.env,request:new Request(url,{method:'POST',headers:{Authorization:'Bearer '+individualToken,'Content-Type':'application/json'},body:JSON.stringify({action,advertiserId:aid,...extra})})});};
 assert.equal(await individual('updatevipevent'),null);
 assert.equal((await individual('createvipevent')).status,403);
 assert.equal((await individual('updatevipevent',{payload:{evento_id:'E',pausado:false}})).status,403);
 assert.equal((await invoke('updatepromo','/promos',{payload:{promo_id:'P',pausado:false,promo:'Edición'}})).status,403);
 assert.equal(await invoke('updatepromo','/promos',{payload:{promo_id:'P',promo:'Edición'}}),null);
 assert.equal(h.calls.length,before);
 const reset=await h.call('roles',{},true,{roles:initial.roles,advertiserRoles:initial.advertiserRoles,advertiserActions:initial.advertiserActions,revision:saved.body.revision});
 assert.equal(reset.status,200);assert.equal(await invoke('deletevipevent'),null);
 t.diagnostic(JSON.stringify({sourceReadsRoutine:h.calls.length-before,roleChange:measured(saved.report)}));
});

test('PR125: comparación equivalente de autorización caliente con revisión base',{skip:!process.env.GLD_ROLE_BASE_REF},async t=>{
 const ref=process.env.GLD_ROLE_BASE_REF;
 assert.match(ref,/^[0-9a-f]{40}$/);
 const original=execFileSync('git',['show',ref+':worker/worker.txt'],{encoding:'utf8',maxBuffer:5_000_000});
 const baseline=await import('data:text/javascript;base64,'+Buffer.from(original+'\nexport {roleActor192,issue2,issueSession,subscriberSessionState,verifySubscriberSessionRaw143,sessionAllows};').toString('base64'));
 async function measure(implementation){
  const h=setup(t,implementation),sid='A',aid='NEGOCIO';
  const row={id:'R',suscriptor_id:sid,anunciante_id:aid,rol:'MANAGER',activo:true,permisos:'EVENTOS',permisos_definidos:true};
  h.rows.suscriptor_anunciante.set('R',row);h.rows.anunciantes_administracion.set(aid,{id:aid,funcionalidades:'EVENTOS'});
  await h.sourceDb.prepareRelationshipAuthority192();
  const token=await implementation.issueSession(h.env,{sid,sv:0,auth:[row]});
  const verify=()=>implementation.verifySubscriberSessionRaw143(h.env,new Request('https://ensayo.invalid/commerce',{headers:{Authorization:'Bearer '+token}}));
  assert.equal((await verify()).ok,true);
  const reads=h.calls.length,writes=h.writes.length,report={operations:{}};
  h.env.__gldRequestReport119=report;
  assert.equal(implementation.sessionAllows(await verify(),aid,'eventos',{write:true}),true);
  return {metrics:structuredClone(measured(report)),sourceReads:h.calls.length-reads,sourceWrites:h.writes.length-writes};
 }
 const before=await measure(baseline),after=await measure(worker);
 assert.equal(before.sourceReads,0);assert.equal(after.sourceReads,0);
 assert.equal(before.sourceWrites,0);assert.equal(after.sourceWrites,0);
 assert.deepEqual(after.metrics,before.metrics);
 t.diagnostic(JSON.stringify({baseline:ref,scenario:'same-linked-role-warm-authorization',before,after}));
});

test('PR125: asignación territorial comercial, bloquea jurisdicción ajena sin escribir',async t=>{
 const h=setup(t);
 h.rows.personal_comercial.set('B__SUPERVISOR',{id:'B__SUPERVISOR',suscriptor_id:'B',rol:'SUPERVISOR',activo:true,ciudades:['DOL']});
 h.rows.suscriptores.set('B',{id:'B',suscriptor_id:'B',activo:true});
 await h.call('internal-roles/list');
 const payload={suscriptor_id:'A',rol:'VENDEDOR',activo:true,comision_porcentaje:5,comision_supervision_porcentaje:0,supervisor_id:'B',ciudades:['BAL']};
 const before=h.writes.length;
 const refused=await h.call('commercial/personnel',{},true,payload);
 assert.equal(refused.status,400);assert.equal(h.writes.length,before);
 const accepted=await h.call('commercial/personnel',{},true,{...payload,ciudades:['DOL']});
 assert.equal(accepted.status,200);assert.equal(h.writes.length,before+1);
 const unchanged=await h.call('commercial/personnel',{},true,{...payload,ciudades:['DOL']});
 assert.equal(unchanged.status,200);assert.equal(unchanged.body.updated,false);assert.equal(h.writes.length,before+1);
 const deniedShrink=await h.call('commercial/personnel',{},true,{suscriptor_id:'B',rol:'SUPERVISOR',activo:true,comision_porcentaje:3,comision_supervision_porcentaje:1,supervisor_id:'',ciudades:['BAL']});
 assert.equal(deniedShrink.status,400);assert.equal(h.writes.length,before+1);
});

 test('PR125: autorización de señal usa actores existentes; firma inválida no conecta',async t=>{
 const h=setup(t);await h.sourceDb.prepareRelationshipAuthority192();
 const token=await worker.issueSession(h.env,{sid:'A',sv:0,auth:[{anunciante_id:'NEGOCIO',rol:'MANAGER',activo:true,permisos:'EVENTOS'}]});
 const original=h.env.GLD_PUBLIC_CACHE,connections=[];
 h.env.GLD_PUBLIC_CACHE={idFromName:name=>name,get(name){const actor=original.get(name);return {fetch:async request=>{if(new URL(request.url).hostname==='permissions-signal.internal'){connections.push(name);return new Response(null,{status:204});}return actor.fetch(request);}};}};
 const invoke=(scope,credential=token)=>worker.permissionSignalRoute155(new Request('https://ensayo.invalid/permissions/signal',{headers:{Upgrade:'websocket','Sec-WebSocket-Protocol':['gld-permissions155','subscriber',scope,credential].join(', ')}}),h.env);
 const before=h.calls.length;assert.equal((await invoke('account')).status,204);assert.equal((await invoke('roles')).status,204);
 assert.deepEqual(connections,['private-access-v201:A','internal-role-directory-v192']);assert.equal(h.calls.length,before);
 assert.equal((await invoke('account',token+'x')).status,401);assert.equal(connections.length,2);
 });

 test('PR125: la delegación individual se limita a módulo y acción de la matriz general',async t=>{
 const h=setup(t);await h.sourceDb.prepareRelationshipAuthority192();
 const initial=(await h.call('roles')).body;
 const roles=structuredClone(initial.advertiserRoles),actions=structuredClone(initial.advertiserActions);
 roles.MANAGER=roles.MANAGER.filter(key=>key!=='promos');
 actions.MANAGER=actions.MANAGER.filter(key=>key!=='eventos.eliminar');
 assert.equal((await h.call('roles',{},true,{roles:initial.roles,advertiserRoles:roles,advertiserActions:actions,revision:initial.revision})).status,200);
 const policy=await worker.roleActor192(h.env,{kind:'read-role-policy'});
 assert.equal(worker.delegableActions155('MANAGER',['EVENTOS','PROMOS'],policy).includes('eventos.eliminar'),false);
 assert.equal(worker.delegableActions155('MANAGER',['EVENTOS','PROMOS'],policy).includes('eventos.editar'),true);
 assert.equal(worker.delegableActions155('MANAGER',['EVENTOS','PROMOS'],policy).some(key=>key.startsWith('promos.')),false);
 const before=h.writes.length;
 await assert.rejects(()=>worker.roleActor192(h.env,{kind:'commitPatches',entries:[{collection:'suscriptor_anunciante',id:'R',patch:{suscriptor_id:'A',anunciante_id:'NEGOCIO',rol:'MANAGER',activo:true,permisos:'EVENTOS',permisos_definidos:true,permisos_accion:['eventos.eliminar']},options:{mustNotExist:true}}]}),error=>error.status===403);
 assert.equal(h.writes.length,before);
 });

 test('PR125: perfiles nuevos sin concesiones implícitas; protección superior y jurisdicción de Empleo',async t=>{
 const h=setup(t);await worker.roleActor192(h.env,{kind:'prepare-authorization'});const initial=(await h.call('roles')).body;
 assert.deepEqual(initial.roles.LIDER_TERRITORIAL,[]);assert.deepEqual(initial.roles.ASESOR_COMERCIAL,[]);
 assert.deepEqual(new Set(initial.asignables.LIDER_TERRITORIAL),new Set(['Territorio.consultar','Personal.consultar','Personal.asignar asesores comerciales']));
 const result=await h.call('access',{},true,{suscriptor_id:'A',perfil:'SUPERADMIN',activo:true,ciudades:['DOL'],acciones:[]});assert.equal(result.status,403);
 assert.equal(worker.employmentScope155({ciudades:['DOL']},{ciudad_ids:['DOL']}),true);
 assert.equal(worker.employmentScope155({ciudades:['DOL']},{ciudad_ids:['DOL','BAL']}),false);
 assert.equal(worker.employmentScope155({ciudades:['DOL']},{ciudad_ids:['DOL'],contenido_adulto:true}),false);
 assert.equal(worker.employmentScope155({ciudades:['DOL']},{}),false);
 assert(initial.asignables.ADMINISTRADOR.includes('Empleo.eliminar'));
 const rules={...initial.roles,ADMINISTRADOR:[...initial.roles.ADMINISTRADOR,'Empleo.consultar']};
 const changed=await h.call('roles',{},true,{roles:rules,revision:initial.revision});assert.equal(changed.status,200);
 const granted=await h.call('access',{},true,{suscriptor_id:'A',perfil:'ADMINISTRADOR',activo:true,ciudades:['DOL'],acciones:['Empleo.consultar']});assert.equal(granted.status,200);
 const row=h.rows.superadmins.get('A');const token=await worker.issue2(h.env,{sid:'A',rol:'ADMIN_LOCAL',perfil:'ADMINISTRADOR',ciudades:['DOL'],sv:0,permisos:{acciones:['Empleo.consultar']},access_revision:row.access_revision,role_revision:changed.body.revision});
 const check=async kind=>{const url=new URL('https://ensayo.invalid/superadmin/listados?tipo='+kind);return worker.roleGate155({path:url.pathname,env:h.env,request:new Request(url,{headers:{Authorization:'Bearer '+token}})});};
 assert.equal(await check('empleo'),null);assert.equal((await check('moderadores')).status,403);
 });

test('PR125: restricciones por acción y jurisdicción completa, sin escalada de facultades',async t=>{
 const h=setup(t);await worker.roleActor192(h.env,{kind:'prepare-authorization'});
 const policy=(await h.call('roles')).body, grants=['Eventos.pausar','Actividades.eliminar','Publicidad.pausar','Promociones.eliminar','Anunciantes.suspender'];
 const changed=await h.call('roles',{},true,{roles:{...policy.roles,ADMINISTRADOR:[...policy.roles.ADMINISTRADOR,...grants]},revision:policy.revision});assert.equal(changed.status,200);
 assert.equal((await h.call('access',{},true,{suscriptor_id:'A',perfil:'ADMINISTRADOR',activo:true,ciudades:['DOL'],acciones:grants})).status,200);
 const auth={sid:'A',rol:'ADMIN_LOCAL',perfil:'ADMINISTRADOR',ciudades:['DOL'],permisos:{acciones:grants}};
 const token=await worker.issue2(h.env,{...auth,sv:0,access_revision:h.rows.superadmins.get('A').access_revision,role_revision:changed.body.revision});
 const check=async (collection,action)=>{const url=new URL('https://ensayo.invalid/superadmin/publications/recent');return worker.roleGate155({path:url.pathname,env:h.env,request:new Request(url,{method:'POST',headers:{Authorization:'Bearer '+token},body:JSON.stringify({collection,action,id:'X'})})});};
 for(const [collection,action] of [['eventos','pausar'],['actividades','eliminar'],['publicidades','pausar'],['promos','eliminar'],['anunciantes','retirar']])assert.equal(await check(collection,action),null);
 for(const [collection,action] of [['eventos','eliminar'],['eventos','retirar'],['anunciantes','eliminar'],['promos','bloquear'],['publicidades','levantar_restriccion']])assert.equal((await check(collection,action)).status,403);
 assert.equal(worker.publicationRecentScope155(auth,{ciudad_id:'DOL'},'eventos',[{ciudad_id:'DOL'}]),true);
 assert.equal(worker.publicationRecentScope155(auth,{ciudad_id:'DOL'},'eventos',[{ciudad_id:'BAL'}]),false);
 assert.equal(worker.publicationRecentScope155(auth,{ciudad_id:'VIRTUAL',alcance_publicacion:{modo:'TODAS'}},'eventos',[]),false);
 assert.equal(worker.publicationRecentScope155(auth,{contenido_adulto:true,ciudad_id:'DOL'},'promos',[]),false);
 assert.equal(worker.publicationRecentScope155(auth,{},'publicidades',[]),false);
 assert.equal(worker.publicationRecentScope155(auth,{},'publicidades',[{ciudad_id:'DOL'}]),true);
 assert.equal(worker.publicationRecentVisible155(auth,{collection:'eventos',ciudades:['DOL','BAL']}),false);
 assert.deepEqual(worker.publicationRecentActions155(auth,'eventos'),['pausar']);
 const leader={rol:'ADMIN_LOCAL',perfil:'LIDER_TERRITORIAL',permisos:{acciones:['Personal.asignar asesores comerciales','Personal.asignar administradores']}};
 assert.equal(worker.roleCanAssign155(leader,'ASESOR_COMERCIAL'),true);
 assert.equal(worker.roleCanAssign155(leader,'ADMINISTRADOR'),false);
 assert.equal(worker.roleCanAssign155(leader,'VENDEDOR'),false);
 assert.equal(worker.roleCanAssign155(leader,'SUPERADMIN'),false);
});

test('PR125: efemérides locales por jurisdicción y proyección efectiva del equipo de Anunciante',async t=>{
 const auth={rol:'ADMIN_LOCAL',ciudades:['DOL']};
 assert.deepEqual(worker.adminEfemScope155(auth),{efemerides_grl:false,efemerides_provincial:false,efemerides_local:true,todas_provincias:false,todas_ciudades:false,provincias:[],ciudades:['DOL']});
 assert.equal(worker.adminEfemVisible155(auth,{tipo:'LOCAL',ciudad_id:'DOL'}),true);
 assert.equal(worker.adminEfemVisible155(auth,{tipo:'LOCAL',ciudad_id:'BAL'}),false);
 assert.equal(worker.adminEfemVisible155(auth,{tipo:'GENERAL'}),false);
 assert.equal(worker.adminEfemVisible155(auth,{tipo:'PROVINCIAL',provincia_id:'BUE'}),false);
 const h=setup(t);await worker.roleActor192(h.env,{kind:'prepare-authorization'});
 const initial=(await h.call('roles')).body;
 const rule=await h.call('roles',{},true,{roles:{...initial.roles,ADMINISTRADOR:[...initial.roles.ADMINISTRADOR,'Efemérides.consultar']},revision:initial.revision});assert.equal(rule.status,200);
 assert.equal((await h.call('access',{},true,{suscriptor_id:'A',perfil:'ADMINISTRADOR',activo:true,ciudades:['DOL'],acciones:['Efemérides.consultar']})).status,200);
 const token=await worker.issue2(h.env,{sid:'A',rol:'ADMIN_LOCAL',perfil:'ADMINISTRADOR',ciudades:['DOL'],permisos:{acciones:['Efemérides.consultar']},sv:0,access_revision:h.rows.superadmins.get('A').access_revision,role_revision:rule.body.revision});
 const url='https://ensayo.invalid/superadmin/ephemerides/upcoming',gate=method=>worker.roleGate155({path:'/superadmin/ephemerides/upcoming',env:h.env,request:new Request(url,{method,headers:{Authorization:'Bearer '+token}})});
 assert.equal(await gate('GET'),null);assert.equal((await gate('POST')).status,403);
 const row={anunciante_id:'X',activo:true,rol:'MANAGER',permisos:'EVENTOS',permisos_definidos:true,permisos_accion:['eventos.editar','promos.editar']};
 const caps={MANAGER:['eventos','promos']},actions={MANAGER:['eventos.editar','eventos.eliminar','promos.editar','modificar_datos.editar']};
 assert.deepEqual(worker.applyAdvertiserRoleCaps155(row,caps,actions).facultades_accion,['eventos.editar']);
 assert.deepEqual(worker.applyAdvertiserRoleCaps155(row,{MANAGER:['promos']},actions).facultades_accion,[]);
 const admin={...row,rol:'ADMINISTRADOR',permisos:'MODIFICAR_DATOS',permisos_accion:['modificar_datos.editar']};
 assert.deepEqual(worker.applyAdvertiserRoleCaps155(admin,{ADMINISTRADOR:['modificar_datos']},{ADMINISTRADOR:['modificar_datos.editar','modificar_datos.consultar']}).facultades_accion,['modificar_datos.editar']);
 const owner={...row,rol:'PROPIETARIO',permisos:'',permisos_accion:[]};
 assert.deepEqual(worker.applyAdvertiserRoleCaps155(owner,{PROPIETARIO:['eventos']},{PROPIETARIO:['eventos.editar','promos.editar','equipo.asignar']}).facultades_accion,['eventos.editar','equipo.asignar']);
});

test('PR125: clasificación explícita y consultas sin exposición de datos privados fuera de jurisdicción',async t=>{
 const states=worker.roleActionStatus155();
 assert.equal(Object.keys(states).length,70);
 assert.equal(states['Catálogos.consultar'].estado,'DELEGABLE');
 assert.equal(states['Catálogos.modificar'].estado,'RESERVADA');
 assert.equal(states['Contenido +18.aprobar'].estado,'RESERVADA');
 assert.equal(states['Empleo.modificar'].estado,'RESERVADA');
 assert.equal(states['Suscriptores.modificar'].estado,'INAPLICABLE');
 assert.equal(states['Farmacias.consultar'].estado,'DELEGABLE');
 assert.equal(Object.values(states).filter(x=>x.estado==='NO_ACREDITADA').length,0);
 assert.equal(worker.farmAdminAllowed155({rol:'ADMIN_LOCAL',ciudades:['DOL'],permisos:{acciones:['Farmacias.consultar']}},'DOL'),true);
 assert.equal(worker.farmAdminAllowed155({rol:'ADMIN_LOCAL',ciudades:['DOL'],permisos:{acciones:['Farmacias.consultar']}},'BAL'),false);
 assert.equal(!!worker.farmAdminAllowed155({rol:'ADMIN_LOCAL',ciudades:['DOL'],permisos:{acciones:[]}},'DOL'),false);
 assert.equal(worker.delegatedCatalogRead155('/superadmin/catalogs/prestaciones'),true);
 for(const name of ['prices','functional-settings','niveles_anunciante','moderacion_18','nodos','rebuild-cache'])assert.equal(worker.delegatedCatalogRead155('/superadmin/catalogs/'+name),false);
 const row={suscriptor_id:'P',nombre:'Persona',mail:'privado@example.invalid',whatsapp:'privado',fecha_nacimiento:'2000-01-01',vinculos_ciudades:{DOL:{condicion:'RESIDENTE',interno:'privado'},BAL:{condicion:'VISITANTE_TURISTA'}}};
 const scoped=worker.scopedSubscriberRow155(row,['DOL']);
 assert.deepEqual(scoped.vinculos_ciudades,{DOL:{condicion:'RESIDENTE'}});
 assert(!Object.hasOwn(scoped,'mail'));assert(!Object.hasOwn(scoped,'whatsapp'));assert(!Object.hasOwn(scoped,'fecha_nacimiento'));assert(!scoped.search.includes('privado'));
 assert.equal(worker.scopedSubscriberRow155(row,['OTRA']),null);
 const h=setup(t);await worker.roleActor192(h.env,{kind:'prepare-authorization'});
 const initial=(await h.call('roles')).body,actions=['Catálogos.consultar','Suscriptores.consultar','Farmacias.consultar'];
 const changed=await h.call('roles',{},true,{roles:{...initial.roles,ADMINISTRADOR:[...initial.roles.ADMINISTRADOR,...actions]},revision:initial.revision});assert.equal(changed.status,200);
 assert.equal((await h.call('access',{},true,{suscriptor_id:'A',perfil:'ADMINISTRADOR',activo:true,ciudades:['DOL'],acciones:actions})).status,200);
 const token=await worker.issue2(h.env,{sid:'A',rol:'ADMIN_LOCAL',perfil:'ADMINISTRADOR',ciudades:['DOL'],permisos:{acciones:actions},sv:0,access_revision:h.rows.superadmins.get('A').access_revision,role_revision:changed.body.revision});
 const check=(path,method='GET')=>worker.roleGate155({path,env:h.env,request:new Request('https://ensayo.invalid'+path,{method,headers:{Authorization:'Bearer '+token}})});
 assert.equal(await check('/superadmin/catalogs/prestaciones'),null);
 assert.equal((await check('/superadmin/catalogs/prestaciones','POST')).status,403);
 assert.equal((await check('/superadmin/catalogs/prices')).status,403);
 assert.equal(await check('/superadmin/subscribers/search'),null);
 assert.equal((await check('/superadmin/subscribers/P')).status,403);
 assert.equal(await check('/superadmin/farmacias'),null);
 assert.equal((await check('/superadmin/farmacias','POST')).status,403);
});

test('PR125: dependencia interna del asesor y control serializado de jurisdicción del líder',async t=>{
 const h=setup(t);await worker.roleActor192(h.env,{kind:'prepare-authorization'});
 for(const id of ['B','C','D'])h.rows.suscriptores.set(id,{id,suscriptor_id:id,activo:true});
 const initial=(await h.call('roles')).body;
 const assignLeader='Personal.asignar líderes territoriales',assignAdvisor='Personal.asignar asesores comerciales',consult='Territorio.consultar';
 const changed=await h.call('roles',{},true,{roles:{...initial.roles,ADMINISTRADOR:[...initial.roles.ADMINISTRADOR,assignLeader,assignAdvisor,consult],LIDER_TERRITORIAL:[assignAdvisor,consult],ASESOR_COMERCIAL:[consult]},revision:initial.revision});
 assert.equal(changed.status,200);
 const admin={suscriptor_id:'A',perfil:'ADMINISTRADOR',activo:true,ciudades:['DOL'],acciones:[assignLeader,assignAdvisor,consult]};
 assert.equal((await h.call('access',{},true,admin)).status,200);
 const claim=(row)=>({sid:row.suscriptor_id,rol:'ADMIN_LOCAL',perfil:row.perfil,ciudades:row.ciudades,permisos:{acciones:row.acciones},access_revision:h.rows.superadmins.get(row.suscriptor_id).access_revision,role_revision:changed.body.revision});
 const leader={suscriptor_id:'B',perfil:'LIDER_TERRITORIAL',activo:true,ciudades:['DOL'],acciones:[assignAdvisor,consult]};
 assert.equal((await h.call('access',{},true,leader,claim(admin))).status,200);
 const advisor={suscriptor_id:'C',perfil:'ASESOR_COMERCIAL',activo:true,ciudades:['DOL'],acciones:[consult],lider_territorial_id:'B'};
 assert.equal((await h.call('access',{},true,{...advisor,lider_territorial_id:''})).status,400);
 assert.equal((await h.call('access',{},true,{...advisor,ciudades:['BAL']})).status,403);
 assert.equal((await h.call('access',{},true,advisor,claim(leader))).status,200);
 assert.equal(h.rows.superadmins.get('C').lider_territorial_id,'B');
 assert.equal((await h.call('access',{suscriptor_id:'C'},true,null,claim(leader))).body.personal.lider_territorial_id,'B');
 assert.equal((await h.call('access',{},true,{...advisor,suscriptor_id:'D',lider_territorial_id:'A'},claim(leader))).status,403);
 const count=h.writes.length;
 assert.equal((await h.call('access',{},true,{...leader,ciudades:['BAL']})).status,409);
 assert.equal((await h.call('access',{},true,{...leader,activo:false})).status,409);
 assert.equal((await h.call('access',{},true,{...leader,acciones:[assignAdvisor]})).status,409);
 assert.equal(h.writes.length,count);
 const current=(await h.call('roles')).body;
 const invalidPolicy={...current.roles,LIDER_TERRITORIAL:[assignAdvisor]};
 assert.equal((await h.call('roles',{},true,{roles:invalidPolicy,revision:current.revision})).status,409);
 assert.equal(h.writes.length,count);
 const replacement={...leader,suscriptor_id:'D'};
 assert.equal((await h.call('access',{},true,replacement)).status,200);
 assert.equal((await h.call('access',{},true,{...advisor,lider_territorial_id:'D'})).status,200);
 assert.equal((await h.call('access',{suscriptor_id:'C'},true,null,claim(leader))).status,403);
 assert.equal((await h.call('access',{},true,{...advisor,lider_territorial_id:'D',activo:false},claim(replacement))).status,200);
 assert.equal((await h.call('access',{},true,{...leader,activo:false})).status,200);
});

test('PR125: el propietario no delega una acción superior a su matriz vigente',async t=>{
 const h=setup(t);await worker.roleActor192(h.env,{kind:'prepare-authorization'});
 const initial=(await h.call('roles')).body,ownerActions=initial.advertiserActions.PROPIETARIO.filter(action=>action!=='eventos.eliminar');
 const saved=await h.call('roles',{},true,{roles:initial.roles,revision:initial.revision,advertiserActions:{...initial.advertiserActions,PROPIETARIO:ownerActions}});
 assert.equal(saved.status,200);
 const policy=await worker.roleActor192(h.env,{kind:'read-role-policy'});
 assert.equal(worker.delegableActions155('MANAGER',['EVENTOS'],policy).includes('eventos.eliminar'),false);
 assert.equal(worker.delegableActions155('MANAGER',['EVENTOS'],policy).includes('eventos.editar'),true);
 const rel={anunciante_id:'X',activo:true,rol:'MANAGER',permisos:'EVENTOS',permisos_definidos:true,permisos_accion:['eventos.editar','eventos.eliminar']};
 assert.deepEqual(worker.applyAdvertiserRoleCaps155(rel,saved.body.advertiserRoles,saved.body.advertiserActions).facultades_accion,['eventos.editar']);
 const before=h.writes.length;
 await assert.rejects(()=>worker.roleActor192(h.env,{kind:'commitPatches',entries:[{collection:'suscriptor_anunciante',id:'R',patch:{suscriptor_id:'A',anunciante_id:'X',rol:'MANAGER',activo:true,permisos:'EVENTOS',permisos_definidos:true,permisos_accion:['eventos.eliminar']},options:{mustNotExist:true}}]}),error=>error.status===403);
 assert.equal(h.writes.length,before);
});

test('PR125: comparación equivalente de autorización y ciclo de asignación administrativa con revisión base',{skip:!process.env.GLD_ROLE_BASE_REF},async t=>{
 const ref=process.env.GLD_ROLE_BASE_REF;
 assert.match(ref,/^[0-9a-f]{40}$/);
 const original=execFileSync('git',['show',ref+':worker/worker.txt'],{encoding:'utf8',maxBuffer:5_000_000});
 const baseline=await import('data:text/javascript;base64,'+Buffer.from(original+'\nexport {roleActor192,issue2,roleRoutes155};').toString('base64'));
 async function run(implementation){
  const h=setup(t,implementation),sid='BENCH';
  h.rows.suscriptores.set(sid,{id:sid,suscriptor_id:sid,activo:true});
  await implementation.roleActor192(h.env,{kind:'prepare-authorization'});
  const policy=await h.call('roles');assert.equal(policy.status,200);
  assert(policy.body.roles.ADMINISTRADOR.includes('Eventos.aprobar'));
  assert(policy.body.roles.ADMINISTRADOR.includes('Eventos.rechazar'));
  const kv={get:0,put:0,delete:0};
  for(const method of Object.keys(kv)){
   const call=h.env.GLD_CACHE_KV[method].bind(h.env.GLD_CACHE_KV);
   h.env.GLD_CACHE_KV[method]=async(...args)=>{kv[method]++;return call(...args);};
  }
  const result={};
  async function measure(label,operation){
   const n=h.calls.length,w=h.writes.length,previous={...kv};
   const response=await operation();
   assert.equal(response.status,200,label+': '+JSON.stringify(response.body));
   result[label]={metrics:structuredClone(measured(response.report)),sourceReads:h.calls.length-n,sourceWrites:h.writes.length-w,sourceReadOperations:h.calls.slice(n),sourceWriteOperations:h.writes.slice(w),kv:Object.fromEntries(Object.keys(kv).map(k=>[k,kv[k]-previous[k]]))};
   return response.body;
  }
  const query=()=>h.call('access',{suscriptor_id:sid});
  const mutate=body=>h.call('access',{},true,body);
  const empty=await measure('consulta_sin_asignacion',query);
  assert.equal(empty.personal,null);
  const grant={suscriptor_id:sid,perfil:'ADMINISTRADOR',activo:true,ciudades:['DOL'],acciones:['Eventos.aprobar']};
  const assigned=await measure('concesion',()=>mutate({...grant,revision:empty.revision}));
  assert.equal(assigned.personal.activo,true);
  const read=await measure('consulta_asignada',query);
  assert.deepEqual(read.personal.acciones,grant.acciones);
  const changed={...grant,acciones:['Eventos.aprobar','Eventos.rechazar']};
  const modified=await measure('modificacion',()=>mutate({...changed,revision:read.revision}));
  assert.deepEqual([...modified.personal.acciones].sort(),[...changed.acciones].sort());
  const unchanged=await measure('guardado_identico',()=>mutate({...changed,revision:modified.revision}));
  assert.equal(unchanged.updated,false);
  assert.equal(result.guardado_identico.sourceWrites,0);
  const revoked=await measure('revocacion',()=>mutate({...changed,activo:false,revision:unchanged.revision}));
  assert.equal(revoked.personal.activo,false);
  const final=await measure('consulta_revocada',query);
  assert.equal(final.personal.activo,false);
  for(const key of ['consulta_sin_asignacion','consulta_asignada','consulta_revocada']){
   assert.equal(result[key].sourceReads,0,key);
   assert.equal(result[key].sourceWrites,0,key);
  }
  return result;
 }
 const before=await run(baseline),after=await run(worker);
 t.diagnostic(JSON.stringify({baseline:ref,scenario:'same-admin-assignment-lifecycle-warm-authority',before,after}));
});

test('PR125: comparación equivalente de autorización y ciclo individual de Anunciante',{skip:!process.env.GLD_ROLE_BASE_REF},async t=>{
 const ref=process.env.GLD_ROLE_BASE_REF;
 assert.match(ref,/^[0-9a-f]{40}$/);
 const original=execFileSync('git',['show',ref+':worker/worker.txt'],{encoding:'utf8',maxBuffer:5_000_000});
 const baseline=await import('data:text/javascript;base64,'+Buffer.from(original+'\nexport {subscriberSessionState,withPrivateCacheV46,requestDb119,ownerTeamRoute159,roleActor192,issueSession,verifySubscriberSessionRaw143,sessionAllows};').toString('base64'));
 async function run(api){
  const h=setup(t,api),aid='X',sid='A',results={};
  const owner={id:'O',suscriptor_id:'P',anunciante_id:aid,rol:'PROPIETARIO',activo:true};
  h.rows.anunciantes.set(aid,{id:aid,nombre:'Local'});
  h.rows.suscriptor_anunciante.set('O',owner);
  h.rows.anunciantes_administracion.set(aid,{id:aid,funcionalidades:'EVENTOS',revision_titularidad:'r1'});
  await h.sourceDb.prepareRelationshipAuthority192();
  const token=await api.issueSession(h.env,{sid:'P',sv:0,auth:[owner]});
  const kv=h.env.GLD_CACHE_KV;
  let stats;
  for(const key of ['get','put','delete']){
   const original=kv[key];
   kv[key]=(...args)=>{stats[key]++;return original(...args);};
  }
  async function step(label,body,delegate){
   const report=h.env.__gldRequestReport119={operations:{}};
   const reads=h.calls.length,writes=h.writes.length,signals=h.env.GLD_PUBLIC_CACHE.signals.length;
   stats={worker:1,get:0,put:0,delete:0};
   const path=delegate?'/commerce':body?'/commerce/team/responsables':'/commerce/team';
   const url=new URL('https://ensayo.invalid'+path+'?advertiserId=X');
   const request=new Request(url,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+(delegate||token),'Content-Type':'application/json'},body:body&&JSON.stringify(body)});
   let data;
   if(delegate){
    const session=await api.verifySubscriberSessionRaw143(h.env,request);
    data=session.ok&&api.sessionAllows(session,aid,'eventos',{write:true});
   }else{
    const response=await api.ownerTeamRoute159({env:h.env,db:api.withPrivateCacheV46(api.requestDb119(h.sourceDb,report),h.env),request,path,url});
    data=await response.json();
    assert.equal(response.status,200,JSON.stringify(data));
   }
   results[label]={...stats,reads:h.calls.length-reads,writes:h.writes.length-writes,signals:h.env.GLD_PUBLIC_CACHE.signals.length-signals,...structuredClone(measured(report))};
   if(!body)assert.equal(results[label].reads,0,label);
   return data;
  }
  const empty=await step('sin');
  const grant={advertiserId:aid,suscriptor_id:sid,rol:'MANAGER',activo:true,permisos:['EVENTOS'],revision:empty.revision_nueva};
  const saved=await step('alta',grant);
  const row=(await step('con')).results.find(r=>r.suscriptor_id===sid);
  assert.equal(row.revision,saved.revision);
  const open=await api.issueSession(h.env,{sid,sv:(await api.subscriberSessionState(h.env,sid)).version,auth:[row]});
  assert.equal(await step('abierta',null,open),true);
  const change={...grant,permisos:['EVENTOS','PUBLICIDAD'],revision:row.revision};
  const modified=await step('modificar',change);
  change.revision=modified.revision;
  assert.equal((await step('igual',change)).updated,false);
  for(const k of ['writes','signals','put','delete'])assert.equal(results.igual[k],0);
  assert.equal(Boolean(await step('modificada',null,open)),false);
  const renewed=await api.issueSession(h.env,{sid,sv:(await api.subscriberSessionState(h.env,sid)).version,auth:[modified.relacion]});
  assert.equal(await step('restaurada',null,renewed),true);
  await step('revocar',{...change,activo:false});
  assert.equal((await step('posterior')).results.some(r=>r.suscriptor_id===sid&&r.activo),false);
  assert.equal(Boolean(await step('revocada',null,renewed)),false);
  return results;
 }
 const before=await run(baseline),after=await run(worker);
 t.diagnostic(JSON.stringify({before,after}));
 for(const [label,{signals,...cost}] of Object.entries(after)){
  const {signals:baseSignals,...baseCost}=before[label];
  assert.equal(baseSignals,0);
  assert.equal(signals,Number(['alta','modificar','revocar'].includes(label)),label);
  assert.deepEqual(cost,baseCost,label);
 }
 for(const store of ['admin_store126','auth_store201'])assert.equal(after.igual[store].rows_written,0);

});

test('PR125: alta individual, recuperación y retiro de cada facultad, rechazo de las no delegables',async t=>{
 const h=setup(t);
 await worker.roleActor192(h.env,{kind:'prepare-authorization'});
 const policy=(await h.call('roles')).body;
 const perfil='ADMINISTRADOR',sid='A';
 const roles={...policy.roles,[perfil]:policy.asignables[perfil]};
 assert.equal(roles[perfil].length,43);
 const saved=await h.call('roles',{},true,{roles,revision:policy.revision});
 assert.equal(saved.status,200);
 const read=async()=> (await h.call('access',{suscriptor_id:sid})).body;
 let current=await read();
 const write=(acciones,activo=true)=>h.call('access',{},true,{suscriptor_id:sid,perfil,ciudades:['DOL'],activo,acciones,revision:current.revision});
 for(const [action,state] of Object.entries(policy.clasificacion)){
  if(state.estado!=='DELEGABLE'){
   const count=h.writes.length;
   assert.equal((await write([action])).status,400,action);
   assert.equal((await h.call('roles',{},true,{roles:{...roles,[perfil]:[action]},revision:saved.body.revision})).status,400,action);
   assert.equal(h.writes.length,count);
   continue;
  }
  assert.equal((await write([action])).status,200,action);
  current=await read();
  assert.deepEqual(current.personal.acciones,[action]);
  assert.equal((await write([action])).body.updated,false);
  assert.equal((await write([],false)).status,200,action);
  current=await read();
  assert.equal(current.personal.activo,false);
  assert.deepEqual(current.personal.acciones,[]);
 }
});
