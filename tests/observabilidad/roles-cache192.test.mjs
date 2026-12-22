import {setupRoles192} from './access-fixture201.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {source} from './worker-source.mjs';
const worker=await import('data:text/javascript;base64,'+Buffer.from(source+'\nexport function authReview267(auth){const previous=verifyAdmin;verifyAdmin=async()=>auth;return ()=>{verifyAdmin=previous}} export {exactProfile267,consumption136,ghSource267,empOwner109,roleMatrix155,roleGrants155,ADVERTISER_ROLE_DEFAULT155,ADVERTISER_ACTION_DEFAULT155,advertiserActionAllowed155,filterAdminPendingV71,assertAdminCityV71,routeEmpleo109,ownerTeamRoute159,rolesInternosRoute188,roleRoutes155,roleActor192,issue2,issueSession,subscriberSessionState,subscriberLoginV2,superadminLoginV2,verifySubscriberSessionRaw143,verifyAdminUncached138,withPrivateCacheV46,requestDb119,sessionAllows,advertiserActionGate155,advertiserActionRoute155,permissionSignalRoute155,delegableActions155,employmentScope155,roleGate155,roleCanAssign155,commercialPermission155,delegatedCommercial155,publicationRecentActions155,publicationRecentScope155,publicationRecentVisible155,efemPermisos,adminEfemVisible155,applyAdvertiserRoleCaps155,roleActionStatus155,isTopAdmin2,scopedSubscriberRow155,farmAdminAllowed155,routeAdminV11,routeAdminV3,routePanelV15,routeAtomicAdvertiserInternal,commercialRevisionInternal,routeAdvertiserAccess155,verifyAdminPanel155,routeModeratorsV72,routePublicationsV77,routeCalendarV83,routeFarmAdmin155,routeDirectories102,routeAdult,routeSupportV73,routeSupportConversationV74,routeDiagnosticsV87,routeAdvertiserCreate155,routeAdminPublicityV101,routeAdminPromosV91,GLD_ACTIONS138,ROLE_RESERVED155,ROLE_SUPPORTED155,CITY_BOOK_SHARED,defs};').toString('base64'));
const sourceTime267='2026-12-12T04:00:00.000000000Z';
function versionedFixture267(h){
 const report={operations:{},source_versions119:{}};
 const db={...h.sourceDb,async patch(c,id,patch,options){
  const saved=await h.sourceDb.patch(c,id,patch,options);
  report.source_versions119[c+'/'+id]='2026-12-12T04:00:01.000000000Z';
  return saved;
 }};
 return {db,report};
}
const setup=(t,implementation=worker)=>setupRoles192(t,implementation,true);
const canonicalAction='Eventos.aprobar';
function seedCanonicalAdmin(h){Object.assign(h.rows.superadmins.get('A'),{perfil:'ADMINISTRADOR',ciudades:['DOL'],permisos:{acciones:[canonicalAction]}});}
const prepareCanonical=h=>worker.roleActor192(h.env,{kind:'prepare-authorization'});
const readCanonical=(h,sid='A')=>h.call('access',{suscriptor_id:sid});
const grantCanonical=(h,patch={})=>h.call('access',{},true,{suscriptor_id:'A',perfil:'ADMINISTRADOR',activo:true,ciudades:['DOL'],acciones:[canonicalAction],...patch});

