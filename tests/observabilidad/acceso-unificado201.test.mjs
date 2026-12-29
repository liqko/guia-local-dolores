import {test} from 'node:test';
import assert from 'node:assert/strict';
import {source} from './worker-source.mjs';
import {accessBinding201} from './access-fixture201.mjs';
const w=await import('data:text/javascript;base64,'+Buffer.from(source+'\nexport {accessRecord201,subscriberSessionState,revokeSubscriberSessions,verifyAdminUncached138,verifySubscriberSessionRaw143,withAuthCacheV58,withPrivateCacheV46,requestDb119,ownershipSnapshot155,subscriberLoginV2,stageAdvertiserSaveInternal,updateAdvertiserProfileV2,fieldRevisionInternal,PROFILE_REVISION_FIELDS_INTERNAL,superadminLoginV2,issue2,issueSession,verifyAdminPanel155,routeDiagnosticsV87,changeSubscriberPasswordV2,panelSource267,updateSubscriberProfileV2,updateSubscriberCityV2,routeSubscriberTerritoryV84};\n//# sourceURL=worker-access-test.js').toString('base64'));
function setup(t){
 const raw=new Map(),gets=[];let checkpoint=null;
 const report={operations:{},kv:{get_calls:0,put_calls:0,delete_calls:0,list_calls:0,failures:0}};
 const env={SERVER_SECRET:'local-only-access-test',__gldRequestReport119:report,GLD_CACHE_KV:{get:async key=>{gets.push(key);return raw.get(key)||null;},put:async(key,v)=>raw.set(key,v),delete:async key=>raw.delete(key)}};
 env.GLD_PUBLIC_CACHE=accessBinding201(w,env,{get(name){if(name==='internal-role-directory-v192')return {fetch:async req=>{const body=await req.json();assert.equal(body.kind,'read-role-policy');return Response.json({success:true,value:{roles:{ADMINISTRADOR:[]},revision:''},metrics:{rows_read:1}});}};assert.equal(name,'city-book-shared-v1');return {fetch:async()=>Response.json(checkpoint===null?{cutoff:null}:{cutoff:checkpoint,gh_summary:{cutoff:checkpoint},metrics:{rows_read:2}})};}},t);
 const seed=(key,value)=>raw.set(key,JSON.stringify(value));
 const access=(sid,command)=>w.accessRecord201(env,sid,command);
 const token=(sid='P',rol='SUPERADMIN_PRINCIPAL',extra={})=>w.issue2(env,{sid,rol,persistent:true,sv:0,...(rol==='ADMIN_LOCAL'?{perfil:'ADMINISTRADOR',ciudades:['DOL'],permisos:{acciones:[]},role_revision:''}:{}),...extra});
 const request=token=>new Request('https://fixture.invalid/superadmin/dashboard',{headers:{Authorization:'Bearer '+token}});
 return {env,raw,gets,report,seed,access,token,request,confirm:value=>{checkpoint=value;}};
}
test('importe único de las tres claves antiguas; lectura única SQL después de reiniciar',async t=>{
 const h=setup(t);h.seed('subscriber:session-state:v1:P',{version:7,deleted:false});h.seed('admin:access:v72:P',{activo:true,revision:'r7'});h.seed('auth:admin:v100:P',{version:58,data:{id:'P',rol:'SUPERADMIN_PRINCIPAL',activo:true,access_revision:'r7'}});
 const first=await h.access('P');assert.equal(first.state.version,7);assert.equal(first.policy.revision,'r7');assert.equal(first.admin.rol,'SUPERADMIN_PRINCIPAL');assert.equal(h.gets.length,3);
 h.env.GLD_PUBLIC_CACHE.restart();h.report.auth_store201=null;
 assert.deepEqual(await h.access('P'),first);assert.equal(h.gets.length,3);assert.deepEqual(h.report.auth_store201,{calls:1,rows_read:1,rows_written:0,failures:0});
});
for(const rol of ['SUPERADMIN_PRINCIPAL','ADMIN_LOCAL'])test('sesión '+rol+': una lectura, sin excepción por identidad; revocación inmediata',async t=>{
 const h=setup(t),token=await h.token('P',rol);assert.equal((await w.verifyAdminUncached138(h.env,h.request(token))).ok,true);
 const reads=h.gets.length;h.report.auth_store201=null;assert.equal((await w.verifyAdminUncached138(h.env,h.request(token))).ok,true);assert.equal(h.gets.length,reads);assert.equal(h.report.auth_store201.rows_read,1);
 await w.revokeSubscriberSessions(h.env,'P');assert.equal((await w.verifyAdminUncached138(h.env,h.request(token))).ok,false);
});
test('firma falsa se rechaza sin leer el registro de acceso',async t=>{
 const h=setup(t),token=await h.token();const invalid=token.split('.')[0]+'.firma-invalida';assert.equal((await w.verifyAdminUncached138(h.env,h.request(invalid))).ok,false);assert.equal(h.gets.length,0);assert.equal(h.report.auth_store201,undefined);
});
test('permisos revocados, revisados y cuenta borrada se conservan al reiniciar',async t=>{
 const h=setup(t),old=await h.token('P','ADMIN_LOCAL');await h.access('P',{action:'policy',policy:{activo:false,revision:'r1'}});assert.equal((await w.verifyAdminUncached138(h.env,h.request(old))).ok,false);
 await h.access('P',{action:'policy',policy:{activo:true,revision:'r1'}});assert.equal((await w.verifyAdminUncached138(h.env,h.request(old))).ok,false);
 const fresh=await h.token('P','SUPERADMIN_PRINCIPAL',{access_revision:'r1'});
 // La habilitación persistida es efectiva antes de las 01:00, sin consultar publicación.
 assert.equal((await h.access('P')).pendingPolicy,undefined);
 assert.equal(h.report.public_store,undefined);
 assert.equal((await w.verifyAdminUncached138(h.env,h.request(fresh))).ok,true);
 await w.revokeSubscriberSessions(h.env,'P',{deleted:true});h.env.GLD_PUBLIC_CACHE.restart();assert.equal((await w.verifyAdminUncached138(h.env,h.request(fresh))).ok,false);assert.equal((await w.subscriberSessionState(h.env,'P')).deleted,true);
});
test('50 revocaciones simultáneas no pierden cambios ni restauran permisos',async t=>{
 const h=setup(t);await h.access('P');
 await Promise.all([...Array.from({length:50},()=>w.revokeSubscriberSessions(h.env,'P')),h.access('P',{action:'policy',policy:{activo:false,revision:'final'}})]);
 const value=await h.access('P');assert.equal(value.state.version,50);assert.deepEqual(value.policy,{activo:false,revision:'final'});
});
test('respuesta antigua de la fuente no restaura un permiso cambiado durante el ingreso',async t=>{
 const h=setup(t),initial=await h.access('P');await h.access('P',{action:'policy',policy:{activo:false,revision:'nueva'}});
 const late=await h.access('P',{action:'admin',generation:initial.generation,admin:{id:'P',activo:true,rol:'SUPERADMIN_PRINCIPAL'}});assert.equal(late.admin,null);assert.equal(late.policy.activo,false);
});
test('confirmación atrasada de permisos no reactiva una revisión anterior',async t=>{
 const h=setup(t);await h.access('P',{action:'policy',policy:{activo:false,revision:'A'}});await h.access('P',{action:'policy',policy:{activo:false,revision:'B'}});await h.access('P',{action:'policy',policy:{activo:true,revision:'B'}});
 await assert.rejects(h.access('P',{action:'policy',policy:{activo:true,revision:'A'}}));const value=await h.access('P');assert.equal(value.policy.activo,false);assert.equal(value.policy.revision,'B');assert.equal(value.admin,null);
});
test('importación inválida y caída de KV no crean un acceso permisivo; reintento recupera',async t=>{
 const h=setup(t);h.raw.set('admin:access:v72:P','{');await assert.rejects(h.access('P'));h.seed('admin:access:v72:P',{activo:false,revision:'x'});assert.equal((await h.access('P')).policy.activo,false);
 const get=h.env.GLD_CACHE_KV.get;h.env.GLD_CACHE_KV.get=async()=>{throw Error('fixture down');};await assert.rejects(h.access('X'));h.env.GLD_CACHE_KV.get=get;assert.equal((await h.access('X')).state.version,0);
});
test('fuente de identidad distinta no se incorpora, y ausencia de rol se recuerda sin repetir Firestore',async t=>{
 const h=setup(t);let calls=0;const db=w.withAuthCacheV58({get:async()=>{calls++;return null;},queryEqual:async()=>{calls++;return[];}},h.env);
 assert.equal(await db.loginAdmin('P'),null);assert.equal(await db.loginAdmin('P'),null);assert.equal(calls,2);
 const current=await h.access('P');await assert.rejects(h.access('P',{action:'admin',generation:current.generation,admin:{id:'OTHER',rol:'SUPERADMIN_PRINCIPAL'}}));assert.equal((await h.access('P')).admin,null);
});
test('cuenta histórica recupera revisión privada para perfil y preferencias sin leer Firestore',async t=>{
 const h=setup(t),{env,report}=h,sid='P',key='auth:sid:v58:P';
 const token=await w.issueSession(env,{sid,sv:0,auth:[]});
 const request=h.request(token),cache={get:async()=>({ciudades:[{ciudad_id:'A'},{ciudad_id:'B'}]})};
 let row={id:sid,suscriptor_id:sid,mail:'p@example.invalid',activo:true,nombre:'Ana',vinculos_ciudades:{A:{condicion:'RESIDENTE'}}};
 let revision='2026-12-15T00:00:00.000000000Z',reads=0,writes=0,syncs=0;
 const binding=env.GLD_PUBLIC_CACHE,get=binding.get.bind(binding);
 binding.get=name=>name!=='city-book-shared-v1'?get(name):{fetch:async req=>{
  const {action,input}=await req.json();
  if(action==='profile')return Response.json({value:[row]});
  assert.equal(action,'sync-subscriber');assert.equal(input.stamp,revision);syncs++;
  return Response.json({value:{success:true}});
 }};
 const forbidden=async()=>assert.fail('Lectura de Firestore');
 const save=async(c,id,patch,options)=>{
  assert.equal(c,'suscriptores');assert.equal(id,sid);assert.equal(options.updateTime,revision);
  revision='2026-12-15T00:00:0'+(++writes)+'.000000000Z';
  report.source_versions119={'suscriptores/P':revision};
  row={...row,...patch,vinculos_ciudades:{...row.vinculos_ciudades,...patch.vinculos_ciudades}};
  return structuredClone(row);
 };
 const sourceDb={getVersioned:forbidden,get:forbidden,queryEqual:forbidden,patch:save,commitPatches:async([e])=>{
  assert.equal(e.before.vinculos_ciudades.A.condicion,'RESIDENTE');
  return [await save(e.collection,e.id,e.patch,e.options)];
 }};
 const open=(authority={getVersioned:async(c,id)=>{
  assert.equal(c,'suscriptores');assert.equal(id,sid);reads++;
  return {doc:{id,mail:row.mail,activo:true,vinculos_ciudades:{A:true}},updateTime:revision};
 }})=>{
  report.source_versions119={};
  return w.withAuthCacheV58(w.panelSource267(sourceDb,authority),env);
 };
 h.seed(key,{version:58,data:row,mail_key:'historic'});
 h.seed('historic',{version:58,data:row,salt:'a'.repeat(32),digest:'b'.repeat(64)});
 const profile=await w.updateSubscriberProfileV2({env,request,db:open(),body:{nombre:'Ana María',fecha_nacimiento:'1990-01-01'}});
 assert.equal(profile.suscriptor.nombre,'Ana María');assert.equal(reads,1);
 const city=await w.updateSubscriberCityV2({env,request,db:open(),cache,body:{ciudad_id:'A'}});
 assert.equal(city.suscriptor.ciudad_predeterminada_id,'A');assert.equal(reads,1);
 h.seed(key,{version:58,data:row});
 const post=new Request('https://fixture.invalid/suscriptores/territory',{method:'POST',headers:request.headers,body:JSON.stringify({ciudad_id:'B',condicion_ciudad:'VISITANTE_TURISTA'})});
 const territory=await w.routeSubscriberTerritoryV84({env,db:open(),cache,request:post,path:'/suscriptores/territory'});
 assert.equal((await territory.json()).updated,true);
 const saved=await open().cachedSubscriberProjection(sid);
 assert.equal(saved.vinculos_ciudades.B.condicion,'VISITANTE_TURISTA');assert.equal(saved.vinculos_ciudades.A.condicion,'RESIDENTE');
 assert.equal(saved.fecha_nacimiento,'1990-01-01');assert.equal(reads,2);
 for(const value of [{doc:null},{doc:{id:'X',mail:row.mail},updateTime:revision},{doc:row,updateTime:'invalid'}])
  await assert.rejects(open({getVersioned:async()=>value}).getVersioned('suscriptores',sid),e=>e.status===503);
 await assert.rejects(open().patch('suscriptores',sid,{nombre:'Otro'},{updateTime:'2026-01-01T00:00:00Z'}),e=>e.status===409);
 h.raw.delete(key);
 const basic=await w.updateSubscriberProfileV2({env,request,db:open(),body:{whatsapp:'123456789'}});
 assert.equal(basic.suscriptor.whatsapp,'123456789');
 assert.equal((await open().cachedSubscriberProjection(sid)).ciudad_predeterminada_id,'B');
 await assert.rejects(w.withAuthCacheV58(sourceDb,env).getVersioned('suscriptores',sid),e=>e.status===503);
 assert.equal(writes,4);assert.equal(syncs,4);
});
test('login repetido conserva contraseña y permisos; cambio de clave actualiza el verificador y revoca sesiones',async t=>{
 const h=setup(t);let subscriber={id:'P',suscriptor_id:'P',mail:'p@example.invalid',clave:'original123',activo:true};let admin={id:'P',suscriptor_id:'P',rol:'SUPERADMIN_PRINCIPAL',activo:true};let calls=0;
 const stamp='2026-12-15T00:00:00.000000000Z';
 h.env.__gldRequestReport119.source_versions119={'suscriptores/P':stamp};
 const sourceDb={getVersioned:async()=>({doc:{id:'P',mail:subscriber.mail},updateTime:stamp}),queryEqual:async(c)=>{calls++;return c==='suscriptores'?[subscriber]:[admin];},get:async(c)=>{calls++;return c==='suscriptores'?subscriber:admin;},patch:async(c,id,patch,options)=>{assert.equal(options.updateTime,stamp);subscriber={...subscriber,...patch};return subscriber;}};
 const db=w.withAuthCacheV58(sourceDb,h.env),body={mail:subscriber.mail,clave:subscriber.clave};let logged=await w.superadminLoginV2({env:h.env,db,body});assert(logged.success);const n=calls;assert((await w.superadminLoginV2({env:h.env,db,body})).success);assert.equal(calls,n);
 assert.equal((await w.superadminLoginV2({env:h.env,db,body:{...body,clave:'incorrecta'}})).success,false);
 await w.changeSubscriberPasswordV2({env:h.env,db,request:h.request(await w.issueSession(h.env,{sid:'P',sv:0,auth:[]})),body:{clave_actual:'original123',clave_nueva:'nueva123456'}});
 assert.equal((await w.verifyAdminUncached138(h.env,h.request(logged.token))).ok,false);assert.equal((await w.superadminLoginV2({env:h.env,db,body})).success,false);
 logged=await w.superadminLoginV2({env:h.env,db,body:{...body,clave:'nueva123456'}});assert(logged.success);assert.equal((await w.verifyAdminUncached138(h.env,h.request(logged.token))).ok,true);
});
test('mismo estado de revocación para Usuario y acceso delegado de Anunciante',async t=>{
 const h=setup(t),token=await w.issueSession(h.env,{sid:'P',sv:0,auth:[]});assert.equal((await w.verifySubscriberSessionRaw143(h.env,h.request(token))).ok,true);
 const delegated={sid:'P',aid:'A',exp:Date.now()+60000,admin_role:'SUPERADMIN_PRINCIPAL',sv:0};const req=new Request('https://fixture.invalid/commerce?anunciante_id=A');assert.equal((await w.verifyAdminPanel155(h.env,req,delegated)).ok,true);
 await w.revokeSubscriberSessions(h.env,'P');assert.equal((await w.verifySubscriberSessionRaw143(h.env,h.request(token))).ok,false);assert.equal((await w.verifyAdminPanel155(h.env,req,delegated)).ok,false);
});
test('caída del almacén unificado no permite acceso por el mecanismo antiguo',async t=>{
 const h=setup(t),token=await h.token();h.env.GLD_PUBLIC_CACHE.get=()=>({fetch:async()=>Response.json({error:'down'},{status:503})});await assert.rejects(w.verifyAdminUncached138(h.env,h.request(token)));assert.equal(h.gets.length,0);assert.equal(h.report.auth_store201.failures,1);
});

