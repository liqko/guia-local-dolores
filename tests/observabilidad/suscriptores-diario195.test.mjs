import {accessBinding201} from './access-fixture201.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import vm from 'node:vm';
import {source} from './worker-source.mjs';
const scheduledExport='export {handleCityBookCut223,GLD_PUBLICADOR223};';
const w=await import('data:text/javascript;base64,'+Buffer.from(source+'\n'+scheduledExport+'\nexport {reconcileDirectories267,syncGuideAdvertiserV2,syncAdvertiserIndexV2,createCache,routePublicationsV77,reviewScope267,gldReviewScope189,ghSource267,ghFixedFromEdition267,canonicalSubscriberMail240,subscriberIdentityKey240,federatedClaims240,federatedProviders240,prepareSubscriberIdentityIndex240,createSubscriberV3,subscriberMailNativeEnabled240,subscriberMailTransition240,subscriberMailBridgeV2,routePanelV8,subscriberRow,rowOf,routeCalendarV83,issue2,searchSubscribersV2,routeCityBookCut,withAuthCacheV58,prepareBirthdaysV91,accessRecord201,revokeSubscriberSessions}; export function setRecentAuth267(auth){verifyAdmin=async()=>auth;} export function setCityIdentity195ForTest(fn){cityBookIdentity=fn;} export function setSourceToken196ForTest(){tokenCache.token="local-fixture-token";tokenCache.expiresAt=Date.now()+3600000;}').toString('base64'));
const confirmedOnly=true; // Contrato: sólo edición confirmada.
const dailyCut=(request,env,report)=>confirmedOnly&&w.handleCityBookCut223
 ?request.json().then(data=>w.handleCityBookCut223({data,env,report}))
 :w.routeCityBookCut({request,env,report});
const day=Date.parse('2026-11-12T04:00:00Z');
function setup(t,rows){
 let clock=day+60000;t.mock.method(Date,'now',()=>clock);
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 const state={storage:{sql:{exec(s,...args){const p=sql.prepare(s);if(p.columns().length){const rows=p.all(...args);return Object.assign(rows,{rowsRead:rows.length,rowsWritten:0});}const r=p.run(...args);return Object.assign([],{rowsRead:0,rowsWritten:r.changes});}},transactionSync(fn){sql.exec('BEGIN');try{const value=fn();sql.exec('COMMIT');return value;}catch(error){sql.exec('ROLLBACK');throw error;}}}};
 const raw=new Map();if(rows!==null)raw.set('admin:index:subscribers:v2',JSON.stringify({version:2,results:rows,source_versions267:Object.fromEntries(rows.map(row=>[row.id||row.suscriptor_id,'2026-10-01T04:00:00.000000000Z']))}));
 // Prepared private indices used by the same complete entry producer.
 raw.set('admin:index:advertisers:v2',JSON.stringify({version:2,results:[]}));
 raw.set('territorio:admin:v1',JSON.stringify({paises:[],provincias:[],ciudades:[]}));
 raw.set('territorio:public:v1',JSON.stringify({paises:[],provincias:[],ciudades:[]}));
 raw.set('admin:commercial-coefficients:v173',JSON.stringify({revision:7,levels:{'6':{'1':10}},configured:true}));
 raw.set('admin:gh:fixed:v169',JSON.stringify({version:169,current_contract267:true,catalogos:{},reglas:{revision:0,reglas:{}},precios:{revision:0,precios:{}}}));
 const pairs=[['eventos','estado_moderacion','PENDIENTE'],['eventos','estado_moderacion','REVISION'],['actividades','aprobado',false],['solicitudes_anunciante','estado','PENDIENTE'],...['anunciantes','publicidades','promos','empleos'].map(c=>[c,'estado_moderacion','PENDIENTE']),...['empleos','promos','anunciantes','eventos','actividades','publicidades'].map(c=>[c,'revision_adulto','PENDIENTE']),...['PENDIENTE','EN_ATENCION'].map(v=>['solicitudes_soporte','estado',v])];
 for(const[c,f,v]of pairs){const key='panel:query:v48:'+c+':'+(c==='solicitudes_soporte'||['estado_moderacion','ciudad_id','aprobado','revision_adulto'].includes(f)?f+':':'')+encodeURIComponent(String(v));raw.set(key,JSON.stringify({version:48,data:[],revision:''}));}
 const calls=[];const kv={get:async k=>{calls.push(['get',k]);return raw.get(k)||null;},put:async(k,v)=>{calls.push(['put',k]);raw.set(k,v);},delete:async k=>{calls.push(['delete',k]);raw.delete(k);},list:async({prefix})=>{calls.push(['list',prefix]);return {keys:[...raw.keys()].filter(k=>k.startsWith(prefix)).map(name=>({name})),list_complete:true};}};
 const env={SERVER_SECRET:'prueba-local',GLD_CACHE_KV:kv};let actor=new w.GldPublicCache119(state,env);
 // Usar el despacho real: private-daily.internal y public-cache.internal tienen colas distintas.
 const roles=new w.PrivateRoles192(state,env);
 sql.prepare('INSERT INTO gh_roles192_meta(key,value) VALUES(?,?)').run('ready:solicitudes_soporte','1');
 env.GLD_PUBLIC_CACHE={idFromName:name=>name,get(name){
  if(name==='internal-role-directory-v192')return {fetch:async req=>roles.fetch(await req.json())};
  assert.equal(name,'city-book-shared-v1');return {fetch:req=>actor.fetch(req)};
 }};
 env.GLD_PUBLIC_CACHE=accessBinding201(w,env,env.GLD_PUBLIC_CACHE,t);
 return {env,raw,calls,sql,async syncSupport(){const result=await (await actor.catalogAction245({action:"sync-support"})).json();assert.equal(result.ok,true,result.error);},syncFixed(...args){actor.metrics={rows_read:0,rows_written:0,legacy_gets:0};return actor.syncFixed267(...args);},async publish(){await this.op('prepare-current267');return this.op('read');},setClock(n){clock=n;},restart(){actor=new w.GldPublicCache119(state,env);},async op(action,cutoff=Math.floor((Date.now()-4*3600000)/86400000)*86400000+4*3600000){const r=await actor.fetch(new Request('https://private-daily.internal/',{method:'POST',body:JSON.stringify({op:'private-subscribers-daily195',action,cutoff})}));const j=await r.json();assert.equal(r.status,200,j.error);return j.value;}};
}
const people=[{id:'A',suscriptor_id:'A',nombre:'Ana',fecha_nacimiento:'1990-11-12',activo:true},{id:'B',nombre:'Bea',fecha_nacimiento:'1980-11-18',activo:true},{id:'C',nombre:'Caro',fecha_nacimiento:'1970-11-19',activo:true},{id:'D',nombre:'Dani',fecha_nacimiento:'2000-11-13',activo:false}];
test('cumpleaños es una lista de personas de hoy y los seis días siguientes, sin resúmenes de edad',()=>{
 const r=w.birthdayList195({preparado:true,results:people},new Date('2026-11-12T14:00:00Z'));
 assert.equal(r.periodo_dias,7);assert.equal(r.desde,'2026-11-12');assert.equal(r.hasta,'2026-11-18');assert.deepEqual(r.results.map(x=>x.nombre),['Ana','Bea']);assert(!JSON.stringify(r).includes('mayores18'));
 const tomorrow=w.birthdayList195({preparado:true,results:people},new Date('2026-11-13T14:00:00Z'));assert.deepEqual(tomorrow.results.map(x=>x.nombre),['Bea','Caro']);
});
test('ventana de siete días cruza año usando fecha argentina y conserva homónimos',()=>{
 const rows=[{id:'1',nombre:'Juan',fecha_nacimiento:'1980-12-31'},{id:'2',nombre:'Juan',fecha_nacimiento:'2000-01-01'},{id:'3',nombre:'Fuera',fecha_nacimiento:'2000-01-04'}];
 const r=w.birthdayList195({preparado:true,results:rows},new Date('2027-01-01T01:00:00Z'));assert.equal(r.desde,'2026-12-31');assert.equal(r.results.length,3);
 const r2=w.birthdayList195({preparado:true,results:rows},new Date('2027-01-01T04:00:00Z'));assert.equal(r2.results.length,2);
});
test('lectura de edición inexistente no consulta KV ni Firestore ni crea una copia vacía',async t=>{
 const h=setup(t,null);const p=await h.op('read');assert.equal(p.preparado,false);assert.equal(p.results,null);assert.equal(h.calls.length,0);assert.equal(w.birthdayList195(p).total,null);
});
test('267: preparación privada idempotente, reaperturas y cambio de día sin nuevas consultas',async t=>{
 const h=setup(t,people);const first=await h.op('prepare-current267');assert.equal(first.prepared,true);const preparedReads=h.calls.length;assert(preparedReads>1);
 const current=await h.op('read');assert.equal(current.results.length,4);assert.equal(current.corte,first.revision);
 const repeated=await h.op('prepare-current267');assert.deepEqual(repeated,{success:true,prepared:false,revision:first.revision});assert.equal(h.calls.length,preparedReads);
 const row=h.sql.prepare('SELECT value FROM private_subscribers_daily195 WHERE cutoff=?').get(first.revision).value;
 assert(Buffer.byteLength(JSON.stringify(repeated))<Buffer.byteLength(row));
 h.restart();h.setClock(day+7*86400000);assert.deepEqual(await h.op('read'),current);assert.equal(h.calls.length,preparedReads);
 assert.equal(h.sql.prepare('SELECT COUNT(*) n FROM private_subscribers_daily195').get().n,1);
});
test('configuración privada: confirmación diferencial inmediata conserva la autoridad al cambiar de día',async t=>{
 const h=setup(t,people);const initial=await h.publish();const before=h.calls.length;
 h.syncFixed('catalog:categorias',true);
 assert.deepEqual((await h.op('read')).admin.fixed.pending267,['catalog:categorias']);
 const rows=[{categoria_id:'C',nombre:'Nueva',activo:true}];
 h.syncFixed('catalog:categorias',false,{},rows);
 const confirmed=await h.op('read');assert.deepEqual(confirmed.admin.fixed.catalogos.categorias,rows);assert.deepEqual(confirmed.admin.fixed.pending267,[]);assert.equal(confirmed.corte,initial.corte);
 const generation=confirmed.admin.fixed.private_generation267;h.syncFixed('catalog:categorias',false,{},rows);assert.equal((await h.op('read')).admin.fixed.private_generation267,generation);
 assert.equal(h.calls.length,before);
 h.restart();assert.deepEqual((await h.op('read')).admin.fixed.catalogos.categorias,rows);
 h.setClock(day+86400000+1000);await h.op('prepare-current267');
 const edited=[{...rows[0],nombre:'Editada'}];h.syncFixed('catalog:categorias',true);h.syncFixed('catalog:categorias',false,{},edited);
 assert.deepEqual((await h.op('read')).admin.fixed.catalogos.categorias,edited);assert.equal(h.calls.length,before);
});
test('267: alta y baja privadas inmediatas, ningún corte reconstruye el listado',async t=>{
 const h=setup(t,people);const initial=await h.publish();
 const row={id:'NUEVA',suscriptor_id:'NUEVA',nombre:'Nueva',fecha_nacimiento:'1995-11-15',activo:true};
 h.env.__gldRequestReport119={operations:{},source_versions119:{'suscriptores/NUEVA':'2026-11-12T05:00:00Z'}};
 await w.syncSubscriberDirectory195(h.env,null,row);
 assert.equal((await h.op('read')).results.length,5);
 const n=h.calls.length;h.setClock(day+86400000+1000);await h.op('prepare-current267');
 const current=await h.op('read');assert.equal(current.corte,initial.corte);assert.equal(current.results.length,5);assert.equal(h.calls.length,n);
 h.env.__gldRequestReport119.source_versions119['suscriptores/NUEVA']='2026-11-12T06:00:00Z';
 await w.syncSubscriberDirectory195(h.env,row,null);assert.equal((await h.op('read')).results.length,4);
});
test('267: territorio y suscriptores se proyectan inmediatamente sin esperar al corte ni consultar Firestore',async t=>{
 const h=setup(t,people);await h.publish();
 const row={id:'NUEVA',suscriptor_id:'NUEVA',nombre:'Nueva',fecha_nacimiento:'1995-11-15',activo:true};
 await w.syncSubscriberDirectory195(h.env,null,row);
 const fresh=await h.op('read');assert.equal(fresh.results.length,5);assert.equal(fresh.admin.resumen.suscriptores,5);assert.ok(fresh.results.some(x=>x.id==='NUEVA'));
 const n=h.calls.filter(x=>x[0]==='put').length;
 await w.syncSubscriberDirectory195(h.env,row,row);assert.equal(h.calls.filter(x=>x[0]==='put').length,n);
 await w.syncSubscriberDirectory195(h.env,row,null);assert.equal((await h.op('read')).results.length,4);
 const city={id:'C1',ciudad_id:'C1',nombre:'Ciudad'};
 const territorial={paises:[],provincias:[],ciudades:[city]};
 const actor=h.env.GLD_PUBLIC_CACHE.get(h.env.GLD_PUBLIC_CACHE.idFromName('city-book-shared-v1'));
 const sync=()=>actor.fetch(new Request('https://private-daily.internal/',{method:'POST',body:JSON.stringify({op:'private-subscribers-daily195',action:'sync-territory',cutoff:day,input:{admin:territorial,public:territorial}})}));
 const synced=await sync();assert.equal(synced.status,200);assert.deepEqual((await h.op('read')).admin.territory.ciudades,[city]);assert.equal((await h.op('read')).admin.resumen.ciudades,1);
 const replay=await (await sync()).json();assert.equal(replay.metrics.rows_written,0);
 h.restart();assert.equal((await h.op('read')).admin.resumen.ciudades,1);
 const before=h.calls.length;
 assert.deepEqual((await w.ghFixedFromEdition267(await h.op('read'),h.env,true)).territorio_comercial260,[city]);
 assert.equal(h.calls.length,before);
 h.setClock(day+86400001);await h.publish();
 assert.deepEqual((await h.op('read')).admin.territory_public.ciudades,[city]);
});
test('primera migración usa índice privado preparado; las siguientes ediciones reutilizan fechas sin enumerarlo otra vez',async t=>{
 const h=setup(t,[{id:'A',nombre:'Ana'}]);h.raw.set('private:birthdays:ready:v91','{}');h.raw.set('private:birthdays:v91:11-12:A',JSON.stringify({fecha_nacimiento:'1990-11-12'}));
 const first=await h.publish();assert.equal(first.admin.fixed.coeficientes.revision,7);assert(!('cantidad' in first.admin.fixed.coeficientes));assert.equal(first.admin.fixed.coeficientes.configured,false);assert(!('levels' in first.admin.fixed.coeficientes));assert.equal(first.results[0].fecha_nacimiento,'1990-11-12');assert.equal(h.calls.filter(x=>x[0]==='list'&&x[1]==='private:birthdays:v91:').length,1);
 h.setClock(day+86400000+1000);await h.op('prepare-current267');assert.equal((await h.op('read')).results[0].fecha_nacimiento,'1990-11-12');assert.equal(h.calls.filter(x=>x[0]==='list'&&x[1]==='private:birthdays:v91:').length,1);
});
test('cambio real alimenta el listado general; repetir sin cambios no vuelve a escribir índices ni toca el índice de cumpleaños',async t=>{
 const h=setup(t,[]);const row={id:'A',suscriptor_id:'A',nombre:'Ana',mail:'ana@example.invalid',fecha_nacimiento:'1990-11-12',activo:true};
 await w.syncSubscriberDirectory195(h.env,null,row);const puts=h.calls.filter(x=>x[0]==='put').length;await w.syncSubscriberDirectory195(h.env,row,row);assert.equal(h.calls.filter(x=>x[0]==='put').length,puts);
 assert.equal((await h.publish()).results[0].fecha_nacimiento,row.fecha_nacimiento);assert.equal(puts,0);assert(!h.calls.some(x=>String(x[1]).startsWith('private:birthdays:')));
});
test('datos privados no forman parte del registro de tipos públicos y la consulta de cumpleaños sigue exigiendo autorización',async t=>{
 const h=setup(t,people);const request=new Request('https://test.invalid/superadmin/birthdays');
 const response=await w.routeCalendarV83({env:h.env,db:{},cache:{},url:new URL(request.url),path:'/superadmin/birthdays',request});assert.equal(response.status,401);assert.equal(h.calls.filter(x=>x[0]==='list').length,0);
 const schema=await w.publicFeatures191({get:async()=>null});assert(!Object.keys(schema).some(x=>/subscriber|birthday/i.test(x)));
});