test('listado y asignación canónica comparten copia durable; reapertura cero lecturas fuente',async t=>{
 const h=setup(t);seedCanonicalAdmin(h);await prepareCanonical(h);
 const r=await h.call('internal-roles/list');assert.equal(r.status,200);assert.equal(h.calls.length,3);
 assert.deepEqual(r.body.results.map(x=>[x.rol,x.activo]),[['ADMINISTRADOR',true]]);
 const n=h.calls.length;
 for(let i=0;i<2;i++){const q=await readCanonical(h);assert.equal(q.status,200);assert.deepEqual(q.body.asignaciones.map(x=>[x.perfil,x.activo]),[['ADMINISTRADOR',true]]);}
 h.restart();assert.equal((await h.call('internal-roles/list')).status,200);
 assert.equal(h.calls.length,n);
 assert(!h.calls.some(x=>x[1]==='personal_comercial'));
 assert(!JSON.stringify(h.sql.prepare('SELECT * FROM gh_roles192_rows').all()).includes('NO_PERSISTIR'));
});
test('ausencia de suscriptor recordada y reflejada tras alta; sin lecturas repetidas',async t=>{
 const h=setup(t);await prepareCanonical(h);
 assert.equal((await readCanonical(h,'NO_EXISTE')).body.personal,null);
 assert.equal(await worker.roleActor192(h.env,{kind:'subscriber',sid:'NO_EXISTE'}),null);
 const n=h.calls.length;
 assert.equal(await worker.roleActor192(h.env,{kind:'subscriber',sid:'NO_EXISTE'}),null);
 assert.equal((await readCanonical(h,'NO_EXISTE')).body.personal,null);assert.equal(h.calls.length,n);
 await h.sourceDb.patch('suscriptores','NO_EXISTE',{suscriptor_id:'NO_EXISTE',nombre:'Alta',activo:true});
 assert.equal((await worker.roleActor192(h.env,{kind:'subscriber',sid:'NO_EXISTE'})).activo,true);
 assert.equal(h.calls.length,n);
});
test('altas, cambios y baja de un rol preservan otro y actualizan la misma copia',async t=>{
 const h=setup(t);seedCanonicalAdmin(h);await prepareCanonical(h);
 await h.call('internal-roles/list');const n=h.calls.length;
 const p=(await h.call('roles')).body;
 assert.equal((await h.call('roles',{},true,{roles:{...p.roles,LIDER_TERRITORIAL:['Territorio.consultar']},revision:p.revision})).status,200);
 const leader={perfil:'LIDER_TERRITORIAL',ciudades:['BAL'],acciones:['Territorio.consultar'],comision_porcentaje:4,comision_supervision_porcentaje:2};
 assert.equal((await grantCanonical(h,leader)).status,200);
 const two=(await readCanonical(h)).body.asignaciones;assert.equal(two.length,2);assert.equal(two.find(x=>x.perfil==='LIDER_TERRITORIAL').comision_porcentaje,4);
 assert.equal((await grantCanonical(h,{...leader,activo:false,acciones:[]})).status,200);
 const after=(await readCanonical(h)).body.asignaciones;assert.equal(after.find(x=>x.perfil==='ADMINISTRADOR').activo,true);assert.equal(after.find(x=>x.perfil==='LIDER_TERRITORIAL').activo,false);
 await h.sourceDb.patch('suscriptores','A',{activo:false,nombre:'Cambio'});
 const result=await h.call('internal-roles/list');assert.equal(result.body.results.length,2);assert(result.body.results.every(x=>!x.activo&&x.nombre==='Cambio'));
 assert.equal(h.calls.length,n);
});
test('respuesta de escritura perdida: recuperar la asignación canónica sin repetir escritura',async t=>{
 const h=setup(t);seedCanonicalAdmin(h);await prepareCanonical(h);await h.call('internal-roles/list');const n=h.calls.length;
 h.failCommit();const failed=await grantCanonical(h,{ciudades:['BAL']});assert.equal(failed.status,503);
 const writes=h.writes.length;assert.equal(writes,1);
 h.restart();assert.equal((await readCanonical(h)).status,503);
 await h.alarm();const q=await readCanonical(h);assert.equal(q.status,200);assert.deepEqual(q.body.personal.ciudades,['BAL']);
 assert.equal(h.calls.length,n+1);assert.equal(h.writes.length,writes);
 await readCanonical(h);assert.equal(h.calls.length,n+1);
 assert.equal(h.sql.prepare("SELECT * FROM gh_roles192_meta WHERE key='pending'").all().length,0);
});
test('solicitudes concurrentes preparan una vez y leen la asignación serializada',async t=>{
 const h=setup(t);seedCanonicalAdmin(h);let release;const paused=new Promise(resolve=>{release=resolve;});h.pauseReads(paused);
 const a=prepareCanonical(h),b=prepareCanonical(h);
 await new Promise(resolve=>setImmediate(resolve));release();await Promise.all([a,b]);assert.equal(h.calls.length,2);
 await Promise.all([h.call('internal-roles/list'),h.call('internal-roles/list')]);assert.equal(h.calls.length,3);
 await Promise.all([grantCanonical(h,{ciudades:['BAL']}),readCanonical(h)]);
 assert.deepEqual((await readCanonical(h)).body.personal.ciudades,['BAL']);assert.equal(h.calls.length,3);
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

test('guardar desde la ruta real actualiza copia y revoca token administrativo sin nuevas lecturas',async t=>{
 const h=setup(t);seedCanonicalAdmin(h);await prepareCanonical(h);await h.call('internal-roles/list');const n=h.calls.length;
 const tok=await worker.issue2(h.env,{sid:'A',rol:'ADMIN_LOCAL',perfil:'ADMINISTRADOR',ciudades:['DOL'],permisos:{acciones:[canonicalAction]},role_revision:'',sv:0});
 const verify=()=>worker.verifyAdminUncached138(h.env,new Request('https://ensayo.invalid/superadmin/dashboard',{headers:{Authorization:'Bearer '+tok}}));
 assert.equal((await verify()).ok,true);
 const saved=await grantCanonical(h,{ciudades:['BAL']});assert.equal(saved.status,200);assert.equal(h.writes.length,1);
 assert.equal((await verify()).ok,false);assert.deepEqual((await readCanonical(h)).body.personal.ciudades,['BAL']);
 assert.equal((await grantCanonical(h,{ciudades:['BAL']})).body.updated,false);assert.equal(h.writes.length,1);assert.equal(h.calls.length,n);
});
test('commit parcial conserva proyección canónica; baja de suscriptor se refleja sin releer fuente',async t=>{
 const h=setup(t);seedCanonicalAdmin(h);await prepareCanonical(h);await h.call('internal-roles/list');const n=h.calls.length;
 const old=h.db.commitPatches;h.db.commitPatches=async entries=>{await old(entries);return entries.map(e=>({...e.patch,id:e.id}));};
 await h.sourceDb.commitPatches([{collection:'suscriptores',id:'A',patch:{activo:false}}]);
 const r=await h.call('internal-roles/list');assert.equal(r.body.results.length,1);assert(r.body.results.every(x=>x.nombre==='Persona A'&&x.activo===false));
 await h.sourceDb.delete('suscriptores','A');const gone=await h.call('internal-roles/list');assert.equal(gone.body.results[0].suscriptor_activo,false);assert.equal(h.calls.length,n);
});
test('los circuitos históricos no pueden asignar, editar ni consultar roles operativos',async t=>{
 const h=setup(t);seedCanonicalAdmin(h);await prepareCanonical(h);const n=h.calls.length;
 for(const route of ['internal-roles/person','commercial/personnel','internal-roles/bulk']){
  assert.equal((await h.call(route,{suscriptor_id:'A'})).status,410);
  assert.equal((await h.call(route,{},true,{suscriptor_id:'A',rol:'VENDEDOR',activo:true})).status,410);
 }
 assert.equal(h.writes.length,0);assert.equal(h.calls.length,n);
 assert.equal((await readCanonical(h)).body.personal.perfil,'ADMINISTRADOR');
});
test('P4-0025: autoridad preparada de vínculos, más de 500, lectura sin Firestore y recuperación sin repetir escritura',async t=>{
 const h=setup(t);
 const prepare=()=>h.sourceDb.prepareRelationshipAuthority192(),read=filter=>h.sourceDb.relationshipAuthority192(filter);
 h.rows.anunciantes_administracion.set('A',{id:'A',revision_titularidad:'R1',nivel:3,funcionalidades:'EVENTOS'});
 for(let i=0;i<625;i++)h.rows.suscriptor_anunciante.set('R'+i,{id:'R'+i,suscriptor_id:'S'+i,anunciante_id:'A',rol:'MANAGER',activo:true,permisos:'EVENTOS'});
 await assert.rejects(read({aid:'A'}),e=>e.status===503);assert.equal(h.calls.length,0);
 const ready=await prepare();assert.equal(ready.prepared,true);assert.equal(h.rows.suscriptor_anunciante.size,625);
 const calls=h.calls.length;
 assert.equal((await read({aid:'A'})).rows.length,625);
 assert.equal((await read({sid:'S624'})).rows.length,1);
 assert.equal((await read({sid:'NO_EXISTE'})).rows.length,0);
 h.restart();await prepare();assert.equal((await read({aid:'A'})).rows.length,625);assert.equal(h.calls.length,calls);
 await h.sourceDb.commitPatches([{collection:'suscriptor_anunciante',id:'R624',before:h.rows.suscriptor_anunciante.get('R624'),patch:{activo:false}},{collection:'anunciantes_administracion',id:'A',before:h.rows.anunciantes_administracion.get('A'),patch:{nivel:6,funcionalidades:'PROMOS',revision_titularidad:'R2'}}]);
 const result=await read({sid:'S624'});assert.equal(result.rows[0].activo,false);assert.equal(result.administration.A.nivel,6);assert.equal(result.administration.A.funcionalidades,'PROMOS');assert.equal(h.calls.length,calls);
 h.failCommit();await assert.rejects(h.sourceDb.patch('suscriptor_anunciante','R1',{activo:false}));
 const writes=h.writes.length;await assert.rejects(read({sid:'S1'}),e=>e.status===503);assert.equal(h.calls.length,calls);
 h.restart();h.failDetailOnce();await assert.rejects(prepare(),/Interrupción de confirmación GH/);
 assert.equal(h.writes.length,writes);assert.equal(h.calls.length,calls+1);
 assert.deepEqual(JSON.parse(h.sql.prepare("SELECT value FROM gh_roles192_meta WHERE key='pending'").get().value)[0].projection267.detailAids276,['A']);
 await assert.rejects(read({sid:'S1'}),e=>e.status===503);
 h.restart();await prepare();assert.equal((await read({sid:'S1'})).rows[0].activo,false);assert.equal(h.writes.length,writes);assert.equal(h.calls.length,calls+1);
 assert.equal(h.detailJobs.get('A').adminDetail,true);assert.deepEqual(h.detailCalls,['A','A']);
 assert.equal(h.sql.prepare("SELECT value FROM gh_roles192_meta WHERE key='pending'").get(),undefined);
 const repairStart=h.calls.length;
 h.sql.prepare("DELETE FROM gh_roles192_rows WHERE collection='suscriptor_anunciante' AND id='R1'").run();
 await assert.rejects(read({sid:'S1'}),e=>e.status===503);
 assert.equal(h.calls.length,repairStart,'Una consulta normal no recupera permisos');
 assert.equal((await prepare()).prepared,true);
 assert.deepEqual(h.calls.slice(repairStart),[['get','suscriptor_anunciante','R1']]);
 assert.equal((await read({sid:'S1'})).rows[0].activo,false,'La autoridad vigente no recupera el permiso revocado');
 assert.equal(h.writes.length,writes);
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
 assert.deepEqual(first.body.perfiles,['ADMINISTRADOR','LIDER_TERRITORIAL','ASESOR_COMERCIAL']);
 assert.deepEqual(first.body.perfiles_historicos,['MODERADOR','VENDEDOR']);
 const claims={sid:'A',rol:'ADMIN_LOCAL',perfil:'ADMINISTRADOR',ciudades:['DOL'],permisos:{acciones:[action]}};
 const old=await worker.issue2(h.env,{...claims,sv:0});
 const verify=async token=>worker.verifyAdminUncached138(h.env,new Request('https://ensayo.invalid/superadmin/dashboard',{headers:{Authorization:'Bearer '+token}}));
 assert.equal((await verify(old)).ok,true);
 const proposed={roles:{...first.body.roles,ADMINISTRADOR:[]},revision:first.body.revision};
 const changed=await h.call('roles',{},true,proposed);
 assert.equal(changed.status,200);assert.deepEqual(h.roleSignals,['revalidate']);
 assert.notEqual(changed.body.revision,first.body.revision);
 assert.equal((await verify(old)).ok,false);
 const writes=h.writes.length,repeat=await h.call('roles',{},true,proposed);
 assert.equal(repeat.status,200);assert.equal(h.writes.length,writes);assert.deepEqual(h.roleSignals,['revalidate']);
 assert.equal((await h.call('roles',{},true,{...proposed,roles:first.body.roles})).status,409);
 h.restart();
 assert.deepEqual((await h.call('roles')).body.roles.ADMINISTRADOR,[]);
 assert.equal(h.calls.length,2);
 h.failCommit();
 const restore={roles:first.body.roles,revision:changed.body.revision};
 assert.equal((await h.call('roles',{},true,restore)).status,503);
 assert.equal((await h.call('roles')).status,503);
 const beforeAlarm=h.calls.length;
 assert.equal((await h.call('roles',{},true,restore)).status,503);assert.equal(h.calls.length,beforeAlarm);
 h.restart();await h.alarm();
 const recovered=await h.call('roles',{},true,restore);
 assert.equal(recovered.status,200);
 assert.equal(h.conditions.filter(x=>x.c==='configuracion')[0].options.mustNotExist,true);
 assert.match(h.conditions.filter(x=>x.c==='configuracion')[1].options.updateTime,/Z$/);
 assert.equal(h.writes.length,writes+1);
 assert.equal(h.calls.length,3);
 assert.equal((await verify(old)).ok,false);
 t.diagnostic(JSON.stringify({policy_change:changed.report,identical:measured(repeat.report),recovery:measured(recovered.report)}));
});
function measured(report){return {operations:report.operations,admin_store126:report.admin_store126,auth_store201:report.auth_store201};}

test('asignación vigente: delegación de administrador, jurisdicción, revocación y guardado idéntico',async t=>{
 const h=setup(t);await prepareCanonical(h);const p=(await h.call('roles')).body;
 const acciones=['Personal.asignar administradores','Eventos.aprobar'];
 const changed=await h.call('roles',{},true,{roles:{...p.roles,ADMINISTRADOR:[...new Set([...p.roles.ADMINISTRADOR,...acciones])]},revision:p.revision});assert.equal(changed.status,200);
 const principal={perfil:'ADMINISTRADOR',activo:true,ciudades:['DOL'],acciones};
 assert.equal((await grantCanonical(h,principal)).status,200);
 const row=h.rows.superadmins.get('A');
 const administrator={sid:'A',rol:'ADMIN_LOCAL',perfil:'ADMINISTRADOR',ciudades:['DOL'],permisos:{acciones},access_revision:row.access_revision,role_revision:changed.body.revision};
 h.rows.suscriptores.set('B',{id:'B',suscriptor_id:'B',activo:true});
 const target={suscriptor_id:'B',perfil:'ADMINISTRADOR',activo:true,ciudades:['BAL'],acciones:['Eventos.aprobar']};
 assert.equal((await h.call('access',{},true,target,administrator)).status,403);
 const allowed=await h.call('access',{},true,{...target,ciudades:['DOL']},administrator);assert.equal(allowed.status,200);
 const noOp=await h.call('access',{},true,{...target,ciudades:['DOL']},administrator);assert.equal(noOp.body.updated,false);
 assert.equal((await h.call('access',{},true,{...target,ciudades:['DOL'],acciones:['Eventos.rechazar']},administrator)).status,403);
 const token=await worker.issue2(h.env,{sid:'B',rol:'ADMIN_LOCAL',perfil:'ADMINISTRADOR',ciudades:['DOL'],permisos:{acciones:target.acciones},sv:0,access_revision:h.rows.superadmins.get('B').access_revision,role_revision:changed.body.revision});
 assert.equal((await h.call('access',{},true,target)).status,200);
 assert.equal((await h.call('access',{suscriptor_id:'B'},true,null,administrator)).status,403);
 assert.equal((await worker.verifyAdminUncached138(h.env,new Request('https://ensayo.invalid/superadmin/dashboard',{headers:{Authorization:'Bearer '+token}}))).ok,false);
 assert.equal((await h.call('access',{},true,{...target,activo:false,acciones:[]})).status,200);
 assert.equal(h.writes.length,5);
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

test('PR157: comisiones comerciales, jerarquía y jurisdicción en la ruta canónica',async t=>{
 const h=setup(t);h.rows.suscriptores.set('B',{id:'B',suscriptor_id:'B',activo:true});await prepareCanonical(h);
 const p=(await h.call('roles')).body;const acciones=['Territorio.consultar','Comercial.consultar'];
 assert.equal((await h.call('roles',{},true,{roles:{...p.roles,LIDER_TERRITORIAL:acciones,ASESOR_COMERCIAL:acciones},revision:p.revision})).status,200);
 const leader={suscriptor_id:'B',perfil:'LIDER_TERRITORIAL',activo:true,ciudades:['DOL'],acciones,comision_porcentaje:3,comision_supervision_porcentaje:1};
 assert.equal((await h.call('access',{},true,leader)).status,200);
 const payload={suscriptor_id:'A',perfil:'ASESOR_COMERCIAL',activo:true,comision_porcentaje:5,lider_territorial_id:'B',ciudades:['BAL'],acciones};
 const n=h.writes.length;
 assert.equal((await h.call('access',{},true,payload)).status,403);assert.equal(h.writes.length,n);
 const accepted=await h.call('access',{},true,{...payload,ciudades:['DOL']});assert.equal(accepted.status,200);assert.equal(accepted.body.personal.comision_porcentaje,5);assert.equal(h.writes.length,n+1);
 assert.equal((await h.call('access',{},true,{...payload,ciudades:['DOL']})).body.updated,false);assert.equal(h.writes.length,n+1);
 assert.equal((await h.call('access',{},true,{...leader,ciudades:['BAL']})).status,409);assert.equal(h.writes.length,n+1);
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
 assert.deepEqual(worker.efemPermisos(auth,'admin'),{efemerides_grl:false,efemerides_nacional:false,todos_paises:false,paises:[],efemerides_provincial:false,efemerides_local:true,todas_provincias:false,todas_ciudades:false,provincias:[],ciudades:['DOL']});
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
 assert.equal(Object.keys(states).length,96);
 assert.equal(states['Catálogos/prestaciones.consultar'],undefined);
 assert.equal(states['Catálogos/prestaciones.modificar'],undefined);
 assert.equal(states['Contenido +18.aprobar'].estado,'RESERVADA');
 assert.equal(states['Empleo.editar'].estado,'DELEGABLE');
 assert.equal(states['Suscriptores.modificar'].estado,'INAPLICABLE');
 assert.equal(states['Farmacias.consultar'].estado,'DELEGABLE');
 assert.equal(Object.values(states).filter(x=>x.estado==='NO_ACREDITADA').length,0);
 assert.equal(worker.farmAdminAllowed155({rol:'ADMIN_LOCAL',ciudades:['DOL'],permisos:{acciones:['Farmacias.consultar']}},'DOL'),true);
 assert.equal(worker.farmAdminAllowed155({rol:'ADMIN_LOCAL',ciudades:['DOL'],permisos:{acciones:['Farmacias.consultar']}},'BAL'),false);
 assert.equal(!!worker.farmAdminAllowed155({rol:'ADMIN_LOCAL',ciudades:['DOL'],permisos:{acciones:[]}},'DOL'),false);
 for(const name of Object.keys(worker.defs))assert.equal(worker.ROLE_SUPPORTED155.has("Catálogos/"+name+".consultar"),false);
 const row={suscriptor_id:'P',nombre:'Persona',mail:'privado@example.invalid',whatsapp:'privado',fecha_nacimiento:'2000-01-01',vinculos_ciudades:{DOL:{condicion:'RESIDENTE',interno:'privado'},BAL:{condicion:'VISITANTE_TURISTA'}}};
 const scoped=worker.scopedSubscriberRow155(row,['DOL']);
 assert.deepEqual(scoped.vinculos_ciudades,{DOL:{condicion:'RESIDENTE'}});
 assert(!Object.hasOwn(scoped,'mail'));assert(!Object.hasOwn(scoped,'whatsapp'));assert(!Object.hasOwn(scoped,'fecha_nacimiento'));assert(!scoped.search.includes('privado'));
 assert.equal(worker.scopedSubscriberRow155(row,['OTRA']),null);
 const h=setup(t);await worker.roleActor192(h.env,{kind:'prepare-authorization'});
 const initial=(await h.call('roles')).body,actions=['Suscriptores.consultar','Farmacias.consultar'];
 const changed=await h.call('roles',{},true,{roles:{...initial.roles,ADMINISTRADOR:[...initial.roles.ADMINISTRADOR,...actions]},revision:initial.revision});assert.equal(changed.status,200);
 assert.equal((await h.call('access',{},true,{suscriptor_id:'A',perfil:'ADMINISTRADOR',activo:true,ciudades:['DOL'],acciones:actions})).status,200);
 const token=await worker.issue2(h.env,{sid:'A',rol:'ADMIN_LOCAL',perfil:'ADMINISTRADOR',ciudades:['DOL'],permisos:{acciones:actions},sv:0,access_revision:h.rows.superadmins.get('A').access_revision,role_revision:changed.body.revision});
 const check=(path,method='GET')=>worker.roleGate155({path,env:h.env,request:new Request('https://ensayo.invalid'+path,{method,headers:{Authorization:'Bearer '+token}})});
 assert.equal((await check('/superadmin/catalogs/prestaciones')).status,403);
 assert.equal((await check('/superadmin/catalogs/segmentos')).status,403);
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
 const changed=await h.call('roles',{},true,{roles:{...initial.roles,ADMINISTRADOR:[...initial.roles.ADMINISTRADOR,assignLeader,assignAdvisor,consult],LIDER_TERRITORIAL:[assignAdvisor,consult,'Personal.revocar'],ASESOR_COMERCIAL:[consult]},revision:initial.revision});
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
 const replacement={...leader,suscriptor_id:'D',acciones:[...leader.acciones,'Personal.revocar']};
 assert.equal((await h.call('access',{},true,replacement)).status,200);
 assert.equal((await h.call('access',{},true,{...advisor,lider_territorial_id:'D'})).status,200);
 assert.equal((await h.call('access',{suscriptor_id:'C'},true,null,claim(leader))).status,403);
 assert.equal((await h.call('access',{},true,{...advisor,lider_territorial_id:'D',activo:false,acciones:[]},claim(replacement))).status,200);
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
   const reads=h.calls.length,writes=h.writes.length,commits=h.commits.length,signals=h.env.GLD_PUBLIC_CACHE.signals.length;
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
   const changes=h.writes.slice(writes);
   const documentWrites=h.commits.slice(commits).reduce((sum,count)=>sum+count,0)+changes.filter(([kind])=>kind!=='commit').length;
   results[label]={...stats,reads:h.calls.length-reads,writes:changes.length,documentWrites,signals:h.env.GLD_PUBLIC_CACHE.signals.length-signals,...structuredClone(measured(report))};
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
  const mutation=['alta','modificar','revocar'].includes(label);
  assert.equal(cost.documentWrites,mutation?2:0,label);
  assert.equal(cost.delete,Number(mutation),label);
  assert.equal(cost.put,0,label);
  assert.equal(baseSignals,original.includes('notifyPermissionSignal155(this.state)')?Number(mutation):0,label+' referencia');
  assert.equal(signals,Number(mutation),label);
  assert.deepEqual(cost,baseCost,label);
 }
 for(const store of ['admin_store126','auth_store201'])assert.equal(after.igual[store].rows_written,0);

});

test('PR125: alta individual, recuperación y retiro de cada facultad, rechazo de las no delegables',async t=>{
 const h=setupRoles192(t,worker,true);
 h.rows.suscriptor_identidades=new Map();h.rows.suscriptor_favoritos=new Map();
 for(const verb of ['suspender','restablecer','eliminar'])for(const city of ['DOL','BAL']){const id='SUB-'+verb+'-'+city;h.rows.suscriptores.set(id,{id,suscriptor_id:id,vinculos_ciudades:{[city]:{}},activo:verb!=='restablecer',suspendido_gh:verb==='restablecer'});}
 for(const verb of ['modificar','revocar']){const id='PERSON-'+verb;h.rows.suscriptores.set(id,{id,suscriptor_id:id,activo:true});}
 for(const col of ['eventos','evento_programacion','actividades','actividad_horarios','publicidades','publicidad_segmentacion','publicidad_media','publicidad_estado','promos','anunciantes_sedes','solicitudes_anunciante','efemerides_bis','empleos'])h.rows[col]=new Map();
 h.rows.suscriptores.set('B',{id:'B',suscriptor_id:'B',nombre:'Persona B',mail:'b@example.invalid',activo:true});
 for(const r of ['ADMINISTRADOR','LIDER_TERRITORIAL','ASESOR_COMERCIAL']){
  h.rows.suscriptores.set('B_'+r,{id:'B_'+r,suscriptor_id:'B_'+r,nombre:'Persona '+r,mail:r.toLowerCase()+'@example.invalid',activo:true});
 }
 h.rows.suscriptores.set('L',{id:'L',suscriptor_id:'L',nombre:'Líder L',mail:'l@example.invalid',activo:true});
 h.rows.superadmins.set('L',{id:'L',suscriptor_id:'L',rol:'ADMIN_LOCAL',perfil:'LIDER_TERRITORIAL',activo:true,ciudades:['DOL'],permisos:{acciones:['Territorio.consultar']}});
 h.rows.anunciantes.set('AN-BASE',{id:'AN-BASE',anunciante_id:'AN-BASE',nombre:'Comercio Base',ciudad_id:'DOL',ciudad_ids:['DOL']});
 h.rows.anunciantes_administracion.set('AN-BASE',{id:'AN-BASE',nivel:4,funcionalidades:'PUBLICIDAD,PROMOS,EVENTOS,ACTIVIDADES',publicidades_guardadas:['PUB-DOL','PUB-BAL'],publicidades_activas:['PUB-DOL','PUB-BAL']});
 const kvStore=new Map([
  ['territorio:public:v1',JSON.stringify({ciudades:[{ciudad_id:'DOL',ciudad_visible:'Dolores',provincia_id:'BA',pais_id:'ARG'},{ciudad_id:'BAL',ciudad_visible:'Balcarce',provincia_id:'BA',pais_id:'ARG'}]})],
  ['admin:catalogs:v2',JSON.stringify({segmentos:[{segmento_id:'SEG-1',nombre:'Comercio',activo:true}],categorias:[],actividades_clave:[],acciones:[],eventos_categorias:[],actividades_categorias:[],prestaciones:[]})],
  ['catalogs:commerce:v1',JSON.stringify({niveles_anunciante:[{nivel_id:'3',numero:3,vigencia_con_titular_modo:'DIAS',vigencia_con_titular_dias:30}]})],
  ['admin:directory:v102:empleo:manifest',JSON.stringify({generation:'g1',chunks:1,total:3,prepared_at:'2026-12-12T04:00:00Z'})],
  ['admin:directory:v102:empleo:chunk:g1:0',JSON.stringify({rows:[
   {id:'EMP-DOL',empleo_id:'EMP-DOL',titulo:'Empleo DOL',ciudad_id:'DOL',ciudad_ids:['DOL'],estado_moderacion:'APROBADO',creado_en:'2026-12-12T01:00:00Z'},
   {id:'EMP-BAL',empleo_id:'EMP-BAL',titulo:'Empleo BAL',ciudad_id:'BAL',ciudad_ids:['BAL'],estado_moderacion:'APROBADO',creado_en:'2026-12-12T02:00:00Z'},
   {id:'EMP-18',empleo_id:'EMP-18',titulo:'Empleo +18',ciudad_id:'DOL',ciudad_ids:['DOL'],contenido_adulto:true,estado_moderacion:'APROBADO',creado_en:'2026-12-12T03:00:00Z'}
  ]})]
 ]);
 const origKv=h.env.GLD_CACHE_KV;
 h.env.GLD_CACHE_KV={
  get:async k=>kvStore.has(k)?kvStore.get(k):origKv.get(k),
  put:async(k,v)=>{kvStore.set(k,v);return origKv.put(k,v);},
  delete:async k=>{kvStore.delete(k);return origKv.delete(k);},
  list:async({prefix=''}={})=>({keys:[...kvStore.keys()].filter(k=>k.startsWith(prefix)).map(name=>({name})),list_complete:true})
 };
 const cutoff=Date.UTC(2026,11,12,4);
 const recentRows=[
  {collection:'eventos',tipo:'EVENTO',id:'EV-DOL',nombre:'Ev DOL',ciudad_id:'DOL',ciudades:['DOL'],fecha:'2026-12-12'},
  {collection:'eventos',tipo:'EVENTO',id:'EV-BAL',nombre:'Ev BAL',ciudad_id:'BAL',ciudades:['BAL'],fecha:'2026-12-12'},
  {collection:'actividades',tipo:'ACTIVIDAD',id:'AC-DOL',nombre:'Ac DOL',ciudad_id:'DOL',ciudades:['DOL'],fecha:'2026-12-12'},
  {collection:'actividades',tipo:'ACTIVIDAD',id:'AC-BAL',nombre:'Ac BAL',ciudad_id:'BAL',ciudades:['BAL'],fecha:'2026-12-12'},
  {collection:'anunciantes',tipo:'ANUNCIANTE',id:'AN-DOL',nombre:'An DOL',ciudad_id:'DOL',ciudades:['DOL'],fecha:'2026-12-12'},
  {collection:'anunciantes',tipo:'ANUNCIANTE',id:'AN-BAL',nombre:'An BAL',ciudad_id:'BAL',ciudades:['BAL'],fecha:'2026-12-12'},
  {collection:'publicidades',tipo:'PUBLICIDAD',id:'PU-DOL',nombre:'Pu DOL',ciudad_id:'DOL',ciudades:['DOL'],fecha:'2026-12-12'},
  {collection:'publicidades',tipo:'PUBLICIDAD',id:'PU-BAL',nombre:'Pu BAL',ciudad_id:'BAL',ciudades:['BAL'],fecha:'2026-12-12'},
  {collection:'promos',tipo:'PROMO',id:'PR-DOL',nombre:'Pr DOL',ciudad_id:'DOL',ciudades:['DOL'],fecha:'2026-12-12'},
  {collection:'promos',tipo:'PROMO',id:'PR-BAL',nombre:'Pr BAL',ciudad_id:'BAL',ciudades:['BAL'],fecha:'2026-12-12'}
 ];
 const origDo=h.env.GLD_PUBLIC_CACHE;
 h.env.GLD_PUBLIC_CACHE={...origDo,get(name){
  if(name.startsWith('public-city-v119:farmacias:city:v2:')){
   const city=name.split(':').pop();
   return {fetch:async()=>Response.json({rows:[{ciclo_id:'CIC-'+city,ciudad_id:city,nombre:'Turno '+city}]})};
  }
  if(name.startsWith('private-favorites:'))return {fetch:async request=>{const body=await request.json();assert.equal(body.action,'invalidate');return Response.json({value:{success:true},metrics:{rows_read:0,rows_written:1}});}};
  if(name.startsWith('guide-save-v132:'))return {async fetch(req){
   const body=await req.json();assert.equal(body.op,'gh-detail-invalidate204');assert.equal(name,'guide-save-v132:'+body.aid);
   return Response.json({success:true});
  }};
  if(name!==worker.CITY_BOOK_SHARED)return origDo.get(name);
  return {async fetch(request){
   const body=await request.clone().json();
   if(body.action==='recent')return Response.json({value:{corte:cutoff,items:recentRows}});
   if(body.op==='private-subscribers-daily195')return Response.json({value:{preparado:true,corte:cutoff,preparado_en:'2026-12-12T04:00:00Z',version:232,results:[{suscriptor_id:'SUB-DOL',nombre:'Ana DOL',mail:'ana@privado.invalid',activo:true,vinculos_ciudades:{DOL:{condicion:'RESIDENTE'}}},{suscriptor_id:'SUB-BAL',nombre:'Luis BAL',mail:'luis@privado.invalid',activo:true,vinculos_ciudades:{BAL:{condicion:'RESIDENTE'}}}],admin:{recent:recentRows,fixed,territory_public:JSON.parse(kvStore.get('territorio:public:v1'))}}});
   if(body.op==='city-book-ephemerides239')return Response.json({cutoff,efemerides:[{efemeride_id:'EFE-DOL',titulo:'Local DOL',tipo:'LOCAL',ciudad_id:'DOL',mes:5,dia:25,activo:true},{efemeride_id:'EFE-BAL',titulo:'Local BAL',tipo:'LOCAL',ciudad_id:'BAL',mes:5,dia:26,activo:true},{efemeride_id:'EFE-PROV',titulo:'Provincial',tipo:'PROVINCIAL',provincia_id:'BA',mes:5,dia:27,activo:true}],inactivas:[],territorio:{paises:[{pais_id:'ARG'}],provincias:[{provincia_id:'BA',pais_id:'ARG'}],ciudades:[{ciudad_id:'DOL',provincia_id:'BA',pais_id:'ARG'},{ciudad_id:'BAL',provincia_id:'BA',pais_id:'ARG'}]}});
   if(body.op==='city-book-archive-read232')return Response.json({checkpoint:{cutoff},revision:1,book:{modules:{pharmacy:{success:true,ciudad_id:body.city,ciclos:[{ciclo_id:'CIC-'+body.city,ciudad_id:body.city,nombre:'Turno '+body.city}]}}},vetoDeps:{pharmacy:{rows:[{ciclo_id:'CIC-'+body.city,ciudad_id:body.city}]}}});
   return Response.json({error:'unexpected op '+body.op},{status:400});
  }};
 }};
 const cachePort={
  get:async k=>{const v=await h.env.GLD_CACHE_KV.get(k);return typeof v==='string'?JSON.parse(v):v;},
  put:async(k,v)=>h.env.GLD_CACHE_KV.put(k,JSON.stringify(v)),
  del:async k=>h.env.GLD_CACHE_KV.delete(k)
 };
 await worker.roleActor192(h.env,{kind:'prepare-authorization'});
 await h.sourceDb.prepareRelationshipAuthority192();
 await worker.roleActor192(h.env,{kind:'prepare-status267'});
 await worker.roleActor192(h.env,{kind:'prepare-publication-relations267'});
 await worker.roleActor192(h.env,{kind:'prepare-publication-records267'});
 const policy=(await h.call('roles')).body;
 const perfil='ADMINISTRADOR',sid='A';
 const priceRow={importe:1000,publico:false,descuento_porcentaje:0,descuento_texto:''};
 const prices={niveles:Object.fromEntries([1,2,3,4,5,6].map(n=>[n,{...priceRow}])),funcionalidades:Object.fromEntries(['eventos_free','eventos_vip','actividades','promociones','publicidad_imagen','publicidad_carrusel','publicidad_short'].map(k=>[k,{...priceRow}])),adicionales:{}};
 h.rows.planes_precios=new Map([['CATALOGO',{revision:1,precios:prices}]]);
 kvStore.set('catalogs:planes-prices:v1',JSON.stringify({revision:1,precios:prices,source_update_time:sourceTime267}));
 const fixed={version:169,private_generation267:1,precios:{revision:1,precios:prices},reglas:{revision:0,reglas:{}},
  coeficientes:{revision:1,topes:{individual:0,cantidad:0,importe:0,total:0},progresivo:null,configured:true},cobertura_publicidad_destinos:[]};
 const roles={...policy.roles,[perfil]:policy.asignables[perfil],LIDER_TERRITORIAL:['Personal.modificar','Personal.revocar']};
 assert.deepEqual([...roles[perfil]].sort(),[...worker.ROLE_SUPPORTED155].sort());
 const saved=await h.call('roles',{},true,{roles,revision:policy.revision});
 assert.equal(saved.status,200);
 const read=async()=> (await h.call('access',{suscriptor_id:sid})).body;
 let current=await read();
 const write=(acciones,activo=true)=>h.call('access',{},true,{suscriptor_id:sid,perfil,ciudades:['DOL'],activo,acciones,revision:current.revision});
 const assignRoleMap={'asignar administradores':'ADMINISTRADOR','asignar líderes territoriales':'LIDER_TERRITORIAL','asignar asesores comerciales':'ASESOR_COMERCIAL'};
 const dispatch=async ctx=>{
  const gate=await worker.roleGate155(ctx);if(gate)return gate;
  for(const handler of [worker.routeAdvertiserAccess155,worker.routeAdvertiserCreate155,worker.routeFarmAdmin155,worker.routeEmpleo109,worker.routeDirectories102,worker.routeCalendarV83,worker.routePublicationsV77,worker.roleRoutes155,worker.routeModeratorsV72,worker.routeAdminV11]){
   const res=await handler(ctx);
   if(res)return res;
  }
  throw Error('Sin manejador para '+ctx.path);
 };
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
  const [area,verb]=action.split('.');
  const collection={Eventos:'eventos',Actividades:'actividades',Anunciantes:'anunciantes',Publicidad:'publicidades',Promociones:'promos'}[area];
  const tipo={Eventos:'EVENTO',Actividades:'ACTIVIDAD',Anunciantes:'ANUNCIANTE',Publicidad:'PUBLICIDAD',Promociones:'PROMO'}[area];
  const editor=['Eventos','Actividades','Promociones','Publicidad','Empleo'].includes(area)&&['crear','editar'].includes(verb);
  const employment=area==='Empleo'&&verb!=='consultar'&&!editor;
  const personnel=area==='Personal'&&['modificar','revocar'].includes(verb);
  if(personnel){
   const target='PERSON-'+verb;
   h.rows.suscriptores.set(target,{id:target,suscriptor_id:target,activo:true});
   assert.equal((await h.call('access',{},true,{suscriptor_id:target,perfil:'LIDER_TERRITORIAL',ciudades:['DOL'],activo:true,acciones:[action]})).status,200);
  }
  const targetRole=area==='Personal'&&verb!=='consultar'?assignRoleMap[verb]:null;
  const seedTarget=city=>{
   const id=(collection||'ITEM')+'-'+city;
   if(employment){
    const empId='EMP-'+(city==='DOL'?'A':'B').repeat(32);
    h.rows.empleos.set(empId,{id:empId,empleo_id:empId,ciudad_id:city,ciudad_ids:[city],estado_moderacion:'PENDIENTE'});
    if(verb==='publicar')Object.assign(h.rows.empleos.get(empId),{estado_moderacion:'APROBADO',pausado:true,hasta:new Date(Date.now()+86400000).toISOString()});
    return empId;
   }
   if(collection&&['pausar','eliminar','suspender','publicar','restablecer'].includes(verb)){
    if(collection==='eventos'){h.rows.eventos.set(id,{id,evento_id:id,anunciante_id:'AN-BASE',ciudad_id:city,titulo:'Ev '+city,estado:'PUBLICADO'});h.seedPreparedRelation('evento_programacion','EP-'+city,{id:'EP-'+city,evento_id:id,ciudad_id:city});}
    if(collection==='actividades'){h.rows.actividades.set(id,{id,actividad_id:id,anunciante_id:'AN-BASE',ciudad_id:city,titulo:'Ac '+city,estado:'ACTIVA'});h.seedPreparedRelation('actividad_horarios','AH-'+city,{id:'AH-'+city,actividad_id:id,ciudad_id:city});}
    if(collection==='anunciantes'){h.rows.anunciantes.set(id,{id,anunciante_id:id,nombre:'An '+city,ciudad_id:city,ciudad_ids:[city]});h.rows.anunciantes_sedes.set('SD-'+city,{id:'SD-'+city,anunciante_id:id,ciudad_id:city,activo:true});}
    if(collection==='publicidades'){h.rows.publicidades.set(id,{id,publicidad_id:id,anunciante_id:'AN-BASE',titulo:'Pu '+city,estado:'ACTIVA'});h.seedPreparedRelation('publicidad_segmentacion','SG-'+city,{id:'SG-'+city,publicidad_id:id,ciudad_id:city,activo:true});}
    if(collection==='promos'){h.rows.promos.set(id,{id,promo_id:id,anunciante_id:'AN-BASE',ciudad_id:city,promo:'Pr '+city,estado:'ACTIVA'});}
    if(['publicar','restablecer'].includes(verb))h.rows[collection].get(id).administracion_publicacion={estado:verb==='publicar'?'PAUSADA':'SUSPENDIDA'};
    return id;
   }
   if(collection&&['aprobar','rechazar','modificar'].includes(verb)){
    if(verb==='modificar'||['PROMO','PUBLICIDAD'].includes(tipo)){
     if(tipo==='ANUNCIANTE'){h.rows.anunciantes.set(id,{id,anunciante_id:id,nombre:'An '+city,ciudad_id:city,estado_moderacion:'PENDIENTE'});h.rows.anunciantes_sedes.set('SD-'+city,{id:'SD-'+city,anunciante_id:id,ciudad_id:city,activo:true});}
     if(tipo==='PUBLICIDAD'){h.rows.publicidades.set(id,{id,publicidad_id:id,anunciante_id:'AN-BASE',titulo:'Pu '+city,estado_moderacion:'PENDIENTE',aprobado:false});h.seedPreparedRelation('publicidad_segmentacion','SG-'+city,{id:'SG-'+city,publicidad_id:id,ciudad_id:city,activo:true});}
     if(tipo==='PROMO'){h.rows.promos.set(id,{id,promo_id:id,anunciante_id:'AN-BASE',ciudad_id:city,promo:'Pr '+city,estado_moderacion:'PENDIENTE',aprobado:false});}
     return id;
    }
    if(tipo==='EVENTO'){h.rows.eventos.set(id,{id,evento_id:id,anunciante_id:'AN-BASE',ciudad_id:city,titulo:'Ev '+city,estado:'PENDIENTE',estado_moderacion:'PENDIENTE'});h.seedPreparedRelation('evento_programacion','EP-'+city,{id:'EP-'+city,evento_id:id,ciudad_id:city});}
    if(tipo==='ACTIVIDAD'){h.rows.actividades.set(id,{id,actividad_id:id,anunciante_id:'AN-BASE',ciudad_id:city,titulo:'Ac '+city,estado:'PENDIENTE',estado_moderacion:'PENDIENTE'});h.seedPreparedRelation('actividad_horarios','AH-'+city,{id:'AH-'+city,actividad_id:id,ciudad_id:city});}
    if(tipo==='ANUNCIANTE'){h.rows.solicitudes_anunciante.set(id,{id,solicitud_id:id,modo:'CREAR',suscriptor_id:'B',nombre:'Nuevo '+city,ciudad_id:city,estado:'PENDIENTE',detalle:{actividad:'Comercio',direccion:'Calle 1'}});}
    return id;
   }
   return id;
  };
  const buildReq=(city='DOL')=>{
   if(editor){
    const id='AD-'+city;
    h.rows.anunciantes.set(id,{id,nombre:'Comercio',ciudad_id:city});
    h.rows.anunciantes_administracion.set(id,{id,nivel:'3',funcionalidades:'EVENTOS,PROMOS,ACTIVIDADES,PUBLICIDAD,EMPLEO'});
    return {path:'/superadmin/advertisers/'+id+'/panel-access',body:{},id};
   }
   const id=seedTarget(city);
   if(employment)return {path:'/empleo/admin',body:{action:verb,id},id};
   if(verb.endsWith(' titularidad')){
    const aid=verb.slice(0,3)+'-'+city,active=verb.startsWith('asignar');
    h.rows.anunciantes.set(aid,{id:aid,nombre:'Anuncio',ciudad_id:city});
    h.rows.anunciantes_administracion.set(aid,{id:aid,nivel:'3',revision_titularidad:'T1'});
    if(!active)h.rows.suscriptor_anunciante.set('B__'+aid,{id:'B__'+aid,suscriptor_id:'B',anunciante_id:aid,rol:'PROPIETARIO',activo:true});
    return {path:'/superadmin/advertisers/'+aid+'/responsables',body:{suscriptor_id:'B',rol:'PROPIETARIO',activo:active},id:aid};
   }
   if(area==='Anunciantes'&&verb==='crear')return {path:'/superadmin/advertisers/create',body:{operacion_id:'22222222-2222-4222-8222-222222222222',nombre:'Alta de prueba',ciudad_id:city},id};
   if(area==='Comercial'){
    if(verb==='contratar'){
     h.rows.anunciantes.set(id,{id,anunciante_id:id,nombre:'Comercio',ciudad_id:city});
     h.rows.anunciantes_administracion.set(id,{id,nivel:'3'});
     return {path:'/superadmin/sales/contracts/close',body:{operacion_id:'CT_12345678901234',anunciante_id:id,nivel:3,funcionalidades:{},formatos_publicidad:{},adicionales:{}},id};
    }
    if(verb==='consultar')return {path:'/superadmin/catalogs/prices',id};
    if(verb==='calcular')return {path:'/superadmin/sales/quote',body:{nivel:3,funcionalidades:{},formatos_publicidad:{},adicionales:{}},id};
    if(verb==='modificar')return {path:'/superadmin/catalogs/prices',body:{revision:1,precios:{...prices,niveles:{...prices.niveles,'3':{...priceRow,importe:1500}}}},id};
   }
   if(area==='Territorio')return {path:'/superadmin/territory',id};
   if(area.startsWith('Catálogos/')){
    const catalog=area.split('/')[1],def=worker.defs[catalog],path='/superadmin/catalogs/'+catalog;
    h.rows[def.collection]??=new Map();
    if(verb==='consultar')return {path:path+(catalog==='nodos'?'?ciudad_id='+city:''),id};
    const key='t250_'+catalog+'_'+verb+'_'+city.toLowerCase();
    const row={id:key,[def.idField]:key,nombre:'Ensayo '+catalog,activo:true,...(catalog==='nodos'?{ciudad_id:city}:{}),...(catalog==='niveles_anunciante'?{numero:7}:{}),...(catalog==='terminos_busqueda'?{tipo:'producto',sinonimos:'',relacionados:'',referencia_id:''}:{}),...(catalog==='prestaciones'?{icono:''}:{})};
    if(verb!=='crear'){
     h.rows[def.collection].set(key,row);
     const packet=JSON.parse(kvStore.get('admin:catalogs:v2')||'{}');
     (packet.catalog_source_versions267??={})[def.collection+'/'+key]=sourceTime267;
     packet[catalog]=[...(packet[catalog]||[]).filter(x=>String(x[def.idField]||x.id)!==key),row];
     kvStore.set('admin:catalogs:v2',JSON.stringify(packet));
    }
    return {path,body:{item:verb==='modificar'?{...row,nombre:'Edición '+catalog}:verb==='eliminar'?{...row,activo:false,eliminado:true}:row},id:key};
   }
   if(area==='Suscriptores'&&verb!=='consultar'){
    const sid='SUB-'+verb+'-'+city;
    return {path:'/superadmin/subscribers/status',id:sid,body:{action:verb,suscriptor_id:sid,confirmacion:sid}};
   }
   if(area==='Suscriptores')return {path:'/superadmin/subscribers/search'+(city==='BAL'?'?ciudad_id=BAL':''),id};
   if(area==='Farmacias'&&['crear','modificar','eliminar','activar','desactivar'].includes(verb)){
    h.rows.farmacias_ciclos??=new Map();
    h.rows.farmacias_ciclo_sedes??=new Map();
    h.seedPreparedRelation('anunciantes_sedes','S-'+city,{id:'S-'+city,sede_id:'S-'+city,ciudad_id:city,anunciante_id:'AN-BASE',nombre_sede:'Farmacia '+city,activo:true});
    if(verb==='crear'){
     const newId='CIC-NEW-'+city+'-'+Math.random().toString(36).slice(2,6);
     return {path:'/superadmin/farmacias',body:{action:'crear',ciudad_id:city,payload:{ciclo_id:newId,ciudad_id:city,fecha_inicio:'2027-02-01',hora_inicio:'08:00',duracion_horas:24,farmacias_por_turno:1,activo:true,participantes:[{sede_id:'S-'+city,orden:1,activo:true}]}},id:newId};
    }
    h.seedPreparedRelation('farmacias_ciclos',id,{id,ciclo_id:id,ciudad_id:city,anunciante_id:'AN-BASE',activo:verb!=='activar',fecha_inicio:'2027-01-01',hora_inicio:'08:00',duracion_horas:24,farmacias_por_turno:1});
    const link=id+'__S-'+city;
    h.seedPreparedRelation('farmacias_ciclo_sedes',link,{id:link,ciclo_id:id,sede_id:'S-'+city,orden:1});
    if(verb==='modificar'){
     return {path:'/superadmin/farmacias',body:{action:'modificar',ciudad_id:city,payload:{ciclo_id:id,ciudad_id:city,fecha_inicio:'2027-01-01',hora_inicio:'09:00',duracion_horas:24,farmacias_por_turno:1,activo:true,participantes:[{sede_id:'S-'+city,orden:1,activo:true}]}},id};
    }
    return {path:'/superadmin/farmacias',body:{action:verb,ciudad_id:city,ciclo_id:id},id};
   }
   if(area==='Farmacias')return {path:'/superadmin/farmacias?ciudad_id='+city,id};
   if(area==='Empleo')return {path:'/superadmin/listados?tipo=empleo',id};
   if(area==='Personal'&&verb==='consultar')return {path:'/superadmin/access?suscriptor_id=B',id};
   if(personnel)return {path:'/superadmin/access',body:{suscriptor_id:'PERSON-'+verb,perfil:'LIDER_TERRITORIAL',comision_porcentaje:verb==='modificar'?2:0,ciudades:[city],activo:verb!=='revocar',acciones:verb==='revocar'?[]:[action]},id};
   if(targetRole){
    const targetSid='B_'+targetRole;
    return {path:'/superadmin/access',body:{suscriptor_id:targetSid,perfil:targetRole,ciudades:[city],activo:false,acciones:[],...(targetRole==='ASESOR_COMERCIAL'?{lider_territorial_id:'L'}:{})},id:targetSid};
   }
   if(area==='Efemérides'&&verb==='consultar')return {path:'/superadmin/ephemerides/upcoming',id};
   if(area==='Efemérides'){
    const path='/superadmin/ephemerides/upcoming';
    const payload={nombre:'Efeméride '+city,tipo_fecha:'FIJA',mes:5,dia:25,tipo:'LOCAL',ciudad_id:city};
    if(verb!=='crear')h.seedPreparedRelation('efemerides_bis',id,{...payload,id,efemeride_id:id,activo:verb!=='activar'});
    return {path,id,body:['crear','editar'].includes(verb)?{action:'guardar',payload:verb==='crear'?payload:{...payload,efemeride_id:id,nombre:'Edición'}}:{action:verb,efemeride_id:id}};
   }
   if(collection&&verb==='consultar')return {path:'/superadmin/publications/recent',id};
   if(collection&&['pausar','eliminar','suspender','publicar','restablecer'].includes(verb))return {path:'/superadmin/publications/recent',body:{collection,id,action:verb==='suspender'?'retirar':['publicar','restablecer'].includes(verb)?'levantar_restriccion':verb},id};
   if(collection&&(verb==='modificar'||['PROMO','PUBLICIDAD'].includes(tipo)))return {path:'/superadmin/publications/blocked',body:{tipo,id,decision:verb==='rechazar'?'RECHAZAR':'APROBAR'},id};
   return {path:'/superadmin/moderation/resolve',body:{tipo,id,decision:verb==='rechazar'?'RECHAZAR':'APROBAR'},id};
  };
  const invoke=async(acciones,city='DOL')=>{
   const spec=buildReq(city);
   for(const c of ['publicidades','publicidad_estado','eventos','actividades','promos','empleos','solicitudes_anunciante']){
    const row=h.rows[c].get(spec.id);if(row)h.seedPreparedRelation(c,spec.id,row);
   }
   const url=new URL('https://ensayo.invalid'+spec.path);
   const token=await worker.issue2(h.env,{sid,rol:'ADMIN_LOCAL',perfil,ciudades:['DOL'],permisos:{acciones,moderacion:collection&&['aprobar','rechazar','modificar','consultar'].includes(verb)?{[tipo]:true}:{}},access_revision:h.rows.superadmins.get(sid).access_revision,role_revision:saved.body.revision,sv:0});
   const request=new Request(url,{method:spec.body?'POST':'GET',headers:{Authorization:'Bearer '+token,...(spec.body?{'Content-Type':'application/json'}:{})},...(spec.body?{body:JSON.stringify(spec.body)}:{})});
   const ctx={url,request,path:url.pathname,env:h.env,...versionedFixture267(h),cache:cachePort};
   try{
    if(verb.endsWith(' titularidad')&&acciones.length&&city==='DOL'){
     const lookup=new URL(url);lookup.searchParams.set('suscriptor_id','B');lookup.searchParams.set('operacion',verb.split(' ')[0]);
     const check=await dispatch({...ctx,url:lookup,request:new Request(lookup,{headers:request.headers})});
     const {revision,revision_titularidad}=await check.json();
     ctx.request=new Request(url,{headers:request.headers,method:'POST',body:JSON.stringify({...spec.body,revision,revision_titularidad})});
    }
    const res=await dispatch(ctx);
    return {status:res.status,body:await res.json().catch(()=>null),id:spec.id};
   }catch(error){if(!error.status)throw error;return {status:error.status,body:{message:error.message},id:spec.id};}
  };
  const n=h.writes.length;
  // 1) Sin la facultad: siempre 403 y cero escrituras.
  assert.equal((await invoke([])).status,403,action+' sin facultad');
  assert.equal(h.writes.length,n,action+' sin escrituras al rechazar sin facultad');
  // 2) Fuera de jurisdicción (BAL) en rutas con parámetro de ciudad o mutación: 403 y cero escrituras.
  const hasExplicitOutOfScope=personnel||editor||verb.endsWith(' titularidad')||action==='Comercial.contratar'||action==='Anunciantes.crear'||employment||!!targetRole||area==='Suscriptores'||area==='Farmacias'||area==='Catálogos/nodos'||(area==='Efemérides'&&verb!=='consultar')||(!!collection&&verb!=='consultar');
  if(hasExplicitOutOfScope){
   const out=await invoke([action],'BAL');
   assert.equal(out.status,403,action+' fuera de jurisdicción');
   assert.equal(h.writes.length,n,action+' sin escrituras fuera de jurisdicción');
  }
  // 3) Con la facultad dentro de jurisdicción (DOL): 200 y efecto comprobable en respuesta o datos.
  const ok=await invoke([action],'DOL');
  assert.equal(ok.status,200,action+': '+JSON.stringify(ok.body));
  if(editor){
   const module={Eventos:'eventos',Actividades:'actividades',Publicidad:'publicidad',Promociones:'promos',Empleo:'empleo'}[area];
   assert.ok(ok.body.relacion.facultades_accion.includes(module+'.'+verb),action);
   const request=new Request('https://ensayo.invalid/commerce?action=permisos_panel&id='+ok.id,{headers:{Authorization:'Bearer '+ok.body.token}});
   const session=await worker.verifySubscriberSessionRaw143(h.env,request);
   assert.equal(session.ok,true,action+': '+session.message);
   assert.equal(worker.advertiserActionAllowed155(session,ok.id,module,[verb]),true);
   assert.equal(worker.advertiserActionAllowed155(session,ok.id,module,[verb==='crear'?'editar':'crear']),false);
   assert.equal(worker.advertiserActionAllowed155(session,'OTRO',module,[verb]),false);
  }else if(verb.endsWith(' titularidad')){
   assert.equal(h.rows.suscriptor_anunciante.get('B__'+ok.id).activo,verb.startsWith('asignar'));
  }else if(action==='Anunciantes.crear'){
   assert.equal(h.rows.anunciantes.get(ok.body.anunciante_id).ciudad_id,'DOL');
  }else if(area==='Comercial'){
   if(verb==='contratar')assert.equal(h.rows.anunciantes_administracion.get(ok.id).contratacion_actual.importe,1000);
   if(verb==='consultar'){assert.equal(ok.body.precios.niveles['3'].importe,1000);assert.equal(h.writes.length,n);}
   if(verb==='calcular'){assert.equal(ok.body.total,1000);assert.equal(h.writes.length,n);}
   if(verb==='modificar'){assert.equal(h.rows.planes_precios.get('CATALOGO').precios.niveles['3'].importe,1500);assert.equal(h.writes.length,n+1);}
  }else if(area==='Territorio'){
   assert.deepEqual(ok.body.ciudades.map(c=>c.ciudad_id),['DOL']);
  }else if(area.startsWith('Catálogos/')){
   const catalog=area.split('/')[1];
   assert.equal(ok.body.tipo,catalog);
   if(verb==='consultar'){
    assert.ok(Array.isArray(ok.body.results));assert.equal(h.writes.length,n);
    if(catalog==='segmentos')assert.ok(ok.body.results.some(row=>row.segmento_id==='SEG-1'));
   }else{
    const row=h.rows[worker.defs[catalog].collection].get(ok.id);
    assert.ok(row,action);
    assert.equal(row.activo,verb!=='eliminar');
    if(verb==='modificar')assert.equal(row.nombre,'Edición '+catalog);
    assert.equal(h.writes.length,n+1,action);
   }
  }else if(area==='Suscriptores'&&verb!=='consultar'){
   assert.equal(ok.body.action,verb);
   if(verb==='eliminar')assert.equal(h.rows.suscriptores.has(ok.id),false);
   else assert.equal(h.rows.suscriptores.get(ok.id).activo,verb==='restablecer');
  }else if(area==='Suscriptores'){
   assert.deepEqual(ok.body.results.map(r=>r.suscriptor_id),['SUB-DOL']);
   assert(!JSON.stringify(ok.body.results).includes('privado.invalid'));
  }else if(area==='Farmacias'&&verb==='eliminar'){
   assert.equal(ok.body.eliminado,true);
   for(const key of ['farmacias_ciclos','farmacias_ciclo_sedes']){
    const child=key==='farmacias_ciclo_sedes';
    assert.equal(h.rows[key].has(child?ok.id+'__S-DOL':ok.id),false);
    assert.equal(h.rows[key].has(child?'ITEM-BAL__S-BAL':'ITEM-BAL'),true);
   }
  }else if(area==='Farmacias'){
   if(verb==='consultar')assert.equal(ok.body.ciclos[0].ciclo_id,'CIC-DOL');
   else if(verb==='crear'||verb==='modificar'){
    assert.equal(ok.body.success,true,action);
    const saved=h.rows.farmacias_ciclos.get(ok.body.ciclo_id);
    assert.ok(saved,action);
    assert.equal(saved.ciudad_id,'DOL');
    if(verb==='modificar')assert.equal(saved.hora_inicio,'09:00');
   }else{
    assert.equal(ok.body.activo,verb==='activar');
    assert.equal(h.rows.farmacias_ciclos.get(ok.id).activo,verb==='activar');
    assert.equal(h.rows.farmacias_ciclo_sedes.get(ok.id+'__S-DOL').sede_id,'S-DOL');
    assert.equal(h.writes.length,n+1,action);
   }
  }else if(area==='Empleo'&&verb==='consultar'){
   assert.deepEqual(ok.body.results.map(r=>r.id),['EMP-DOL']);
   assert.equal(ok.body.puede_preparar,false);
  }else if(employment){
   assert.equal(h.writes.length,n+1,action);
  }else if(area==='Personal'&&verb==='consultar'){
   assert.equal(ok.body.success,true);
  }else if(personnel){
   assert.equal(h.rows.superadmins.get('PERSON-'+verb).activo,verb!=='revocar');
   if(verb==='modificar')assert.equal(h.rows.superadmins.get('PERSON-'+verb).comision_porcentaje,2);
  }else if(targetRole){
   const targetSid='B_'+targetRole;
   assert.equal(h.rows.superadmins.get(targetSid).perfil,targetRole,action);
   assert.deepEqual(h.rows.superadmins.get(targetSid).ciudades,['DOL'],action);
   assert.ok(h.writes.length>n,action);
  }else if(area==='Efemérides'&&verb==='consultar'){
   assert.deepEqual(ok.body.efemerides.map(e=>e.efemeride_id),['EFE-DOL']);
   assert.equal(ok.body.puede_administrar,false);
  }else if(area==='Efemérides'&&verb!=='consultar'){
   if(verb==='eliminar'){
    assert.equal(ok.body.deleted,true);
    assert.equal(h.rows.efemerides_bis.has(ok.body.efemeride_id),false);
   }else{
   assert.ok(ok.body.efemeride?.efemeride_id,action);
   if(verb==='crear'||verb==='desactivar')assert.equal(ok.body.efemeride.activo,false);
   if(verb==='activar')assert.equal(ok.body.efemeride.activo,true);
   if(verb==='editar')assert.equal(ok.body.efemeride.nombre,'Edición');
   assert.equal(h.rows.efemerides_bis.get(ok.body.efemeride.efemeride_id)?.ciudad_id,'DOL');
   }
   assert.ok(h.writes.length>n,action);
  }else if(collection&&verb==='consultar'){
   assert.deepEqual(ok.body.results.map(r=>r.id),[recentRows.find(r=>r.collection===collection&&r.ciudad_id==='DOL').id],action);
   assert.deepEqual(ok.body.results[0].acciones_administrativas,[],action);
  }else if(collection&&['pausar','eliminar','suspender','publicar','restablecer'].includes(verb)){
   const expectedState={publicar:'LIBRE',restablecer:'LIBRE',suspender:'SUSPENDIDA',pausar:'PAUSADA',eliminar:'ELIMINADA'}[verb];
   assert.equal(h.rows[collection].get(ok.id).administracion_publicacion.estado,expectedState,action);
   assert.ok(h.writes.length>n,action);
  }else if(collection&&(verb==='modificar'||['PROMO','PUBLICIDAD'].includes(tipo))){
   assert.equal(h.rows[collection].get(ok.id).estado_moderacion,verb==='rechazar'?'RECHAZADO':'APROBADO',action);
   assert.ok(h.writes.length>n,action);
  }else if(collection){
   if(tipo==='ANUNCIANTE'){
    assert.equal(h.rows.solicitudes_anunciante.get(ok.id).estado,verb==='rechazar'?'RECHAZADA':'APROBADA',action);
    if(verb==='aprobar')assert.ok(h.rows.anunciantes.has(ok.body.anunciante_id),action);
   }else{
    assert.equal(h.rows[collection].get(ok.id).estado_moderacion,verb==='rechazar'?'RECHAZADO':'APROBADO',action);
   }
   assert.ok(h.writes.length>n,action);
  }

  assert.equal((await write([action])).body.updated,false);
  assert.equal((await write([],false)).status,200,action);
  current=await read();
  if(editor){
   const session=await worker.verifySubscriberSessionRaw143(h.env,new Request('https://ensayo.invalid/commerce?action=permisos_panel&id='+ok.id,{headers:{Authorization:'Bearer '+ok.body.token}}));
   assert.equal(session.ok,false);
  }
  assert.equal(current.personal.activo,false);
  assert.deepEqual(current.personal.acciones,[]);
 }
});

test('PR125: cada operación compuesta exige todas sus acciones antes de ejecutar el manejador',async t=>{
 const h=setup(t);
 await h.sourceDb.prepareRelationshipAuthority192();
 const cases=[
  ['/commerce','save_ficha',{datos:{nombre:'A'},sedes:[{sede_id:'S'},{}]},'modificar_datos',['editar','crear']],
  ['/commerce','delete_sede',{sede_id:'S'},'modificar_datos',['eliminar']],
  ['/commerce','set_actividad',{accion_actividad:'renovar'},'modificar_datos',['publicar']],
  ['/events-new','duplicateVipEvent',{},'eventos',['crear']],
  ['/events-new','updateVipEvent',{payload:{estado:'ACTIVO'}},'eventos',['editar','publicar']],
  ['/events-new','updateFreeEvent',{payload:{pausado:false}},'eventos_free',['editar','publicar']],
  ['/promos','updatePromo',{payload:{promo:'Edición',pausado:false}},'promos',['editar','publicar']],
  ['/actividades',' guardar ',{actividad_id:'A',payload:{}},'actividades',['crear']],
  ['/actividades','guardar',{payload:{actividad_id:'A'}},'actividades',['editar']],
  ['/publicidad','guardar',{publicidad_id:'P'},'publicidad',['crear']],
  ['/publicidad','actualizar_activos',{publicidad_ids:['P']},'publicidad',['publicar']],
  ['/farmacias','eliminar',{ciclo_id:'C',ciudad_id:'DOL'},'turnos_farma',['eliminar']],
  ['/farmacias','guardar_ciclo',{payload:{}},'turnos_farma',['crear']],
  ['/farmacias','guardar_ciclo',{payload:{ciclo_id:'C'}},'turnos_farma',['editar']],
  ['/efemerides','guardar',{payload:{}},'efemerides',['crear','publicar']],
  ['/efemerides','guardar',{payload:{activo:false}},'efemerides',['crear']],
  ['/efemerides','guardar',{payload:{efemeride_id:'E',activo:false}},'efemerides',['editar','publicar']],
  ['/efemerides','desactivar',{},'efemerides',['publicar']]
 ];
 for(const [path,action,extra,module,required] of cases){
  const url=new URL('https://ensayo.invalid'+path);
  for(const omitted of [null,...required]){
   const permisos_accion=required.filter(key=>key!==omitted).map(key=>module+'.'+key);
   const token=await worker.issueSession(h.env,{sid:'A',sv:0,auth:[{anunciante_id:'X',rol:'ADMINISTRADOR',activo:true,permisos_definidos:true,permisos:module.toUpperCase(),permisos_accion}]});
   const request=new Request(url,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({action,advertiserId:'X',...extra})});
   const response=await worker.advertiserActionGate155({env:h.env,url,path,request});
   assert.equal(response?.status??200,omitted?403:200,[path,action,omitted].join(' '));
  }
 }
 assert.equal(h.writes.length,0);
});

test('PR125: la bandeja y la decisión respetan el alcance completo y la reserva superior',()=>{
 const auth={rol:'ADMIN_LOCAL',ciudades:['DOL'],permisos:{moderacion:{EVENTO:true,ACTIVIDAD:true,ANUNCIANTE:true}}};
 const local={ciudad_id:'DOL'};
 const excluded=[
  {...local,ciudad_ids:['DOL','BAL']},
  {...local,programacion:[{ciudad_id:'BAL'}]},
  {...local,horarios:[{ciudad_id:'BAL'}]},
  {...local,alcance_publicacion:{modo:'TODAS'}},
  {...local,contenido_adulto:true},
  {...local,revision_adulto:'PENDIENTE'},
  {...local,modo:'RECLAMAR'}
 ];
 const rows=[local,...excluded],inbox={eventos:rows,actividades:rows,anunciantes:rows};
 const visible=worker.filterAdminPendingV71(inbox,auth);
 for(const key of Object.keys(inbox))assert.deepEqual(visible[key],[local]);
 for(const row of excluded)assert.throws(()=>worker.assertAdminCityV71(auth,row),e=>e.status===403);
 for(const perfil of ['MODERADOR','VENDEDOR'])assert.equal(worker.filterAdminPendingV71(inbox,{rol:'ADMIN_LOCAL',ciudades:['DOL'],perfil}).cantidades.total,0);
 for(const rol of ['SUPERADMIN','SUPERADMIN_PRINCIPAL'])assert.deepEqual(worker.filterAdminPendingV71(inbox,{rol}),inbox);
});

test('PR125: controles operativos de interfaz GH según facultades delegadas y reservadas',async()=>{
 const html=await readFile(new URL('../../plataforma/administracion.html',import.meta.url),'utf8');
 assert.doesNotMatch(html,/data-gh-rect|rectificar_tipo/);
 assert.match(html,/<details\b[^>]*\bid="ghCoefPanel173"[^>]*\bhidden\b/,'panel reservado oculto desde el marcado inicial');
 const slice=(start,end)=>{const i=html.indexOf(start),j=html.indexOf(end,i);assert.ok(i>=0&&j>i,start);return html.slice(i,j);};
 const src=[
  slice('let GH_ADMIN_ACCESS={','const GH_INTERNAL_LABELS183='),
  slice('function ghReservedViewAllowed(','function ghGrupoNavegacion('),
  slice('function ghCanAssignRoles155(){','async function ghRolesCargar183('),
  slice('async function ghPublicacionesV77(){','async function ghRetirarPublicacionV77('),
  slice('function ghPuedeResolver155(','function ghReviewCard(')
 ].join('\n');
 const mkEl=(extra={})=>{
  const el={hidden:false,style:{},dataset:{},tagName:'DIV',innerHTML:'',textContent:'',classList:{added:[],add(c){this.added.push(c);}},querySelectorAll:()=>[],...extra};
  return el;
 };
 const views=['inicio','promos','publicidad','eventos','actividades','anunciantes','suscriptores','efemerides','farmacias','empleo','soporte','configuracion','ventas','pruebas','moderadores'];
 const cfgKeys=['segmentos','categorias','actividades','acciones','cat_eventos','cat_actividades','prestaciones','roles_internos','territorio','niveles','general'];
 const tabs=views.map(v=>mkEl({dataset:{view:v}}));
 const cfgs=cfgKeys.map(k=>mkEl({dataset:{cfg:k}}));
 const promosExtra=mkEl({tagName:'DIV'});
 const promoReview=mkEl({tagName:'DIV'});
 promoReview.parentElement={children:[mkEl({tagName:'H2'}),promoReview,promosExtra]};
 const byId=new Map([
  ['ghSupportJump',mkEl()],['ghSubscriberIdentities240',mkEl()],['ghCoefPanel173',mkEl()],['promosRevisionArea',promoReview],
  ['publicidadesRevisionArea',mkEl()],['empleoRevisionArea',mkEl()],['anuListado',mkEl()],['anuFicha',mkEl()],
  ['ghRecientesV77',mkEl()],['ghRecientesCantidad',mkEl()]
 ]);
 const document={
  getElementById:id=>byId.get(id)||null,
  querySelector:()=>null,
  querySelectorAll:sel=>sel==='#ghTabs .tab[data-view]'?tabs:sel==='#cfgTabs [data-cfg]'?cfgs:[]
 };
 const encodeToken=payload=>Buffer.from(JSON.stringify(payload)).toString('base64url')+'.sig';
 let recentPayload={success:true,results:[],next_offset:null};
 const runUi=new Function('document','atob','escape','TERRITORY_API_ORIGIN','fetch','esc','window','informarAltura',`
  let TOKEN='';
  const ghUrgencia235Preparar=()=>{};
  const GH_ADMIN_SUBGROUPS=new Set(['funcionalidades','especiales']);
  ${src}
  return {
   apply(tok){TOKEN=tok;ghApplyAccessV72();return GH_ADMIN_ACCESS;},
   puedeResolver:(t,d,s)=>ghPuedeResolver155(t,d,s),
   pubRecent:()=>ghPublicacionesV77()
  };
 `)(document,s=>Buffer.from(s,'base64').toString('binary'),s=>[...s].map(c=>c.charCodeAt(0)<128?c:'%'+c.charCodeAt(0).toString(16).padStart(2,'0')).join(''),'https://ensayo.invalid',
  async()=>Response.json(recentPayload),s=>String(s),{GLD_CIUDAD_ETIQUETA:{markup:o=>o.ciudad_id}},()=>{});

 const visibleViews=()=>tabs.filter(b=>!b.hidden).map(b=>b.dataset.view);
 const visibleCfgs=()=>cfgs.filter(b=>!b.hidden).map(b=>b.dataset.cfg);

 // 1) ADMIN_LOCAL sin facultades: sólo inicio visible, cero resoluciones habilitadas.
 runUi.apply(encodeToken({rol:'ADMIN_LOCAL',perfil:'ADMINISTRADOR',ciudades:['DOL'],permisos:{acciones:[]}}));
 assert.deepEqual(visibleViews(),['inicio']);
 assert.equal(byId.get('ghSubscriberIdentities240').hidden,true);
 assert.equal(byId.get('ghCoefPanel173').hidden,true);
 assert.equal(byId.get('publicidadesRevisionArea').hidden,true);
 assert.equal(byId.get('empleoRevisionArea').hidden,true);
 assert.equal(byId.get('anuListado').style.display,'none');
 assert.equal(promosExtra.hidden,true);
 for(const tipo of ['EVENTO','ACTIVIDAD','ANUNCIANTE','PROMO','PUBLICIDAD','EMPLEO']){
  assert.equal(runUi.puedeResolver(tipo,'APROBAR','normal'),false);
  assert.equal(runUi.puedeResolver(tipo,'RECHAZAR','normal'),false);
  assert.equal(runUi.puedeResolver(tipo,'APROBAR','adulto'),false);
 }

 // 2) Cada grupo delegable habilita exclusivamente su vista y acción de resolución.
 const cases=[
  [['Eventos.consultar'],['inicio','eventos'],[]],
  [['Eventos.aprobar'],['inicio','eventos'],[['EVENTO','APROBAR','normal']]],
  [['Eventos.rechazar'],['inicio','eventos'],[['EVENTO','RECHAZAR','normal']]],
  [['Actividades.aprobar'],['inicio','actividades'],[['ACTIVIDAD','APROBAR','normal']]],
  [['Promociones.rechazar'],['inicio','promos'],[['PROMO','RECHAZAR','normal']]],
  [['Publicidad.aprobar'],['inicio','anunciantes'],[['PUBLICIDAD','APROBAR','normal']]],
  [['Anunciantes.modificar'],['inicio','anunciantes'],[['ANUNCIANTE','APROBAR','normal'],['ANUNCIANTE','RECHAZAR','normal']]],
  [['Suscriptores.consultar'],['inicio','suscriptores'],[]],
  [['Efemérides.consultar'],['inicio','efemerides'],[]],
  [['Efemérides.administrar'],['inicio','efemerides'],[]],
  [['Farmacias.consultar'],['inicio','farmacias'],[]],
  [['Farmacias.eliminar'],['inicio','farmacias'],[]],
  [['Farmacias.activar'],['inicio','farmacias'],[]],
  [['Farmacias.desactivar'],['inicio','farmacias'],[]],
  [['Empleo.consultar'],['inicio','empleo'],[]],
  [['Empleo.aprobar'],['inicio','empleo'],[['EMPLEO','APROBAR','normal']]],
  [['Personal.consultar'],['inicio','moderadores'],[]],
  [['Personal.asignar administradores'],['inicio','moderadores'],[]],
  [['Catálogos.consultar'],['inicio'],[]],
  [['Catálogos/prestaciones.consultar'],['inicio'],[]]
 ];
 for(const [acciones,expViews,expResolve] of cases){
  runUi.apply(encodeToken({rol:'ADMIN_LOCAL',perfil:'ADMINISTRADOR',ciudades:['DOL'],permisos:{acciones}}));
  assert.deepEqual(visibleViews(),expViews,'vistas para '+acciones.join(','));
  if(acciones[0]==='Publicidad.aprobar')assert.equal(byId.get('publicidadesRevisionArea').hidden,false);
  if(acciones[0]==='Catálogos/prestaciones.consultar')assert.deepEqual(visibleCfgs(),[]);
  if(acciones[0]==='Catálogos.consultar'){
   assert.deepEqual(visibleCfgs(),[]);
  }
  for(const [tipo,decision,source] of expResolve){
   assert.equal(runUi.puedeResolver(tipo,decision,source),true,[acciones,tipo,decision].join(' '));
   assert.equal(runUi.puedeResolver(tipo,decision,'adulto'),false,'+18 reservado');
  }
 }

 // 3) Incluso con las 43 facultades delegables, vistas reservadas y +18 siguen ocultos/bloqueados para ADMIN_LOCAL.
 runUi.apply(encodeToken({rol:'ADMIN_LOCAL',perfil:'ADMINISTRADOR',ciudades:['DOL'],permisos:{acciones:[...worker.ROLE_SUPPORTED155]}}));
 for(const reserved of ['soporte','pruebas','configuracion']){
  assert.equal(visibleViews().includes(reserved),false,'vista reservada '+reserved);
 }
 assert.equal(byId.get('ghSubscriberIdentities240').hidden,true);
 assert.equal(byId.get('ghCoefPanel173').hidden,true);
 assert.equal(runUi.puedeResolver('EVENTO','APROBAR','adulto'),false);

 // 4) Controles de acciones en Publicaciones Recientes (ghPublicacionesV77): sólo renderiza acciones autorizadas.
 recentPayload={success:true,results:[{collection:'eventos',id:'EV-1',tipo:'EVENTO',nombre:'Ev 1',fecha:'2026-12-12',ciudades:['DOL'],publicacion:{},acciones_administrativas:[]}],next_offset:null};
 await runUi.pubRecent();
 assert.equal(byId.get('ghRecientesV77').innerHTML.includes('data-recent-action'),false);
 recentPayload={success:true,results:[{collection:'eventos',id:'EV-1',tipo:'EVENTO',nombre:'Ev 1',fecha:'2026-12-12',ciudades:['DOL'],publicacion:{},acciones_administrativas:['pausar']}],next_offset:null};
 await runUi.pubRecent();
 assert.ok(byId.get('ghRecientesV77').innerHTML.includes('data-recent-action="pausar"'));
 assert.equal(byId.get('ghRecientesV77').innerHTML.includes('data-recent-action="eliminar"'),false);

 // 5) SUPERADMIN_PRINCIPAL habilita vistas y controles reservados.
 runUi.apply(encodeToken({rol:'SUPERADMIN_PRINCIPAL',perfil:'PRINCIPAL',ciudades:[],permisos:{acciones:[]}}));
 assert.deepEqual(visibleViews(),views);
 assert.equal(byId.get('ghSubscriberIdentities240').hidden,false);
 assert.equal(byId.get('ghCoefPanel173').hidden,false);
 assert.equal(runUi.puedeResolver('EVENTO','APROBAR','adulto'),true);
});

test('PR125: circuitos operativos de las 26 facultades reservadas (autoridad habilitada y rechazo inferior)',async t=>{
 const h=setupRoles192(t,worker,true);
 for(const col of ['ciudades','segmentos','anunciantes_sedes','relaciones_anunciante','solicitudes_soporte','solicitudes_soporte_mensajes','eventos','evento_programacion','actividades','actividad_horarios','publicidades','publicidad_segmentacion','publicidad_media','publicidad_estado','promos','farmacias_ciclos','farmacias_ciclo_sedes','farmacias_turnos','empleos','precios_comerciales','precios_historial']){
  if(!h.rows[col])h.rows[col]=new Map();
 }
 h.rows.anunciantes.set('AN-RES',{id:'AN-RES',anunciante_id:'AN-RES',nombre:'Comercio Reservado',ciudad_id:'DOL',ciudad_ids:['DOL'],segmento_id:'SEG-1'});
 h.rows.anunciantes_administracion.set('AN-RES',{id:'AN-RES',anunciante_id:'AN-RES',nivel:'4',aprobado:true,funcionalidades:'EVENTOS,ACTIVIDADES,PUBLICIDAD,PROMOS,TURNOS_FARMA,EMPLEO',funcionalidades_config:{TURNOS_FARMA:{ciudades:['DOL']},PUBLICIDAD:{permite_imagen:true,activas_max:2,ubicaciones_max:5,categorias_max:5,ciudades_max:5}}});
 h.rows.eventos.set('EV-MOD',{id:'EV-MOD',evento_id:'EV-MOD',anunciante_id:'AN-RES',nivel:'VIP',nombre_evento:'Evento Original',categoria_id:'CAT-EV',ciudad_id:'DOL',ciudad_ids:['DOL'],lugar:'Plaza',fecha_desde:'2027-01-15',hora_inicio:'20:00',estado_moderacion:'APROBADO'});
 h.rows.actividades.set('AC-MOD',{id:'AC-MOD',actividad_id:'AC-MOD',anunciante_id:'AN-RES',nombre:'Actividad Original',categoria_id:'CAT-AC',ciudad_id:'DOL',ciudad_ids:['DOL'],direccion:'Calle 1',estado_moderacion:'APROBADO'});
 h.rows.publicidades.set('PU-MOD',{id:'PU-MOD',publicidad_id:'PU-MOD',anunciante_id:'AN-RES',titulo:'Publicidad Original',ciudad_id:'DOL',ciudad_ids:['DOL'],activa:true,estado_moderacion:'APROBADO'});
 h.rows.promos.set('PR-MOD',{id:'PR-MOD',promo_id:'PR-MOD',anunciante_id:'AN-RES',promo:'Promo Original',ciudad_id:'DOL',ciudad_ids:['DOL'],pausado:false,estado_moderacion:'APROBADO'});
 h.rows.anunciantes_sedes.set('SEDE-F1',{id:'SEDE-F1',sede_id:'SEDE-F1',anunciante_id:'AN-RES',ciudad_id:'DOL',nombre:'Farmacia Central',direccion:'Mitre 100',activo:true});
 h.rows.farmacias_ciclos.set('CIC-MOD',{id:'CIC-MOD',ciclo_id:'CIC-MOD',anunciante_id:'AN-RES',ciudad_id:'DOL',nombre:'Ciclo Original',fecha_inicio:'2027-01-01',hora_inicio:'08:00',duracion_horas:24,farmacias_por_turno:1,activo:true});
 h.rows.empleos.set('EMP-MOD',{id:'EMP-MOD',empleo_id:'EMP-MOD',anunciante_id:'AN-RES',origen:'ANUNCIANTE',puesto:'Vendedor Original',descripcion:'Descripción inicial',ciudad_id:'DOL',ciudad_ids:['DOL'],estado:'ACTIVO',estado_moderacion:'APROBADO'});
 h.rows.solicitudes_soporte.set('SUP-REC',{id:'SUP-REC',solicitud_id:'SUP-REC',tipo:'RECUPERACION',estado:'PENDIENTE',suscriptor_id:'B',detalle:'Solicitud histórica de acceso',creado_en:'2026-12-10T10:00:00Z'});
 h.rows.solicitudes_soporte.set('SUP-1',{id:'SUP-1',solicitud_id:'SUP-1',tipo:'SOPORTE',estado:'PENDIENTE',suscriptor_id:'B',detalle:'Consulta histórica de soporte',creado_en:'2026-12-11T10:00:00Z'});
 h.rows.eventos.set('EV-18-A',{id:'EV-18-A',evento_id:'EV-18-A',nombre_evento:'Evento +18 A',ciudad_id:'DOL',ciudad_ids:['DOL'],contenido_adulto:true,revision_adulto:'PENDIENTE',estado_moderacion:'PENDIENTE'});
 h.rows.eventos.set('EV-18-R',{id:'EV-18-R',evento_id:'EV-18-R',nombre_evento:'Evento +18 R',ciudad_id:'DOL',ciudad_ids:['DOL'],contenido_adulto:true,revision_adulto:'PENDIENTE',estado_moderacion:'PENDIENTE'});

 const cutoff=Date.UTC(2026,11,12,4);
 const kvStore=new Map([
  ['territorio:admin:v1',JSON.stringify({paises:[{pais_id:'ARG',nombre:'Argentina',activo:true}],provincias:[{provincia_id:'BA',pais_id:'ARG',nombre:'Buenos Aires',activa:true}],ciudades:[{ciudad_id:'DOL',ciudad_visible:'Dolores',pais_id:'ARG',provincia_id:'BA',activa:true}]})],
  ['territorio:public:v1',JSON.stringify({paises:[{pais_id:'ARG',nombre:'Argentina'}],provincias:[{provincia_id:'BA',pais_id:'ARG',nombre:'Buenos Aires'}],ciudades:[{ciudad_id:'DOL',ciudad_visible:'Dolores',pais_id:'ARG',provincia_id:'BA'}]})],
  ['admin:catalogs:v2',JSON.stringify({version:2,moderacion_18:[],segmentos:[{segmento_id:'SEG-1',nombre:'Comercio',activo:true}],categorias:[],actividades_clave:[],acciones:[],eventos_categorias:[{categoria_id:'CAT-EV',nombre:'Música',activo:true}],actividades_categorias:[{categoria_id:'CAT-AC',nombre:'Deportes',activo:true}],prestaciones:[]})],
  ['catalogs:publicidad:v1',JSON.stringify({categorias:[{categoria_id:'CAT-PU',ubicacion_id:'U',nombre:'Destacado'}],ubicaciones:[{ubicacion_id:'U',modulo:'GUIA',nombre:'Guía'}]})],
  ['catalogs:commerce:v1',JSON.stringify({version:1,segmentos:[{segmento_id:'SEG-1',nombre:'Comercio',activo:true}],niveles_anunciante:[{nivel_id:'3',numero:3,vigencia_con_titular_modo:'DIAS',vigencia_con_titular_dias:30,vigencia_sin_titular_modo:'PERMANENTE'},{nivel_id:'4',numero:4,vigencia_con_titular_modo:'DIAS',vigencia_con_titular_dias:90,vigencia_sin_titular_modo:'DIAS',vigencia_sin_titular_dias:90}]})],
  ['catalogs:prices:v1',JSON.stringify({version:1,moneda:'ARS',niveles:{'3':{mensual:1000}}})]
 ]);
 const origKv=h.env.GLD_CACHE_KV;
 h.env.GLD_CACHE_KV={
  get:async k=>kvStore.has(k)?kvStore.get(k):origKv.get(k),
  put:async(k,v)=>{kvStore.set(k,v);return origKv.put(k,v);},
  delete:async k=>{kvStore.delete(k);return origKv.delete(k);},
  list:async({prefix=''}={})=>({keys:[...kvStore.keys()].filter(k=>k.startsWith(prefix)).map(name=>({name})),list_complete:true})
 };
 const origDo=h.env.GLD_PUBLIC_CACHE;
 h.env.GLD_PUBLIC_CACHE={...origDo,get(name){
  if(name.startsWith('guide-save-v132:'))return {async fetch(req){
   const body=await req.json();assert.equal(body.op,'gh-detail-invalidate204');assert.equal(name,'guide-save-v132:'+body.aid);
   return Response.json({success:true});
  }};
  if(name!==worker.CITY_BOOK_SHARED)return origDo.get(name);
  return {async fetch(request){
   const body=await request.clone().json();
   if(body.op==='city-book-territory232')return Response.json({cutoff,data:{success:true,paises:[],provincias:[],ciudades:[{ciudad_id:'DOL',ciudad_visible:'Dolores'}]}});
   if(body.op==='private-subscribers-daily195')return Response.json({value:{preparado:true,corte:cutoff,preparado_en:'2026-12-12T04:00:00Z',version:232,results:[],admin:{fixed:{version:169,private_generation267:1,precios:{revision:0,precios:{}},reglas:{revision:0,reglas:{}},coeficientes:{revision:0,progresivo:null,configured:false},cobertura_publicidad_destinos:[]},inbox:{blocked:[],moderation:{},adult:[{tipo:'EVENTO',id:'EV-18-A',ciudad_id:'DOL',contenido_adulto:true,revision_adulto:'PENDIENTE'}]}}}})
   return Response.json({value:{preparado:true,corte:cutoff}});
  }};
 }};
 const cachePort={
  get:async k=>{const v=await h.env.GLD_CACHE_KV.get(k);return v===null?null:typeof v==='string'?JSON.parse(v):v;},
  put:async(k,v)=>h.env.GLD_CACHE_KV.put(k,JSON.stringify(v)),
  del:async k=>h.env.GLD_CACHE_KV.delete(k)
 };

 await worker.roleActor192(h.env,{kind:'prepare-authorization'});
 await worker.roleActor192(h.env,{kind:'prepare-publication-relations267'});
 await worker.roleActor192(h.env,{kind:'prepare-publication-records267'});
 await worker.roleActor192(h.env,{kind:'prepare-relations'});
 const principalTok=await worker.issue2(h.env,{sid:'PRINCIPAL',rol:'SUPERADMIN_PRINCIPAL',perfil:'PRINCIPAL',ciudades:[],permisos:{acciones:[]},access_revision:'',sv:0});
 const superTok=await worker.issue2(h.env,{sid:'SUPER',rol:'SUPERADMIN',perfil:'SUPERADMIN',ciudades:[],permisos:{acciones:[]},access_revision:'',sv:0});
 // Perfil inferior (ADMIN_LOCAL) incluso con las 43 facultades delegables activas.
 const allDelegable=[...worker.ROLE_SUPPORTED155].filter(action=>!action.endsWith('.crear')&&!action.endsWith('.editar')&&action!=='Anunciantes.modificar'&&!action.startsWith('Comercial.')&&!action.startsWith('Catálogos/'));
 const pol=(await h.call('roles')).body;
 const polSaved=await h.call('roles',{},true,{roles:{...pol.roles,ADMINISTRADOR:allDelegable},revision:pol.revision});
 assert.equal(polSaved.status,200);
 const rA=await h.call('access',{suscriptor_id:'A'});
 const savedA=await h.call('access',{},true,{suscriptor_id:'A',perfil:'ADMINISTRADOR',ciudades:['DOL'],activo:true,acciones:allDelegable,revision:rA.body.revision});
 assert.equal(savedA.status,200);
 const localTok=await worker.issue2(h.env,{sid:'A',rol:'ADMIN_LOCAL',perfil:'ADMINISTRADOR',ciudades:['DOL'],permisos:{acciones:allDelegable},access_revision:h.rows.superadmins.get('A').access_revision,role_revision:polSaved.body.revision,sv:0});

 const dispatch=async(path,method,tok,body=null)=>{
  const url=new URL('https://ensayo.invalid'+path);
  const request=new Request(url,{method,headers:{Authorization:'Bearer '+tok,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
  const ctx={url,request,path:url.pathname,env:h.env,...versionedFixture267(h),cache:cachePort};
  try{
   const gate=await worker.roleGate155(ctx);if(gate)return {status:gate.status,body:await gate.json().catch(()=>null)};
   for(const fn of [worker.routePublicationsV77,worker.roleRoutes155,worker.routeDiagnosticsV87,worker.routeAdvertiserCreate155,worker.routeAtomicAdvertiserInternal,worker.routeAdvertiserAccess155,worker.routeAdult,worker.routeSupportConversationV74,worker.routeSupportV73,worker.routeAdminV11,worker.routeAdminV3]){
    const res=await fn(ctx);if(res)return {status:res.status,body:await res.json().catch(()=>null)};
   }
   throw new Error('Ruta reservada sin manejador: '+method+' '+path);
  }catch(error){if(!error.status)throw error;return {status:error.status,body:{message:error.message}};}
 };

 const covered=new Set();
 const assertDenied=async(path,method,body=null,tok=localTok,allowedStatuses=[403])=>{
  const before=h.writes.length;
  const res=await dispatch(path,method,tok,body);
  assert.ok(allowedStatuses.includes(res.status),method+' '+path+' esperado '+allowedStatuses+' obtuvo '+res.status+': '+JSON.stringify(res.body));
  assert.equal(h.writes.length,before,'sin escrituras tras rechazo en '+method+' '+path);
 };

 // 1) Territorio (4): crear, modificar, deshabilitar, habilitar
 await assertDenied('/superadmin/cities/create','POST',{ciudad_id:'CAS',ciudad_visible:'Castelli',pais_id:'ARG',provincia_id:'BA',activa:true});
 const tCreate=await dispatch('/superadmin/cities/create','POST',principalTok,{ciudad_id:'CAS',ciudad_visible:'Castelli',pais_id:'ARG',provincia_id:'BA',activa:true,latitud:-36.09,longitud:-57.81});
 assert.equal(tCreate.status,200,JSON.stringify(tCreate.body));
 assert.equal(h.rows.ciudades.get('CAS')?.ciudad_visible,'Castelli');
 covered.add('Territorio.crear');

 await assertDenied('/superadmin/cities/CAS','PATCH',{ciudad_visible:'Castelli Centro',pais_id:'ARG',provincia_id:'BA',activa:true});
 const tMod=await dispatch('/superadmin/cities/CAS','PATCH',principalTok,{ciudad_visible:'Castelli Centro',pais_id:'ARG',provincia_id:'BA',activa:true});
 assert.equal(tMod.status,200);
 assert.equal(h.rows.ciudades.get('CAS')?.ciudad_visible,'Castelli Centro');
 covered.add('Territorio.modificar');

 await assertDenied('/superadmin/cities/CAS','PATCH',{ciudad_visible:'Castelli Centro',pais_id:'ARG',provincia_id:'BA',activa:false});
 const tDis=await dispatch('/superadmin/cities/CAS','PATCH',principalTok,{ciudad_visible:'Castelli Centro',pais_id:'ARG',provincia_id:'BA',activa:false});
 assert.equal(tDis.status,200);
 assert.equal(h.rows.ciudades.get('CAS')?.activa,false);
 covered.add('Territorio.deshabilitar');

 await assertDenied('/superadmin/cities/CAS','PATCH',{ciudad_visible:'Castelli Centro',pais_id:'ARG',provincia_id:'BA',activa:true});
 const tEn=await dispatch('/superadmin/cities/CAS','PATCH',principalTok,{ciudad_visible:'Castelli Centro',pais_id:'ARG',provincia_id:'BA',activa:true});
 assert.equal(tEn.status,200);
 assert.equal(h.rows.ciudades.get('CAS')?.activa,true);
 covered.add('Territorio.habilitar');

 // 2) Catálogos (3): crear, modificar, eliminar (baja lógica)
 await assertDenied('/superadmin/catalogs/segmentos','POST',{segmento_id:'SEG-NEW',nombre:'Servicios',activo:true});
 const cCreate=await dispatch('/superadmin/catalogs/segmentos','POST',principalTok,{segmento_id:'SEG-NEW',nombre:'Servicios',activo:true});
 assert.equal(cCreate.status,200,JSON.stringify(cCreate.body));
 assert.equal(h.rows.segmentos.get('SEG-NEW')?.nombre,'Servicios');
 covered.add('Catálogos/segmentos.crear');

 await assertDenied('/superadmin/catalogs/segmentos','POST',{segmento_id:'SEG-NEW',nombre:'Servicios Editado',activo:true});
 const cMod=await dispatch('/superadmin/catalogs/segmentos','POST',principalTok,{segmento_id:'SEG-NEW',nombre:'Servicios Editado',activo:true});
 assert.equal(cMod.status,200);
 assert.equal(h.rows.segmentos.get('SEG-NEW')?.nombre,'Servicios Editado');
 covered.add('Catálogos/segmentos.modificar');

 await assertDenied('/superadmin/catalogs/segmentos','POST',{segmento_id:'SEG-NEW',nombre:'Servicios Editado',activo:false});
 const cDel=await dispatch('/superadmin/catalogs/segmentos','POST',principalTok,{segmento_id:'SEG-NEW',nombre:'Servicios Editado',activo:false});
 assert.equal(cDel.status,200);
 assert.equal(h.rows.segmentos.get('SEG-NEW')?.activo,false);
 covered.add('Catálogos/segmentos.eliminar');

 // 3) Anunciantes (1): crear
 const advOp='11111111-1111-4111-8111-111111111111';
 await assertDenied('/superadmin/advertisers/create','POST',{operacion_id:advOp,nombre:'Nuevo Comercio',ciudad_id:'DOL',nivel:'3',segmento_id:'SEG-1'});
 const aCreate=await dispatch('/superadmin/advertisers/create','POST',principalTok,{operacion_id:advOp,nombre:'Nuevo Comercio',ciudad_id:'DOL',nivel:'3',segmento_id:'SEG-1'});
 assert.equal(aCreate.status,200,JSON.stringify(aCreate.body));
 assert.ok(h.rows.anunciantes.get(aCreate.body.anunciante_id));

 const removal={collection:'anunciantes',id:aCreate.body.anunciante_id,action:'eliminar'};
 const withoutDelete=await worker.issue2(h.env,{sid:'A',rol:'ADMIN_LOCAL',perfil:'ADMINISTRADOR',ciudades:['DOL'],permisos:{acciones:allDelegable.filter(x=>x!=='Anunciantes.eliminar')},access_revision:h.rows.superadmins.get('A').access_revision,role_revision:polSaved.body.revision,sv:0});
 await assertDenied('/superadmin/publications/recent','POST',removal,withoutDelete);
 const removed=await dispatch('/superadmin/publications/recent','POST',principalTok,removal);
 assert.equal(removed.status,200,JSON.stringify(removed.body));
 assert.equal(h.rows.anunciantes.get(removal.id).administracion_publicacion.estado,'ELIMINADA');

 // Copia SQL inicial de los dos tickets históricos, anterior a las operaciones de permisos.
 for(const c of ['solicitudes_soporte','solicitudes_soporte_mensajes']){
  h.sql.prepare('INSERT INTO gh_roles192_meta(key,value) VALUES(?,?)').run('ready:'+c,'1');
  for(const [id,row] of h.rows[c])h.sql.prepare('INSERT INTO gh_roles192_rows(collection,id,value) VALUES(?,?,?)').run(c,id,JSON.stringify(row));
 }
 // 4) Suscriptores (1): gestionar solicitudes (y verificación de que reset-access retirado no se reconstruye)
 await assertDenied('/superadmin/support/resolve','POST',{solicitud_id:'SUP-REC',estado:'CERRADA',nota:'Atendida'});
 await assertDenied('/superadmin/subscribers/B/reset-access','POST',{});
 const resetRetirado=await dispatch('/superadmin/subscribers/B/reset-access','POST',principalTok,{});
 assert.equal(resetRetirado.status,404);
 const sRec=await dispatch('/superadmin/support/resolve','POST',principalTok,{solicitud_id:'SUP-REC',estado:'CERRADA',nota:'Caso histórico resuelto'});
 assert.equal(sRec.status,200,JSON.stringify(sRec.body));
 assert.equal(h.rows.solicitudes_soporte.get('SUP-REC')?.estado,'CERRADA');
 covered.add('Suscriptores.gestionar solicitudes');

 // 5) Edición superior efectiva de Eventos, Actividades, Publicidad, Promociones, Farmacias y Empleo (6)
 await assertDenied('/superadmin/advertisers/AN-RES/panel-access','POST',{});
 const panelRes=await dispatch('/superadmin/advertisers/AN-RES/panel-access','POST',principalTok,{});
 assert.equal(panelRes.status,200,JSON.stringify(panelRes.body));
 assert.ok(panelRes.body.token);
 const runPanel=async(path,body,tok)=>{
  const url=new URL('https://ensayo.invalid'+path);
  const request=new Request(url,{method:'POST',headers:{Authorization:'Bearer '+tok,'Content-Type':'application/json'},body:JSON.stringify({...body,declaracion_publicacion:{aceptada:true,version:'2026-10-11'}})});
  const ctx={url,request,path:url.pathname,env:h.env,db:{...h.sourceDb,publicationContext:{rules:[],version:'2026-10-11',accepted_at:'2026-12-12T10:00:00Z'}},cache:cachePort,report:{operations:{}}};
  try{
   if(path!=='/empleo'){
    const gate=await worker.advertiserActionGate155(ctx);if(gate)return {status:gate.status,body:await gate.json().catch(()=>null)};
   }
   const res=path==='/empleo'?await worker.routeEmpleo109(ctx):await worker.routePanelV15(ctx);
   if(!res)throw new Error('Ruta de panel sin manejador: '+path);
   return {status:res.status,body:await res.json().catch(()=>null)};
  }catch(error){return {status:error.status||500,body:{message:error.message}};}
 };
 const panelModChecks=[
  ['Eventos.editar','/events-new',{action:'updateVipEvent',advertiserId:'AN-RES',payload:{evento_id:'EV-MOD',nombre_evento:'Evento Editado Superior',categoria_id:'CAT-EV',ciudad_id:'DOL',ciudad_ids:['DOL'],lugar:'Plaza Editada',direccion:'Plaza 100',fecha_desde:'2027-01-15',hora_inicio:'21:00'}},()=>assert.equal(h.rows.eventos.get('EV-MOD')?.nombre_evento,'Evento Editado Superior')],
  ['Actividades.editar','/actividades',{action:'guardar',advertiserId:'AN-RES',payload:{actividad_id:'AC-MOD',nombre:'Actividad Editada Superior',categoria:'Deportes',categoria_id:'CAT-AC',ciudad_id:'DOL',ciudad_ids:['DOL'],direccion:'Calle 2',horarios:[{dia:'LUNES',hora_inicio:'10:00',hora_fin:'11:00',ciudad_id:'DOL',lugar_texto:'Club Central',direccion:'Calle 2'}]}},()=>assert.equal(h.rows.actividades.get('AC-MOD')?.nombre,'Actividad Editada Superior')],
  ['Publicidad.editar','/publicidad',{action:'guardar',advertiserId:'AN-RES',payload:{publicidad_id:'PU-MOD',titulo:'Publicidad Editada Superior',formato:'IMAGEN',media:[{url:'https://ejemplo.invalid/banner.jpg'}],ciudades:['DOL'],ubicaciones:['U'],categorias:['U:CAT-PU']}},()=>assert.equal(h.rows.publicidades.get('PU-MOD')?.titulo,'Publicidad Editada Superior')],
  ['Promociones.editar','/promos',{action:'updatePromo',advertiserId:'AN-RES',payload:{promo_id:'PR-MOD',promo:'Promo Editada Superior',ciudad_id:'DOL',ciudad_ids:['DOL']}},()=>assert.equal(h.rows.promos.get('PR-MOD')?.promo,'Promo Editada Superior')]
 ];
 for(const [faculty,path,body,verifyPersisted] of panelModChecks){
  const beforeOther=h.writes.length;
  const rOther=await runPanel(path,{...body,advertiserId:'OTRO'},panelRes.body.token);
  assert.ok([401,403].includes(rOther.status),faculty+' otro anunciante obtuvo '+rOther.status+': '+JSON.stringify(rOther.body));
  assert.equal(h.writes.length,beforeOther,faculty+' otro anunciante sin escrituras');
  const beforeLocal=h.writes.length;
  const rLocal=await runPanel(path,body,localTok);
  assert.ok([401,403].includes(rLocal.status),faculty+' con ADMIN_LOCAL obtuvo '+rLocal.status+': '+JSON.stringify(rLocal.body));
  assert.equal(h.writes.length,beforeLocal,faculty+' con ADMIN_LOCAL sin escrituras');
  const rOk=await runPanel(path,body,panelRes.body.token);
  assert.equal(rOk.status,200,faculty+' modificación superior: '+JSON.stringify(rOk.body));
  verifyPersisted();
  assert.equal(worker.roleActionStatus155()[faculty].estado,'DELEGABLE');
 }
 // Empleo.editar: alta inicial y modificación efectiva vía panel superior, más rechazos sin escrituras
 {
  const empBase={nombre:'Comercio Reservado',tipo:'OFREZCO',area:'Comercio y ventas',puesto:'Vendedor Original',descripcion:'Descripción inicial',modalidad:'PRESENCIAL',disponibilidad:'A_CONVENIR',ciudad_id:'DOL',ciudad_ids:['DOL'],contacto:{whatsapp:'5492245000000'},contacto_publico:true};
  const empSeed=await runPanel('/empleo',{action:'guardar',anunciante_id:'AN-RES',payload:empBase},panelRes.body.token);
  assert.equal(empSeed.status,200,'Empleo.editar semilla: '+JSON.stringify(empSeed.body));
  const empRecordId=empSeed.body.publicacion.record_id;
  assert.equal(h.rows.empleos.get(empRecordId)?.puesto,'Vendedor Original');
  const empEditBody={action:'guardar',anunciante_id:'AN-RES',payload:{...empBase,puesto:'Vendedor Editado Superior',descripcion:'Descripción editada'}};
  const beforeOther=h.writes.length;
  const rOther=await runPanel('/empleo',{...empEditBody,anunciante_id:'OTRO'},panelRes.body.token);
  assert.ok([401,403].includes(rOther.status),'Empleo.editar otro anunciante obtuvo '+rOther.status);
  assert.equal(h.writes.length,beforeOther,'Empleo.editar otro anunciante sin escrituras');
  const beforeLocal=h.writes.length;
  const rLocal=await runPanel('/empleo',empEditBody,localTok);
  assert.ok([401,403].includes(rLocal.status),'Empleo.editar con ADMIN_LOCAL obtuvo '+rLocal.status);
  assert.equal(h.writes.length,beforeLocal,'Empleo.editar con ADMIN_LOCAL sin escrituras');
  const rOk=await runPanel('/empleo',empEditBody,panelRes.body.token);
  assert.equal(rOk.status,200,'Empleo.editar modificación superior: '+JSON.stringify(rOk.body));
  assert.equal(h.rows.empleos.get(empRecordId)?.puesto,'Vendedor Editado Superior');
  assert.equal(h.rows.empleos.get(empRecordId)?.ediciones,1);
  assert.equal(worker.roleActionStatus155()['Empleo.editar'].estado,'DELEGABLE');
 }

 // 6) Farmacias.configurar (1): configuración comercial del anunciante
 cachePort.catalogAction245=(action,input)=>worker.roleActor192(h.env,{kind:'commerce267',action,input});
 const revCom=await worker.commercialRevisionInternal(h.rows.anunciantes_administracion.get('AN-RES'));
 await assertDenied('/superadmin/advertisers/AN-RES/save','POST',{commercial:{revision_comercial:revCom,funcionalidades:'EVENTOS,TURNOS_FARMA',funcionalidades_config:{TURNOS_FARMA:{ciudades:['DOL']}}}});
 const fCfg=await dispatch('/superadmin/advertisers/AN-RES/save','POST',principalTok,{commercial:{revision_comercial:revCom,funcionalidades:'EVENTOS,TURNOS_FARMA',funcionalidades_config:{TURNOS_FARMA:{ciudades:['DOL']}}}});
 assert.equal(fCfg.status,200,JSON.stringify(fCfg.body));
 assert.ok(String(h.rows.anunciantes_administracion.get('AN-RES')?.funcionalidades||'').includes('TURNOS_FARMA'));
 delete cachePort.catalogAction245;
 covered.add('Farmacias.configurar');

 // 7) Contenido +18 (3): consultar, aprobar, rechazar
 await assertDenied('/superadmin/adult-review','GET');
 const adList=await dispatch('/superadmin/adult-review','GET',principalTok);
 assert.equal(adList.status,200,JSON.stringify(adList.body));
 assert.equal(adList.body.results[0].id,'EV-18-A');
 covered.add('Contenido +18.consultar');

 await assertDenied('/superadmin/adult-review','POST',{tipo:'EVENTO',id:'EV-18-A',decision:'APROBAR'});
 const adOk=await dispatch('/superadmin/adult-review','POST',principalTok,{tipo:'EVENTO',id:'EV-18-A',decision:'APROBAR'});
 assert.equal(adOk.status,200,JSON.stringify(adOk.body));
 assert.equal(h.rows.eventos.get('EV-18-A')?.revision_adulto,'APROBADO');
 covered.add('Contenido +18.aprobar');

 await assertDenied('/superadmin/adult-review','POST',{tipo:'EVENTO',id:'EV-18-R',decision:'RECHAZAR'});
 const adRej=await dispatch('/superadmin/adult-review','POST',principalTok,{tipo:'EVENTO',id:'EV-18-R',decision:'RECHAZAR'});
 assert.equal(adRej.status,200,JSON.stringify(adRej.body));
 assert.equal(h.rows.eventos.get('EV-18-R')?.revision_adulto,'RECHAZADO');
 covered.add('Contenido +18.rechazar');

 // 8) Soporte (4): consultar, atender, resolver, cerrar
 await assertDenied('/superadmin/support/requests?estado=ABIERTAS','GET');
 const supList=await dispatch('/superadmin/support/requests?estado=ABIERTAS','GET',principalTok);
 assert.equal(supList.status,200,JSON.stringify(supList.body));
 assert.ok(supList.body.results.some(r=>r.solicitud_id==='SUP-1'));
 covered.add('Soporte.consultar');

 await assertDenied('/superadmin/support/reply','POST',{solicitud_id:'SUP-1',texto:'Respuesta',request_key:'22222222-2222-4222-8222-222222222222'},localTok,[401,403]);
 const supReply=await dispatch('/superadmin/support/reply','POST',principalTok,{solicitud_id:'SUP-1',texto:'En revisión',request_key:'22222222-2222-4222-8222-222222222222'});
 assert.equal(supReply.status,200,JSON.stringify(supReply.body));
 assert.equal(h.rows.solicitudes_soporte_mensajes.size,1);
 covered.add('Soporte.atender');

 await assertDenied('/superadmin/support/resolve','POST',{solicitud_id:'SUP-1',estado:'EN_ATENCION',nota:'Tomado'});
 const supRes=await dispatch('/superadmin/support/resolve','POST',principalTok,{solicitud_id:'SUP-1',estado:'EN_ATENCION',nota:'Tomado'});
 assert.equal(supRes.status,200,JSON.stringify(supRes.body));
 assert.equal(h.rows.solicitudes_soporte.get('SUP-1')?.estado,'EN_ATENCION');
 covered.add('Soporte.resolver');

 await assertDenied('/superadmin/support/resolve','POST',{solicitud_id:'SUP-1',estado:'CERRADA',nota:'Cerrado'});
 const supClose=await dispatch('/superadmin/support/resolve','POST',principalTok,{solicitud_id:'SUP-1',estado:'CERRADA',nota:'Resuelto y cerrado'});
 assert.equal(supClose.status,200,JSON.stringify(supClose.body));
 assert.equal(h.rows.solicitudes_soporte.get('SUP-1')?.estado,'CERRADA');
 const remaining=await dispatch('/superadmin/support/requests?estado=ABIERTAS','GET',principalTok);
 assert.deepEqual(remaining.body.results,[]);
 const closed=await dispatch('/superadmin/support/requests?estado=CERRADA','GET',principalTok);
 assert.equal(closed.body.cantidades.total,2);
 covered.add('Soporte.cerrar');

 // 9) Configuración (2): consultar, modificar
 await assertDenied('/superadmin/catalogs/prices','GET');
 const cfgGet=await dispatch('/superadmin/catalogs/prices','GET',principalTok);
 assert.equal(cfgGet.status,200,JSON.stringify(cfgGet.body));
 covered.add('Configuración.consultar');

 await assertDenied('/superadmin/roles','POST',{roles:{},revision:'x'});
 await assertDenied('/superadmin/roles','POST',{roles:{},revision:'x'},superTok,[401]);
 const curRoles=await dispatch('/superadmin/roles','GET',principalTok);
 const nextRoles={...curRoles.body.roles,ADMINISTRADOR:['Eventos.consultar']};
 const cfgPost=await dispatch('/superadmin/roles','POST',principalTok,{roles:nextRoles,revision:curRoles.body.revision});
 assert.equal(cfgPost.status,200,JSON.stringify(cfgPost.body));
 assert.notEqual(cfgPost.body.revision,curRoles.body.revision,'Configuración.modificar debe generar nueva revisión');
 const afterRoles=await dispatch('/superadmin/roles','GET',principalTok);
 assert.deepEqual(afterRoles.body.roles.ADMINISTRADOR,['Eventos.consultar']);
 const localTokAfterCfg=await worker.issue2(h.env,{sid:'A',rol:'ADMIN_LOCAL',perfil:'ADMINISTRADOR',ciudades:['DOL'],permisos:{acciones:allDelegable},access_revision:h.rows.superadmins.get('A').access_revision,role_revision:cfgPost.body.revision,sv:0});
 covered.add('Configuración.modificar');

 // 10) Auditoría (1): consultar (diagnósticos privados exclusivos de SUPERADMIN_PRINCIPAL)
 await assertDenied('/superadmin/diagnostics/session','POST',{},localTokAfterCfg);
 await assertDenied('/superadmin/diagnostics/session','POST',{},superTok,[401]);
 const diag=await dispatch('/superadmin/diagnostics/session','POST',principalTok,{});
 assert.equal(diag.status,200,JSON.stringify(diag.body));
 assert.ok(diag.body.capability);
 const diagVal=await dispatch('/superadmin/diagnostics/session','POST',principalTok,{action:'validate',capability:diag.body.capability});
 assert.equal(diagVal.status,200);
 covered.add('Auditoría.consultar');

 await assertDenied('/superadmin/catalogs/prices','POST',{revision:1},localTokAfterCfg);
 assert.equal(worker.commercialPermission155({rol:'SUPERADMIN_PRINCIPAL'},'modificar'),true);covered.add('Comercial.modificar');
 const reserved=Object.keys(worker.ROLE_RESERVED155);
 assert.deepEqual([...covered].filter(key=>!key.startsWith('Catálogos/')).sort(),reserved.sort());
 assert.equal(covered.size,reserved.length+3);
});

// La asignación se guarda en la autoridad existente y cada sesión conserva su propio alcance.
test('Corrección #125: coexistencia de roles, comisiones y revocación independiente',async t=>{
 const h=setup(t);await worker.roleActor192(h.env,{kind:'prepare-authorization'});
 const initial=(await h.call('roles')).body;
 const action='Territorio.consultar';
 const rules={...initial.roles,ADMINISTRADOR:[...initial.roles.ADMINISTRADOR,action],LIDER_TERRITORIAL:[action]};
 const changed=await h.call('roles',{},true,{roles:rules,revision:initial.revision});assert.equal(changed.status,200);
 const admin={suscriptor_id:'A',perfil:'ADMINISTRADOR',activo:true,ciudades:['DOL'],acciones:[action]};
 const leader={suscriptor_id:'A',perfil:'LIDER_TERRITORIAL',activo:true,ciudades:['BAL'],acciones:[action],comision_porcentaje:7,comision_supervision_porcentaje:2};
 assert.equal((await h.call('access',{},true,admin)).status,200);
 assert.equal((await h.call('access',{},true,leader)).status,200);
 const read=await h.call('access',{suscriptor_id:'A'});assert.equal(read.status,200);
 const entries=Object.fromEntries(read.body.asignaciones.map(row=>[row.perfil,row]));
 assert.deepEqual(entries.ADMINISTRADOR.ciudades,['DOL']);assert.deepEqual(entries.LIDER_TERRITORIAL.ciudades,['BAL']);
 assert.equal(entries.LIDER_TERRITORIAL.comision_porcentaje,7);assert.equal(entries.LIDER_TERRITORIAL.comision_supervision_porcentaje,2);
 assert.equal((await h.call('access',{},true,{...leader,activo:false,acciones:[]})).status,200);
 const after=(await h.call('access',{suscriptor_id:'A'})).body.asignaciones;
 assert.equal(after.find(row=>row.perfil==='ADMINISTRADOR').activo,true);
 assert.equal(after.find(row=>row.perfil==='LIDER_TERRITORIAL').activo,false);
 assert.equal(h.rows.superadmins.get('A').activo,true);
});
test('Corrección #125: comercial consulta y calcula sin modificación ni contratación',()=>{
 for(const perfil of ['LIDER_TERRITORIAL','ASESOR_COMERCIAL']){
  const auth={rol:'ADMIN_LOCAL',perfil,permisos:{acciones:['Comercial.consultar','Comercial.calcular','Comercial.modificar']}};
  for(const path of ['/superadmin/catalogs/prices','/superadmin/catalogs/niveles_anunciante','/superadmin/catalogs/functional-settings']){
   assert.equal(worker.delegatedCommercial155(auth,path,'GET'),!path.endsWith('niveles_anunciante'));assert.equal(worker.delegatedCommercial155(auth,path,'POST'),false);
  }
  assert.equal(worker.delegatedCommercial155(auth,'/superadmin/sales/quote','POST'),true);
  assert.equal(worker.delegatedCommercial155(auth,'/superadmin/sales/contracts/close','POST'),false);
 }
 const admin={rol:'ADMIN_LOCAL',perfil:'ADMINISTRADOR',permisos:{acciones:['Comercial.consultar']}};
 assert.equal(worker.commercialPermission155(admin,'modificar'),false);
 assert.equal(worker.commercialPermission155({...admin,permisos:{acciones:['Comercial.modificar']}},'modificar'),false);
});

test('157: el registro exige acciones efectivas para los siete roles, incluso al ampliarse',async()=>{
 const {internos,anunciantes}=worker.roleMatrix155();
 assert.equal(internos.length,3);
 assert.equal(anunciantes.length,3);
 assert.ok(!internos.some(row=>row.rol.startsWith('SUPERADMIN')));
 for(const [key,spec] of Object.entries(worker.roleActionStatus155())){
  assert.equal(worker.isTopAdmin2({rol:'SUPERADMIN_PRINCIPAL',permisos:{acciones:[]}}),true);
  assert.equal(internos.some(row=>row.facultades.includes(key)),spec.estado==='DELEGABLE',key);
 }
 const remove='modificar_datos.eliminar anuncio propio';
 for(const row of anunciantes)assert.equal(row.facultades.includes(remove),row.rol==='PROPIETARIO');
 assert.deepEqual(worker.roleGrants155(['Efemérides.administrar']).sort(),['activar','crear','desactivar','editar','eliminar'].map(x=>'Efemérides.'+x));
 assert.deepEqual(worker.roleGrants155([]),[]);
 // Los casos son solicitudes, no una segunda lista de permisos. La cobertura
 // se calcula desde el registro y desde el mismo control que usa el servidor.
 const inputs=[
  ['GET','anunciante'],['GET','getpaneldata'],['POST','getpaneldata'],
  ['POST','save_ficha',{sedes:[{}]}],['POST','set_datos'],['POST','delete_sede'],['POST','set_actividad'],
  ['POST','guardar'],['POST','guardar',{existing:true,payload:{actividad_id:'A',publicidad_id:'P',efemeride_id:'E'}}],
  ['POST','guardar_ciclo'],['POST','guardar_ciclo',{payload:{ciclo_id:'C'}}],
  ...['getfreeevents','createfreeevent','updatefreeevent','pausefreeevent','deletefreeevent','eliminar','pausar','createpromo','updatepromo','deletepromo','updatevipevent','createvipevent','deletevipevent','pausevipevent'].map(action=>['POST',action])
 ];
 for(const {permisos:{ruta,panel}} of Object.values(worker.PUBLIC_FEATURES191)){
  const seen=new Set();
  for(const [method,action,body={}] of inputs){
   const rule=worker.advertiserActionRoute155(ruta,method,action,body);
   if(rule)for(const key of rule.actions)seen.add(rule.module+'.'+key);
  }
  for(const [module,spec] of Object.entries(panel))for(const verb of Object.keys(spec.acciones)){
   const key=module+'.'+verb;
   assert.ok(seen.has(key),'Falta operación para '+key);
   for(const {rol,facultades} of anunciantes){
    if(rol==='MANAGER'&&module==='modificar_datos')continue; // El techo común exige alta explícita; el valor por defecto no concede datos al Manager.
    assert.ok(facultades.includes(key),key);
    const relation={rol,activo:true,anunciante_id:'A',permisos_definidos:true,permisos:spec.aliases[0]};
    const check=list=>{
     const auth=worker.applyAdvertiserRoleCaps155({...relation,permisos_accion:list},worker.ADVERTISER_ROLE_DEFAULT155,worker.ADVERTISER_ACTION_DEFAULT155);
     return worker.advertiserActionAllowed155({ok:true,auth:[auth]},'A',module,[verb]);
    };
    assert.ok(check([key]),rol+' '+key);
    if(rol!=='PROPIETARIO')assert.equal(check([]),false,key);
   }
  }
 }
 const marker='const PUBLIC_FEATURES191 = {';
 const load=code=>import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
 await assert.rejects(load(source.replace(marker,marker+'sinAcciones:{},')),/Función sin permisos/);
 const future=await load(source.replace(marker,marker+`prueba:{permisos:{area:'Prueba',acciones:{consultar:'delegable'},ruta:'/prueba',panel:{prueba:{aliases:['PRUEBA'],acciones:{consultar:249}}}}},`)+
 '\nexport {roleMatrix155,applyAdvertiserRoleCaps155,ADVERTISER_ROLE_DEFAULT155,ADVERTISER_ACTION_DEFAULT155};');
 assert.ok(future.roleMatrix155().internos[0].facultades.includes('Prueba.consultar'));
 for(const rol of ['ADMINISTRADOR','MANAGER']){
  const auth=future.applyAdvertiserRoleCaps155({rol,activo:true,anunciante_id:'A',permisos:'PRUEBA'},future.ADVERTISER_ROLE_DEFAULT155,future.ADVERTISER_ACTION_DEFAULT155);
  assert.ok(!auth.facultades_accion.includes('prueba.consultar'));
 }
});

test('250: ampliación del catálogo no concede facultades a delegados existentes; Manager requiere asignación explícita',async()=>{
 const impl=await import('data:text/javascript;base64,'+Buffer.from(source+'\nexport {roleSupports155,roleSupportsLegacy249,roleAssignment155,ADVERTISER_ACTION_SUPPORTED250,ADVERTISER_ROLE_SUPPORTED250,ADVERTISER_ACTION_DEFAULT155,ADVERTISER_ROLE_DEFAULT155,applyAdvertiserRoleCaps155,advertiserActionAllowed155};').toString('base64'));
 const key='Eventos.aprobar';
 assert.equal(impl.roleSupports155('LIDER_TERRITORIAL',key),true);
 assert.equal(impl.roleSupportsLegacy249('LIDER_TERRITORIAL',key),false);
 const old={rol:'ADMIN_LOCAL',perfil:'LIDER_TERRITORIAL',activo:true,ciudades:['DOL'],permisos:{acciones:[key]}};
 assert.deepEqual(impl.roleAssignment155(old,'LIDER_TERRITORIAL').permisos.acciones,[]);
 assert.deepEqual(impl.roleAssignment155({...old,permisos:{version_facultades:250,acciones:[key]}},'LIDER_TERRITORIAL').permisos.acciones,[key]);
 const action='modificar_datos.editar';
 assert.ok(impl.ADVERTISER_ACTION_SUPPORTED250.MANAGER.includes(action));
 assert.ok(!impl.ADVERTISER_ACTION_DEFAULT155.MANAGER.includes(action));
 assert.ok(!impl.ADVERTISER_ACTION_SUPPORTED250.MANAGER.includes('modificar_datos.eliminar anuncio propio'));
 const row={rol:'MANAGER',activo:true,anunciante_id:'A',permisos:'MODIFICAR_DATOS',permisos_definidos:true};
 const roles=impl.ADVERTISER_ROLE_SUPPORTED250,actions=impl.ADVERTISER_ACTION_SUPPORTED250;
 const can=rel=>impl.advertiserActionAllowed155({ok:true,auth:[impl.applyAdvertiserRoleCaps155(rel,roles,actions)]},'A','modificar_datos',['editar']);
 assert.equal(can(row),false);assert.equal(can({...row,permisos_accion:[]}),false);
 assert.equal(can({...row,permisos_accion:[action]}),true);
});

test('250: un catálogo y un rol nuevos aparecen desde sus definiciones, sin otorgamiento histórico',async()=>{
 const code=source.replace('var defs = {','var defs = {\n prueba_250:{collection:"prueba_250",idField:"prueba_id",moduleKey:"",moduleField:"",delegarConsulta:true},')
  .replace('const ROLE_PROFILES250={','const ROLE_PROFILES250={\n INSPECTOR:{nombre:"Inspector",asignar:"asignar inspectores",asignadores:["ADMINISTRADOR"]},');
 const impl=await import('data:text/javascript;base64,'+Buffer.from(code+'\nexport {roleMatrix155,roleGrants155,roleSupports155,roleCanAssign155,roleActionStatus155};').toString('base64'));
 const key='Catálogos/prueba_250.consultar';
 assert.ok(!impl.roleMatrix155().internos[0].facultades.includes(key));
 assert.ok(!impl.roleMatrix155().internos.find(row=>row.rol==='INSPECTOR').facultades.includes(key));
 assert.ok(!impl.roleSupports155('INSPECTOR',key));
 assert.ok(!impl.roleGrants155(['Catálogos.consultar']).includes(key));
 assert.equal(impl.roleActionStatus155()['Catálogos/prueba_250.modificar'],undefined);
 assert.equal(impl.roleCanAssign155({rol:'SUPERADMIN_PRINCIPAL'},'INSPECTOR'),true);
 assert.equal(impl.roleCanAssign155({rol:'ADMIN_LOCAL',perfil:'ADMINISTRADOR',permisos:{acciones:[]}},'INSPECTOR'),false);
 assert.equal(impl.roleCanAssign155({rol:'ADMIN_LOCAL',perfil:'ADMINISTRADOR',permisos:{acciones:['Personal.asignar inspectores']}},'INSPECTOR'),true);
});

test('252: deniega catálogos aunque la sesión anterior incluya facultades y el cliente declare otra operación',async t=>{
 const h=setup(t);await prepareCanonical(h);
 const saved=await grantCanonical(h);assert.equal(saved.status,200);
 for(const type of Object.keys(worker.defs)){
  const token=await worker.issue2(h.env,{sid:'A',rol:'ADMIN_LOCAL',perfil:'ADMINISTRADOR',ciudades:['DOL'],permisos:{acciones:['crear','consultar','modificar','eliminar'].map(op=>'Catálogos/'+type+'.'+op)},sv:0,access_revision:h.rows.superadmins.get('A').access_revision,role_revision:(await h.call('roles')).body.revision});
  const path='/superadmin/catalogs/'+type;
  for(const method of ['POST','GET']){
   const request=new Request('https://ensayo.invalid'+path+'?operacion=modificar',{method,headers:{Authorization:'Bearer '+token}});
   assert.equal((await worker.roleGate155({path,request,env:h.env})).status,403);
  }
 }
});

test('250: Farmacias delegadas (alta, edición, desactivación, recuperación de inactivos) y consumo de consulta',async t=>{
 const h=setup(t);await worker.roleActor192(h.env,{kind:'prepare-authorization'});
 h.rows.farmacias_ciclos=new Map();h.rows.farmacias_ciclo_sedes=new Map();h.rows.anunciantes_sedes=new Map();
 h.seedPreparedRelation('anunciantes_sedes','SEDE-F1',{id:'SEDE-F1',sede_id:'SEDE-F1',ciudad_id:'DOL',anunciante_id:'AN-BASE',nombre_sede:'Farmacia Centro',activo:true});
 h.seedPreparedRelation('anunciantes_sedes','SEDE-F2',{id:'SEDE-F2',sede_id:'SEDE-F2',ciudad_id:'DOL',anunciante_id:'AN-BASE',nombre_sede:'Farmacia Sur',activo:true});
 const origDo=h.env.GLD_PUBLIC_CACHE;
 h.env.GLD_PUBLIC_CACHE={...origDo,get(name){
  if(name.startsWith('public-city-v119:farmacias:city:v2:'))return {fetch:async()=>Response.json({rows:[]})};
  if(name.startsWith('guide-save-v132:'))return {async fetch(req){
   const body=await req.json();assert.equal(body.op,'gh-detail-invalidate204');assert.equal(name,'guide-save-v132:'+body.aid);
   return Response.json({success:true});
  }};
  if(name!==worker.CITY_BOOK_SHARED)return origDo.get(name);
  return {async fetch(request){
   const body=await request.clone().json();
   if(body.op==='city-book-archive-read232')return Response.json({checkpoint:{cutoff:Date.now()},revision:1,book:{modules:{pharmacy:{success:true,ciudad_id:body.city,ciclos:[]}}},vetoDeps:{pharmacy:{rows:[]}}});
   return Response.json({error:'unexpected op '+body.op},{status:400});
  }};
 }};
 const kv=new Map(),cache={get:async k=>kv.has(k)?JSON.parse(kv.get(k)):null,put:async(k,v)=>kv.set(k,JSON.stringify(v)),del:async k=>kv.delete(k)};
 const policy=(await h.call('roles')).body;
 const actions=['Farmacias.consultar','Farmacias.crear','Farmacias.modificar','Farmacias.desactivar','Farmacias.activar'];
 const saved=await h.call('roles',{},true,{roles:{...policy.roles,ADMINISTRADOR:[...new Set([...policy.roles.ADMINISTRADOR,...actions])]},revision:policy.revision});
 assert.equal(saved.status,200);
 const makeTok=async granted=>{
  const acc=await h.call('access',{},true,{suscriptor_id:'A',perfil:'ADMINISTRADOR',activo:true,ciudades:['DOL'],acciones:granted});
  assert.equal(acc.status,200);
  return worker.issue2(h.env,{sid:'A',rol:'ADMIN_LOCAL',perfil:'ADMINISTRADOR',ciudades:['DOL'],permisos:{version_facultades:250,acciones:granted},access_revision:h.rows.superadmins.get('A').access_revision,role_revision:saved.body.revision,sv:0});
 };
 const run=async(method,path,tok,body=null)=>{
  const url=new URL('https://ensayo.invalid'+path);
  const request=new Request(url,{method,headers:{Authorization:'Bearer '+tok,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
  const ctx={path:url.pathname,url,request,env:h.env,db:h.db,cache,report:{operations:{}}};
  try{
   const gate=await worker.roleGate155(ctx);if(gate)return {status:gate.status,body:await gate.json()};
   const res=await worker.routeFarmAdmin155(ctx);
   return {status:res.status,body:await res.json()};
  }catch(err){return {status:err.status||500,body:{message:err.message}};}
 };
 const tokAll=await makeTok(actions);
 // 1. Consulta rutinaria sin incluir_inactivos: 0 lecturas a Firestore.
 const readsBefore=h.calls.length;
 const pubRead=await run('GET','/superadmin/farmacias?ciudad_id=DOL',tokAll);
 assert.equal(pubRead.status,200,JSON.stringify(pubRead.body));
 assert.equal(h.calls.length,readsBefore,'Consulta ordinaria de Farmacias no debe leer Firestore');
 // 2. Alta delegada (crear)
 const created=await run('POST','/superadmin/farmacias',tokAll,{action:'crear',ciudad_id:'DOL',payload:{ciudad_id:'DOL',fecha_inicio:'2027-03-01',hora_inicio:'08:00',duracion_horas:24,farmacias_por_turno:1,activo:true,participantes:[{sede_id:'SEDE-F1',orden:1,activo:true}]}});
 assert.equal(created.status,200,JSON.stringify(created.body));
 const cycleId=created.body.ciclo_id;
 assert.ok(cycleId);
 assert.equal(h.rows.farmacias_ciclos.get(cycleId)?.hora_inicio,'08:00');
 // 3. Duplicado en crear rechazado con 409 (no upsert silencioso)
 const dup=await run('POST','/superadmin/farmacias',tokAll,{action:'crear',ciudad_id:'DOL',payload:{ciclo_id:cycleId,ciudad_id:'DOL',fecha_inicio:'2027-03-01',hora_inicio:'10:00',duracion_horas:24,farmacias_por_turno:1,activo:true,participantes:[{sede_id:'SEDE-F1',orden:1,activo:true}]}});
 assert.equal(dup.status,409);
 // 4. Modificación sin permiso de desactivar no puede cambiar activo a false
 const tokModOnly=await makeTok(['Farmacias.modificar']);
 const noDeact=await run('POST','/superadmin/farmacias',tokModOnly,{action:'modificar',ciudad_id:'DOL',payload:{ciclo_id:cycleId,ciudad_id:'DOL',fecha_inicio:'2027-03-01',hora_inicio:'09:00',duracion_horas:24,farmacias_por_turno:1,activo:false,participantes:[{sede_id:'SEDE-F1',orden:1,activo:true}]}});
 assert.equal(noDeact.status,403);
 // 5. Modificación válida de horario y participantes (sin doble lectura de farmacias_ciclos)
 const cycleGetsBefore=h.calls.filter(c=>String(c).includes('farmacias_ciclos')).length;
 const edited=await run('POST','/superadmin/farmacias',tokModOnly,{action:'modificar',ciudad_id:'DOL',payload:{ciclo_id:cycleId,ciudad_id:'DOL',fecha_inicio:'2027-03-01',hora_inicio:'09:30',duracion_horas:24,farmacias_por_turno:1,activo:true,participantes:[{sede_id:'SEDE-F1',orden:1,activo:true},{sede_id:'SEDE-F2',orden:2,activo:true}]}});
 assert.equal(edited.status,200,JSON.stringify(edited.body));
 assert.equal(h.rows.farmacias_ciclos.get(cycleId)?.hora_inicio,'09:30');
 const cycleGetsAfter=h.calls.filter(c=>String(c).includes('farmacias_ciclos')).length;
 assert.equal(cycleGetsAfter-cycleGetsBefore,1,'La edición delegada debe leer el ciclo una sola vez');
 // 6. Desactivar y recuperar desde consulta incluir_inactivos=1 (reutilizando relaciones preparadas en caché)
 const tokFull=await makeTok(actions);
 const deact=await run('POST','/superadmin/farmacias',tokFull,{action:'desactivar',ciudad_id:'DOL',ciclo_id:cycleId});
 assert.equal(deact.status,200);assert.equal(deact.body.activo,false);
 const callsBeforeRec=h.calls.length;
 const withInactive=await run('GET','/superadmin/farmacias?ciudad_id=DOL&incluir_inactivos=1',tokFull);
 assert.equal(withInactive.status,200);
 const recCalls=h.calls.slice(callsBeforeRec);
 assert.equal(recCalls.filter(c=>c.includes('farmacias_ciclo_sedes')||c.includes('anunciantes_sedes')).length,0,'Recuperar ciclos inactivos con relaciones preparadas no debe releer sedes ni participantes en Firestore');
 assert.ok(withInactive.body.ciclos_inactivos.some(c=>c.ciclo_id===cycleId),'Ciclo inactivo debe aparecer para recuperación');
 assert.ok(Array.isArray(withInactive.body.farmacias),'Catálogo de farmacias disponible para edición');
 t.diagnostic(JSON.stringify({farmacias_routine_firestore_reads:0,farmacias_edit_cycle_reads:cycleGetsAfter-cycleGetsBefore,farmacias_inactive_recovery_firestore_calls:recCalls.length}));
 const react=await run('POST','/superadmin/farmacias',tokFull,{action:'activar',ciudad_id:'DOL',ciclo_id:cycleId});
 assert.equal(react.status,200);assert.equal(react.body.activo,true);
 // 7. Jurisdicción ajena siempre rechazada
 const foreign=await run('GET','/superadmin/farmacias?ciudad_id=BAL&incluir_inactivos=1',tokFull);
 assert.equal(foreign.status,403);
});

test('250: ruteo administrativo declarativo y correspondencia de interfaz GH (Farmacias, catálogos especializados y roles)',async()=>{
 const code=source.replace('const internalFeatures249=[','const internalFeatures249=[\n {area:"ModuloNuevo",acciones:{consultar:"delegable",crear:"delegable"},rutaAdmin:"/superadmin/modulo-nuevo",rutasAdmin:{"GET ":"consultar","POST crear":"crear"}},');
 const impl=await import('data:text/javascript;base64,'+Buffer.from(code+'\nexport {declaredAdminRoute250,roleMatrix155};').toString('base64'));
 assert.ok(impl.roleMatrix155().internos[0].facultades.includes('ModuloNuevo.crear'));
 const reqGet=new Request('https://ensayo.invalid/superadmin/modulo-nuevo',{method:'GET'});
 const reqPost=new Request('https://ensayo.invalid/superadmin/modulo-nuevo',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'crear'})});
 assert.equal(await impl.declaredAdminRoute250({permisos:{acciones:['ModuloNuevo.consultar']}},'/superadmin/modulo-nuevo',reqGet),'allow');
 assert.equal(await impl.declaredAdminRoute250({permisos:{acciones:['ModuloNuevo.consultar']}},'/superadmin/modulo-nuevo',reqPost),'deny');
 assert.equal(await impl.declaredAdminRoute250({permisos:{acciones:['ModuloNuevo.crear']}},'/superadmin/modulo-nuevo',reqPost),'allow');
 const html=await readFile(new URL('../../plataforma/administracion.html',import.meta.url),'utf8');
 assert.ok(html.includes("ghCatalogControl250('niveles_anunciante','crear')"));
 assert.ok(html.includes("ghCatalogControl250('niveles_anunciante','eliminar')"));
 assert.ok(html.includes("ghCatalogControl250('prestaciones','crear')"));
 assert.ok(html.includes("ghCatalogControl250('terminos_busqueda','crear')"));
 assert.ok(html.includes("ghCatalogCan250('nodos','crear')"));
 assert.ok(html.includes('function ghFarmaciaForm250('));
 assert.ok(html.includes("incluir_inactivos:'1'"));
 assert.ok(html.includes("action.startsWith('Personal.asignar ')"));
});

for(const perfil of ['ADMINISTRADOR','LIDER_TERRITORIAL','ASESOR_COMERCIAL'])test('252 editores delegados y jurisdicción de origen y destino · '+perfil,async t=>{
 const h=setup(t),{env,rows,sourceDb:db}=h;
 await prepareCanonical(h);
 const policy=(await h.call('roles')).body;
 const routes=[
  ['Eventos','/events-new','createvipevent','updatevipevent','eventos','evento_id','evento_programacion'],
  ['Promociones','/promos','createpromo','updatepromo','promos','promo_id'],
  ['Actividades','/actividades','guardar','guardar','actividades','actividad_id','actividad_horarios'],
  ['Publicidad','/publicidad','guardar','guardar','publicidades','publicidad_id','publicidad_segmentacion'],
  ['Empleo','/empleo','guardar','guardar','empleos','empleo_id']
 ];
 const grants=routes.flatMap(([area])=>[area+'.crear',area+'.editar']);
 const saved=await h.call('roles',{},true,{roles:{...policy.roles,[perfil]:grants,LIDER_TERRITORIAL:grants},revision:policy.revision});
 assert.equal(saved.status,200);
 const assign=(sid,role,acciones)=>h.call('access',{},true,{suscriptor_id:sid,perfil:role,activo:true,ciudades:['DOL'],acciones,...(role==='ASESOR_COMERCIAL'?{lider_territorial_id:'B'}:{})});
 rows.suscriptores.set('B',{id:'B',suscriptor_id:'B',activo:true,nombre:'Líder'});
 if(perfil==='ASESOR_COMERCIAL')assert.equal((await assign('B','LIDER_TERRITORIAL',grants)).status,200);
 rows.anunciantes_sedes=new Map();
 rows.anunciantes.set('AD',{id:'AD',ciudad_id:'DOL'});
 rows.anunciantes_administracion.set('AD',{id:'AD',nivel:4,funcionalidades:'EVENTOS,PROMOS,ACTIVIDADES,PUBLICIDAD,EMPLEO'});
 for(const c of ['publicidad_media','publicidad_segmentacion','evento_programacion','actividad_horarios'])rows[c]=new Map();
 await worker.roleActor192(env,{kind:'prepare-publication-relations267'});
 const cache={get:async()=>null,put:async()=>{}};
 const failures=[];
 for(const [area,path,create,edit,collection,field,relation] of routes){
  for(const verb of ['crear','editar']){
   const acciones=[area+'.'+verb];
   const assigned=await assign('A',perfil,acciones);
   assert.equal(assigned.status,200,JSON.stringify(assigned.body));
   const admin=await worker.issue2(env,{sid:'A',rol:'ADMIN_LOCAL',perfil,ciudades:['DOL'],permisos:{acciones},access_revision:rows.superadmins.get('A').access_revision,role_revision:saved.body.revision,sv:0});
   const url=new URL('https://ensayo.invalid/superadmin/advertisers/AD/panel-access');
   const request=new Request(url,{method:'POST',headers:{Authorization:'Bearer '+admin}});
   const panel=await worker.routeAdvertiserAccess155({path:url.pathname,url,request,env,db,cache});
   const {token,message}=await panel.json();assert.ok(token,message);
   rows[collection]=new Map();
   if(relation)rows[relation]=new Map();
   const check=async(operation,city,expected,reason)=>{
    const payload={ciudad_id:city,titulo:'Prueba',...(operation==='editar'?{[field]:'X'}:{})};
    const body={action:operation==='editar'?edit:create,advertiserId:'AD',anunciante_id:'AD',payload};
    const url=new URL('https://ensayo.invalid'+path);
    const request=new Request(url,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)});
    let status;
    try{
     const ctx={path,url,request,env,db,cache};
     if(path==='/empleo'){
      const session=await worker.verifySubscriberSessionRaw143(env,request);
      status=session.ok&&worker.advertiserActionAllowed155(session,'AD','empleo',[operation])?200:403;
      if(status===200&&reason==='origen'){const owner=await worker.empOwner109(ctx,'AD');rows.empleos.set(owner.record,row);await worker.routeEmpleo109(ctx);}
     }else status=(await worker.advertiserActionGate155(ctx))?.status||200;
    }catch(e){status=e.status||String(e);}
    if(status!==expected)failures.push([area,verb,reason,status]);
   };
   const row={anunciante_id:'AD',ciudad_id:'DOL',[field]:'X'};
   rows[collection].set('X',row);
   if(relation)h.seedPreparedRelation(relation,'R',{id:'R',[field]:'X',ciudad_id:'DOL'});
   await check(verb,'DOL',200,'permitido');
   await check(verb,'BAL',403,'destino');
   await check(verb==='crear'?'editar':'crear','DOL',403,'otra operación');
   if(verb==='editar'){
    if(relation)h.seedPreparedRelation(relation,'R',{id:'R',[field]:'X',ciudad_id:'BAL'});else row.ciudad_id='BAL';
    await check(verb,'DOL',403,'origen');
   }
  }
 }
 assert.deepEqual(failures,[],JSON.stringify(failures));
});

const scope253=(paises=[],provincias=[],ciudades=[])=>({paises,provincias,ciudades});
const territory253=()=>({
 paises:[{pais_id:'ARG'},{pais_id:'CHI'},{pais_id:'URU'}],
 provincias:[{provincia_id:'BUE',pais_id:'ARG'},{provincia_id:'RM',pais_id:'CHI'},{provincia_id:'MONTE',pais_id:'URU'}],
 ciudades:[{ciudad_id:'DOL',provincia_id:'BUE',pais_id:'ARG'},{ciudad_id:'BAL',provincia_id:'BUE',pais_id:'ARG'},{ciudad_id:'SAN',provincia_id:'RM',pais_id:'CHI'},{ciudad_id:'MON',provincia_id:'MONTE',pais_id:'URU'}]
});
async function login253(h,sid,perfil){
 const result=await worker.superadminLoginV2({env:h.env,db:{loginAccount:async()=>h.rows.suscriptores.get(sid),loginAdminBundle:async()=>({admin:h.rows.superadmins.get(sid),state:{version:0,deleted:false}})},body:{mail:sid+'@example.invalid',clave:'NO_PERSISTIR',perfil}});
 assert.equal(result.success,true,JSON.stringify(result));return result;
}
const verify253=(h,token)=>worker.verifyAdminUncached138(h.env,new Request('https://ensayo.invalid/superadmin/dashboard',{headers:{Authorization:'Bearer '+token}}));
const claims253=login=>JSON.parse(Buffer.from(login.token.split('.')[0],'base64url').toString('utf8'));

test('253: concesiones explícitas y dinámicas, ciudades y provincias futuras con sesión abierta; no ampliar históricos',async t=>{
 const h=setup(t);seedCanonicalAdmin(h);const catalog=territory253();h.setTerritory(catalog);
 h.rows.superadmins.get('A').ciudades=['DOL','BAL'];await prepareCanonical(h);
 const historical=await login253(h,'A','ADMINISTRADOR');
 catalog.ciudades.push({ciudad_id:'BUE_NUEVA',provincia_id:'BUE',pais_id:'ARG'});h.setTerritory(catalog);
 assert.deepEqual((await verify253(h,historical.token)).ciudades.sort(),['BAL','DOL']);
 const requested=scope253(['ARG'],['RM'],['MON']);
 const assigned=await grantCanonical(h,{ciudades:['MON'],jurisdiccion:requested});
 assert.equal(assigned.status,200,JSON.stringify(assigned.body));
 assert.deepEqual(assigned.body.personal.jurisdiccion,requested);
 const row=h.rows.superadmins.get('A').asignaciones_roles.ADMINISTRADOR;
 assert.deepEqual(row.ciudades,['MON']);assert.deepEqual(row.jurisdiccion,{paises:['ARG'],provincias:['RM']});
 assert.equal((await verify253(h,historical.token)).ok,false);
 const dynamic=await login253(h,'A','ADMINISTRADOR');
 assert.deepEqual(dynamic.admin.ciudades.sort(),['BAL','BUE_NUEVA','DOL','MON','SAN']);
 const writes=h.writes.length,reads=h.calls.length;
 catalog.provincias.push({provincia_id:'CBA',pais_id:'ARG'},{provincia_id:'BIO',pais_id:'CHI'});
 catalog.ciudades.push({ciudad_id:'COR',provincia_id:'CBA',pais_id:'ARG'},{ciudad_id:'RM_NUEVA',provincia_id:'RM',pais_id:'CHI'},{ciudad_id:'BIO_NUEVA',provincia_id:'BIO',pais_id:'CHI'},{ciudad_id:'URU_NUEVA',provincia_id:'MONTE',pais_id:'URU'});
 h.setTerritory(catalog);
 const get=h.env.GLD_CACHE_KV.get;let catalogReads=0;h.env.GLD_CACHE_KV.get=async key=>{if(key==='territorio:public:v1')catalogReads++;return get(key);};
 const expanded=await verify253(h,dynamic.token);assert.equal(expanded.ok,true);
 assert.deepEqual(expanded.ciudades.sort(),['BAL','BUE_NUEVA','COR','DOL','MON','RM_NUEVA','SAN']);
 assert.equal(catalogReads,1);assert.equal(h.calls.length,reads);assert.equal(h.writes.length,writes);
 const reread=await readCanonical(h);assert.deepEqual(reread.body.personal.jurisdiccion,requested);
 const unchanged=await grantCanonical(h,{ciudades:['MON'],jurisdiccion:requested});assert.equal(unchanged.body.updated,false);
 assert.equal(h.writes.length,writes);
 const forbidden=await grantCanonical(h,{ciudades:[],jurisdiccion:scope253(['NO_EXISTE'])});assert.equal(forbidden.status,400);
 const revoked=await grantCanonical(h,{ciudades:['MON'],jurisdiccion:requested,activo:false,acciones:[]});assert.equal(revoked.status,200);
 assert.equal((await verify253(h,dynamic.token)).ok,false);assert.equal((await h.call('roles')).status,200);
});
test('253: el alcance futuro delegado exige concesiones simbólicas suficientes y respeta al líder ante cambios de catálogo',async t=>{
 const h=setup(t),catalog=territory253();h.setTerritory(catalog);
 for(const sid of ['B','C','D'])h.rows.suscriptores.set(sid,{id:sid,suscriptor_id:sid,activo:true});
 await prepareCanonical(h);
 const initial=(await h.call('roles')).body,consult='Territorio.consultar',assignLeader='Personal.asignar líderes territoriales',assignAdvisor='Personal.asignar asesores comerciales';
 const changed=await h.call('roles',{},true,{roles:{...initial.roles,ADMINISTRADOR:[...initial.roles.ADMINISTRADOR,assignLeader,assignAdvisor,consult],LIDER_TERRITORIAL:[assignAdvisor,consult],ASESOR_COMERCIAL:[consult]},revision:initial.revision});
 assert.equal(changed.status,200);
 const admin={suscriptor_id:'A',perfil:'ADMINISTRADOR',activo:true,ciudades:['DOL','BAL'],acciones:[assignLeader,assignAdvisor,consult]};
 assert.equal((await h.call('access',{},true,admin)).status,200);
 const staticAdmin=await login253(h,'A','ADMINISTRADOR');
 const leader={suscriptor_id:'B',perfil:'LIDER_TERRITORIAL',activo:true,ciudades:[],jurisdiccion:scope253(['ARG']),acciones:[assignAdvisor,consult]};
 const before=h.writes.length;
 assert.equal((await h.call('access',{},true,leader,claims253(staticAdmin))).status,403);
 assert.equal(h.writes.length,before);
 assert.equal((await h.call('access',{},true,{...admin,ciudades:[],jurisdiccion:scope253(['ARG'])})).status,200);
 const dynamicAdmin=await login253(h,'A','ADMINISTRADOR');
 assert.equal((await h.call('access',{},true,leader,claims253(dynamicAdmin))).status,200);
 const dynamicLeader=await login253(h,'B','LIDER_TERRITORIAL');
 const advisor={suscriptor_id:'C',perfil:'ASESOR_COMERCIAL',activo:true,ciudades:[],jurisdiccion:scope253([],['BUE']),acciones:[consult],lider_territorial_id:'B'};
 assert.equal((await h.call('access',{},true,{...advisor,jurisdiccion:scope253([],['RM'])})).status,403);
 assert.equal((await h.call('access',{},true,advisor,claims253(dynamicLeader))).status,200);
 const session=await login253(h,'C','ASESOR_COMERCIAL');
 assert.deepEqual(session.admin.ciudades.sort(),['BAL','DOL']);
 assert.equal((await h.call('access',{},true,{...leader,ciudades:['DOL','BAL'],jurisdiccion:scope253([],[],['DOL','BAL'])})).status,409);
 const reads=h.calls.length,writes=h.writes.length;
 catalog.provincias.push({provincia_id:'CBA',pais_id:'ARG'});
 catalog.ciudades.push({ciudad_id:'COR',provincia_id:'CBA',pais_id:'ARG'},{ciudad_id:'NUEVA',provincia_id:'BUE',pais_id:'ARG'});
 h.setTerritory(catalog);
 assert.deepEqual((await verify253(h,dynamicAdmin.token)).ciudades.sort(),['BAL','COR','DOL','NUEVA']);
 assert.deepEqual((await verify253(h,dynamicLeader.token)).ciudades.sort(),['BAL','COR','DOL','NUEVA']);
 assert.deepEqual((await verify253(h,session.token)).ciudades.sort(),['BAL','DOL','NUEVA']);
 assert.equal(h.calls.length,reads);assert.equal(h.writes.length,writes);
 // A change of parent cannot leave an advisor with a province outside the leader's current country.
 catalog.provincias.find(p=>p.provincia_id==='BUE').pais_id='CHI';
 for(const city of catalog.ciudades)if(city.provincia_id==='BUE')city.pais_id='CHI';
 h.setTerritory(catalog);
 assert.equal((await verify253(h,session.token)).ok,false);
 assert.deepEqual((await verify253(h,dynamicLeader.token)).ciudades,['COR']);
 assert.equal((await h.call('access',{},true,{...advisor,activo:false,acciones:[]})).status,200);
 assert.equal((await verify253(h,session.token)).ok,false);
});

test('253: panel delegado conserva autorización dinámica y permite revocar un territorio retirado',async t=>{
 const h=setup(t),catalog=territory253();h.setTerritory(catalog);await prepareCanonical(h);
 const p=(await h.call('roles')).body,action='Eventos.crear';
 const policy=await h.call('roles',{},true,{roles:{...p.roles,ADMINISTRADOR:[...p.roles.ADMINISTRADOR,action]},revision:p.revision});assert.equal(policy.status,200);
 const grant={suscriptor_id:'A',perfil:'ADMINISTRADOR',activo:true,ciudades:[],jurisdiccion:scope253(['ARG']),acciones:[action]};
 assert.equal((await h.call('access',{},true,grant)).status,200);
 const session=await login253(h,'A','ADMINISTRADOR');
 h.rows.anunciantes_sedes=new Map();h.rows.anunciantes.set('AD',{id:'AD',ciudad_id:'DOL'});h.rows.anunciantes_administracion.set('AD',{id:'AD',nivel:4,funcionalidades:'EVENTOS'});
 const url=new URL('https://ensayo.invalid/superadmin/advertisers/AD/panel-access');
 const access=await worker.routeAdvertiserAccess155({path:url.pathname,url,request:new Request(url,{method:'POST',headers:{Authorization:'Bearer '+session.token}}),env:h.env,db:h.sourceDb,cache:{get:async()=>null,put:async()=>{}}});
 assert.equal(access.status,200);const {token}=await access.json();assert.ok(token);
 const check=async city=>{
  const url=new URL('https://ensayo.invalid/events-new');
  const request=new Request(url,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({action:'createvipevent',advertiserId:'AD',payload:{ciudad_id:city}})});
  try{const v=await worker.verifySubscriberSessionRaw143(h.env,request);return v.ok?200:401;}catch(error){return error.status||String(error);}
 };
 assert.equal(await check('DOL'),200);assert.equal(await check('FUTURA'),403);
 catalog.ciudades.push({ciudad_id:'FUTURA',provincia_id:'BUE',pais_id:'ARG'});h.setTerritory(catalog);
 assert.equal(await check('FUTURA'),200);assert.equal(await check('SAN'),403);
 catalog.paises=catalog.paises.filter(row=>row.pais_id!=='ARG');catalog.provincias=catalog.provincias.filter(row=>row.pais_id!=='ARG');catalog.ciudades=catalog.ciudades.filter(row=>row.pais_id!=='ARG');h.setTerritory(catalog);
 assert.equal(await check('DOL'),401);assert.equal((await verify253(h,session.token)).ok,false);
 const revoked=await h.call('access',{},true,{...grant,activo:false,acciones:[]});assert.equal(revoked.status,200,JSON.stringify(revoked.body));
 assert.equal(h.rows.superadmins.get('A').asignaciones_roles.ADMINISTRADOR.activo,false);
 assert.deepEqual(h.rows.superadmins.get('A').asignaciones_roles.ADMINISTRADOR.jurisdiccion,{paises:['ARG'],provincias:[]});
});


test('GH 267: preparación única, baja condicionada de pertenencias, protección y revisión concurrente',async t=>{
 const h=setup(t),raw=h.db;
 h.rows.suscriptores.set('T',{id:'T',suscriptor_id:'T',nombre:'Titular T',mail:'t@example.invalid',activo:true,ciudad_id:'DOL',vinculos_ciudades:{DOL:{fecha:'secreto'}},clave:'NO_PERSISTIR_T'});
 h.rows.suscriptor_favoritos=new Map([['F',{id:'F',favorito_id:'historico-distinto',suscriptor_id:'T',nombre_ref:'NO_PERSISTIR_F'}]]);
 h.rows.suscriptor_identidades=new Map([['I',{id:'I',suscriptor_id:'T',provider:'NO_PERSISTIR_I'}],['MARCADOR',{id:'MARCADOR',ready:true}]]);
 const report={operations:{},source_versions119:{}},env={...h.env,__gldRequestReport119:report};
 const stamps=new Map();let seq=0;
 const revision=()=>new Date(Date.UTC(2026,11,18,20,0,seq++)).toISOString().replace('.000Z','.000000000Z');
 for(const [c,rows] of Object.entries(h.rows))for(const id of rows.keys())stamps.set(c+'/'+id,revision());
 const publish=(c,id,stamp)=>{stamps.set(c+'/'+id,stamp);report.source_versions119[c+'/'+id]=stamp;};
 const check=(c,id,o={})=>{if(o.updateTime)assert.equal(o.updateTime,stamps.get(c+'/'+id));if(o.mustNotExist)assert(!h.rows[c].has(id));};
 const db={...raw,async listCollection(c){const rows=await raw.listCollection(c);for(const row of rows)publish(c,row.id,stamps.get(c+'/'+row.id));return rows;},
  async get(c,id){const row=await raw.get(c,id);if(row)publish(c,id,stamps.get(c+'/'+id));return row;},
  async patch(c,id,patch,options){check(c,id,options);const row=await raw.patch(c,id,patch,options);publish(c,id,revision());return row;},
  async commitPatches(entries){for(const e of entries)check(e.collection,e.id,e.options);const rows=await raw.commitPatches(entries);for(const e of entries)publish(e.collection,e.id,revision());return rows;}};
 const state={storage:{sql:{exec(statement,...args){const p=h.sql.prepare(statement);if(p.columns().length)return p.all(...args);const result=p.run(...args);return Object.assign([],{rowsWritten:result.changes});}},transactionSync(fn){h.sql.exec('BEGIN');try{const result=fn();h.sql.exec('COMMIT');return result;}catch(e){h.sql.exec('ROLLBACK');throw e;}}}};
 const authority=new worker.PrivateRoles192(state,env),run=async command=>{
  const result=await authority.execute(command,db,env);
  const projection=authority.pendingStatus267()?.projection267;
  if(projection){assert.equal(projection.sid,'T');assert(!JSON.stringify(projection).includes('NO_PERSISTIR'));await authority.execute({kind:'confirm-status267',token:projection.token},db,env);}
  return result;
 };
 await run({kind:'prepare-authorization'});await run({kind:'prepare-relations'});
 const prior=h.calls.length;await assert.rejects(run({kind:'status267',sid:'T'}),/preparación autorizada/);assert.equal(h.calls.length,prior);
 assert.equal((await run({kind:'prepare-status267'})).recovery267,'subscriber-status-index');
 const baseline=h.calls.length;
 assert.equal((await run({kind:'status267',sid:'A'})).protectedAccount,true);
 assert.equal((await run({kind:'status267',sid:'NO_EXISTE'})).doc,null);
 const snapshot=()=>run({kind:'status267',sid:'T',members:true});
 const opts=(row,operation)=>({updateTime:row.updateTime,status267:true,statusActor267:{sid:'P',role:'SUPERADMIN_PRINCIPAL',profile:'',accessRevision:'',roleRevision:'',operation}});
 const original=await snapshot();assert.deepEqual(original.members.map(m=>m.id).sort(),['F','I']);
 await run({kind:'patch',collection:'suscriptores',id:'T',patch:{activo:false,suspendido_gh:true},options:opts(original,'suspender')});
 const suspended=await snapshot();assert.equal(suspended.doc.activo,false);assert.notEqual(suspended.updateTime,original.updateTime);
 await run({kind:'patch',collection:'suscriptores',id:'T',patch:{activo:true,suspendido_gh:false},options:opts(suspended,'restablecer')});
 const reopened=await snapshot();assert.equal(reopened.doc.activo,true);
 const denied={...opts(reopened,'suspender'),statusActor267:{sid:'A',role:'ADMIN_LOCAL',profile:'ADMINISTRADOR',accessRevision:'vieja',roleRevision:'vieja',operation:'suspender'}};
 const beforeDenial=h.writes.length;await assert.rejects(run({kind:'patch',collection:'suscriptores',id:'T',patch:{activo:false,suspendido_gh:true},options:denied}),/facultades cambiaron/);assert.equal(h.writes.length,beforeDenial);
 await run({kind:'commitPatches',entries:[{collection:'suscriptor_favoritos',id:'F2',patch:{suscriptor_id:'T',nombre_ref:'NO_PERSISTIR_F2'},options:{mustNotExist:true}}]});
 const remove=copy=>run({kind:'commitPatches',entries:[...copy.members,{collection:'suscriptores',id:'T',remove:true,options:opts(copy,'eliminar')}]});
 const beforeRace=h.writes.length;await assert.rejects(remove(reopened),/pertenencias de la cuenta cambiaron/);assert.equal(h.writes.length,beforeRace);
 const current=await snapshot();assert.equal(current.members.length,3);
 const stored=JSON.stringify(h.sql.prepare('SELECT value FROM gh_roles192_rows UNION ALL SELECT value FROM gh_roles192_meta').all());
 assert(!stored.includes('NO_PERSISTIR'));assert(!stored.includes('secreto'));assert(!stored.includes('historico-distinto'));
 await remove(current);assert.equal((await snapshot()).doc,null);assert.equal(h.rows.suscriptor_favoritos.size,0);assert.equal(h.rows.suscriptor_identidades.size,1);assert(h.rows.suscriptor_identidades.has('MARCADOR'));
 assert.equal((await worker.subscriberSessionState(env,'T')).deleted,true);
 await assert.rejects(run({kind:'commitPatches',entries:[{collection:'suscriptor_favoritos',id:'F3',patch:{suscriptor_id:'T'},options:{mustNotExist:true}}]}),/cuenta ya no existe/);
 assert.equal(h.calls.length,baseline,'consultas y mutaciones ordinarias sin lectura de origen');
});

test('267: preparación de soporte reanuda sólo la colección pendiente y conserva actualización diferencial',async t=>{
 const h=setupRoles192(t,worker,true);
 h.rows.solicitudes_soporte=new Map([['S',{id:'S',solicitud_id:'S',estado:'PENDIENTE'}]]);
 h.rows.solicitudes_soporte_mensajes=new Map([['M',{id:'M',solicitud_id:'S',mensaje:'Registro'}]]);
 const original=h.db.listCollection;let fail=true;
 h.db.listCollection=async c=>{if(c==='solicitudes_soporte_mensajes'&&fail){fail=false;throw Error('interrupción');}return original(c);};
 const prepare=()=>worker.roleActor192(h.env,{kind:'prepare-support267'});
 const read=()=>worker.roleActor192(h.env,{kind:'support267',collection:'solicitudes_soporte',field:'estado',value:'ABIERTAS'});
 await assert.rejects(prepare(),/interrupción/);
 assert.equal(h.calls.filter(x=>x[1]==='solicitudes_soporte').length,1);
 assert.equal((await read()).length,1);
 h.restart();assert.deepEqual(await prepare(),{ready:true,prepared:true});
 assert.equal(h.calls.filter(x=>x[1]==='solicitudes_soporte').length,1);
 assert.equal(h.calls.filter(x=>x[1]==='solicitudes_soporte_mensajes').length,1);
 const baseline=h.calls.length;
 await h.sourceDb.patch('solicitudes_soporte','S',{estado:'CERRADA'});
 assert.deepEqual(await read(),[]);
 h.restart();assert.deepEqual(await prepare(),{ready:true,prepared:false});
 assert.equal(h.calls.length,baseline);
 assert.equal((await worker.roleActor192(h.env,{kind:'support267',collection:'solicitudes_soporte_mensajes',field:'solicitud_id',value:'S'})).length,1);
});

// La alarma real captura el fallo, registra HTTP 503 y rearma el trabajo.
async function failedAlarm269(h,expected){
 const log=console.log,events=[],before=h.alarms.length;
 console.log=line=>{if(typeof line==='string'&&line.includes('gld_account_recovery267'))events.push(JSON.parse(line));else log(line)};
 try{await h.alarm()}finally{console.log=log}
 assert.equal(events.length,1);assert.equal(events[0].status,503);assert.match(events[0].error,expected);
 assert(h.alarms.length>before&&Number.isFinite(h.alarms.at(-1)));
}

test('267: recuperación de cuenta conserva el diario hasta confirmar autenticación, Favoritos e índice',async t=>{
 const h=setupRoles192(t,worker,true);
 h.rows.suscriptores.set('T',{id:'T',suscriptor_id:'T',nombre:'Titular',mail:'t@example.invalid',activo:true,ciudad_id:'DOL',clave:'NO_PERSISTIR'});
 h.rows.suscriptor_favoritos=new Map([['F',{id:'F',suscriptor_id:'T'}]]);
 h.rows.suscriptor_identidades=new Map();
 const daily=[],favorites=[],binding=h.env.GLD_PUBLIC_CACHE;let failDaily=false;
 h.env.GLD_PUBLIC_CACHE={...binding,get(name){
  if(name==='city-book-shared-v1')return {fetch:async req=>{const body=await req.json();assert.equal(body.action,'sync-subscriber');if(failDaily){failDaily=false;return Response.json({error:'interrupción de índice'},{status:503});}daily.push(body.input);return Response.json({value:{success:true},metrics:{rows_read:1,rows_written:1}});}};
  if(name==='private-favorites:T')return {fetch:async req=>{const body=await req.json();assert.equal(body.action,'invalidate');assert.equal(body.deleted,true);favorites.push(body);return Response.json({value:{success:true},metrics:{rows_read:1,rows_written:1}});}};
  return binding.get(name);
 }};
 const run=body=>worker.roleActor192(h.env,body);
 await run({kind:'prepare-authorization'});await run({kind:'prepare-relations'});await run({kind:'prepare-status267'});
 const snapshot=()=>run({kind:'status267',sid:'T',members:true});
 const opts=(row,operation)=>({updateTime:row.updateTime,status267:true,statusActor267:{sid:'P',role:'SUPERADMIN_PRINCIPAL',profile:'',accessRevision:'',roleRevision:'',operation}});
 const start=await snapshot(),baseline=h.calls.length;
 h.failCommit();
 await assert.rejects(run({kind:'patch',collection:'suscriptores',id:'T',patch:{activo:false,suspendido_gh:true},options:opts(start,'suspender')}));
 assert.equal(h.writes.length,1);assert(Number.isFinite(h.alarms.at(-1)));
 await assert.rejects(snapshot(),/preparación autorizada/);assert.equal(h.calls.length,baseline);
 h.restart();failDaily=true;
 await failedAlarm269(h,/interrupción de índice/);
 assert.equal(h.calls.length,baseline+1);assert.equal(h.writes.length,1);
 assert.equal(JSON.parse(await h.env.GLD_CACHE_KV.get('auth:sid:v58:T')).data.activo,false);
 const pending=h.sql.prepare("SELECT value FROM gh_roles192_meta WHERE key='pending'").get();
 assert(pending);assert(!pending.value.includes('NO_PERSISTIR'));
 h.restart();await h.alarm();assert.equal(h.alarms.at(-1),null);
 assert.equal(h.calls.length,baseline+1);assert.equal(h.writes.length,1);assert.equal(daily.at(-1).row.activo,false);
 const suspended=await snapshot();assert.equal(suspended.doc.activo,false);
 await run({kind:'patch',collection:'suscriptores',id:'T',patch:{activo:true,suspendido_gh:false},options:opts(suspended,'restablecer')});
 assert.equal(daily.at(-1).row.activo,true);assert.equal(h.calls.length,baseline+1);
 const active=await snapshot();h.failCommit();
 await assert.rejects(run({kind:'commitPatches',entries:[...active.members,{collection:'suscriptores',id:'T',remove:true,options:opts(active,'eliminar')}]}));
 const writes=h.writes.length;h.restart();await h.alarm();assert.equal(h.alarms.at(-1),null);
 assert.equal(h.writes.length,writes);assert.equal(daily.at(-1).row,null);assert.equal(favorites.length,1);
 assert.equal(JSON.parse(await h.env.GLD_CACHE_KV.get('auth:sid:v58:T')).deleted,true);
 assert.equal((await worker.subscriberSessionState(h.env,'T')).deleted,true);
 assert.equal((await snapshot()).doc,null);
 assert.equal(h.sql.prepare("SELECT value FROM gh_roles192_meta WHERE key='pending'").get(),undefined);
 const n=h.calls.length;await h.alarm();assert.equal(h.calls.length,n);
});

function legacyScopeFixture267(h){
 const binding=h.env.GLD_PUBLIC_CACHE,changes=[],invalidated=[];let fail=false,interrupt="";
 h.env.GLD_PUBLIC_CACHE={...binding,get(name){
  if(name.startsWith('guide-save-v132:'))return {fetch:async req=>{
   const {op,aid}=await req.json();assert.equal(op,'gh-detail-invalidate204');
   if(interrupt===aid){interrupt='';return Response.json({error:'fallo de invalidación'},{status:503});}
   invalidated.push(aid);return Response.json({success:true});
  }};
  if(name!=='city-book-shared-v1')return binding.get(name);
  return {fetch:async req=>{
   const body=await req.json();assert.equal(body.action,'sync-inbox');
   if(fail){fail=false;return Response.json({error:'interrupción de ámbito'},{status:503});}
   changes.push(...body.input.scopeChanges);
   return Response.json({value:{success:true},metrics:{rows_read:1,rows_written:1}});
  }};
 }};
 return {changes,invalidated,interrupt(aid){interrupt=aid;},fail(){fail=true;}};
}
test('267: autoridad íntegra de relaciones históricas, revisiones y movimientos sin lectura ordinaria',async t=>{
 const h=setupRoles192(t,worker,true);
 const scopes=legacyScopeFixture267(h);
 const kinds=[['publicidad_segmentacion','publicidad_id'],['publicidad_media','publicidad_id'],['evento_programacion','evento_id'],['actividad_horarios','actividad_id']];
 for(const [c,field] of kinds)h.rows[c]=new Map([['R',{id:'R',[field]:'A',ciudad_id:'DOL',activo:true,texto:'preservar'}]]);
 const run=body=>worker.roleActor192(h.env,body);
 const rows=(c,id='A')=>run({kind:'publication-relations267',collection:c,id});
 await assert.rejects(rows('publicidad_segmentacion'),/recuperación/);
 await run({kind:'prepare-publication-relations267'});
 assert.deepEqual(h.calls.map(call=>call[1]).sort(),[...kinds.map(([c])=>c),'anunciantes_sedes'].sort());
 h.restart();assert.deepEqual(await run({kind:'prepare-publication-relations267'}),{ready:true,prepared:false});
 const n=h.calls.length;
 for(const [c,field] of kinds){
  const [prior]=await rows(c);assert.equal(prior.texto,'preservar');
  const rev=await run({kind:'version267',collection:c,id:'R'});
  await h.sourceDb.commitPatches([{collection:c,id:'R',patch:{[field]:'B',ciudad_id:'BAL'},options:{updateTime:rev.updateTime}}]);
  assert.deepEqual(await rows(c),[]);
  assert.equal((await rows(c,'B'))[0].texto,'preservar');
  const before=h.writes.length;
  await assert.rejects(h.sourceDb.commitPatches([{collection:c,id:'R',patch:{ciudad_id:'DOL'},options:{updateTime:rev.updateTime}}]),/cambió/);
  assert.equal(h.writes.length,before);
  await h.sourceDb.delete(c,'R');
  assert.deepEqual(await rows(c,'B'),[]);
  await h.sourceDb.patch(c,'N',{[field]:'A',ciudad_id:'DOL',activo:true});
  assert.equal((await rows(c))[0].id,'N');
 }
 assert.equal(h.calls.length,n);
 h.restart();assert.equal((await rows('publicidad_media'))[0].id,'N');
 assert.deepEqual(scopes.changes.filter(x=>x.id==='A').map(x=>x.scope),[[],['DOL']]);
 assert.deepEqual(scopes.changes.filter(x=>x.id==='B').map(x=>x.scope),[['BAL'],[]]);
});

test('267: revisión de padre rechaza carrera de relación y recuperación por alarma no repite escritura',async t=>{
 const h=setupRoles192(t,worker,true);
 for(const c of ['publicidad_segmentacion','publicidad_media','evento_programacion','actividad_horarios'])h.rows[c]=new Map();
 h.rows.publicidad_segmentacion.set('S',{id:'S',publicidad_id:'P1',ciudad_id:'DOL',activo:true});
 h.rows.publicidades=new Map([['P1',{id:'P1',publicidad_id:'P1',estado_moderacion:'PENDIENTE'}]]);
 const scopes=legacyScopeFixture267(h);
 const run=body=>worker.roleActor192(h.env,body);
 await run({kind:'prepare-publication-relations267'});
 const snap=()=>run({kind:'publication-relations267',collection:'publicidad_segmentacion',id:'P1',snapshot:true});
 const original=await snap(),parent=h.rows.publicidades.get('P1');
 const save=revision=>h.sourceDb.commitPatches([{collection:'publicidades',id:'P1',before:parent,patch:{estado_moderacion:'APROBADO'},options:{updateTime:sourceTime267},confirmedBefore267:true,relationGuards267:[{collection:'publicidad_segmentacion',id:'P1',revision}]}]);
 const n=h.calls.length;
 await h.sourceDb.patch('publicidad_segmentacion','S',{ciudad_id:'BAL'});
 const writes=h.writes.length;
 await assert.rejects(save(original.revision),/relaciones cambiaron/);
 assert.equal(h.writes.length,writes);
 const latest=await snap();assert.notEqual(latest.revision,original.revision);
 await save(latest.revision);assert.equal(h.rows.publicidades.get('P1').estado_moderacion,'APROBADO');
 assert.equal(h.calls.length,n);
 h.failCommit();await assert.rejects(h.sourceDb.patch('publicidad_segmentacion','S',{ciudad_id:'DOL'}));
 await assert.rejects(snap(),/recuperación/);
 assert(Number.isFinite(h.alarms.at(-1)));
 const after=h.writes.length;h.restart();scopes.fail();
 await failedAlarm269(h,/interrupción de ámbito/);
 assert.equal(h.writes.length,after);assert.equal(h.calls.length,n+1);
 assert(h.sql.prepare("SELECT value FROM gh_roles192_meta WHERE key='pending'").get());
 h.restart();await h.alarm();
 assert.equal(h.writes.length,after);assert.equal(h.calls.length,n+1);assert.equal(h.alarms.at(-1),null);
 assert.equal((await snap()).rows[0].ciudad_id,'DOL');
 assert.deepEqual(scopes.changes.map(x=>x.scope),[['BAL'],['DOL']]);
});

test('267: biblioteca completa y revisiones por lote desde autoridad confirmada sin leer origen',async t=>{
 const h=setupRoles192(t,worker,true),run=body=>worker.roleActor192(h.env,body);
 h.rows.publicidades=new Map([['P1',{id:'P1',publicidad_id:'P1',anunciante_id:'A',estado:'ACTIVA',formato:'IMAGEN'}],['P2',{id:'P2',publicidad_id:'P2',anunciante_id:'A',estado:'PAUSADA',formato:'SHORT'}]]);
 h.rows.publicidad_estado=new Map([['A',{id:'A',guardadas:['P1','P2'],activas:['P1']}]]);
 await assert.rejects(run({kind:'publication-library267',aid:'A'}),/recuperación/);
 for(const c of ['evento_programacion','actividad_horarios','anunciantes_sedes'])h.rows[c]??=new Map();
 h.rows.publicidad_media=new Map([['M2',{id:'M2',publicidad_id:'P2',media_id:'M2'}]]);
 h.rows.publicidad_segmentacion=new Map();
 await run({kind:'prepare-publication-relations267'});
 await run({kind:'prepare-publication-records267'});const n=h.calls.length;
 const library=()=>run({kind:'publication-library267',aid:'A'}),versions=ids=>run({kind:'versions267',collection:'publicidades',ids});
 assert.deepEqual((await library()).map(p=>p.id),['P1','P2']);
 const [p1,absent,p2]=await versions(['P1','ausente','P2']);assert.equal(absent.doc,null);
 await h.sourceDb.commitPatches([{collection:'publicidades',id:'P1',patch:{tipo_publicidad:'COMERCIAL'},options:{updateTime:p1.updateTime}}]);
 assert.equal((await versions(['P1']))[0].doc.formato,'IMAGEN');
 assert.equal((await library())[0].tipo_publicidad,'COMERCIAL');
 await assert.rejects(h.sourceDb.patch('publicidades','P1',{estado:'PAUSADA'},{updateTime:p1.updateTime}),/cambió/);
 await h.sourceDb.delete('publicidades','P2',{updateTime:p2.updateTime});
 assert.equal((await run({kind:'version267',collection:'publicidad_media',id:'M2'})).doc,null);
 h.restart();assert.deepEqual((await library()).map(p=>p.id),['P1']);
 assert.deepEqual(await run({kind:'prepare-publication-records267'}),{ready:true,prepared:false});
 assert.equal(h.calls.length,n);
});


test('267: sedes y ciclos versionados, consulta íntegra y cambios condicionados sin origen',async t=>{
 const h=setupRoles192(t,worker,true),run=body=>worker.roleActor192(h.env,body);
 h.rows.anunciantes_sedes.set('S1',{id:'S1',sede_id:'S1',anunciante_id:'A',ciudad_id:'DOL'});
 h.rows.anunciantes_sedes.set('S2',{id:'S2',sede_id:'S2',anunciante_id:'A',ciudad_id:'BAL'});
 h.rows.farmacias_ciclos.set('C1',{id:'C1',ciudad_id:'DOL',activo:true});
 const query=(collection,field,value)=>run({kind:'private-query267',collection,field,value,limit:501});
 await assert.rejects(query('anunciantes_sedes','anunciante_id','A'),/recuperación/);
 await run({kind:'prepare-publication-records267'});const reads=h.calls.length;
 assert.deepEqual((await query('anunciantes_sedes','anunciante_id','A')).map(x=>x.id),['S1','S2']);
 assert.deepEqual((await query('farmacias_ciclos','ciudad_id','DOL')).map(x=>x.id),['C1']);
 const v=await run({kind:'version267',collection:'farmacias_ciclos',id:'C1'});
 await h.sourceDb.patch('farmacias_ciclos','C1',{activo:false},{updateTime:v.updateTime});
 assert.equal((await run({kind:'version267',collection:'farmacias_ciclos',id:'C1'})).doc.activo,false);
 await assert.rejects(h.sourceDb.patch('farmacias_ciclos','C1',{activo:true},{updateTime:v.updateTime}),/cambió/);
 h.restart();assert.equal((await query('farmacias_ciclos','ciudad_id','DOL'))[0].activo,false);
 assert.equal(h.calls.length,reads);
});


test('267: una sede modificada invalida la autorización territorial previa',async t=>{
 const h=setupRoles192(t,worker,true),run=body=>worker.roleActor192(h.env,body);
 legacyScopeFixture267(h);
 h.rows.anunciantes.set('A',{id:'A',anunciante_id:'A',estado_moderacion:'PENDIENTE'});
 h.rows.anunciantes_sedes.set('S',{id:'S',anunciante_id:'A',ciudad_id:'DOL',activo:true});
 await run({kind:'prepare-publication-records267'});const n=h.calls.length;
 const snapshot=()=>run({kind:'publication-relations267',collection:'anunciantes_sedes',id:'A',snapshot:true});
 const original=await snapshot(),parent=h.rows.anunciantes.get('A');
 await h.sourceDb.patch('anunciantes_sedes','S',{ciudad_id:'BAL'});
 const writes=h.writes.length;
 await assert.rejects(h.sourceDb.commitPatches([{collection:'anunciantes',id:'A',before:parent,patch:{estado_moderacion:'APROBADO'},options:{updateTime:sourceTime267},confirmedBefore267:true,relationGuards267:[{collection:'anunciantes_sedes',id:'A',revision:original.revision}]}]),/relaciones cambiaron/);
 assert.equal(h.writes.length,writes);assert.equal(h.calls.length,n);assert.notEqual((await snapshot()).revision,original.revision);
});

test('267: biblioteca concurrente impide rectificar el estado anterior sin escribir',async t=>{
 const h=setupRoles192(t,worker,true),run=body=>worker.roleActor192(h.env,body);
 h.rows.publicidades=new Map([['P',{id:'P',publicidad_id:'P',anunciante_id:'A',estado:'ACTIVA'}]]);
 h.rows.publicidad_estado=new Map([['A',{id:'A',guardadas:['P'],activas:['P']}]]);
 await run({kind:'prepare-publication-records267'});
 const packet=await run({kind:'publication-relations267',collection:'publicidades',id:'A',snapshot:true});
 const version=await run({kind:'version267',collection:'publicidad_estado',id:'A'});
 await h.sourceDb.patch('publicidades','P',{estado:'PAUSADA'});
 const before=h.calls.length;
 await assert.rejects(h.sourceDb.commitPatches([{collection:'publicidad_estado',id:'A',patch:{activas:[]},options:{updateTime:version.updateTime},relationGuards267:[{collection:'publicidades',id:'A',revision:packet.revision}]}]),/biblioteca cambió/);
 assert.equal(h.calls.length,before);
 assert.deepEqual(h.rows.publicidad_estado.get('A').activas,['P']);
});

test('267: moderación de anunciante usa la revisión de sede dentro de la cola',async t=>{
 const h=setupRoles192(t,worker,true),row={id:'ADV',anunciante_id:'ADV',estado_moderacion:'PENDIENTE'};
 h.rows.anunciantes.set('ADV',row);
 h.rows.anunciantes_sedes.set('S',{id:'S',anunciante_id:'ADV',ciudad_id:'DOL',activo:true});
 await worker.roleActor192(h.env,{kind:'prepare-publication-records267'});
 const binding=h.env.GLD_PUBLIC_CACHE;
 h.env.GLD_PUBLIC_CACHE={...binding,get(name){
  if(name==='guide-save-v132:ADV')return {fetch:async req=>{const b=await req.json();assert.equal(b.op,'gh-detail-invalidate204');return Response.json({success:true});}};
  if(name==='city-book-shared-v1')return {fetch:async req=>{
   const {action}=await req.json();
   if(action==='sync-inbox')return Response.json({value:{success:true}});
   assert.equal(action,'review-version');
   return Response.json({value:{doc:row,updateTime:sourceTime267}});
  }};
  return binding.get(name);
 }};
 t.after(worker.authReview267({ok:true,sid:'MOD',rol:'ADMIN_LOCAL',ciudades:['DOL'],permisos:{moderacion:{ANUNCIANTE_MODIFICACION:true}}}));
 const route=async race=>{
  const db=worker.ghSource267({...h.sourceDb,async commitPatches(entries){
   if(race)await h.sourceDb.patch('anunciantes_sedes','S',{ciudad_id:'BAL'});
   return h.sourceDb.commitPatches(entries);
  }},h.env,false,'',true);
  const path='/superadmin/publications/blocked';
  const request=new Request('https://test.invalid'+path,{method:'POST',body:JSON.stringify({tipo:'ANUNCIANTE',id:'ADV',decision:'APROBAR'})});
  return worker.routePublicationsV77({path,request,env:h.env,db,cache:{get:async()=>null}});
 };
 const reads=h.calls.length;
 await assert.rejects(route(true),/relaciones cambiaron/);
 assert.equal(h.rows.anunciantes.get('ADV').estado_moderacion,'PENDIENTE');
 assert.equal((await route(false)).status,403);
 await h.sourceDb.patch('anunciantes_sedes','S',{ciudad_id:'DOL'});
 assert.equal((await route(false)).status,200);
 assert.equal(h.rows.anunciantes.get('ADV').estado_moderacion,'APROBADO');
 assert.equal(h.calls.length,reads);
});

test('267: mover sede recupera ambos ámbitos tras pérdida de respuesta y fallo de proyección',async t=>{
 const h=setupRoles192(t,worker,true),scopes=legacyScopeFixture267(h);
 h.rows.anunciantes_sedes.set('S',{id:'S',anunciante_id:'A',ciudad_id:'DOL'});
 await worker.roleActor192(h.env,{kind:'prepare-publication-records267'});
 const reads=h.calls.length;
 h.failCommit();
 await assert.rejects(h.sourceDb.patch('anunciantes_sedes','S',{anunciante_id:'B',ciudad_id:'BAL'}));
 const writes=h.writes.length;
 h.restart();scopes.fail();await failedAlarm269(h,/interrupción de ámbito/);
 h.restart();await h.alarm();
 assert.deepEqual(scopes.changes.map(x=>[x.c,x.id,x.scope]),[['anunciantes','A',[]],['anunciantes','B',['BAL']]]);
 assert.equal(h.writes.length,writes);assert.equal(h.calls.length,reads+1);assert.equal(h.alarms.at(-1),null);
});

test('267: efemérides y empleos consultan sus registros privados sin volver al origen',async t=>{
 const h=setupRoles192(t,worker,true),db=worker.ghSource267(h.sourceDb,h.env);
 h.rows.efemerides_bis.set('E',{id:'E',tipo:'LOCAL',ciudad_id:'DOL',titulo:'Acto'});
 h.rows.empleos.set('L',{id:'L',owner_id:'A'});
 await worker.roleActor192(h.env,{kind:'prepare-publication-records267'});
 const before=h.calls.length;
 assert.equal((await db.queryEqual('empleos','owner_id','A'))[0].id,'L');
 const v=await db.getVersioned('efemerides_bis','E');
 const saved=await db.patch('efemerides_bis','E',{ciudad_id:'BAL'},{updateTime:v.updateTime});
 assert.equal(saved.titulo,'Acto');
 await assert.rejects(db.patch('efemerides_bis','E',{ciudad_id:'DOL'},{updateTime:v.updateTime}),/cambió/);
 h.restart();
 assert.deepEqual(await db.queryEqual('efemerides_bis','ciudad_id','DOL'),[]);
 assert.equal((await db.queryEqual('efemerides_bis','ciudad_id','BAL'))[0].titulo,'Acto');
 assert.equal(h.calls.length,before);
});

test('267: excepción local rechaza cambio de sede posterior a la consulta',async t=>{
 const h=setupRoles192(t,worker,true),run=body=>worker.roleActor192(h.env,body);
 legacyScopeFixture267(h);
 h.rows.anunciantes_administracion.set('A',{id:'A',anunciante_id:'A'});
 h.rows.anunciantes_sedes.set('S',{id:'S',anunciante_id:'A',ciudad_id:'DOL'});
 await run({kind:'prepare-relations'});
 await run({kind:'prepare-publication-records267'});
 const db=worker.ghSource267(h.sourceDb,h.env,false,'',false,true);
 const reads=h.calls.length;
 assert.equal((await db.queryEqual('anunciantes_sedes','anunciante_id','A'))[0].ciudad_id,'DOL');
 const {updateTime}=await db.getVersioned('anunciantes_administracion','A');
 await h.sourceDb.patch('anunciantes_sedes','S',{ciudad_id:'BAL'});
 const writes=h.writes.length;
 await assert.rejects(db.patch('anunciantes_administracion','A',{funcionalidades_config:{EVENTOS_FREE:{sin_limites:true}}},{mustExist:true,updateTime}),/relaciones cambiaron/);
 assert.equal(h.writes.length,writes);
 assert.equal(h.calls.length,reads);
});

test('267: titularidad y precios privados con origen prohibido, estado heredado y reinicio',async t=>{
 const h=setupRoles192(t,worker,true);
 h.rows.suscriptor_favoritos=new Map();h.rows.suscriptor_identidades=new Map();
 h.rows.suscriptores.get('A').email_verificado=false;
 const fail=async()=>assert.fail('Acceso genérico al origen');
 const db=worker.ghSource267({get:fail,getVersioned:fail,queryEqual:fail,patch:fail},h.env);
 h.sql.prepare('INSERT INTO gh_roles192_meta(key,value) VALUES(?,?)').run('ready:status267','1');
 await assert.rejects(db.get('suscriptores','A'),/preparación/);
 await worker.roleActor192(h.env,{kind:'prepare-status267'});
 h.restart();
 const reads=h.calls.length;
 const account=await db.getVersioned('suscriptores','A');
 assert.equal(account.doc.email_verificado,false);
 assert.equal(account.doc.clave,undefined);
 assert.equal(account.updateTime,sourceTime267);
 assert.equal(await db.get('suscriptores','B'),null);
 const key='catalogs:planes-prices:v1',packet={precios:{},revision:9,source_update_time:sourceTime267};
 await h.env.GLD_CACHE_KV.put(key,JSON.stringify(packet));
 assert.deepEqual(await db.getVersioned('planes_precios','CATALOGO'),{doc:{precios:{},revision:9},updateTime:sourceTime267});
 await h.env.GLD_CACHE_KV.put(key,JSON.stringify({...packet,source_pending:true}));
 await assert.rejects(db.get('planes_precios','CATALOGO'),/recuperación/);
 await assert.rejects(db.get('desconocida','A'),/autoridad privada/);
 await assert.rejects(db.queryEqual('desconocida','id','A'),/índice privado/);
 assert.equal(h.calls.length,reads);
});

test('267: pérdida de invalidación del nuevo anunciante conserva el recibo hasta completar ambas fichas',async t=>{
 const h=setupRoles192(t,worker,true),scopes=legacyScopeFixture267(h);
 h.rows.anunciantes_sedes.set('S',{id:'S',anunciante_id:'A',ciudad_id:'DOL'});
 await worker.roleActor192(h.env,{kind:'prepare-publication-records267'});
 const reads=h.calls.length;
 scopes.interrupt('B');
 await assert.rejects(h.sourceDb.patch('anunciantes_sedes','S',{anunciante_id:'B',ciudad_id:'BAL'}),/fallo de invalidación/);
 const writes=h.writes.length;
 assert.deepEqual(scopes.invalidated,['A']);
 assert.ok(h.sql.prepare("SELECT value FROM gh_roles192_meta WHERE key='pending'").get());
 h.restart();await h.alarm();
 assert.equal(scopes.invalidated.at(-1),'B');
 assert.equal(h.sql.prepare("SELECT value FROM gh_roles192_meta WHERE key='pending'").get(),undefined);
 assert.equal(h.writes.length,writes);assert.equal(h.calls.length,reads);
});

test('267: regularización consulta vínculos completos privados tras reinicio, sin origen',async t=>{
 const h=setupRoles192(t,worker,true),run=body=>worker.roleActor192(h.env,body);
 h.rows.suscriptor_anunciante.set('REG-A',{id:'REG-A',suscriptor_id:'A',anunciante_id:'ADV',rol:'PROPIETARIO',activo:true});
 h.rows.suscriptor_anunciante.set('REG-B',{id:'REG-B',suscriptor_id:'B',anunciante_id:'ADV',rol:'MANAGER',activo:true});
 const fail=async()=>assert.fail('Listado delegado a origen');
 const db=worker.ghSource267({...h.sourceDb,listCollection:fail},h.env);
 await assert.rejects(db.listCollection('suscriptor_anunciante'),/recuperación/);
 await run({kind:'prepare-relations'});
 const reads=h.calls.length,writes=h.writes.length;
 const ids=async()=>(await db.listCollection('suscriptor_anunciante')).filter(row=>row.id.startsWith('REG-')).map(row=>row.id);
 assert.deepEqual(await ids(),['REG-A','REG-B']);
 h.restart();assert.deepEqual(await ids(),['REG-A','REG-B']);
 assert.equal(h.calls.length,reads);assert.equal(h.writes.length,writes);
 h.sql.prepare("INSERT OR REPLACE INTO gh_roles192_meta(key,value) VALUES(?,?)").run('pending',JSON.stringify([{c:'suscriptor_anunciante',id:'REG-A'}]));
 await assert.rejects(db.listCollection('suscriptor_anunciante'),/recuperación/);
 assert.equal(h.calls.length,reads);assert.equal(h.writes.length,writes);
});

test('267: espera e inventario recuperan sólo las filas inciertas, mantenimiento y reintentos sin origen',async t=>{
 const h=setupRoles192(t,worker,true),run=(action,input={})=>worker.roleActor192(h.env,{kind:'commerce267',action,input});
 const inventoryId='PUBLICIDAD_COMPROMISOS',id='a'.repeat(64),legacy='b'.repeat(64);
 h.rows.configuracion_plataforma=new Map([[inventoryId,{id:inventoryId,rights:[]}]]);
 h.rows.publicidad_espera=new Map();
 h.rows.anunciantes_administracion.set('A',{id:'A',anunciante_id:'A',nivel:'6'});
 await run('recover');
 const preparedReads=h.calls.length,preparedWrites=h.writes.length;
 const report=h.env.__gldRequestReport119={operations:{}};
 assert.deepEqual(await run('recover'),{inventory:true,prepared:false,recovered:0});
 assert.equal(h.calls.length,preparedReads);assert.equal(h.writes.length,preparedWrites);
 assert.equal(report.admin_store126.rows_written,0);
 assert.deepEqual(report.operations,{});
 const original=await run('inventory'),payload={id,data:{anunciante_id:'A',contacto:'',ciudades_ids:['DOL']},revision:original.updateTime};
 h.failCommit();await assert.rejects(run('wait-add',payload),/Respuesta perdida/);
 const attempted=worker.consumption136(report).firestore;
 assert.equal(attempted.write_calls,1);assert.equal(attempted.write_responses,0);assert.equal(attempted.write_failures,1);assert.equal(attempted.billed_writes,null);
 assert.equal(h.writes.length,preparedWrites+1);
 assert(Number.isFinite(h.alarms.at(-1)));
 await assert.rejects(run('wait-list'),/recuperación/);
 h.restart();await h.alarm();
 assert.equal(h.calls.length,preparedReads+1);assert.equal(h.writes.length,preparedWrites+1);
 assert.equal((await run('wait-list'))[0].estado,'PENDIENTE');
 assert.deepEqual(await run('wait-add',payload),{updated:false});
 assert.equal(h.writes.length,preparedWrites+1);assert.equal(h.calls.length,preparedReads+1);
 h.failCommit();await assert.rejects(run('wait-update',{id,estado:'ATENDIDA'}),/Respuesta perdida/);
 h.restart();await h.alarm();
 assert.equal(h.calls.length,preparedReads+2);assert.equal(h.writes.length,preparedWrites+2);
 assert.deepEqual(await run('wait-update',{id,estado:'ATENDIDA'}),{updated:false});
 assert.equal((await run('wait-list'))[0].estado,'ATENDIDA');
 const admin=await worker.roleActor192(h.env,{kind:'version267',collection:'anunciantes_administracion',id:'A'});
 const rights=[{aid:'A',right:{cities:['DOL'],sections:[],images:1,own:0,shorts:0,legacy:0,end:''}}];
 h.failCommit();
 await assert.rejects(h.sourceDb.commitPatches([
  {collection:'anunciantes_administracion',id:'A',before:admin.doc,patch:{nivel:'5'},options:{updateTime:admin.updateTime}},
  {collection:'configuracion_plataforma',id:inventoryId,patch:{rights},options:{updateTime:original.updateTime}}
 ]),/Respuesta perdida/);
 await assert.rejects(run('inventory'),/recuperación/);
 h.restart();await h.alarm();
 assert.equal(h.calls.length,preparedReads+4);assert.equal(h.writes.length,preparedWrites+3);
 assert.deepEqual((await run('inventory')).doc.rights,rights);
 assert.equal((await worker.roleActor192(h.env,{kind:'version267',collection:'anunciantes_administracion',id:'A'})).doc.nivel,'5');
 assert.equal(h.alarms.at(-1),null);
 assert.equal(h.sql.prepare("SELECT value FROM gh_roles192_meta WHERE key='pending'").get(),undefined);
 assert.deepEqual(await run('recover'),{inventory:true,prepared:false,recovered:0});
 assert.equal(h.calls.length,preparedReads+4);assert.equal(h.writes.length,preparedWrites+3);
 // Una fila heredada marcada como incierta se recupera individualmente, no se relista el inventario ni la espera.
 h.rows.publicidad_espera.set(legacy,{id:legacy,estado:'CANCELADA'});
 h.sql.prepare("INSERT INTO private_commerce267(id,value,stamp) VALUES(?,'{}','')").run(legacy);
 assert.deepEqual(await run('recover'),{inventory:true,prepared:false,recovered:1});
 assert.equal(h.calls.length,preparedReads+5);assert.equal(h.writes.length,preparedWrites+3);
 assert.equal((await run('wait-list')).find(row=>row.id===legacy).estado,'CANCELADA');
 assert.deepEqual(await run('recover'),{inventory:true,prepared:false,recovered:0});
 assert.equal(h.calls.length,preparedReads+5);
});

test('267: directorio GH preparado no delega ni recupera durante consultas',async t=>{
 const h=setupRoles192(t,worker,true),run=body=>worker.roleActor192(h.env,body);
 h.rows.suscriptor_favoritos=new Map();h.rows.suscriptor_identidades=new Map();
 h.rows.personal_comercial.set('A',{id:'A',suscriptor_id:'A',rol:'VENDEDOR'});
 const ctx={env:h.env,db:worker.ghSource267(h.sourceDb,h.env)};
 const open=(canonical=false)=>worker.rolesRead192(ctx,'A',canonical);
 const cold=h.calls.length;
 await assert.rejects(open(),/preparación/);
 assert.equal(h.calls.length,cold);
 await run({kind:'prepare-authorization',legacy267:true});
 await assert.rejects(open(),/preparación/);
 await run({kind:'prepare-status267'});
 const prepared=h.calls.length,writes=h.writes.length;
 let read=await open();
 assert.equal((await read.listCollection('personal_comercial'))[0].rol,'VENDEDOR');
 assert.ok(await read.get('suscriptores','A'));
 assert.equal(await read.get('suscriptores','NO_EXISTE'),null);
 h.restart();read=await open(true);
 assert.ok(await read.get('suscriptores','A'));
 await run({kind:'prepare-authorization',legacy267:true});
 assert.equal(h.calls.length,prepared);assert.equal(h.writes.length,writes);
 h.sql.prepare("INSERT OR REPLACE INTO gh_roles192_meta(key,value) VALUES(?,?)").run('pending',JSON.stringify([{c:'superadmins',id:'A'}]));
 await assert.rejects(open(),/recuperación/);
 await assert.rejects(read.get('suscriptores','OTRO'),/recuperación/);
 assert.equal(h.calls.length,prepared);assert.equal(h.writes.length,writes);
});

test('267: asignación confirmada reanuda sólo acceso tras fallo posterior al commit',async t=>{
 const h=setup(t);seedCanonicalAdmin(h);await prepareCanonical(h);await h.call('internal-roles/list');
 const reads=h.calls.length,original=h.env.GLD_PUBLIC_CACHE;
 let interrupt=true;
 h.env.GLD_PUBLIC_CACHE={...original,get(name){
  const actor=original.get(name);
  if(name!=='private-access-v201:A')return actor;
  return {async fetch(req){
   const body=await req.clone().json();
   if(interrupt&&body.action==='policy'&&body.policy.activo){interrupt=false;throw Error('interrupción de activación');}
   return actor.fetch(req);
  }};
 }};
 const failed=await grantCanonical(h,{ciudades:['BAL']});assert.equal(failed.status,503);
 assert.equal(h.writes.length,1);assert.equal(h.calls.length,reads);
 assert.match(h.conditions.find(x=>x.c==='superadmins').options.updateTime,/Z$/);
 const marker=()=>h.sql.prepare("SELECT value FROM gh_roles192_meta WHERE key='pending'").get();
 assert.equal(JSON.parse(marker().value)[0].phase,'confirmed');
 h.restart();assert.equal((await readCanonical(h)).status,503);
 await h.alarm();
 assert.equal(h.calls.length,reads);assert.equal(h.writes.length,1);
 assert.equal(marker(),undefined);assert.equal(h.alarms.at(-1),null);
 assert.deepEqual((await readCanonical(h)).body.personal.ciudades,['BAL']);
 assert.equal((await grantCanonical(h,{ciudades:['BAL']})).body.updated,false);
 assert.equal(h.calls.length,reads);assert.equal(h.writes.length,1);
});
test('267: listados ordinarios y puertos heredados no delegan al origen',async t=>{
 const h=setupRoles192(t,worker,true),run=body=>worker.roleActor192(h.env,body);
 h.rows.eventos.set('E',{id:'E',evento_id:'E',estado_moderacion:'APROBADO'});
 const fail=async()=>assert.fail('delegación de origen');
 const db=worker.ghSource267({...h.sourceDb,listCollection:fail,listPage102:fail,prepareRelationshipAuthority192:fail},h.env);
 await assert.rejects(db.listCollection('eventos'),/recuperación/);
 await assert.rejects(db.listCollection('no_autorizada'),/autoridad privada/);
 await assert.rejects(db.listPage102('eventos'),/mantenimiento autorizado/);
 await assert.rejects(db.prepareRelationshipAuthority192(),/mantenimiento autorizado/);
 assert.equal(h.calls.length,0);
 await run({kind:'prepare-publication-records267'});
 await run({kind:'prepare-authorization',legacy267:true});
 const reads=h.calls.length,writes=h.writes.length;
 assert.deepEqual((await db.listCollection('eventos')).map(row=>row.id),['E']);
 assert.ok((await db.listCollection('superadmins')).some(row=>row.id==='A'));
 h.restart();assert.deepEqual((await db.listCollection('eventos')).map(row=>row.id),['E']);
 assert.equal(h.calls.length,reads);assert.equal(h.writes.length,writes);
});

test('267: asignación interrumpida antes del commit reintenta sólo con la revisión original',async t=>{
 const h=setup(t);seedCanonicalAdmin(h);await prepareCanonical(h);await h.call('internal-roles/list');
 const reads=h.calls.length;h.failBeforeCommit();
 const failed=await grantCanonical(h,{ciudades:['BAL']});assert.equal(failed.status,503);
 assert.equal(h.writes.length,0);
 h.restart();await h.alarm();
 assert.equal(h.writes.length,1);assert.equal(h.calls.length,reads+1);
 const conditions=h.conditions.filter(x=>x.c==='superadmins');
 assert.equal(conditions.length,2);assert.equal(conditions[0].options.updateTime,conditions[1].options.updateTime);
 assert.deepEqual((await readCanonical(h)).body.personal.ciudades,['BAL']);
 assert.equal((await grantCanonical(h,{ciudades:['BAL']})).body.updated,false);
 assert.equal(h.writes.length,1);
 assert.equal(h.sql.prepare("SELECT value FROM gh_roles192_meta WHERE key='pending'").get(),undefined);
});
