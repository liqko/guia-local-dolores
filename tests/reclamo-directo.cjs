const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {JSDOM,ResourceLoader,VirtualConsole}=require(process.env.GLD_JSDOM_MODULE||'jsdom');
const root=path.resolve(__dirname,'..'),person={suscriptor_id:'FIXTURE',nombre:'Cuenta de ensayo',mail:'cuenta@fixture.invalid'},report=[],windows=[];
const wait=ms=>new Promise(r=>setTimeout(r,ms));
class Files extends ResourceLoader{fetch(url){const u=new URL(url);if(u.hostname!=='fixture.invalid')return null;const p=path.join(root,u.pathname);if(!fs.existsSync(p))return null;const body=fs.readFileSync(p);return Promise.resolve(p.endsWith('.html')?Buffer.concat([Buffer.from('<script>window.matchMedia=()=>({matches:false,addEventListener(){}})</script>'),body]):body);}}
async function make({url='/reclamar-anuncio',file='login.html',stored=false,status=200,assigned=false,enabled=true,role='PROPIETARIO'}={}){
 const errors=[],calls=[],nav=[],log=new VirtualConsole();log.on('jsdomError',e=>{if(!/navigation|HTMLCanvasElement/.test(e.message))errors.push(e.message);});
 const original=fs.readFileSync(path.join(root,'plataforma',file),'utf8');
 for(const match of original.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g))new vm.Script(match[1],{filename:file});
 // JSDOM no navega. Sólo sustituir las dos primitivas del navegador para capturar el destino.
 const html=original.replaceAll('window.location.replace(', 'window.__navigate(').replaceAll('window.top.location.href=destino;', 'window.__navigate(destino);');
 const state={status};
 const relation=id=>({anunciante_id:id,anunciante_nombre:'Anunciante '+id,rol:role,permisos_definidos:true,permisos:'',administracion:{funcionalidades:'EVENTOS_FREE'},configuracion_funcionalidades:{EVENTOS_FREE:{activo:enabled}}});
 const relations=assigned?(assigned==='multiple'?[relation('A'),relation('B')]:[relation('A')]):[];
 const dom=new JSDOM(html,{url:'https://fixture.invalid'+url,runScripts:'dangerously',resources:new Files(),pretendToBeVisual:true,virtualConsole:log,beforeParse(w){
  w.Headers=Headers;w.Request=Request;w.Response=Response;w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;Object.defineProperty(w.crypto,'subtle',{value:crypto.subtle});w.crypto.randomUUID=crypto.randomUUID.bind(crypto);w.ResizeObserver=class{observe(){} disconnect(){}};w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};w.alert=()=>{};w.confirm=()=>false;w.matchMedia=()=>({matches:false,addEventListener(){}});w.__navigate=u=>nav.push(u);
  if(stored){w.localStorage.setItem('gld_suscriptor_session_v2',JSON.stringify(person));w.localStorage.setItem('gld_suscriptor_token_v2','FIXTURE-TOKEN');}
  w.fetch=async(url,options={})=>{const u=new URL(String(url)),body=JSON.parse(options.body||'{}'),action=body.action||u.searchParams.get('action');calls.push({path:u.pathname,action,method:options.method||'GET'});let code=200,data={success:true,results:[],ciudades:[],paises:[],provincias:[],anunciantes:[],autorizaciones:[],config:{}};
   if(u.pathname==='/suscriptores'&&['login','session'].includes(action)){code=action==='session'?state.status:200;data={success:code===200,suscriptor:person,token:'FIXTURE-TOKEN',anunciantes:relations,autorizaciones:relations,message:code===401?'Sesión vencida':'No disponible'};}
   if(u.pathname==='/territory/public')data={success:true,paises:[{pais_id:'ARG',nombre:'Argentina'}],provincias:[{provincia_id:'BUE',nombre:'Buenos Aires',pais_id:'ARG'}],ciudades:[{ciudad_id:'DOL',nombre:'Dolores',provincia_id:'BUE'}]};
    if(u.pathname==='/catalogs/public/guide')data={success:true,alta_anunciante_completa:true,segmentos:[{segmento_id:'SEG',nombre:'Segmento'}],categorias:[{categoria_id:'CAT',nombre:'Categoría'}],niveles_anunciante:[{nivel_id:'CONFIG_GENERAL_ANUNCIANTES'}]};
   if(u.pathname==='/advertisers/claim-options')data={success:true,results:[{id:'EXISTENTE',nombre:'Anuncio existente',sedes:[{nombre:'Centro',ciudad:'Dolores'},{nombre:'Norte',ciudad:'Maipú'}]}]};
   if(u.pathname==='/advertiser/terms')data={success:true,aceptada:true,version:'2026-10-11',aceptacion:{usuario_id:person.suscriptor_id,version:'2026-10-11'}};
   if(u.pathname==='/events-new'&&action==='getFreeEventsPanelData')data={success:true,funcionalidades:{eventos_free:true},eventos_free:[],eventos_free_cant:3,eventos_free_limites:{altas_mensuales_max:3,activas_max:3,guardadas_max:6,usados:0},advertiser:{id:'A',nombre:'Anunciante de ensayo'},categorias:[],ciudades:[]};
   return Response.json(data,{status:code});
  };
 }});await new Promise(r=>dom.window.addEventListener('load',r));await wait(120);return {dom,w:dom.window,calls,errors,nav,state};
}
async function login(x){x.w.document.getElementById('login-mail').value=person.mail;x.w.document.getElementById('clave').value='ensayo-local';await x.w.document.getElementById('login-form').onsubmit({preventDefault(){}});}
function claim(x){const d=x.w.document;assert(d.getElementById('panel-soporte').classList.contains('active'));assert.equal(d.getElementById('alta-reclamo155'),null);const link=new URL(d.getElementById('btnEnviarSoporte').href);assert.equal(link.origin,'https://wa.me');assert.equal(link.pathname,'/5491150972086');assert.match(link.searchParams.get('text'),/Reclamo de titularidad/);assert(!link.searchParams.get('text').includes('FIXTURE-TOKEN'));assert(d.querySelector('#soporte-nueva details'));}
async function scenario(name,options,run){const x=await make(options);windows.push(x.w);try{await run(x);assert.deepEqual(x.errors,[]);report.push({name,result:'PASS',calls:x.calls});console.log('PASS',name);}finally{}}
(async()=>{
 await scenario('Ingreso directo sin anunciante; contacto sin nuevas solicitudes',{},async x=>{assert(x.w.document.getElementById('panel-login').classList.contains('active'));assert.equal(x.calls.filter(c=>c.action==='session').length,0);await login(x);claim(x);assert.equal(x.calls.filter(c=>c.action==='login').length,1);assert.equal(x.calls.filter(c=>c.action==='session').length,0);await wait(100);assert(!x.calls.some(c=>c.path==='/advertisers/claim-options'||c.path==='/support/requests'||c.action==='solicitar_anunciante'));});
 await scenario('Sesión válida sin anunciante',{stored:true},async x=>{claim(x);assert.equal(x.calls.filter(c=>c.action==='session').length,1);});
 await scenario('Sesión con anunciante: formulario y cancelar sin reabrir',{stored:true,assigned:true},async x=>{claim(x);assert.equal(x.calls.filter(c=>c.path==='/commerce').length,0);x.w.document.getElementById('btnVolverSoporte').click();await wait(80);assert(x.w.document.getElementById('panel-seleccionar-anunciante').classList.contains('active'));});
 await scenario('Sesión vencida: ingreso mantiene destino',{stored:true,status:401},async x=>{assert(x.w.document.getElementById('panel-login').classList.contains('active'));await login(x);claim(x);});
 await scenario('Fallo transitorio y reintento',{stored:true,status:503},async x=>{assert.equal(x.w.localStorage.getItem('gld_suscriptor_token_v2'),'FIXTURE-TOKEN');x.state.status=200;x.w.document.querySelector('#login-msg button').click();await wait(80);claim(x);});
 await scenario('Crear cuenta conserva destino',{},async x=>{x.w.document.getElementById('btnCrearCuentaSuscriptor').click();assert.deepEqual(x.nav,['/crear-cuenta?continuar=reclamar-anuncio']);});
 await scenario('Verificación y login retornan al reclamo',{file:'suscriptores.html',url:'/mi-guia?vista=registro&continuar=reclamar-anuncio'},async x=>{x.w.document.getElementById('reg-mail').value=person.mail;x.w.document.getElementById('verify-code').value='123456';await x.w.confirmVerification();assert(!x.w.document.getElementById('login-panel').classList.contains('hidden'));x.w.document.getElementById('login-clave').value='ensayo-local';await x.w.login();assert.deepEqual(x.nav,['/reclamar-anuncio']);assert(!x.calls.some(c=>c.action==='favoritos'));});
 await scenario('Registro con sesión existente continúa sin cargar favoritos',{file:'suscriptores.html',url:'/mi-guia?vista=registro&continuar=reclamar-anuncio',stored:true},async x=>{assert.deepEqual(x.nav,['/reclamar-anuncio']);assert(!x.calls.some(c=>c.action==='favoritos'||c.path==='/commerce'));});
 await scenario('Acceso administrativo no se convierte en reclamo',{url:'/anunciantes?administracion=nonce-local&accion=reclamar'},async x=>{assert(x.w.document.getElementById('panel-acceso-administrativo').classList.contains('active'));assert(!x.w.document.getElementById('panel-alta-anunciante').classList.contains('active'));});
 await scenario('Panel ordinario mantiene restricción',{url:'/anunciantes'},async x=>{await login(x);assert(x.w.document.getElementById('panel-no-autorizado').classList.contains('active'));});
 await scenario('Destino externo rechazado',{file:'suscriptores.html',url:'/mi-guia?continuar=https://externo.invalid'},async x=>{x.w.document.getElementById('login-mail').value=person.mail;x.w.document.getElementById('login-clave').value='ensayo-local';await x.w.login();assert.deepEqual(x.nav,[]);assert(!x.w.document.getElementById('profile-view').classList.contains('hidden'));});
 for(const stored of [false,true])await scenario('Registrar anuncio abre CREAR; sesión '+stored,{url:'/registrar-anuncio',stored},async x=>{if(!stored)await login(x);assert(x.w.document.getElementById('panel-alta-anunciante').classList.contains('active'));assert.equal(x.w.document.getElementById('alta-anunciante-modo').value,'CREAR');assert.equal(x.w.document.getElementById('alta-reclamo155'),null);assert.equal(x.calls.filter(c=>c.path==='/advertisers/claim-options').length,0);});
 await scenario('Alta completa requiere ciudad y habilita dirección después',{url:'/registrar-anuncio',stored:true},async x=>{
  const doc=x.w.document;await wait(100);
  doc.getElementById('alta-anunciante-nombre').value='Ficha de ensayo';
  const root=doc.getElementById('alta-anunciante-completo');
  assert.equal(root.dataset.ready,'1',root.textContent);
  root.querySelector('[name="segmento_id"]').value='SEG';
  root.querySelector('[name="categoria_id_item"]').checked=true;
  const city=root.querySelector('[name="ciudad_id"]'),address=root.querySelector('[name="direccion"]');
  assert.equal(address.disabled,true);await x.w.enviarSolicitudAnunciante_();
  assert(!x.calls.some(c=>c.action==='solicitar_anunciante'));
  city.value='DOL';city.dispatchEvent(new x.w.Event('change',{bubbles:true}));
  assert.equal(address.disabled,false);
  root.querySelector('.btn-duplicar-sede').click();
  assert.deepEqual([...root.querySelectorAll('[name="ciudad_id"]')].map(e=>e.value),['DOL','DOL']);
 });
 for(const dest of ['registrar-anuncio','cargar-evento-free']){
  await scenario('Crear cuenta conserva '+dest,{url:'/'+dest},async x=>{x.w.document.getElementById('btnCrearCuentaSuscriptor').click();assert.deepEqual(x.nav,['/crear-cuenta?continuar='+dest]);});
  await scenario('Cuenta devuelve a '+dest,{file:'suscriptores.html',url:'/crear-cuenta?continuar='+dest,stored:true},async x=>{assert.deepEqual(x.nav,['/'+dest]);assert(!x.calls.some(c=>c.action==='favoritos'));});
 }
 await scenario('Enlace corto de crear cuenta',{file:'suscriptores.html',url:'/crear-cuenta'},async x=>{const e=id=>x.w.document.getElementById(id);assert(!e('auth-methods').classList.contains('hidden'));assert(e('register-panel').classList.contains('hidden'));e('tab-register').click();assert(e('auth-methods').classList.contains('hidden'));assert.equal(x.calls.filter(c=>c.action==='federado_config').length,1);assert(!x.w.document.getElementById('register-panel').classList.contains('hidden'));});
 await scenario('Enlace corto de ingreso',{file:'suscriptores.html',url:'/ingresar'},async x=>{const e=id=>x.w.document.getElementById(id);assert(!e('auth-methods').classList.contains('hidden'));assert(e('login-panel').classList.contains('hidden'));e('tab-login').click();assert(e('auth-methods').classList.contains('hidden'));assert.equal(x.calls.filter(c=>c.action==='federado_config').length,1);assert(!x.w.document.getElementById('login-panel').classList.contains('hidden'));});
 for(const stored of [false,true])await scenario('Evento Free con único anunciante; sesión '+stored,{url:'/cargar-evento-free',stored,assigned:true},async x=>{if(!stored)await login(x);await wait(250);assert(x.w.document.getElementById('panel-dashboard').classList.contains('active'));assert(!x.w.document.getElementById('eventos-free-panel').classList.contains('hidden-panel'));assert.equal(x.w.document.getElementById('eventos-free-msg').hidden,true,x.w.document.getElementById('eventos-free-msg').textContent);assert.equal(x.calls.filter(c=>c.action==='getFreeEventsPanelData').length,1);assert(!x.calls.some(c=>c.action==='createfreeevent'));assert(!x.calls.some(c=>c.action==='getEventsPanelData'));});
 await scenario('Evento con varios anunciantes requiere elección',{url:'/cargar-evento-free',stored:true,assigned:'multiple'},async x=>{assert(x.w.document.getElementById('panel-seleccionar-anunciante').classList.contains('active'));assert.equal(x.calls.filter(c=>c.action==='getFreeEventsPanelData').length,0);x.w.document.querySelector('#anunciantes-autorizados-lista button').click();await wait(250);assert(!x.w.document.getElementById('eventos-free-panel').classList.contains('hidden-panel'));assert.equal(x.calls.filter(c=>c.action==='getFreeEventsPanelData').length,1);});
 await scenario('Evento sin anunciante explica requisito',{url:'/cargar-evento-free'},async x=>{await login(x);assert(x.w.document.getElementById('panel-no-autorizado').classList.contains('active'));assert.match(x.w.document.querySelector('#panel-no-autorizado .info-banner').textContent,/anuncio vinculado/);assert(!x.calls.some(c=>c.action==='getFreeEventsPanelData'));});
 for(const config of [{enabled:false},{role:'MANAGER'}])await scenario('Evento respeta plan y rol '+JSON.stringify(config),{url:'/cargar-evento-free',stored:true,assigned:true,...config},async x=>{await wait(200);assert(x.w.document.getElementById('panel-dashboard').classList.contains('active'));assert(x.w.document.getElementById('eventos-free-panel').classList.contains('hidden-panel'));assert.match(x.w.document.getElementById('dashboard-ready-prompt').textContent,/no tiene habilitada/);assert(!x.calls.some(c=>c.action==='getFreeEventsPanelData'));});
 const rewrites=JSON.parse(fs.readFileSync(path.join(root,'firebase.json'))).hosting.rewrites;
 for(const url of ['/crear-cuenta','/ingresar','/registrar-anuncio','/cargar-evento-free'])assert(rewrites.some(x=>x.source===url));
 assert(JSON.parse(fs.readFileSync(path.join(root,'firebase.json'))).hosting.rewrites.some(x=>x.source==='/reclamar-anuncio'&&x.destination==='/plataforma/login.html'));
 fs.mkdirSync('test-results',{recursive:true});fs.writeFileSync('test-results/reclamo-directo-dom.json',JSON.stringify({date:new Date().toISOString(),environment:'JSDOM 26; API simulada; navegación capturada; sin datos ni consumo reales',report},null,2));
 for(const w of windows)w.close();
 process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