test('peticiones simultáneas preparan la edición una vez; fallo previo a publicar no crea una lista vacía',async t=>{
 const h=setup(t,people);await Promise.all([h.op('prepare-current267'),h.op('prepare-current267')]);const preparedReads=h.calls.length;await h.op('prepare-current267');assert.equal(h.calls.length,preparedReads);
 const missing=setup(t,null);t.mock.method(globalThis,'fetch',async()=>{throw Error('Fuente no disponible');});await assert.rejects(missing.op('prepare-current267'));assert.equal(missing.sql.prepare('SELECT * FROM private_subscribers_daily195').all().length,0);
});
test('267: protocolo público read/commit no prepara ni activa la autoridad privada',async t=>{
 const h=setup(t,people);h.env.GLD_CITY_BOOK_CAPTURE='1';w.setCityIdentity195ForTest(async()=>true);
 const original=h.env.GLD_PUBLIC_CACHE;
 h.env.GLD_PUBLIC_CACHE={...original,get(name){const privateStub=original.get(name);return {fetch:async req=>{const b=await req.clone().json();if(b.op==='city-book-checkpoint')return Response.json({cutoff:day});if(b.op==='city-book-recovery-list')return Response.json({jobs:[]});if(b.op==='city-book-commit')return Response.json({success:true});return privateStub.fetch(req);}};}};
 const invoke=async body=>{const request=new Request('https://test.invalid/internal/city-books',{method:'POST',body:JSON.stringify(body)});const r=await dailyCut(request,h.env,{});assert.equal(r.status,200);return r.json();};
 const data=await invoke({op:'read',cutoff:day,publishedCutoff:day,known:[]});assert.equal(data.complete,true);assert(!JSON.stringify(data).includes('Ana'));assert(!JSON.stringify(data).includes('1990-11-12'));assert.equal((await h.op('read')).preparado,false);
 await invoke({op:'commit',cutoff:day});assert.equal((await h.op('read')).preparado,false);assert.equal(h.calls.length,0);
 const initial=await h.publish();const n=h.calls.length;await invoke({op:'read',cutoff:day,publishedCutoff:day,known:[]});await invoke({op:'commit',cutoff:day});assert.deepEqual(await h.op('read'),initial);assert.equal(h.calls.length,n);
});

test('pantalla muestra nombres y fechas sin pedir datos; una respuesta antigua no se interpreta como lista vacía',async()=>{
 const nodes=new Map();const node=()=>({children:[],hidden:false,textContent:'',replaceChildren(){this.children=[];this.textContent='';},appendChild(c){this.children.push(c);}});
 for(const id of ['ghBirthdayContent','ghBirthdayPrepare','ghBirthdaySummary'])nodes.set(id,node());
 const context={window:{},GH_ADMIN_ACCESS:{rol:'SUPERADMIN_PRINCIPAL'},document:{getElementById:id=>nodes.get(id),createElement:()=>node()},fetch(){throw Error('La presentación no debe consultar datos');}};
 vm.runInNewContext(await readFile(new URL('../../plataforma/gh-calendario.js',import.meta.url),'utf8'),context);
 context.window.ghCalendarDashboardV83(w.birthdayList195({preparado:true,results:people},new Date('2026-11-12T14:00:00Z')));
 assert(nodes.get('ghBirthdayContent').children.some(x=>x.textContent.includes('Ana')));assert(!nodes.get('ghBirthdayContent').children.some(x=>x.textContent.includes('Caro')));
 context.window.ghCalendarDashboardV83({preparado:false,periodo_dias:7});assert.equal(nodes.get('ghBirthdayPrepare').hidden,true);
 context.window.ghCalendarDashboardV83({preparado:true,total:2,dias:[]});assert(nodes.get('ghBirthdayContent').textContent.includes('Falta activar'));assert(!nodes.get('ghBirthdayContent').textContent.includes('No hay cumpleaños'));
});

test('ingreso completo en una respuesta: 1 KV de contraseña y 1 fila de acceso; reanudación sin KV',async t=>{
 t.mock.method(console,'log',()=>{});const h=setup(t,people);await h.publish();
 const subscriber={id:'P',suscriptor_id:'P',nombre:'Principal de ensayo',mail:'principal@example.invalid',clave:'solo-ensayo',activo:true};
 const admin={id:'P',suscriptor_id:'P',rol:'SUPERADMIN_PRINCIPAL',activo:true};
 const auth=w.withAuthCacheV58({queryEqual:async()=>[subscriber],get:async()=>admin},h.env);await auth.loginAccount(subscriber.mail,subscriber.clave);await auth.loginAdmin('P');h.calls.length=0;
 const login=await w.default.fetch(new Request('https://test.invalid/superadmin/session/login',{method:'POST',body:JSON.stringify({mail:subscriber.mail,clave:subscriber.clave})}),h.env);assert.equal(login.status,200);const logged=await login.json();assert(logged.token);assert.equal(logged.entry_version,195);assert(logged.entrada.inbox);assert(logged.entrada.fixed);assert(logged.entrada.territory);
 const dashboard=await w.default.fetch(new Request('https://test.invalid/superadmin/dashboard',{headers:{Authorization:'Bearer '+logged.token}}),h.env);assert.equal(dashboard.status,200);const entry=await dashboard.json();assert.equal(entry.entry_version,195);assert(entry.entrada.inbox);assert(entry.entrada.fixed);assert(entry.entrada.territory);assert.equal(entry.cumpleanos.periodo_dias,7);
 const a=JSON.parse(decodeURIComponent(login.headers.get('X-GLD-Consumption'))),b=JSON.parse(decodeURIComponent(dashboard.headers.get('X-GLD-Consumption')));
 assert.equal(a.cloudflare.kv.get_calls,1);assert.equal(b.cloudflare.kv.get_calls,0);assert.equal(a.firestore.read_calls+b.firestore.read_calls,0);assert.equal(a.firestore.write_calls+b.firestore.write_calls,0);assert.equal(a.cloudflare.kv.put_calls+b.cloudflare.kv.put_calls,0);assert.equal(a.cloudflare.kv.list_calls+b.cloudflare.kv.list_calls,0);assert.equal(a.cloudflare.admin_store.calls,1);assert.equal(a.cloudflare.admin_store.rows_read,5+3);assert.equal(b.cloudflare.admin_store.calls,1);assert.equal(b.cloudflare.admin_store.rows_read,5+3);
 assert.equal(h.calls.filter(x=>x[0]==='get').length,1);
});