test('revisiones inmediatas: alta, cambio, repetición y revocación sin leer el corte',async t=>{
 const h=setup(t),old=await h.token('P','ADMIN_LOCAL');
 await h.access('P',{action:'policy',policy:{activo:false,revision:'alta'}});
 await h.access('P',{action:'policy',policy:{activo:true,revision:'alta'}});
 const fresh=await h.token('P','ADMIN_LOCAL',{access_revision:'alta'});
 assert.equal((await w.verifyAdminUncached138(h.env,h.request(old))).ok,false);
 assert.equal((await w.verifyAdminUncached138(h.env,h.request(fresh))).ok,true);
 h.report.auth_store201=null;
 await h.access('P',{action:'policy',policy:{activo:true,revision:'alta'}});
 assert.deepEqual(h.report.auth_store201,{calls:1,rows_read:1,rows_written:0,failures:0});
 await h.access('P',{action:'policy',policy:{activo:false,revision:'nueva'}});
 assert.equal((await w.verifyAdminUncached138(h.env,h.request(fresh))).ok,false);
 await h.access('P',{action:'policy',policy:{activo:true,revision:'nueva'}});
 const next=await h.token('P','ADMIN_LOCAL',{access_revision:'nueva'});
 assert.equal((await w.verifyAdminUncached138(h.env,h.request(next))).ok,true);
 await h.access('P',{action:'policy',policy:{activo:false,revision:'revocada'}});
 h.env.GLD_PUBLIC_CACHE.restart();
 assert.equal((await w.verifyAdminUncached138(h.env,h.request(next))).ok,false);
 assert.equal((await h.access('P')).pendingPolicy,undefined);
 assert.equal(h.report.public_store,undefined);
});