test('copia del ingreso respeta permisos actuales: un moderador no recibe soporte, +18 ni configuración privada',async t=>{
 const h=setup(t,people);await h.publish();const packet=await h.op('read');
 packet.admin.inbox.adult=[{nombre:'PRIVADO_ADULTO'}];packet.admin.inbox.support.results=[{nombre:'PRIVADO_SOPORTE'}];
 packet.admin.inbox.moderation={eventos:[{tipo:'EVENTO',ciudad_id:'DOL',id:'E1'},{tipo:'EVENTO',ciudad_id:'OTRA',id:'E2'}],actividades:[],anunciantes:[],cantidades:{}};
 packet.admin.inbox.blocked=[{tipo:'PUBLICIDAD',id:'P1',scope195:['DOL']},{tipo:'PUBLICIDAD',id:'P2',scope195:['DOL','OTRA']}];
 const auth={ok:true,sid:'LOCAL',rol:'ADMIN_LOCAL',ciudades:['DOL'],permisos:{moderacion:{EVENTO:true,PUBLICIDAD:true}}};
 const view=await w.dailyInboxForAuth195(packet,auth);assert.equal(view.moderation.eventos.length,1);assert.equal(view.blocked.length,1);assert.deepEqual(view.adult,[]);assert.deepEqual(view.support.results,[]);assert(!JSON.stringify(view).includes('scope195'));
 packet.admin.inbox.blocked=[{tipo:'PUBLICIDAD',id:'P3',scope195:null}];await assert.rejects(w.dailyInboxForAuth195(packet,auth));
 const denied=await w.dailyDashboard195(h.env,{ok:true,typ:'GLD_SUBSCRIBER'});assert.equal(denied.status,403);
});
test('revocación de sesión se aplica antes de leer la copia diaria y una contraseña incorrecta nunca entrega Inicio',async t=>{
 t.mock.method(console,'log',()=>{});const h=setup(t,people);await h.publish();
 const subscriber={id:'P',suscriptor_id:'P',mail:'principal@example.invalid',clave:'ensayo',activo:true},admin={id:'P',suscriptor_id:'P',rol:'SUPERADMIN_PRINCIPAL',activo:true};
 const auth=w.withAuthCacheV58({queryEqual:async()=>[subscriber],get:async()=>admin},h.env);await auth.loginAccount(subscriber.mail,subscriber.clave);await auth.loginAdmin('P');
 let calls=0;const binding=h.env.GLD_PUBLIC_CACHE;h.env.GLD_PUBLIC_CACHE={...binding,get(name){calls++;return binding.get(name);}};
 const bad=await w.default.fetch(new Request('https://test.invalid/superadmin/session/login',{method:'POST',body:JSON.stringify({mail:subscriber.mail,clave:'incorrecta'})}),h.env);assert.equal(bad.status,401);assert.equal(calls,0);
 const token=await w.issue2(h.env,{sid:'P',rol:'SUPERADMIN_PRINCIPAL',persistent:true,sv:0});await w.revokeSubscriberSessions(h.env,'P');calls=0;
 const stale=await w.default.fetch(new Request('https://test.invalid/superadmin/dashboard',{headers:{Authorization:'Bearer '+token}}),h.env);assert.equal(stale.status,401);assert.equal(calls,1);
});


test('267: el corte público no toca el almacenamiento privado aunque esté indisponible',async t=>{
 const h=setup(t,people);h.env.GLD_CITY_BOOK_CAPTURE='1';w.setCityIdentity195ForTest(async()=>true);
 const original=h.env.GLD_PUBLIC_CACHE;let failed=true,publicCommits=0;
 h.env.GLD_PUBLIC_CACHE={...original,get(name){const privateStub=original.get(name);return {fetch:async req=>{const b=await req.clone().json();if(b.op==='city-book-checkpoint')return Response.json({cutoff:day});if(b.op==='city-book-recovery-list')return Response.json({jobs:[]});if(b.op==='city-book-commit'){publicCommits++;return Response.json({success:true});}if(failed)throw Error('almacenamiento privado no disponible');return privateStub.fetch(req);}};}};
 const invoke=async op=>{const report={},request=new Request('https://test.invalid/internal/city-books',{method:'POST',body:JSON.stringify({op,cutoff:day,publishedCutoff:day,known:[]})});const r=await dailyCut(request,h.env,report);assert.equal(r.status,200);return report;};
 assert.equal((await invoke('read')).private_daily195,undefined);assert.equal((await invoke('commit')).private_daily195,undefined);assert.equal(publicCommits,1);assert.equal(h.calls.length,0);
 failed=false;assert.equal((await h.op('read')).preparado,false);await h.publish();const n=h.calls.length;failed=true;await invoke('read');await invoke('commit');assert.equal(publicCommits,2);assert.equal(h.calls.length,n);
});


test('preparación excepcional desde fuentes ausentes usa REST Firestore y lo contabiliza; entrada posterior no consulta la fuente',async t=>{
 const h=setup(t,null);h.env.FIREBASE_PROJECT_ID='fixture-local';w.setSourceToken196ForTest();
 const missing='panel:query:v48:solicitudes_soporte:estado:PENDIENTE';h.raw.delete(missing);h.raw.delete('territorio:admin:v1');h.raw.delete('territorio:public:v1');
 const calls=[];t.mock.method(globalThis,'fetch',async(input,options)=>{const u=new URL(String(input));assert.equal(u.hostname,'firestore.googleapis.com');calls.push({path:u.pathname,body:options?.body?JSON.parse(options.body):null});
  if(u.pathname.endsWith(':runQuery'))return Response.json([]);
  if(u.pathname.endsWith('/suscriptores'))return Response.json({documents:[{updateTime:'2026-10-01T04:00:00Z',name:'projects/fixture-local/databases/(default)/documents/suscriptores/A',fields:{suscriptor_id:{stringValue:'A'},nombre:{stringValue:'Ana'},fecha_nacimiento:{stringValue:'1990-11-12'},activo:{booleanValue:true}}}]});
  return Response.json({documents:[]});});
 const report={operations:{}};h.env.__gldRequestReport119=report;
 const staged=await w.dailySubscribers195(h.env,'prepare-current267');assert.equal(staged.prepared,true);
 assert(calls.some(c=>c.body?.structuredQuery?.from[0]?.collectionId==='solicitudes_soporte'));assert(calls.some(c=>c.path.endsWith('/paises')));
 const stats=Object.values(report.operations);assert(stats.some(s=>s.operation==='listCollection'&&s.calls));assert(stats.some(s=>s.operation==='queryEqual'&&s.calls));assert.equal(report.kv.failures,0);
 const count=calls.length;const edition=await h.op('read');assert.deepEqual(edition.results.map(row=>row.nombre),['Ana']);await h.op('prepare-current267');assert.equal(calls.length,count);assert(h.raw.has(missing));
});

test('primer listado antiguo sin fechas ni índice de cumpleaños se migra desde la fuente una vez, no deja Inicio bloqueado',async t=>{
 const h=setup(t,[{suscriptor_id:'A',nombre:'Ana'}]);w.setSourceToken196ForTest();let reads=0;
 t.mock.method(globalThis,'fetch',async(input)=>{assert(new URL(String(input)).pathname.endsWith('/suscriptores'));reads++;return Response.json({documents:[{updateTime:'2026-10-01T04:00:00Z',name:'projects/local/databases/(default)/documents/suscriptores/A',fields:{suscriptor_id:{stringValue:'A'},nombre:{stringValue:'Ana'},fecha_nacimiento:{stringValue:'1990-11-12'}}}]});});
 const p=await h.publish();assert.equal(p.results[0].fecha_nacimiento,'1990-11-12');assert.equal(reads,1);await h.publish();await h.op('read');assert.equal(reads,1);
});

test('arranque totalmente frío prepara catálogos, territorio, suscriptores y bandeja sin duplicar colecciones',{timeout:10000},async t=>{
 const h=setup(t,null);h.raw.clear();h.env.FIREBASE_PROJECT_ID='fixture-local';w.setSourceToken196ForTest();const collections=new Map();
 t.mock.method(globalThis,'fetch',async(input,options)=>{
  const u=new URL(String(input));assert.equal(u.hostname,'firestore.googleapis.com');
  if(u.pathname.endsWith(':runQuery'))return Response.json([]);
  const path=u.pathname.split('/documents/')[1];if(!path||path.includes('/'))return Response.json({error:{message:'missing'}},{status:404});
  collections.set(path,(collections.get(path)||0)+1);
  const rows=path==='suscriptores'?[{id:'A',suscriptor_id:'A',nombre:'Ana',fecha_nacimiento:'1990-11-12'}]:path==='categorias'?[{id:'CAT',categoria_id:'CAT',nombre:'Servicios',activo:true}]:[];
  return Response.json({documents:rows.map(row=>({updateTime:'2026-10-01T04:00:00Z',name:'projects/local/databases/(default)/documents/'+path+'/'+row.id,fields:Object.fromEntries(Object.entries(row).map(([k,v])=>[k,typeof v==='boolean'?{booleanValue:v}:{stringValue:v}]))}))});
 });
 assert.equal((await h.op('prepare-current267')).prepared,true);assert.equal(collections.get('suscriptores'),1);
 assert([...collections.values()].every(n=>n===1));const calls=[...collections.values()].reduce((a,b)=>a+b,0);
 const published=await h.op('read');assert(published.admin.fixed.catalogos.categorias.some(c=>c.nombre==='Servicios'));
 await h.op('prepare-current267');assert.equal([...collections.values()].reduce((a,b)=>a+b,0),calls);
});


test('fallo real del transporte de una fuente no publica lista vacía y un reintento prepara y confirma sin reconstruir al leer',async t=>{
 const h=setup(t,people);h.raw.delete('panel:query:v48:solicitudes_soporte:estado:PENDIENTE');w.setSourceToken196ForTest();let fail=true,calls=0;
 t.mock.method(globalThis,'fetch',async(input,options)=>{assert(new URL(String(input)).pathname.endsWith(':runQuery'));assert.equal(JSON.parse(options.body).structuredQuery.from[0].collectionId,'solicitudes_soporte');calls++;if(fail)throw Error('Fuente no disponible');return Response.json([]);});
 await assert.rejects(h.op('prepare-current267'));assert.equal((await h.op('read')).preparado,false);fail=false;await h.op('prepare-current267');assert.equal((await h.op('read')).results.length,4);assert.equal(calls,2);await h.op('read');assert.equal(calls,2);
});


test('ninguna preparación desde pantalla puede crear, publicar ni refrescar una edición, incluso con fuentes presentes',async t=>{
 const h=setup(t,people),count=h.calls.length;
 await assert.rejects(h.op('initial'));assert.equal(h.calls.length,count);assert.equal(h.sql.prepare('SELECT * FROM private_subscribers_daily195').all().length,0);
 const db=new Proxy({},{get(){throw Error('La pantalla no puede leer la fuente');}});
 await assert.rejects(w.prepareBirthdaysV91(h.env,db,{},new Request('https://test.invalid')),/directorio privado requiere recuperación/);assert.equal(h.calls.length,count);
 await h.op('prepare-current267');await assert.rejects(h.op('initial'));assert.equal((await h.op('read')).preparado,true);
 const n=h.calls.length;const read=await w.prepareBirthdaysV91(h.env,db,{},new Request('https://test.invalid'));assert.equal(read.preparado,true);assert.equal(h.calls.length,n);
 h.setClock(day+86400000+1000);
 const retry=w.prepareBirthdaysV91(h.env,db,{},new Request('https://test.invalid'));
 assert.equal((await retry).corte,read.corte);
 assert.equal(h.calls.length,n);
});

test('267: recuperación autorizada no reconstruye una autoridad privada íntegra ni usa rutas del corte',async t=>{
 const h=setup(t,people);const initial=await h.publish(),before=h.calls.length;
 for(const action of ['stage','commit','publish','recover','publish-cut232'])await assert.rejects(h.op(action),/mantenimiento autorizado/);
 assert.equal((await h.op('prepare-current267')).prepared,false);
 assert.deepEqual(await h.op('read'),initial);assert.equal(h.calls.length,before);
});

test('267: Inicio conserva autoridad vigente y permisos después de varios cortes sin preparación',async t=>{
 const h=setup(t,people);const initial=await h.publish();h.setClock(day+7*86400000+1000);h.raw.clear();
 t.mock.method(globalThis,'fetch',async()=>{throw Error('Fuente no disponible');});
 const n=h.calls.length;const r=await h.op('read');assert.deepEqual(r,initial);assert.equal(h.calls.length,n);
 const top={ok:true,rol:'SUPERADMIN_PRINCIPAL',ciudades:[],permisos:{}};
 const panel=await w.dailyDashboard195(h.env,top);assert.equal(panel.status,200);const j=await panel.json();assert.equal(j.entrada.pendiente_corte,false);assert.equal(j.entrada.corte,initial.corte);
 const local=await w.dailyDashboard195(h.env,{ok:true,rol:'ADMIN_LOCAL',ciudades:['DOL'],permisos:{moderacion:{EVENTO:true}}});
 if(!confirmedOnly){assert.equal(local.status,503);return;}
 assert.equal(local.status,200);
 const scoped=await local.json();
 assert.equal(scoped.entrada.corte,initial.corte);
 assert.equal(scoped.entrada.pendiente_corte,false);
 assert.deepEqual(scoped.entrada.inbox.support.results,[]);
 assert.deepEqual(scoped.entrada.inbox.adult,[]);
 assert.equal(scoped.resumen.suscriptores,'—');
 assert(!Object.hasOwn(scoped.entrada,'fixed'));
 assert(scoped.entrada.territory.ciudades.every(c=>String(c.ciudad_id||c.id)==='DOL'));
});
test('267: una autoridad dañada no entrega un respaldo obsoleto; recuperación explícita y acotada',async t=>{
 const h=setup(t,people),current=await h.publish();
 const bad=structuredClone(current);bad.admin.resumen.suscriptores=0;
 // Conservar un registro histórico válido anterior no autoriza presentarlo como actual.
 const prior={...current,corte:current.corte-86400000};
 h.sql.prepare('INSERT INTO private_subscribers_daily195(cutoff,value,published) VALUES(?,?,1)').run(prior.corte,JSON.stringify(prior));
 h.sql.prepare('UPDATE private_subscribers_daily195 SET value=? WHERE cutoff=?').run(JSON.stringify(bad),current.corte);
 const count=h.calls.length;assert.equal((await h.op('read')).preparado,false);assert.equal(h.calls.length,count);
 const top={ok:true,rol:'SUPERADMIN_PRINCIPAL',ciudades:[],permisos:{}};
 assert.equal((await w.dailyDashboard195(h.env,top)).status,503);
 h.setClock(day+86400000+1000);assert.equal((await h.op('prepare-current267')).prepared,true);
 assert.equal((await h.op('read')).results.length,4);
});
test('resumen de publicación confirmado se lee de la misma coordinación, sin volver a recorrer las ciudades',async t=>{
 const h=setup(t,people);await h.publish();
 const auth={ok:true,rol:'SUPERADMIN_PRINCIPAL',ciudades:[],permisos:{}};
 const absent=await (await w.dailyDashboard195(h.env,auth)).json();
 assert.deepEqual([absent.resumen.eventos_vip,absent.resumen.eventos_free,absent.resumen.actividades,absent.resumen.publicidad],confirmedOnly?Array(4).fill(undefined):[0,0,0,0]);
 assert.equal(absent.entrada.publicaciones_origen,confirmedOnly?'incompleto':'copia_diaria');assert.equal(absent.entrada.publicaciones_corte,null);
 const summary={cutoff:day,cities:{DOL:{revision:2,eventos_vip:['V1'],eventos_free:['F1'],actividades:['A1'],publicidad:['P1']},OTRA:{revision:3,eventos_vip:['V1','V2'],eventos_free:['F1'],actividades:['A1'],publicidad:['P1','P2']}}};
 h.sql.prepare('INSERT INTO city_book_gh_summary219 VALUES(1,?,?,?)').run(JSON.stringify(summary),JSON.stringify({cutoff:day,revisions:{DOL:2,OTRA:3}}),JSON.stringify({cutoff:day,counts:{eventos_vip:2,eventos_free:1,actividades:1,publicidad:2}}));
 const n=h.calls.length;h.env.__gldRequestReport119={operations:{}};
 const r=await w.dailyDashboard195(h.env,auth),j=await r.json();
 assert.equal(r.status,200);assert.deepEqual([j.resumen.eventos_vip,j.resumen.eventos_free,j.resumen.actividades,j.resumen.publicidad],[2,1,1,2]);assert.equal(j.entrada.publicaciones_corte,day);assert.equal(h.calls.length,n);
 assert.deepEqual(h.env.__gldRequestReport119.admin_store126,{calls:1,rows_read:6+3,rows_written:0});
});

test('GH 221: transición de copia 219, resumen ausente/corrupto/atrasado/futuro y recuperación sin nuevas lecturas de fuentes',async t=>{
 const h=setup(t,people);const original=await h.publish();
 const keys=['eventos_vip','eventos_free','actividades','publicidad'];
 const legacy={eventos_vip:7,eventos_free:3,actividades:0,publicidad:11};
 const legacyPacket={...original,admin:{...original.admin,resumen:{...original.admin.resumen,...legacy}}};
 const save=h.sql.prepare('UPDATE private_subscribers_daily195 SET value=? WHERE cutoff=?');
 save.run(JSON.stringify(legacyPacket),original.corte);
 const auth={ok:true,rol:'SUPERADMIN_PRINCIPAL',ciudades:[],permisos:{}};
 const next=day+86400000;
 let n=h.calls.length;
 const panel=async()=>{
  h.env.__gldRequestReport119={operations:{}};
  const r=await w.dailyDashboard195(h.env,auth),j=await r.json();
  assert.equal(r.status,200);assert.equal(h.calls.length,n);
  assert.equal(h.env.__gldRequestReport119.admin_store126.calls,1);
  assert.equal(h.env.__gldRequestReport119.admin_store126.rows_written,0);
  return j;
 };
 const counts=j=>Object.fromEntries(keys.map(k=>[k,j.resumen[k]]));
 const checkCopy=(j,packet)=>{
  if(confirmedOnly){
   assert.deepEqual(Object.keys(j.resumen).sort(),['anunciantes','ciudades','suscriptores']);
   assert.equal(j.entrada.publicaciones_origen,'incompleto');
   assert.equal(j.entrada.publicaciones_corte,null);
   return;
  }
  assert.deepEqual(j.resumen,packet.admin.resumen);
  assert.equal(j.entrada.publicaciones_origen,'copia_diaria');
  assert.equal(j.entrada.publicaciones_corte,null);
  assert.equal(j.entrada.publicaciones_corte_copia,packet.corte);
  assert.equal(j.entrada.publicaciones_preparado_en,packet.preparado_en);
 };
 checkCopy(await panel(),legacyPacket);
 const store=h.sql.prepare('INSERT INTO city_book_gh_summary219(slot,value,metadata,counts) VALUES(1,?,?,?) ON CONFLICT(slot) DO UPDATE SET value=excluded.value,metadata=excluded.metadata,counts=excluded.counts');
 const confirmed={eventos_vip:8,eventos_free:0,actividades:4,publicidad:2};
 const put=(cutoff,counts)=>store.run('{}',JSON.stringify({cutoff,revisions:{}}),typeof counts==='string'?counts:JSON.stringify({cutoff,counts}));
 for(const bad of ['{',{}, {...confirmed,publicidad:-1},{...confirmed,publicidad:'2'},{...confirmed,publicidad:1.5}]){
  put(day,bad);checkCopy(await panel(),legacyPacket);
 }
 put(day-86400000,confirmed);
 if(confirmedOnly){const j=await panel();assert.deepEqual(counts(j),confirmed);assert.equal(j.entrada.publicaciones_corte,day-86400000);}
 else checkCopy(await panel(),legacyPacket);
 put(day+1,confirmed);checkCopy(await panel(),legacyPacket);
 h.sql.exec('CREATE TABLE IF NOT EXISTS city_book_state (slot INTEGER PRIMARY KEY,cutoff INTEGER NOT NULL)');h.sql.prepare('INSERT INTO city_book_state(slot,cutoff) VALUES(1,?)').run(day+1);
 const intraday=await panel();assert.deepEqual(counts(intraday),confirmed);assert.equal(intraday.entrada.publicaciones_corte,day+1);
 put(next,confirmed);checkCopy(await panel(),legacyPacket);
 put(day,confirmed);
 checkCopy(await panel(),legacyPacket); // El resumen anterior no acredita la edición activa.
 h.sql.prepare('UPDATE city_book_state SET cutoff=?').run(day);
 let j=await panel();assert.deepEqual(counts(j),confirmed);assert.equal(j.entrada.publicaciones_corte,day);assert.equal(j.entrada.publicaciones_origen,'publicacion_confirmada');
 h.setClock(next+1000);j=await panel();assert.equal(j.entrada.pendiente_corte,false);assert.deepEqual(counts(j),confirmed);
 put(day,'{');j=await panel();checkCopy(j,legacyPacket);assert.equal(j.entrada.pendiente_corte,false);
 await h.op('prepare-current267');const fresh=await h.op('read');assert.equal(fresh.corte,original.corte);n=h.calls.length;
 put(day,confirmed);j=await panel();
 if(confirmedOnly){assert.deepEqual(counts(j),confirmed);assert.equal(j.entrada.publicaciones_corte,day);}
 else checkCopy(j,fresh);
 assert.equal(j.entrada.pendiente_corte,false);
 put(next,confirmed);checkCopy(await panel(),fresh);
 h.sql.prepare('UPDATE city_book_state SET cutoff=?').run(next);
 j=await panel();assert.deepEqual(counts(j),confirmed);assert.equal(j.entrada.publicaciones_corte,next);assert.equal(j.entrada.publicaciones_origen,'publicacion_confirmada');
 h.restart();assert.deepEqual(counts(await panel()),confirmed);
});

test('267: indicadores públicos inválidos no condicionan la vigencia de los tres indicadores privados',async t=>{
 const h=setup(t,people),current=await h.publish(),auth={ok:true,rol:'SUPERADMIN_PRINCIPAL',ciudades:[],permisos:{}};
 const update=h.sql.prepare('UPDATE private_subscribers_daily195 SET value=? WHERE cutoff=?');
 const expected={suscriptores:4,anunciantes:0,ciudades:0};
 for(const key of ['eventos_vip','eventos_free','actividades','publicidad'])for(const bad of [undefined,null,-1,1.5,'0']){
  const row=structuredClone(current);row.admin.resumen[key]=bad;update.run(JSON.stringify(row),current.corte);
  const n=h.calls.length,panel=await w.dailyDashboard195(h.env,auth);assert.equal(panel.status,200);assert.deepEqual((await panel.json()).resumen,expected);assert.equal(h.calls.length,n);
 }
});
test('GH 279: presentación evita fechar el resumen privado y conserva cero y advertencia sin consultas',async()=>{
 const html=await readFile(new URL('../../plataforma/administracion.html',import.meta.url),'utf8');
 const code=html.slice(html.indexOf('function ghMostrarVigenciaInicio195('),html.indexOf('async function abrirApp('));
 const nodes=new Map(),document={getElementById(id){if(!nodes.has(id))nodes.set(id,{textContent:'',toggleAttribute(name,value){this[name]=value}});return nodes.get(id)}};
 const c=vm.createContext({document,Date,Number,Object,Boolean,fetch(){throw Error('No debe consultar')}});
 vm.runInContext(code,c);
 c.ghMostrarVigenciaInicio195({corte:day,preparado_en:'2026-11-12T14:00:00Z',publicaciones_origen:'copia_diaria',publicaciones_preparado_en:'2026-11-12T14:00:00Z'},true);
 assert.equal(nodes.get('ghVigenciaSistema')['data-atrasada'],true);assert.match(nodes.get('ghVigenciaSistema').textContent,/Publicación sin verificar/);
 c.ghMostrarIndicadoresInicio195({eventos_vip:0,eventos_free:2,actividades:null});
 assert.equal(nodes.get('stEvtPub').textContent,0);assert.equal(nodes.get('stEvtFreePub').textContent,2);assert.equal(nodes.get('stActPub').textContent,'—');
 c.ghMostrarVigenciaInicio195({corte:day,preparado_en:'2026-11-12T14:00:00Z',publicaciones_origen:'publicacion_confirmada',publicaciones_corte:Date.now()},true);
 assert.equal(nodes.get('ghVigenciaSistema')['data-atrasada'],false);
});

test('267: fila histórica confirmada se mantiene vigente sin cortes ni reconstrucción',async t=>{
 const h=setup(t,people),first=await h.publish();
 // La instalación puede heredar la fila fechada al último corte anterior.
 const legacy={...first,corte:day};
 h.sql.prepare('UPDATE private_subscribers_daily195 SET cutoff=?,value=? WHERE cutoff=?').run(day,JSON.stringify(legacy),first.corte);
 const before=h.calls.length;h.setClock(day+30*86400000);h.restart();
 assert.deepEqual(await h.op('read'),legacy);
 assert.equal((await h.op('prepare-current267')).prepared,true);assert.equal(h.calls.length,before+3);
 assert.deepEqual(await h.op('read'),legacy);
 assert.equal((await h.op('prepare-current267')).prepared,false);
});