test('una revisión histórica persistida se recupera una vez sin esperar publicación ni consultar KV',async t=>{
 const h=setup(t),initial=await h.access('P');
 const cutoff=Date.UTC(2026,11,11,4);
 t.mock.method(Date,'now',()=>cutoff-3600000);
 const pending={...initial,policy:{activo:false,revision:'historica'},pendingPolicy:{revision:'historica',cutoff}};
 h.env.GLD_PUBLIC_CACHE.seedAccess('P',pending);
 const old=await h.token('P','ADMIN_LOCAL');
 const fresh=await h.token('P','ADMIN_LOCAL',{access_revision:'historica'});
 const n=h.gets.length;
 h.report.auth_store201=null;
 assert.equal((await w.verifyAdminUncached138(h.env,h.request(fresh))).ok,true);
 assert.deepEqual(h.report.auth_store201,{calls:1,rows_read:1,rows_written:1,failures:0});
 h.report.auth_store201=null;
 assert.equal((await w.verifyAdminUncached138(h.env,h.request(old))).ok,false);
 assert.deepEqual(h.report.auth_store201,{calls:1,rows_read:1,rows_written:0,failures:0});
 assert.equal(h.gets.length,n);assert.equal(h.report.public_store,undefined);
 for(const bad of [
  {...pending,state:{...pending.state,deleted:true}},
  {...pending,policy:{activo:false,revision:'revocada'}},
  {...pending,pendingPolicy:{revision:'historica',cutoff:'invalido'}}
 ]){
  h.env.GLD_PUBLIC_CACHE.seedAccess('P',bad);
  assert.equal((await w.verifyAdminUncached138(h.env,h.request(fresh))).ok,false);
 }
});