test('PR140: registro, correo y recuperación comparten el circuito vigente, conservando identidad y revocación',async t=>{
 const calls=[],rows=new Map(),packets=new Map();
 const identityRows=new Map();
 const db={queryEqual:async(c,f,v)=>{assert.equal(c,'suscriptores');assert.equal(f,'mail');calls.push(['query']);return [...rows.values()].filter(r=>r.mail===v);},commitPatches:async entries=>{for(const e of entries){const target=e.collection==='suscriptores'?rows:identityRows;if(e.options?.mustNotExist)assert(!target.has(e.id));}return entries.map(e=>{const target=e.collection==='suscriptores'?rows:identityRows;const row={...target.get(e.id),...e.patch,id:e.id};target.set(e.id,row);return row;});},patch:async(c,id,patch,options)=>{assert.equal(c,'suscriptores');if(options?.mustExist)assert(rows.has(id));const saved={...rows.get(id),...patch};rows.set(id,saved);calls.push(['patch',id]);return saved;}};
 const cache={subscriberDirectory267:async(id,row)=>packets.set('subscriber/'+id,row),get:async k=>packets.get(k),put:async(k,v)=>packets.set(k,v)};
 const env={SUSCRIPTORES_RECOVERY_URL:'https://mail.example.invalid/',SERVER_SECRET:'fixture',GLD_PUBLIC_CACHE:{idFromName:n=>n,get:n=>({fetch:async req=>{const command=await req.json();assert.equal(command.action,'revoke');assert.equal(n,'private-access-v201:'+command.sid);calls.push(['revoke',command.sid]);return Response.json({value:{}});}})}};
 let answer={success:true};
 t.mock.method(globalThis,'fetch',async(url,options)=>{assert.equal(url,env.SUSCRIPTORES_RECOVERY_URL);const payload=JSON.parse(options.body);assert.equal(payload.serverSecret,'fixture');calls.push(['mail',payload]);return Response.json(answer);});
 const send=async(action,extra={},query=false)=>{const url=new URL('https://test.invalid/suscriptores');if(query)url.searchParams.set('action',action);const request=new Request(url,{method:'POST',body:JSON.stringify({...(query?{}:{action}),mail:'ANA@example.invalid',...extra})});return (await w.routePanelV8({path:'/suscriptores',request,url,env,db,cache})).json();};
 const created=await send('crear',{nombre:'Ana',clave:'anterior123'});assert.equal(created.success,true);const sid=created.suscriptor.suscriptor_id;assert.equal(rows.get(sid).email_verificado,false);assert.equal(rows.size,1);
 calls.length=0;assert.equal((await send('solicitar_verificacion',{},true)).success,true);assert.deepEqual(calls.map(x=>x[0]),['mail']);assert.equal(calls[0][1].action,'solicitar_verificacion');
 answer={success:false};calls.length=0;assert.equal((await send('confirmar_verificacion',{codigo:'123456'})).success,false);assert.deepEqual(calls.map(x=>x[0]),['mail']);assert.equal(rows.get(sid).email_verificado,false);
 answer={success:true};await send('confirmar_verificacion',{codigo:'123456'});assert.equal(rows.get(sid).email_verificado,true);
 calls.length=0;await send('solicitar_recuperacion');assert.deepEqual(calls.map(x=>x[0]),['mail']);
 await send('restablecer_clave',{codigo:'123456',clave_nueva:'nueva123'});assert.equal(rows.get(sid).clave,'nueva123');assert(calls.some(x=>x[0]==='revoke'&&x[1]===sid));assert.equal(rows.size,1);
 calls.length=0;await assert.rejects(send('confirmar_verificacion',{codigo:'1'}),/6 números/);assert.equal(calls.length,0);
 await assert.rejects(w.subscriberMailBridgeV2({env:{},db,cache,body:{action:'solicitar_verificacion',mail:'ana@example.invalid'}}),e=>e.status===503);assert.equal(calls.length,0);
 assert(!source.includes('recoveryBridgeV2'));
});

test('correo Cloudflare: límites, separación de códigos, vencimiento y consumo único',()=>{
 const transition=w.subscriberMailTransition240, at=1700000000000;
 const reserve=transition(null,{action:'reserve',digest:'correct'},at);
 assert.equal(reserve.success,true);
 assert.equal(transition(reserve.next,{action:'reserve',digest:'new'},at+1000).success,false);
 const wrong=transition(reserve.next,{action:'consume',digest:'wrong'},at+2000);
 assert.equal(wrong.success,false);assert.equal(wrong.next.attempts,1);
 let state=wrong.next;
 for(let i=0;i<4;i++)state=transition(state,{action:'consume',digest:'wrong'},at+3000).next;
 assert.equal(transition(state,{action:'consume',digest:'correct'},at+4000).success,false);
 assert.equal(transition(reserve.next,{action:'consume',digest:'correct'},at+900000).success,false);
 const used=transition(reserve.next,{action:'consume',digest:'correct'},at+5000);
 assert.equal(used.success,true);assert.equal(used.next.digest,'');
 assert.equal(transition(used.next,{action:'consume',digest:'correct'},at+6000).success,false);
 assert.equal(transition(reserve.next,{action:'cancel',digest:'correct'},at+100).next.digest,'');
 let repeat=reserve.next;
 for(let i=1;i<5;i++)repeat=transition(repeat,{action:'reserve',digest:'new'},at+60000*i).next;
 assert.equal(transition(repeat,{action:'reserve',digest:'new'},at+60000*5).success,false);
 assert.equal(transition(repeat,{action:'reserve',digest:'new'},at+86400000).success,true);
});

test('federación: proveedor autenticado, proyecto, vigencia y sujeto explícito; no inferir identidad del correo',()=>{
 const now=1700000000,project='fixture-project';
 for(const provider of ['google.com','microsoft.com','apple.com']){
  const claims={aud:project,iss:'https://securetoken.google.com/'+project,sub:'firebase-uid',exp:now+3000,iat:now-10,auth_time:now-15,email:'user@example.invalid',email_verified:true,firebase:{sign_in_provider:provider,identities:{[provider]:['subject'],'google.com':provider==='google.com'?['subject']:['other']}}};
  const account={localId:'firebase-uid',email:'user@example.invalid',emailVerified:true,validSince:String(now-100),providerUserInfo:[{providerId:provider,rawId:'subject',email:'user@example.invalid'}]};
  const valid=w.federatedClaims240(claims,account,project,provider,now);
  assert.equal(valid.subject,'subject');assert.equal(valid.provider,provider);assert.equal(valid.verifiedEmail,true);
  assert.equal(w.federatedClaims240(claims,{...account,emailVerified:false},project,provider,now).verifiedEmail,false);
  assert.throws(()=>w.federatedClaims240({...claims,aud:'other-project'},account,project,provider,now),/inválida/);
  assert.throws(()=>w.federatedClaims240({...claims,auth_time:now-301},account,project,provider,now),/inválida/);
  assert.throws(()=>w.federatedClaims240({...claims,exp:now},account,project,provider,now),/inválida/);
  assert.throws(()=>w.federatedClaims240(claims,{...account,disabled:true},project,provider,now),/inválida/);
  assert.throws(()=>w.federatedClaims240(claims,{...account,validSince:String(now)},project,provider,now),/inválida/);
  assert.throws(()=>w.federatedClaims240(claims,{...account,providerUserInfo:[{providerId:provider,rawId:'different',email:account.email}]},project,provider,now),/inválida/);
  assert.throws(()=>w.federatedClaims240({...claims,firebase:{...claims.firebase,sign_in_provider:'password'}},account,project,provider,now),/inválida/);
 }
 assert.deepEqual(w.federatedProviders240({GLD_FEDERATED_PROVIDERS:'google.com,apple.com,unknown'}),['google.com','apple.com']);
 assert.deepEqual(w.federatedProviders240({}),[]);
 assert.equal(w.canonicalSubscriberMail240('A.B+test@googlemail.com'),'ab@gmail.com');
 assert.equal(w.canonicalSubscriberMail240('A.B+test@example.com'),'a.b+test@example.com');
});

test('registro federado y convencional comparten reserva atómica de correo y sujeto; nunca vinculan por coincidencia de mail',async()=>{
 const records=new Map();
 const db={get:async(c,id)=>id==='mail-index-ready-v240'?{ready:true}:records.get(c+'/'+id)||null,queryEqual:async(c,f,v)=>[...records.values()].filter(r=>r.collection===c&&r[f]===v),commitPatches:async entries=>{
  if(entries.some(e=>e.options?.mustNotExist&&records.has(e.collection+'/'+e.id)))throw Error('conflict');
  return entries.map(e=>{const row={...e.patch,id:e.id,collection:e.collection};records.set(e.collection+'/'+e.id,row);return row;});
 }};
 const cache={get:async()=>null};
 const create=(mail,identity=null)=>w.createSubscriberV3({db,cache,body:{nombre:'Ana',mail,clave:'fixture-password'},identity});
 const first={provider:'google.com',subject:'google-subject',mail:'a.b+test@gmail.com',verifiedEmail:true,name:'Ana',key:await w.subscriberIdentityKey240('provider',['google.com','google-subject'])};
 const one=await create(first.mail,first);
 assert.equal(one.suscriptor.email_verificado,true);
 assert.equal(records.size,3);
 await assert.rejects(create('ab@gmail.com'),/conflict|Ya existe/);
 await assert.rejects(create('different@example.invalid',{...first,mail:'different@example.invalid'}),/conflict/);
 assert.equal(records.size,3);
 const other={...first,provider:'apple.com',subject:'apple-subject',key:await w.subscriberIdentityKey240('provider',['apple.com','apple-subject'])};
 await assert.rejects(create(first.mail,other),/Ya existe|conflict/);
 await assert.rejects(create('unverified@example.invalid',{...other,mail:'unverified@example.invalid',verifiedEmail:false}),/correo verificado/);
 const normal=await create('normal@example.invalid');assert.equal(normal.suscriptor.email_verificado,false);
 const key=await w.subscriberIdentityKey240('provider',['microsoft.com','google-subject']);assert.notEqual(key,first.key);
});

test('preparación única de correos históricos: reserva alias sin fusionar ni repetir escaneo',async()=>{
 const records=new Map([['suscriptores/SUS-1',{id:'SUS-1',suscriptor_id:'SUS-1',mail:'A.B+legacy@gmail.com'}]]);
 let scans=0,commits=0;
 const get=async(c,id)=>records.get(c+'/'+id)||null;
 const db={get,listCollection:async c=>{scans++;return [...records].filter(([key])=>key.startsWith(c+'/')).map(([,row])=>row);},getVersioned:async(c,id)=>({doc:await get(c,id),updateTime:'fixture'}),
  commitPatches:async entries=>{commits++;for(const e of entries)if(e.options?.mustNotExist)assert(!records.has(e.collection+'/'+e.id));return entries.map(e=>{const key=e.collection+'/'+e.id,row={...records.get(key),...e.patch,id:e.id};records.set(key,row);return row;});},
  patch:async(c,id,patch,options)=>{assert(options.mustNotExist);assert(!records.has(c+'/'+id));const row={...patch,id};records.set(c+'/'+id,row);return row;}};
 const out=await w.prepareSubscriberIdentityIndex240(db);
 assert.equal(out.preparado,true);assert.equal(scans,1);assert.equal(commits,1);
 const guard=await w.subscriberIdentityKey240('mail',['ab@gmail.com']);
 assert.equal((await get('suscriptor_identidades',guard)).suscriptor_id,'SUS-1');
 assert.equal((await get('suscriptores','SUS-1')).mail_canonico,'ab@gmail.com');
 assert.equal((await w.prepareSubscriberIdentityIndex240(db)).ya_preparado,true);assert.equal(scans,1);
 records.delete('suscriptor_identidades/mail-index-ready-v240');
 records.set('suscriptores/SUS-2',{id:'SUS-2',mail:'ab@gmail.com',suscriptor_id:'SUS-2'});
 await assert.rejects(w.prepareSubscriberIdentityIndex240(db),/mismo correo canónico/);
 assert.equal(commits,1);assert.equal(await get('suscriptor_identidades','mail-index-ready-v240'),null);
});