test('P4-0025: la delegación privada no vuelve a consultar el corte público',()=>{
 assert.doesNotMatch(source,/function (?:confirmedDelegations232|delegationBoundary232|validDelegationCut232)\(/);
 const login=source.slice(source.indexOf('async function subscriberLoginV2('),source.indexOf('async function subscriberLoginV2(')+5500);
 assert.doesNotMatch(login,/await confirmedDelegations232|cityBookSharedState/);
 assert.match(source,/const scheduled=\{delegacion_corte232:null\}/);
 assert.match(source,/const schedule=\{delegacion_corte232:null\}/);
});

for(const warm of [false,true])test('P4-0025: guardado conjunto y revocación de sesiones emitidas antes y durante el commit ('+(warm?'caliente':'fría')+')',async t=>{
 const h=setup(t),key='gh:advertiser-relations:v104:A',rows=['S0','S1','S2'].map(sid=>({id:'R'+sid,suscriptor_id:sid,anunciante_id:'A',activo:true,rol:'MANAGER',permisos:'EVENTOS'}));
 const tokens=[],mid=[];
 for(const row of rows){await h.access(row.suscriptor_id);tokens.push(await w.issueSession(h.env,{sid:row.suscriptor_id,sv:0,auth:[]}));}
 const unrelated=await w.issueSession(h.env,{sid:'OTHER',sv:0,auth:[]});
 const fence={doc:{id:'A',revision_titularidad:'R1',funcionalidades:'EVENTOS'},updateTime:'T1'};
 if(warm)h.seed(key+':initial',{version:46,relation_revision:'R1',complete:true,data:rows});
 else h.seed(key+':initial',{version:46,data:rows}); // legacy packet is not authority
 for(const row of rows)h.seed(key+':delta:'+row.id,{id:row.id,data:row,deleted:false});
 const trace=[],source=[];
 for(const method of ['get','put','delete']){
  const original=h.env.GLD_CACHE_KV[method].bind(h.env.GLD_CACHE_KV);
  h.env.GLD_CACHE_KV[method]=async(k,...args)=>{trace.push([method,k]);return original(k,...args);};
 }
 h.env.GLD_CACHE_KV.list=async({prefix})=>{trace.push(['list',prefix]);return {keys:[...h.raw.keys()].filter(k=>k.startsWith(prefix)).map(name=>({name})),list_complete:true};};
 const raw={
  async getVersioned(c,id){assert.deepEqual([c,id],['anunciantes_administracion','A']);source.push(['fence',id]);return structuredClone(fence);},
  async queryEqual(c,f,v){assert.deepEqual([c,f,v],['suscriptor_anunciante','anunciante_id','A']);source.push(['relations',v]);return structuredClone(rows);},
  async commitPatches(entries){
   source.push(['commit',entries.length]);
   for(let i=0;i<tokens.length;i++){
    assert.equal((await w.verifySubscriberSessionRaw143(h.env,h.request(tokens[i]))).ok,false);
    const sv=(await h.access(rows[i].suscriptor_id)).state.version;
    mid.push(await w.issueSession(h.env,{sid:rows[i].suscriptor_id,sv,auth:[]}));
    assert.equal((await w.verifySubscriberSessionRaw143(h.env,h.request(mid[i]))).ok,true);
   }
   return entries.map(e=>({...e.before,...e.patch,id:e.id}));
  }
 };
 const db=w.withPrivateCacheV46(w.requestDb119(raw,h.report),h.env);
 // The same versioned admin document has already been read by the save route.
 await db.getVersioned('anunciantes_administracion','A');source.length=0;
 await db.commitPatches([
  {collection:'anunciantes',id:'A',before:{nombre:'Antes'},patch:{nombre:'Después'}},
  {collection:'anunciantes_administracion',id:'A',before:fence.doc,patch:{funcionalidades:'PROMOS'},options:{updateTime:'T1'}}
 ]);
 await db.flushLoginCache();
 assert.equal(trace.filter(([op])=>op==='list').length,0);
 assert.equal(trace.filter(([op,k])=>op==='get'&&k===key+':initial').length,1);
 assert.equal(trace.filter(([op,k])=>op==='put'&&k===key+':initial').length,warm?0:1);
 assert.equal(trace.filter(([,k])=>typeof k==='string'&&k.startsWith('auth:account-bundle:v161:')).length,0);
 assert.deepEqual(source,warm?[['commit',2]]:[['relations','A'],['fence','A'],['commit',2]]);
 h.env.GLD_PUBLIC_CACHE.restart();
 for(let i=0;i<rows.length;i++){assert.equal((await h.access(rows[i].suscriptor_id)).state.version,2);assert.equal((await w.verifySubscriberSessionRaw143(h.env,h.request(tokens[i]))).ok,false);assert.equal((await w.verifySubscriberSessionRaw143(h.env,h.request(mid[i]))).ok,false);}
 assert.equal((await w.verifySubscriberSessionRaw143(h.env,h.request(unrelated))).ok,true);
 t.diagnostic(JSON.stringify({warm,source,kv:trace,keys:[...new Set(trace.map(x=>x[1]))].length}));
});

test('P4-0025: respuesta de commit perdida no conserva la sesión emitida durante el guardado',async t=>{
 const h=setup(t),fence={doc:{revision_titularidad:'R1',funcionalidades:'EVENTOS'},updateTime:'T1'};
 const rows=[{id:'R',suscriptor_id:'S',anunciante_id:'A',activo:true}];
 h.seed('gh:advertiser-relations:v104:A:initial',{version:46,relation_revision:'R1',complete:true,data:rows});
 await h.access('S');let mid;
 const db=w.withPrivateCacheV46(w.requestDb119({
  getVersioned:async()=>fence,queryEqual:async()=>rows,
  async commitPatches(){const sv=(await h.access('S')).state.version;mid=await w.issueSession(h.env,{sid:'S',sv,auth:[]});throw Error('respuesta perdida');}
 },h.report),h.env);
 await assert.rejects(db.commitPatches([{collection:'anunciantes_administracion',id:'A',before:fence.doc,patch:{funcionalidades:'PROMOS'},options:{updateTime:'T1'}}]),/respuesta perdida/);
 assert.equal((await h.access('S')).state.version,2);
 assert.equal((await w.verifySubscriberSessionRaw143(h.env,h.request(mid))).ok,false);
});
test('P4-0025: la copia por suscriptor usa sólo la generación actual, sin marcador ni bajas KV redundantes',async t=>{
 const h=setup(t),key='login:relations:v45:S:initial';
 await h.access('S');
 let rows=[{id:'R',anunciante_id:'A',suscriptor_id:'S',activo:true,rol:'MANAGER',permisos:'EVENTOS'}],queries=0;
 const raw={queryEqual:async()=>{queries++;return structuredClone(rows);}};
 h.seed(key,{version:46,relation_schema:235,authorization_version:0,relation_limit:100,data:rows});
 const before=h.gets.length;
 assert.equal((await w.withPrivateCacheV46(raw,h.env).loginRelations('S',0))[0].activo,true);
 assert.deepEqual(h.gets.slice(before),[key]);assert.equal(queries,0);
 await w.revokeSubscriberSessions(h.env,'S');rows=[{...rows[0],activo:false}];
 const stale=h.raw.get(key); // emulate KV returning the old packet across POPs
 const db=w.withPrivateCacheV46(raw,h.env);
 assert.equal((await db.loginRelations('S',1))[0].activo,false);assert.equal(queries,1);
 h.raw.set(key,stale);
 assert.equal((await w.withPrivateCacheV46(raw,h.env).subscriberRelations('S'))[0].activo,false);assert.equal(queries,2);
 const after=h.gets.length;assert.equal((await w.withPrivateCacheV46(raw,h.env).subscriberRelations('S'))[0].activo,false);
 assert.deepEqual(h.gets.slice(after),[key]);assert.equal(queries,2);
});

test('P4-0025: guardado idéntico y edición exclusivamente de ficha, sin operaciones de relaciones',async t=>{
 const h=setup(t),trace=[],source=[];
 let row={id:'A',ciudad_id:'D',nombre:'Comercio',pet:false,eco:false,contenido_adulto:true,revision_adulto:'APROBADA'};
 for(const method of ['get','put','delete']){
  const original=h.env.GLD_CACHE_KV[method].bind(h.env.GLD_CACHE_KV);
  h.env.GLD_CACHE_KV[method]=async(k,...args)=>{trace.push([method,k]);return original(k,...args);};
 }
 h.env.GLD_CACHE_KV.list=async({prefix})=>{trace.push(['list',prefix]);return {keys:[],list_complete:true};};
 const raw={
  async getVersioned(c,id){source.push(['fence',c,id]);assert.equal(c,'anunciantes');return {doc:structuredClone(row),updateTime:'T1'};},
  async queryEqual(){assert.fail('La ficha no consulta relaciones');},
  async commitPatches(entries){source.push(['commit',entries.length]);assert.equal(entries.length,1);assert.equal(entries[0].collection,'anunciantes');row={...row,...entries[0].patch};return [row];}
 };
 const cache={async get(k){trace.push(['get',k]);return k==='territorio:public:v1'?{ciudades:[{ciudad_id:'D'}]}:null;},
  async put(k){trace.push(['put',k]);},async del(k){trace.push(['delete',k]);}};
 const save=async payload=>{
  const db=w.withPrivateCacheV46(w.requestDb119(raw,{}),h.env);
  const revision_perfil=await w.fieldRevisionInternal(row,w.PROFILE_REVISION_FIELDS_INTERNAL);
  const result=await w.stageAdvertiserSaveInternal(db,cache,(stagedDb,stagedCache)=>w.updateAdvertiserProfileV2({db:stagedDb,cache:stagedCache,auth:{sid:'GH',rol:'SUPERADMIN_PRINCIPAL'},advertiserId:'A',payload:{...payload,revision_perfil}}));
  await db.flushLoginCache();return result;
 };
 const same=await save({pet:false,eco:false,contenido_adulto:true});
 assert.equal(same.updated,false);assert.equal(same.firestore_writes,0);
 assert.deepEqual(source,[['fence','anunciantes','A']]);assert.deepEqual(trace,[]);
 assert.equal(row.revision_adulto,'APROBADA');
 t.diagnostic(JSON.stringify({scenario:'no-op',source,kv:trace}));
 trace.length=source.length=0;
 const edited=await save({pet:true,contenido_adulto:true});
 assert.equal(edited.updated,true);assert.equal(edited.firestore_writes,1);
 assert.equal(row.pet,true);assert.equal(row.revision_adulto,'APROBADA');
 assert(!trace.some(([,k])=>k.includes('relations:')||k.includes('account-bundle:')||k.includes('login:record:')));
 assert(!source.some(([op])=>op==='query'));
 t.diagnostic(JSON.stringify({scenario:'profile-only',source,kv:trace}));
});

test('P4-0025: revocación directa y cambio administrativo en el mismo commit no duplican el SID',async t=>{
 const h=setup(t),key='gh:advertiser-relations:v104:A:initial';
 const rows=[{id:'R',suscriptor_id:'S',anunciante_id:'A',activo:true,rol:'MANAGER',permisos:'EVENTOS'}];
 const fence={doc:{revision_titularidad:'R1',funcionalidades:'EVENTOS'},updateTime:'T1'};
 h.seed(key,{version:46,relation_revision:'R1',complete:true,data:rows});await h.access('S');
 const raw={
  async getVersioned(){return structuredClone(fence);},
  async queryEqual(){assert.fail('No debe volver a consultar relaciones calientes');},
  async commitPatches(entries){return entries.map(e=>({...e.before,...e.patch,id:e.id}));}
 };
 const db=w.withPrivateCacheV46(w.requestDb119(raw,{}),h.env);
 await db.commitPatches([
  {collection:'suscriptor_anunciante',id:'R',before:rows[0],patch:{activo:false},options:{updateTime:'TR'}},
  {collection:'anunciantes_administracion',id:'A',before:fence.doc,patch:{revision_titularidad:'R2',funcionalidades:'PROMOS'},options:{updateTime:'T1'}}
 ]);
 assert.equal((await h.access('S')).state.version,2);
 assert.equal(JSON.parse(h.raw.get(key)).relation_revision,'R2');
 assert.equal(JSON.parse(h.raw.get(key)).data[0].activo,false);
});

for(const route of ['commit','patch'])for(const collection of ['anunciantes','anunciantes_administracion'])test('P4-0025: nombre aislado '+route+' '+collection+' invalida una vez sin revocar',async t=>{
 const h=setup(t),trace=[],source=[],key='gh:advertiser-relations:v104:A:initial';
 const rows=['S0','S1','S2'].map(sid=>({id:'R'+sid,suscriptor_id:sid,anunciante_id:'A',activo:true,rol:'MANAGER',permisos:'EVENTOS'}));
 const before={id:'A',nombre:'Antes',revision_titularidad:'R1',funcionalidades:'EVENTOS'};
 for(const row of rows){await h.access(row.suscriptor_id);h.seed('auth:account-bundle:v161:'+row.suscriptor_id,{version:235,sv:0,relations:[row]});}
 h.seed(key,{version:46,relation_revision:'R1',complete:true,data:rows});
 for(const method of ['get','put','delete']){
  const original=h.env.GLD_CACHE_KV[method].bind(h.env.GLD_CACHE_KV);
  h.env.GLD_CACHE_KV[method]=async(k,...args)=>{trace.push([method,k]);return original(k,...args);};
 }
 const token=await w.issueSession(h.env,{sid:'S0',sv:0,auth:[]});
 const raw={
  async getVersioned(c,id){source.push(['fence',c,id]);return {doc:structuredClone(before),updateTime:'T1'};},
  async queryEqual(){assert.fail('No debe reconstruir relaciones calientes');},
  async commitPatches(entries){source.push(['commit',entries.length]);assert.equal(trace.filter(([op,k])=>op==='delete'&&k.startsWith('auth:account-bundle:')).length,0);return entries.map(e=>({...e.before,...e.patch,id:e.id}));},
  async patch(c,id,patch){source.push(['patch',c,id]);assert.equal(trace.filter(([op,k])=>op==='delete'&&k.startsWith('auth:account-bundle:')).length,0);return {...before,...patch};}
 };
 const db=w.withPrivateCacheV46(w.requestDb119(raw,h.report),h.env);
 h.report.auth_store201=null;
 if(route==='commit')await db.commitPatches([{collection,id:'A',before,patch:{nombre:'Después'},options:{updateTime:'T1'}}]);
 else await db.patch(collection,'A',{nombre:'Después'},{updateTime:'T1'});
 await db.flushLoginCache();
 assert.equal(h.report.auth_store201,null);
 assert.equal(trace.filter(([op,k])=>op==='get'&&k===key).length,1);
 assert.deepEqual(trace.filter(([op,k])=>op==='delete'&&k.startsWith('auth:account-bundle:')).map(([,k])=>k).sort(),rows.map(row=>'auth:account-bundle:v161:'+row.suscriptor_id));
 for(const row of rows)assert.equal((await h.access(row.suscriptor_id)).state.version,0);
 assert.equal((await w.verifySubscriberSessionRaw143(h.env,h.request(token))).ok,true);
 t.diagnostic(JSON.stringify({route,collection,source,kv:trace}));
});


test('P4-0025: ingreso consulta autoridad confirmada sin preparar ni recurrir a Firestore',async t=>{
 const h=setup(t),calls={read:0,prepare:0,source:0};
 let ready=false;
 const unavailable=Object.assign(Error('Autoridad no preparada'),{status:503});
 const db={loginAccount:async()=>({id:'S',suscriptor_id:'S',mail:'s@example.invalid',activo:true,email_verificado:true}),
  prepareRelationshipAuthority192:async()=>{calls.prepare++;throw Error('Preparación durante ingreso');},
  relationshipAuthority192:async filter=>{calls.read++;assert.deepEqual(filter,{sid:'S'});if(!ready)throw unavailable;return {rows:[],administration:{}};},
  queryEqual:async()=>{calls.source++;throw Error('Consulta fuente durante ingreso');},get:async()=>{calls.source++;throw Error('Consulta fuente durante ingreso');}};
 const login=()=>w.subscriberLoginV2({env:h.env,db,body:{mail:'s@example.invalid',clave:'fixture'}});
 await assert.rejects(login(),err=>err===unavailable);
 ready=true;const result=await login();assert.equal(result.success,true);assert.deepEqual(result.anunciantes,[]);
 assert.deepEqual(calls,{read:2,prepare:0,source:0});
});

test('PR125: revocar una cuenta no invalida la sesión simultánea de otra',async t=>{
 const h=setup(t);
 const tokens=await Promise.all(['A','B'].map(sid=>w.issueSession(h.env,{sid,sv:0,auth:[]})));
 const verify=async()=>Promise.all(tokens.map(async token=>(await w.verifySubscriberSessionRaw143(h.env,h.request(token))).ok));
 assert.deepEqual(await verify(),[true,true]);
 await w.revokeSubscriberSessions(h.env,'A');
 assert.deepEqual(await verify(),[false,true]);
 assert.deepEqual(h.env.GLD_PUBLIC_CACHE.signals,[{name:'private-access-v201:A',message:'revalidate'}]);
});

test('252: el principal conserva la sesión ante cambios de matriz y el rol general retirado no obtiene autoridad',async t=>{
 const h=setup(t),principal=await h.token(),legacy=await h.token('P','SUPERADMIN');
 for(const activo of [false,true]){
  await h.access('P',{action:'policy',policy:{activo,revision:'r252'}});
  h.env.GLD_PUBLIC_CACHE.restart();
  assert.equal((await w.verifyAdminUncached138(h.env,h.request(principal))).ok,true);
  assert.equal((await w.verifyAdminUncached138(h.env,h.request(legacy))).ok,false);
 }
});