test('federación completa: un Firebase UID compartido no vincula proveedores; enlace con contraseña y sesión local real',async t=>{
 const project='fixture-project',now=Math.floor(Date.now()/1000),local={id:'SUS-LOCAL',suscriptor_id:'SUS-LOCAL',mail:'ana@example.invalid',nombre:'Ana',clave:'fixture-local',activo:true};
 const rows=new Map([['suscriptores/SUS-LOCAL',local]]);
 const db={get:async(c,id)=>rows.get(c+'/'+id)||null,getVersioned:async(c,id)=>({doc:rows.get(c+'/'+id)||null,updateTime:'fixture-version'}),
  loginAccount:async(mail,pass)=>mail===local.mail&&pass===local.clave?local:null,
  queryEqual:async(c,f,v)=>c==='suscriptor_anunciante'&&v==='SUS-LOCAL'?[{anunciante_id:'A1',anunciante_nombre:'Comercio',rol:'MANAGER',permisos:'PROMOS',permisos_definidos:true,activo:true}]:[],
  commitPatches:async entries=>{if(entries.some(e=>e.options?.mustNotExist&&rows.has(e.collection+'/'+e.id)))throw Error('conflict');return entries.map(e=>{const key=e.collection+'/'+e.id,row={...rows.get(key),...e.patch,id:e.id};rows.set(key,row);return row;});}};
 const env={FIREBASE_PROJECT_ID:project,GLD_FEDERATED_PROVIDERS:'google.com,microsoft.com,apple.com',SERVER_SECRET:'fixture-not-production',
  GLD_PUBLIC_CACHE:{idFromName:n=>n,get:n=>({fetch:async()=>Response.json({value:{state:{version:3,deleted:false}}})})}};
 let lookupCalls=0,providerMail=local.mail,providerVerified=true;
 const tokenFor=provider=>Buffer.from(JSON.stringify({alg:'RS256'})).toString('base64url')+'.'+Buffer.from(JSON.stringify({aud:project,iss:'https://securetoken.google.com/'+project,sub:'firebase-same-uid',exp:now+3600,iat:now-1,auth_time:now-2,email:providerMail,email_verified:providerVerified,firebase:{sign_in_provider:provider,identities:{'google.com':['google-id'],'microsoft.com':['ms-id'],'apple.com':['apple-id']}}})).toString('base64url')+'.fixture';
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  if(String(url).endsWith('/__/firebase/init.json'))return Response.json({apiKey:'fixture-key',projectId:project,authDomain:project+'.firebaseapp.com'});
  assert(String(url).startsWith('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='));
  lookupCalls++;
  const body=JSON.parse(options.body);
  const claims=JSON.parse(Buffer.from(body.idToken.split('.')[1],'base64url').toString());
  return Response.json({users:[{localId:claims.sub,email:providerMail,emailVerified:providerVerified,validSince:String(now-100),providerUserInfo:[{providerId:'google.com',rawId:'google-id',email:providerMail},{providerId:'microsoft.com',rawId:'ms-id',email:providerMail},{providerId:'apple.com',rawId:'apple-id',email:providerMail}]}]});
 });
 const send=async(action,provider,extra={})=>{const url=new URL('https://test.invalid/suscriptores'),request=new Request(url,{method:'POST',body:JSON.stringify({action,proveedor:provider,id_token:tokenFor(provider),...extra})});return (await w.routePanelV8({path:'/suscriptores',request,url,env,db,cache:{}})).json();};
 const unknown=await send('federado_login','google.com');assert.equal(unknown.requiere_cuenta,true);assert(!unknown.token);assert.equal(rows.size,1);
 const incorrect=await send('federado_vincular','google.com',{mail:local.mail,clave:'wrong'});assert.equal(incorrect.success,false);assert.equal(rows.size,1);
 const conventional=await send('login','google.com',{mail:local.mail,clave:local.clave});assert.equal(conventional.success,true);
 providerMail='different@example.invalid';
 const different=await send('federado_vincular','google.com',{mail:local.mail,clave:local.clave});assert.equal(different.requiere_verificacion,true);assert.equal(different.mail,local.mail);assert(!different.token);assert.equal(rows.size,1);
 providerMail=local.mail;providerVerified=false;
 const unverified=await send('federado_vincular','google.com',{mail:local.mail,clave:local.clave});assert.equal(unverified.requiere_verificacion,true);assert(!unverified.token);assert.equal(rows.size,1);
 providerVerified=true;
 rows.set('suscriptores/SUS-LOCAL',{...local,activo:false});
 assert.equal((await send('federado_vincular','google.com',{mail:local.mail,clave:local.clave})).success,false);assert.equal(rows.size,1);
 rows.set('suscriptores/SUS-LOCAL',local);
 const linked=await send('federado_vincular','google.com',{mail:local.mail,clave:local.clave});assert.equal(linked.success,true);
 assert.equal(rows.get('suscriptores/SUS-LOCAL').email_verificado,true);
 assert.ok(rows.get('suscriptores/SUS-LOCAL').email_verificado_fecha);
 assert.equal(rows.get('suscriptores/SUS-LOCAL').clave,local.clave);
 const claims=JSON.parse(Buffer.from(linked.token.split('.')[0],'base64url').toString());
 assert.equal(claims.sid,'SUS-LOCAL');assert.equal(claims.sv,3);assert.equal(claims.auth[0].anunciante_id,'A1');
 assert.equal(rows.size,3);assert.equal((await send('federado_login','google.com')).success,true);
 for(const provider of ['microsoft.com','apple.com']){
  const notLinked=await send('federado_login',provider);assert.equal(notLinked.requiere_cuenta,true);assert(!notLinked.token);
 }
 assert.equal(rows.size,3);
 rows.set('suscriptores/SUS-LOCAL',{...local,activo:false});
 assert.equal((await send('federado_login','google.com')).success,false);
 assert(lookupCalls>=6);
});

test('ensayo de correo nativo por cuenta: cuatro operaciones reales del puente con puertos simulados; Apps Script permanece para las otras',async t=>{
 const trial='trial@example.invalid',other='other@example.invalid';
 const rows=new Map([['SUS-T',{suscriptor_id:'SUS-T',mail:trial,activo:true,email_verificado:false,clave:'anterior123',nombre:'Prueba'}],['SUS-O',{suscriptor_id:'SUS-O',mail:other,activo:true,email_verificado:false,clave:'otro123',nombre:'Otro'}]]);
 const actorStates=new Map(),packets=new Map(),sent=[],revoked=[],legacy=[];
 const env={SERVER_SECRET:'fixture',GLD_SUBSCRIBER_MAIL_TRIAL:trial,SUSCRIPTORES_RECOVERY_URL:'https://legacy.example.invalid',SUBSCRIBER_EMAIL_FROM:'cuentas@example.invalid',
  SUBSCRIBER_EMAIL:{send:async message=>{sent.push(message);return{messageId:'fixture'};}},
  GLD_PUBLIC_CACHE:{idFromName:n=>n,get:n=>({fetch:async req=>{const body=await req.json();if(n.startsWith('private-mail240:')){const out=w.subscriberMailTransition240(actorStates.get(n)||null,body,Date.now());if(out.write)actorStates.set(n,out.next);return Response.json({success:out.success,message:out.message});}assert.equal(body.action,'revoke');revoked.push(body.sid);return Response.json({value:{}});}})}};
 const db={queryEqual:async(c,f,v)=>{assert.equal(c,'suscriptores');assert.equal(f,'mail');return [...rows.values()].filter(r=>r.mail===v);},patch:async(c,id,patch,options)=>{assert.equal(c,'suscriptores');assert(options.mustExist);const saved={...rows.get(id),...patch};rows.set(id,saved);return saved;}};
 const cache={subscriberDirectory267:async(id,row)=>packets.set('subscriber/'+id,row),get:async k=>packets.get(k),put:async(k,v)=>packets.set(k,v)};
 t.mock.method(globalThis,'fetch',async(url,options)=>{assert.equal(url,env.SUSCRIPTORES_RECOVERY_URL);legacy.push(JSON.parse(options.body));return Response.json({success:true});});
 const call=(action,mail,extra={})=>w.subscriberMailBridgeV2({env,db,cache,body:{action,mail,...extra}});
 const code=()=>sent.at(-1).text.match(/\b\d{6}\b/)[0];
 assert.equal(w.subscriberMailNativeEnabled240({},trial),false);
 assert.equal(w.subscriberMailNativeEnabled240(env,trial.toUpperCase()),true);
 assert.equal(w.subscriberMailNativeEnabled240(env,other),false);
 assert.equal(w.subscriberMailNativeEnabled240({GLD_SUBSCRIBER_MAIL_NATIVE:'1'},other),true);
 assert.equal((await call('solicitar_verificacion',trial)).success,true);
 assert.equal(sent[0].to,trial);const verifyCode=code();
 assert.equal((await call('confirmar_verificacion',trial,{codigo:verifyCode})).success,true);
 assert.equal(rows.get('SUS-T').email_verificado,true);
 assert.equal((await call('confirmar_verificacion',trial,{codigo:verifyCode})).success,false);
 assert.equal((await call('solicitar_recuperacion',trial)).success,true);
 const recoveryCode=code();
 assert.equal((await call('restablecer_clave',trial,{codigo:recoveryCode,clave_nueva:'nueva123'})).success,true);
 assert.equal(rows.get('SUS-T').clave,'nueva123');assert.deepEqual(revoked,['SUS-T']);
 assert.equal((await call('solicitar_verificacion',other)).success,true);
 assert.equal(legacy.length,1);assert.equal(legacy[0].mail,other);assert.equal(sent.length,2);
});

test('acceso suscriptores: pasos exclusivos, iconos locales y proveedores realmente habilitados',async()=>{
 const html=await readFile(new URL('../../plataforma/suscriptores.html',import.meta.url),'utf8');
 for(const id of ['register-panel','login-panel','federated-choice','verification-panel'])assert.match(html,new RegExp('id="'+id+'" class="card hidden"'));
 assert.match(html,/id="federated-providers" hidden/);
 for(const id of ['google','microsoft','apple'])assert.match(html,new RegExp('id="federated-'+id+'"[^>]* hidden><svg'));
 const code=html.slice(html.indexOf('function showAuthStep240('),html.indexOf('function fillCities('))+'\n'+html.slice(html.indexOf('let federatedPending240='),html.indexOf('function clearFederated240('));
 const config={apiKey:'fixture',authDomain:'example.invalid',projectId:'fixture'};
 const cases=[{reply:{success:true,providers:['google.com','unknown'],config},visible:['google']},{reply:{success:true,providers:['microsoft.com','apple.com'],config},visible:['microsoft','apple']},{reply:{success:true,providers:[],config:null},visible:[]},{reply:{success:true,providers:['google.com'],config:{}},visible:[]},{reply:{success:false,providers:['google.com'],config},visible:[]},{reply:{ok:false},visible:[]},{reply:new Error('offline'),visible:[]}];
 for(const {reply,visible} of cases){
  const nodes=new Map();let reads=0;
  const el=id=>{if(!nodes.has(id)){const hidden=new Set();nodes.set(id,{hidden:false,disabled:false,classList:{toggle(k,on){on?hidden.add(k):hidden.delete(k)},contains:k=>hidden.has(k)}})}return nodes.get(id)};
  const ctx=vm.createContext({el,URL,SUSCRIPTORES_URL:'https://example.invalid/suscriptores',fetch:async(u,o)=>{reads++;assert.equal(new URL(u).searchParams.get('action'),'federado_config');assert.equal(o.cache,'no-store');if(reply instanceof Error)throw reply;return {ok:reply.ok!==false,json:async()=>reply};}});
  vm.runInContext(code,ctx);
  const ids={methods:'auth-methods',choice:'federated-choice',login:'login-panel',register:'register-panel',verify:'verification-panel'};
  for(const [name,id] of Object.entries(ids)){
   vm.runInContext('showAuthStep240('+JSON.stringify(name)+')',ctx);
   for(const other of Object.values(ids))assert.equal(el(other).classList.contains('hidden'),other!==id);
   assert.equal(el('auth-back').classList.contains('hidden'),name==='methods');
  }
  assert.equal(reads,0);
  await Promise.all([vm.runInContext('loadFederatedSettings240()',ctx),vm.runInContext('loadFederatedSettings240()',ctx)]);
  assert.equal(reads,1);
  for(const id of ['google','microsoft','apple'])assert.equal(el('federated-'+id).hidden,!visible.includes(id));
  assert.equal(el('federated-providers').hidden,!visible.length);
 }
 assert.match(html,/async function firebaseFederatedProof240\(provider\)\{\s*const settings=await loadFederatedSettings240\(\)/);
 assert.match(html,/action:'federado_vincular',mail,clave,proveedor:federatedPending240.proveedor,id_token:federatedPending240.id_token/);
 assert.match(html,/delete payload.clave;payload.proveedor=federated.proveedor;payload.id_token=federated.id_token/);
 assert.match(html,/el\('reg-clave'\).disabled=true;el\('reg-clave-wrap'\).hidden=true/);
 assert.doesNotMatch(html,/Contraseña alternativa \(opcional\)/);
 assert.match(html,/el\('reg-mail'\).readOnly=true/);
});

test('267: Inicio refleja la bandeja vigente sin esperar al corte y sin abrirla a moderadores',async t=>{
 const h=setup(t,people);await h.publish();
 const principal={ok:true,rol:'SUPERADMIN_PRINCIPAL',ciudades:[],permisos:{}};
 const ticket={id:'REC',tipo:'RECUPERACION',estado:'PENDIENTE',detalle:'PRIVADO'};
 const store=h.sql.prepare('INSERT OR REPLACE INTO gh_roles192_rows(collection,id,value) VALUES(?,?,?)');
 store.run('solicitudes_soporte',ticket.id,JSON.stringify(ticket));
 await h.syncSupport();
 const view=async auth=>(await (await w.dailyDashboard195(h.env,auth)).json()).entrada.inbox.support;
 assert.equal((await view(principal)).cantidades.recuperacion,1);
 const local=await view({ok:true,rol:'ADMIN_LOCAL',ciudades:['DOL'],permisos:{moderacion:{EVENTO:true}}});
 assert.deepEqual(local.results,[]);
 store.run('solicitudes_soporte',ticket.id,JSON.stringify({...ticket,estado:'CERRADA'}));
 await h.syncSupport();
 assert.deepEqual((await view(principal)).results,[]);
});
test('267: revisión privada inmediata, ámbitos, reinicio, versión condicionada y resolución sin retroceso',async t=>{
 const h=setup(t,people);await h.publish();
 const row={id:'P',promo_id:'P',ciudad_id:'DOL',estado_moderacion:'PENDIENTE'};
 const send=(stamp,value)=>w.dailySubscribers195(h.env,'sync-inbox',day,{changes:[{c:'promos',id:'P',row:value,scope:['DOL'],stamp}]});
 const first='2026-11-12T05:00:00.000000000Z';
 await send(first,row);h.restart();
 const view=async()=>w.dailyInboxForAuth195(await h.op('read'),{ok:true,rol:'SUPERADMIN_PRINCIPAL'});
 assert.deepEqual((await view()).blocked,[{...row,tipo:'PROMO'}]);
 const outside={ok:true,rol:'ADMIN_LOCAL',ciudades:['BAL'],permisos:{acciones:['Promociones.aprobar']}};
 assert.deepEqual((await w.dailyInboxForAuth195(await h.op('read'),outside)).blocked,[]);
 const db=w.ghSource267({getVersioned(){assert.fail('lectura de origen');}},h.env,false,'',true);
 assert.deepEqual(await db.getVersioned('promos','P'),{doc:row,updateTime:first});
 await send('2026-11-12T05:01:00.000000000Z',{...row,estado_moderacion:'APROBADO'});
 await send(first,row);
 assert.deepEqual((await view()).blocked,[]);
 h.setClock(day+86400000+60000);await h.publish();
 assert.deepEqual((await view()).blocked,[]);
});

test('267: preparación excepcional de revisiones históricas, ausencia confirmada y cortes sin volver al origen',async t=>{
 const h=setup(t,people);await h.publish();h.env.FIREBASE_PROJECT_ID='fixture-local';w.setSourceToken196ForTest();
 const row={id:'P',promo_id:'P',ciudad_id:'DOL',estado_moderacion:'PENDIENTE'};
 const stamp='2026-11-12T05:00:00.000000000Z';
 const direct=w.ghSource267({getVersioned(){assert.fail('lectura ordinaria de origen');}},h.env,false,'',true);
 await assert.rejects(direct.getVersioned('promos','P'),/preparación inicial/);
 const calls=[];
 t.mock.method(globalThis,'fetch',async(input,options)=>{
  const u=new URL(String(input));assert.equal(u.hostname,'firestore.googleapis.com');assert(u.pathname.endsWith(':runQuery'));
  const q=JSON.parse(options.body).structuredQuery,c=q.from[0].collectionId,f=q.where.fieldFilter;
  calls.push([c,f.field.fieldPath,f.value]);
  assert.notEqual(c,'solicitudes_soporte');
  if(c!=='promos'||f.field.fieldPath!=='estado_moderacion'||f.value.stringValue!=='PENDIENTE')return Response.json([]);
  return Response.json([{document:{name:'projects/fixture-local/databases/(default)/documents/promos/P',updateTime:stamp,fields:Object.fromEntries(Object.entries(row).map(([k,v])=>[k,{stringValue:v}]))}}]);
 });
 const prepared=await h.op('prepare-reviews267');assert.equal(prepared.recovery267,'legacy-review267');assert(calls.length>0);
 const n=calls.length;assert.deepEqual(await h.op('prepare-reviews267'),{ready:true,prepared:false});assert.equal(calls.length,n);
 const db=w.ghSource267({getVersioned(){assert.fail('lectura ordinaria de origen');}},h.env,false,'',true);
 assert.deepEqual(await db.getVersioned('promos','P'),{doc:row,updateTime:stamp});
 assert.deepEqual(await db.getVersioned('promos','AUSENTE'),{doc:null,updateTime:null});
 assert.equal((await h.op('read')).admin.inbox.blocked.length,1);
 await w.dailySubscribers195(h.env,'sync-inbox',day,{changes:[{c:'promos',id:'P',row:{...row,estado_moderacion:'APROBADO'},stamp:'2026-11-12T05:01:00.000000000Z',scope:['DOL']}]});
 assert.equal((await h.op('read')).admin.inbox.blocked.length,0);
 h.restart();h.setClock(day+86400000+60000);await h.publish();assert.equal((await h.op('read')).admin.inbox.blocked.length,0);
 assert.equal(calls.length,n);
 assert.equal(h.sql.prepare("SELECT count(*) AS n FROM gh_reviews267 WHERE value<>''").get().n,0);
});

test('267: ámbito de publicidad V2 usa la segmentación confirmada sin consultar hijos históricos',async()=>{
 const auth={ok:true,rol:'ADMIN_LOCAL',ciudades:['DOL'],permisos:{moderacion:{PUBLICIDAD:true}}};
 const db={queryEqual(){assert.fail('lectura ordinaria de relaciones históricas');}};
 const row={id:'P',estado_moderacion:'PENDIENTE',relaciones_version:2,segmentacion:[{ciudad_id:'DOL'},{ciudad_id:'DOL'},{ciudad_id:'BAL',activo:false}]};
 assert.deepEqual(await w.reviewScope267('publicidades',row,db.queryEqual),['DOL']);
 assert.equal(await w.gldReviewScope189(auth,'PUBLICIDAD',row,'P',db),true);
 assert.equal(await w.gldReviewScope189(auth,'PUBLICIDAD',{...row,segmentacion:[{ciudad_id:'DOL'},{ciudad_id:'BAL'}]},'P',db),false);
 assert.equal(await w.gldReviewScope189(auth,'PUBLICIDAD',{...row,segmentacion:[]},'P',db),false);
 assert.equal(await w.gldReviewScope189(auth,'PUBLICIDAD',{...row,segmentacion:null},'P',db),false);
 assert.equal(await w.gldReviewScope189(auth,'PUBLICIDAD',{...row,contenido_adulto:true},'P',db),false);
 const legacy={...row,relaciones_version:1};
 assert.deepEqual(await w.reviewScope267('publicidades',legacy,async()=>[{ciudad_id:'BAL'}]),['BAL']);
 assert.deepEqual(await w.reviewScope267('anunciantes',{ciudad_id:'DOL'},async()=>[]),['DOL']);
 assert.equal(await w.reviewScope267('anunciantes',{ciudad_id:'DOL'},async()=>null),null);
 await assert.rejects(w.gldReviewScope189(auth,'PUBLICIDAD',legacy,'P',{queryEqual:async()=>Array.from({length:501},()=>({ciudad_id:'DOL'}))}),e=>e.status===503);
});

test('267: sedes cambian el ámbito sin alterar la revisión exacta del anunciante',async t=>{
 const h=setup(t,people);await h.publish();
 const row={id:'A',anunciante_id:'A',ciudad_id:'DOL',estado_moderacion:'PENDIENTE'};
 const a='2026-11-12T05:00:00.000000000Z',b='2026-11-12T05:01:00.000000000Z',c='2026-11-12T05:02:00.000000000Z';
 const send=(changes,scopeChanges=[])=>w.dailySubscribers195(h.env,'sync-inbox',day,{changes,scopeChanges});
 await send([{c:'anunciantes',id:'A',row,scope:['DOL'],scopeStamp267:a,stamp:a}]);
 const local={ok:true,rol:'ADMIN_LOCAL',ciudades:['DOL'],permisos:{moderacion:{ANUNCIANTE_MODIFICACION:true}}};
 const view=async()=>w.dailyInboxForAuth195(await h.op('read'),local);
 assert.equal((await view()).blocked.length,1);
 await send([],[{c:'anunciantes',id:'A',scope:['DOL','BAL'],stamp:b}]);
 assert.equal((await view()).blocked.length,0);
 h.restart();
 const gh=w.ghSource267({getVersioned(){assert.fail('lectura de origen');}},h.env,false,'',true);
 assert.deepEqual(await gh.getVersioned('anunciantes','A'),{doc:row,updateTime:a});
 await send([],[{c:'anunciantes',id:'A',scope:['DOL'],stamp:a}]);
 assert.equal((await view()).blocked.length,0,'una sede atrasada no recupera permisos');
 await send([],[{c:'anunciantes',id:'A',scope:['DOL'],stamp:c}]);
 assert.equal((await view()).blocked.length,1);
 await send([{c:'anunciantes',id:'A',row:{...row,estado_moderacion:'APROBADO'},scope:['DOL'],stamp:c}]);
 assert.equal((await view()).blocked.length,0);
 await send([],[{c:'anunciantes',id:'A',scope:['DOL'],stamp:c}]);
 assert.equal((await view()).blocked.length,0);
});

test('267: decisión territorial de un anunciante consulta su autoridad comercial, no Firestore ni la lista KV',async()=>{
 const auth={ok:true,rol:'ADMIN_LOCAL',ciudades:['DOL'],permisos:{moderacion:{ANUNCIANTE_MODIFICACION:true}}};
 let sedes=[{id:'S',anunciante_id:'A',ciudad_id:'DOL'}],calls=0;
 const row={id:'A',anunciante_id:'A',ciudad_id:'DOL',estado_moderacion:'PENDIENTE'};
 const env={GLD_PUBLIC_CACHE:{idFromName:n=>n,get(n){assert.equal(n,'internal-role-directory-v192');return {fetch:async req=>{
  const command=await req.json();assert.equal(command.kind,'publication-relations267');assert.equal(command.collection,'anunciantes_sedes');assert.equal(command.id,'A');assert.equal(command.snapshot,true);calls++;
  return Response.json({value:{rows:sedes,revision:'a'.repeat(64)},metrics:{rows_read:sedes.length,rows_written:0}});
 }};}}};
 const base={queryEqual(){assert.fail('lectura de Firestore');}};
 const read=()=>w.ghSource267(base,env,false,'',true);
 assert.equal(await w.gldReviewScope189(auth,'ANUNCIANTE',row,'A',read()),true);
 sedes=[...sedes,{id:'T',anunciante_id:'A',ciudad_id:'BAL'}];
 assert.equal(await w.gldReviewScope189(auth,'ANUNCIANTE',row,'A',read()),false);
 assert.equal(calls,2);
});

test('267: segmentación heredada se proyecta antes y después del padre sin cambiar su revisión ni sustituir V2',async t=>{
 const h=setup(t,people);await h.publish();
 const a='2026-11-12T05:00:00.000000000Z',b='2026-11-12T05:01:00.000000000Z',c='2026-11-12T05:02:00.000000000Z',e='2026-11-12T05:03:00.000000000Z';
 const row={id:'P',publicidad_id:'P',estado_moderacion:'PENDIENTE'};
 const send=(changes,scopeChanges=[])=>w.dailySubscribers195(h.env,'sync-inbox',day,{changes,scopeChanges});
 const scope=(stamp,scope)=>({c:'publicidades',id:'P',stamp,scope});
 const local={ok:true,rol:'ADMIN_LOCAL',ciudades:['DOL'],permisos:{moderacion:{PUBLICIDAD:true}}};
 const view=async()=>w.dailyInboxForAuth195(await h.op('read'),local);
 await send([],[scope(b,['DOL','BAL'])]);
 await send([{c:'publicidades',id:'P',row,scope:['DOL'],stamp:a}]);
 assert.equal((await view()).blocked.length,0);
 h.restart();await send([],[scope(a,['DOL'])]);assert.equal((await view()).blocked.length,0);
 await send([],[scope(c,['DOL'])]);assert.equal((await view()).blocked.length,1);
 const version=await w.dailySubscribers195(h.env,'review-version',day,{key:'publicidades/P'});assert.deepEqual(version,{doc:row,updateTime:a});
 await send([{c:'publicidades',id:'P',row:{...row,relaciones_version:2,segmentacion:[{ciudad_id:'DOL'}]},scope:['DOL'],stamp:e}]);
 await send([],[scope('2026-11-12T05:04:00.000000000Z',['BAL'])]);
 assert.equal((await view()).blocked.length,1);
 await send([{c:'publicidades',id:'P',row:{...row,estado_moderacion:'APROBADO'},scope:['DOL'],stamp:'2026-11-12T05:05:00.000000000Z'}]);
 await send([],[scope('2026-11-12T05:06:00.000000000Z',['DOL'])]);assert.equal((await view()).blocked.length,0);
});


test('267: ejecutor programado no reactiva preparación privada histórica',async()=>{
 const calls=[],cutoff=day+86400000;
 const result=await w.GLD_PUBLICADOR223.runCloudflareCut223({cutoff,coord:async command=>{calls.push(command.action);assert.equal(command.action,'status');return {state:{private:{phase:'pending'},public:{phase:'done'}}};},read:async()=>assert.fail('No corresponde descargar otra edición'),hostingToken:async()=>assert.fail('No corresponde solicitar token'),now:()=>cutoff+1000});
 assert.deepEqual(calls,['status']);assert.equal(result.public,'done');
});

test('267: cambio puntual con 10 y 10000 cuentas, repetición, baja y respuesta tardía',async t=>{
 for(const size of [10,10000]){
  const h=setup(t,Array.from({length:size},(_,i)=>({id:'S'+i,nombre:'Cuenta '+i,fecha_nacimiento:''})));
  await h.op('prepare-current267');
  h.calls.length=0;
  const mutate=async(row,stamp)=>{
   const report=h.env.__gldRequestReport119={operations:{}};
   await w.dailySubscribers195(h.env,'sync-subscriber',undefined,{sid:'S1',row,stamp});
   return report.admin_store126;
  };
  const row={id:'S1',nombre:'Cambio',fecha_nacimiento:''},stamp='2026-11-12T05:00:00Z';
  assert.deepEqual(await mutate(row,stamp),{calls:1,rows_read:2,rows_written:3},'Fila, manifiesto y fecha de actualización efectiva');
  assert.equal((await mutate(row,stamp)).rows_written,0);
  await assert.rejects(mutate({...row,nombre:'otra'},stamp));
  assert.equal((await mutate(null,'2026-11-12T06:00:00Z')).rows_written,6,'Directorio y cabecera con manifiestos y marcas efectivas');
  assert.equal((await mutate(row,stamp)).rows_written,0);
  assert.deepEqual(h.calls,[]);
  h.restart();const value=await h.op('read');
  assert.equal(value.admin.resumen.suscriptores,size-1);
  assert(!value.results.some(r=>r.id==='S1'));
  assert.match(h.sql.prepare('EXPLAIN QUERY PLAN SELECT stamp,value FROM gh_directory267 WHERE id=?').get('S1').detail,/SEARCH .*INDEX/);
 }
});
test('267: diario ordenado por identidad, caducidad, retiro y reintento tardío',async t=>{
 const h=setup(t,[]);await h.publish();h.calls.length=0;
 const row={collection:'eventos',id:'E',fecha:new Date(day).toISOString()};
 const save=(row,stamp)=>w.dailySubscribers195(h.env,'sync-recent',undefined,{row,stamp});
 const read=async()=> (await h.op('recent')).items;
 await save(row,row.fecha);await save(row,row.fecha);
 assert.deepEqual(await read(),[{...row,tipo:'EVENTO'}]);
 await save({...row,retirado:true},new Date(day+1).toISOString());
 await save(row,row.fecha);h.restart();assert.deepEqual(await read(),[]);
 await save({...row,nombre:'nuevo'},new Date(day+2).toISOString());
 assert.equal((await read())[0].nombre,'nuevo');
 h.setClock(day+10*86400000+1);assert.deepEqual(await read(),[]);assert.deepEqual(h.calls,[]);
});

test('267: contador y contactos confirmados, reversión de lote y no-op tras reinicio',async t=>{
 const h=setup(t,people);await h.publish();h.calls.length=0;
 const command=(action,input)=>w.dailySubscribers195(h.env,action,undefined,input);
 const apply=changes=>command('advertisers',{changes});
 const change={id:'ADV',row:{id:'ADV',nombre:'Guía',nivel:'3'}};
 await assert.rejects(apply([change,{id:'ERR',row:{id:'OTRO'}}]));
 assert.equal((await h.op('read')).admin.resumen.anunciantes,0);
 assert.equal((await apply([change])).changed,true);
 assert.equal((await apply([change])).changed,false);
 await apply([{id:'ADV',commercial:{nivel:'4',con_titular:true}}]);
 await command('sync-subscriber',{sid:'A',row:{...people[0],nombre:'Propietaria'},stamp:'2026-11-12T05:00:00Z'});
 h.restart();
 assert.equal((await command('contacts',{ids:['A']}))[0].nombre,'Propietaria');
 const list=await h.op('advertisers');
 assert.deepEqual(list.results,[{...change.row,nivel:'4',con_titular:true}]);
 assert.deepEqual((await command('advertisers',{id:'ADV'})).results,list.results);
 assert.deepEqual((await command('advertisers',{id:'OTRO'})).results,[]);
 assert.equal((await h.op('read')).admin.resumen.anunciantes,1);
 assert.deepEqual(h.calls,[]);
});
test('267: un indicador privado heredado no invalida el commit público',async()=>{
 const {createPublisherCore}=await import('../../scripts/publicacion-core.mjs');
 const calls=[],publisher=createPublisherCore({io:{},byteLength:Buffer.byteLength,defaultIdentity:async()=> 'fixture'});
 const read=async(url,options)=>{
  calls.push(JSON.parse(options.body).op);
  return Response.json({success:true,cutoff:day,private_daily:{status:'pending'}});
 };
 assert.deepEqual(await publisher.publicarPaquetes({mode:'commit',privateSeparate:true,cutoff:day,read}),{cutoff:day});
 await assert.rejects(publisher.publicarPaquetes({mode:'private',cutoff:day,read}));
 assert.deepEqual(calls,['commit-public']);
});

test('267: productor del diario y ruta GH conservan permisos al cambiar de ciudad y retirar',async t=>{
 const h=setup(t,people);await h.publish();h.calls.length=0;
 const key='publication:recent:latest:v77:eventos:E';
 const row={id:'E',collection:'eventos',ciudades:['DOL'],fecha:new Date(day).toISOString(),nombre:'Evento'};
 const cache=w.createCache(h.env);
 const route=async()=>{
  const path='/superadmin/publications/recent',url=new URL('https://test.invalid'+path);
  const response=await w.routePublicationsV77({env:h.env,path,url,cache,request:new Request(url)});
  assert.equal(response.status,200);
  return (await response.json()).results;
 };
 w.setRecentAuth267({ok:true,rol:'ADMIN_LOCAL',ciudades:['DOL'],permisos:{acciones:['Eventos.consultar']}});
 await cache.put(key,row);
 assert.equal((await route())[0].nombre,'Evento');
 const moved={...row,ciudades:['BAL'],fecha:new Date(day+1000).toISOString()};
 await cache.put(key,moved);
 assert.deepEqual(await route(),[]);
 w.setRecentAuth267({ok:true,rol:'SUPERADMIN_PRINCIPAL'});
 assert.deepEqual((await route())[0].ciudades,['BAL']);
 await cache.put(key,{collection:'eventos',id:'E',retirado:true});
 await cache.put(key,moved);
 h.restart();assert.deepEqual(await route(),[]);
 assert.equal(h.raw.has(key),false,'con GLD_PUBLIC_CACHE activo no duplica el diario reciente en KV');
 assert.equal(h.sql.prepare('SELECT value FROM gh_recent267 WHERE key=?').get('eventos/E')?.value,'');
 assert(!h.calls.some(([op])=>op==='get'||op==='list'||op==='put'));
});

test('267: mantenimiento diferencial, reversión, correo y repetición sin escrituras',async t=>{
 const h=setup(t,people);await h.publish();h.calls.length=0;
 const q=(sql,...args)=>{const p=h.sql.prepare(sql);if(p.columns().length)return p.all(...args);p.run(...args);return []};
 const rebuild=(ads,subs,versions)=>{
  h.sql.exec('BEGIN');
  try{
   const head=JSON.parse(q('SELECT value FROM private_subscribers_daily195 WHERE published=1')[0].value);
   w.reconcileDirectories267(q,head,ads,subs,versions);
   h.sql.exec('COMMIT');
  }catch(e){h.sql.exec('ROLLBACK');throw e}
 };
 const ads=[{id:'X',nombre:'Uno'}],subs=[{...people[0],mail:'ana@example.invalid'}],versions={'suscriptores/A':'2026-11-12T05:00:00Z'};
 assert.throws(()=>rebuild(ads,subs,{}),/revisión/);
 assert.equal(q('SELECT id FROM gh_advertisers267').length,0);
 rebuild(ads,subs,versions);h.restart();
 const changes=()=>q('SELECT total_changes() AS n')[0].n,n=changes();
 rebuild(ads,subs,versions);assert.equal(changes(),n);
 const db=w.ghSource267({queryEqual:()=>assert.fail('origen')},h.env);
 assert.deepEqual(await db.queryEqual('suscriptores','mail',' ANA@example.invalid '),subs);
 const {admin}=await h.op('read');
 assert.equal(admin.resumen.anunciantes,1);assert.equal(admin.resumen.suscriptores,1);
 rebuild([],subs,versions);assert.equal((await h.op('read')).admin.resumen.anunciantes,0);
 assert.deepEqual(h.calls,[]);
});

test('267: recuperación de guía e índice comparte confirmación y omite escrituras repetidas',async t=>{
 const h=setup(t,people);await h.publish();h.calls.length=0;
 const cache=w.createCache(h.env),db=new Proxy({},{get(){throw Error('Lectura de origen')}});
 const confirmed={advertiser:{id:'X',nombre:'Local'},admin:{id:'X',nivel:'2',con_titular:true},sedes:[{id:'S',anunciante_id:'X',ciudad_id:'DOL'}]};
 const project=async()=>{
  await w.syncGuideAdvertiserV2({db,cache,advertiserId:'X',confirmed});
  await w.syncAdvertiserIndexV2({db,cache,advertiserId:'X',confirmed});
 };
 await project();h.restart();h.calls.length=0;
 await project();
 assert.deepEqual(h.calls.filter(([op])=>op==='put'),[]);
 const {results}=await h.op('advertisers');
 assert.equal(results.length,1);assert.equal(results[0].nivel,'2');assert.equal(results[0].con_titular,true);
 assert.deepEqual(results[0].ciudad_ids,['DOL']);
});
