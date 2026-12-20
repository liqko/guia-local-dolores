const {chromium}=require('playwright');
const {openAdvertiser}=require('./navigation.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..'),origin='https://fixture.invalid';
const person={suscriptor_id:'FIXTURE',nombre:'Cuenta de ensayo',mail:'cuenta@fixture.invalid'};
const report=[];
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.GLD_CHROME||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 async function scenario(name,{live,stored=false,status=200,assigned=false,enabled=true,role='PROPIETARIO'}={},run){
  const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'}),calls=[],errors=[];
  const relation=id=>({anunciante_id:id,anunciante_nombre:'Anunciante '+id,rol:role,permisos_definidos:true,permisos:'',administracion:{funcionalidades:'EVENTOS_FREE'},configuracion_funcionalidades:{EVENTOS_FREE:{activo:enabled}}});
  const relations=assigned?(assigned==='multiple'?[relation('A'),relation('B')]:[relation('A')]):[];
  if(live)await context.addInitScript(({token,person})=>{localStorage.setItem('gld_suscriptor_session_v2',JSON.stringify(person));localStorage.setItem('gld_suscriptor_token_v2',token);},{token:live.token,person});
  if(stored&&!live)await context.addInitScript(p=>{if(!sessionStorage.getItem('seeded')){localStorage.setItem('gld_suscriptor_session_v2',JSON.stringify(p));localStorage.setItem('gld_suscriptor_token_v2','FIXTURE-TOKEN');sessionStorage.setItem('seeded','1');}},person);
  await context.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.origin===origin||live&&u.origin===live.origin){
    if(live&&u.pathname==='/cargar-evento-free')return route.continue();
    if(live&&u.pathname==='/plataforma/sesion-persistente.js')return route.fulfill({contentType:'text/javascript',body:live.script});
    let p=u.pathname;
    if(['/reclamar-anuncio','/anunciantes','/registrar-anuncio','/cargar-evento-free'].includes(p.replace(/\/$/,'')))p='/plataforma/login.html';
    if(['/mi-guia','/crear-cuenta','/ingresar'].includes(p))p='/plataforma/suscriptores.html';
    if(p.endsWith('.json')&&!fs.existsSync(path.join(root,p)))return route.fulfill({json:{success:true,ciudades:[],paises:[],provincias:[]}});
    try{return await route.fulfill({status:200,body:fs.readFileSync(path.join(root,p)),contentType:p.endsWith('.js')?'text/javascript':p.endsWith('.html')?'text/html':'application/json'});}catch{return route.fulfill({status:404,body:''});}
   }
   if(u.hostname==='login.liqkoargentina.workers.dev'){
    if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Allow-Methods':'GET, POST, OPTIONS'}});
    const body=route.request().postDataJSON()||{},action=body.action||u.searchParams.get('action');calls.push({path:u.pathname,action,method:route.request().method()});
    let data={success:true,results:[],ciudades:[],paises:[],provincias:[],config:{},anunciantes:[],autorizaciones:[]},code=200;
    if(u.pathname==='/suscriptores'&&['login','session'].includes(action)){
     code=action==='session'?status:200;
     data={success:code===200,suscriptor:person,token:'FIXTURE-TOKEN',anunciantes:relations,autorizaciones:relations,message:code===401?'Sesión vencida':'No disponible'};
    }
    if(live&&u.pathname==='/suscriptores'&&action==='session'){
     data=await live.session(route.request().headers().authorization);code=data.status||200;
    }
    if(u.pathname==='/territory/public')data={success:true,paises:[{pais_id:'ARG',nombre:'Argentina'}],provincias:[{provincia_id:'BUE',nombre:'Buenos Aires',pais_id:'ARG'}],ciudades:[{ciudad_id:'DOL',nombre:'Dolores',provincia_id:'BUE'}]};
    if(u.pathname==='/publication/confirmed'){const city=u.searchParams.get('ciudad_id');data={city,revision:1,confirmedCutoff:1000,validator:'a'.repeat(64),hasVetoes:false,stale:false,modules:Object.fromEntries(Object.entries(require(path.join(root,'plataforma','paquete-ciudad.js')).lists).map(([name,[field]])=>[name,{success:true,[field]:[]}]))};data.modules.guide.results=[{anunciante_id:'EXISTENTE',nombre:'Anuncio existente'},{anunciante_id:'OTRO',nombre:'Anuncio existente'}];}
    if(u.pathname==='/commerce/delete-own'){
     assert.equal(role,'PROPIETARIO');assert.equal(body.confirmar,'A');assert.equal(body.advertiserId,'A');
     data={success:true,eliminado:'A',token:'RENOVADO',anunciantes:[]};
    }
    if(u.pathname==='/advertiser/terms')data={success:true,aceptada:true,version:'2026-10-11',aceptacion:{usuario_id:person.suscriptor_id,version:'2026-10-11'}};
    if(u.pathname==='/publicidad'&&action==='getpaneldata')data={success:true,config:{habilitada:true,tipo_publicidad:'COMERCIAL',modalidad:'TRIMESTRAL',permite_short:true,activas_max:2,guardadas_max:4,ciudades_max:1,ciudades_ids:['DOL'],ubicaciones_ids:['GUIA']},cupo:{activas:0,guardadas:0,activas_max:2,guardadas_max:4},ubicaciones:[{ubicacion_id:'GUIA',nombre:'Guía',modulo:'GUIA'}],prioridades:[],publicidades:[]};
    if(u.pathname==='/events-new'&&action==='getFreeEventsPanelData')data={success:true,funcionalidades:{eventos_free:true},eventos_free:[],eventos_free_cant:3,eventos_free_limites:{altas_mensuales_max:3,activas_max:3,guardadas_max:6,usados:0},advertiser:{id:'A',nombre:'Anunciante de ensayo'},categorias:[],ciudades:[]};
    return route.fulfill({status:code,json:data,headers:{'Access-Control-Allow-Origin':'*'}});
   }
   return route.fulfill({status:200,body:''});
  });
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.dismiss());
  try{await run(page,calls,async next=>{status=next;},actions=>{for(const relation of relations)relation.facultades_accion=actions;});assert.deepEqual(errors,[],name+': errores JS');report.push({name,result:'PASS',calls});console.log('PASS',name);}finally{await context.close();}
 }
 const claim=async p=>{await p.locator('#panel-reclamo.active').waitFor();await p.locator('#reclamo-anunciante:not([disabled])').waitFor();assert(!await p.locator('#reclamo-enviar').isVisible());await p.locator('#reclamo-anunciante').selectOption('EXISTENTE');assert(!await p.locator('#reclamo-enviar').isVisible());const motivo='Mi reclamo: información incorrecta & revisión';await p.locator('#reclamo-motivo').fill(motivo);const link=new URL(await p.locator('#reclamo-enviar').getAttribute('href'));assert.equal(link.origin,'https://wa.me');assert.equal(link.pathname,'/5491150972086');assert.match(link.searchParams.get('text'),/Anunciante ID: EXISTENTE/);assert(link.searchParams.get('text').includes(motivo));assert(!link.searchParams.get('text').includes('FIXTURE-TOKEN'));await p.locator('#reclamo-envio details summary').click();assert(await p.locator('#reclamo-envio textarea').isVisible());const popup=p.waitForEvent('popup');await p.locator('#reclamo-enviar').click();const opened=await popup;await opened.waitForLoadState();assert.equal(new URL(opened.url()).pathname,'/5491150972086');assert.equal(new URL(opened.url()).searchParams.get('text'),link.searchParams.get('text'));await opened.close();await p.locator('#reclamo-motivo').fill('');assert(!await p.locator('#reclamo-enviar').isVisible());};
 const login=async p=>{await p.locator('#login-mail').fill(person.mail);await p.locator('#clave').fill('ensayo-local');await p.locator('#btnLogin').click();};
 try{
  if(process.env.GLD_NAV_ONLY){
   const settled=async(p)=>{await p.waitForFunction(()=>!document.querySelector('#tab-eventos-free')?.style.pointerEvents||document.querySelector('#tab-eventos-free')?.style.pointerEvents==='');await p.waitForTimeout(150);};
   const callsFor=(c,action)=>c.filter(x=>x.action===action).length;
   const waitLoad=async(p,action,run)=>{const pending=p.waitForResponse(r=>r.url().includes('login.liqkoargentina.workers.dev')&&(r.request().postDataJSON()?.action===action||new URL(r.url()).searchParams.get('action')===action));await run();await pending;await settled(p);};
   await scenario('Persistencia transversal: anunciante, módulo, subpanel, recarga doble y pantalla secundaria',{stored:true,assigned:'multiple'},async(p,c,setStatus,setActions)=>{
    p.setDefaultTimeout(10000);
    await p.goto(origin+'/anunciantes');await openAdvertiser(p);
    assert.match(await p.locator('#dashboard-anunciante-id').textContent(),/A$/);
    await waitLoad(p,'getpaneldata',async()=>{await p.locator('#dashboard-navigation > summary').click();await p.locator('#tab-publicidad').click();});
    assert(await p.locator('#publicidad-panel').isVisible());
    await p.locator('#pub-navegacion-destino > summary').click();
    const count=()=>({session:callsFor(c,'session'),pub:callsFor(c,'getpaneldata'),free:callsFor(c,'getFreeEventsPanelData'),permisos:callsFor(c,'permisos_panel')});
    for(let i=0;i<2;i++){
     const before=count();
     await waitLoad(p,'getpaneldata',()=>p.reload());
     assert.match(await p.locator('#dashboard-anunciante-id').textContent(),/A$/);
     assert(await p.locator('#tab-publicidad').evaluate(el=>el.classList.contains('tab-active')));
     assert(await p.locator('#pub-navegacion-destino').evaluate(el=>el.open));
     assert.deepEqual(count(),{...before,session:before.session+1,pub:before.pub+1});
    }
    // La pantalla de notificaciones se restaura sin precargar Publicidad.
    await p.locator('[data-notifications102]').click();
    await p.locator('#notifications102-list').getByText('No hay notificaciones para este anunciante.').waitFor();
    const before=count();
    await p.reload();await p.locator('#panel-notificaciones.active').waitFor();
    await p.locator('#notifications102-list').getByText('No hay notificaciones para este anunciante.').waitFor();
    assert.deepEqual(count(),{...before,session:before.session+1});
    await waitLoad(p,'getpaneldata',()=>p.getByRole('button',{name:'Volver al anunciante',exact:true}).click());
    assert(await p.locator('#pub-navegacion-destino').evaluate(el=>el.open));
    // Elegir deliberadamente otro anunciante inicia sin módulo ni consultas ajenas.
    await p.locator('#btn-cambiar-anunciante').click();
    await p.reload();await p.locator('#panel-seleccionar-anunciante.active').waitFor();
    await p.locator('#gld-mis-anuncios > summary').click();
    await p.getByRole('button',{name:/Anunciante B/}).click();
    await p.locator('#panel-dashboard.active').waitFor();
    assert.match(await p.locator('#dashboard-anunciante-id').textContent(),/B$/);
    assert(await p.locator('#inicio-panel').isVisible());assert(!await p.locator('#publicidad-panel').isVisible());
    const switchBefore=count();
    await p.locator('#btn-cambiar-anunciante').click();
    await p.locator('#gld-mis-anuncios > summary').click();
    await p.getByRole('button',{name:/Anunciante A/}).click();
    await p.locator('#dashboard-anunciante-id').filter({hasText:/A$/}).waitFor();
    await p.locator('#panel-dashboard.active').waitFor();
    assert(await p.locator('#inicio-panel').isVisible());
    assert.deepEqual(count(),{...switchBefore,session:switchBefore.session+1});
   });
   await scenario('Revocación de módulo y sesión: no abrir vista guardada sin permiso',{stored:true,assigned:true},async(p,c,setStatus,setActions)=>{
    p.setDefaultTimeout(10000);
    await p.goto(origin+'/anunciantes');await openAdvertiser(p);
    await waitLoad(p,'getFreeEventsPanelData',async()=>{await p.locator('#dashboard-navigation > summary').click();await p.locator('#tab-eventos-free').click();});
    const count=callsFor(c,'getFreeEventsPanelData');setActions([]);
    await p.reload();await p.locator('#panel-dashboard.active').waitFor();
    assert(await p.locator('#inicio-panel').isVisible());assert(!await p.locator('#tab-eventos-free').isVisible());
    assert.equal(callsFor(c,'getFreeEventsPanelData'),count);
    await setStatus(401);await p.reload();await p.locator('#panel-login.active').waitFor();
    assert.equal(await p.evaluate(()=>localStorage.getItem('gld_suscriptor_token_v2')),null);
    assert.equal(await p.evaluate(()=>sessionStorage.getItem('gld_anunciante_navegacion_v1')),null);
   });
   await scenario('Fallo transitorio de sesión conserva anunciante y navegación',{stored:true,assigned:true},async(p,c,setStatus)=>{
    p.setDefaultTimeout(10000);await p.goto(origin+'/anunciantes');await openAdvertiser(p);
    await waitLoad(p,'getFreeEventsPanelData',async()=>{await p.locator('#dashboard-navigation > summary').click();await p.locator('#tab-eventos-free').click();});
    await setStatus(503);await p.reload();await p.getByRole('button',{name:'Reintentar',exact:true}).waitFor();
    assert.equal(await p.evaluate(()=>localStorage.getItem('gld_suscriptor_token_v2')),'FIXTURE-TOKEN');
    await setStatus(200);await waitLoad(p,'getFreeEventsPanelData',()=>p.getByRole('button',{name:'Reintentar',exact:true}).click());
    assert(await p.locator('#eventos-free-panel').isVisible());
   });
   fs.mkdirSync('test-results',{recursive:true});fs.writeFileSync('test-results/reclamo-directo-navegacion.json',JSON.stringify({environment:'Chromium aislado; API simulada',report},null,2));
   return;
  }
  if(!process.env.GLD_ONLY_MUTATIONS||process.env.GLD_BAJA){
   for(const role of ['PROPIETARIO','ADMINISTRADOR','MANAGER'])await scenario('P4-0041-T02 '+role,{stored:true,assigned:true,role},async(p,c)=>{
    p.setDefaultTimeout(6000);
    await p.goto(origin+'/anunciantes');
    await openAdvertiser(p,{timeout:5000});
    await p.locator('#dashboard-cuenta').evaluate(node=>node.open=true);
    const button=p.locator('#btn-eliminar-anunciante'),count=()=>c.filter(x=>x.path==='/commerce/delete-own').length;
    assert.equal(await button.isVisible(),role==='PROPIETARIO');
    if(role!=='PROPIETARIO'){await button.evaluate(node=>node.click());assert.equal(count(),0);return;}
    p.removeAllListeners('dialog');
    p.once('dialog',dialog=>dialog.dismiss());
    await button.click();assert.equal(count(),0);
    p.once('dialog',dialog=>dialog.accept());
    await button.click();
    await p.locator('#panel-no-autorizado.active').waitFor();
    assert.equal(count(),1);
    assert.ok(await p.evaluate(()=>localStorage.getItem('gld_suscriptor_session_v2')));
   });
   console.log('PASS P4-0041-T02 en Chromium');if(process.env.GLD_BAJA)return;
  }
  if(!process.env.GLD_ONLY_MUTATIONS){
  await scenario('Sin sesión: ingreso y contacto sin solicitudes internas',{},async(p,c)=>{await p.goto(origin+'/reclamar-anuncio');await p.locator('#panel-login.active').waitFor();assert.equal(c.filter(x=>x.action==='session').length,0);await login(p);await claim(p);assert.equal(c.filter(x=>x.action==='login').length,1);assert.equal(c.filter(x=>x.action==='session').length,0);await p.waitForTimeout(100);assert(!c.some(x=>x.path==='/advertisers/claim-options'||x.path==='/support/requests'||x.action==='solicitar_anunciante'));});
  await scenario('Sesión guardada válida sin anunciante',{stored:true},async(p,c)=>{await p.goto(origin+'/reclamar-anuncio/');await claim(p);assert.equal(c.filter(x=>x.action==='session').length,1);});
  await scenario('Sesión guardada con anunciante evita selector y dashboard',{stored:true,assigned:true},async(p,c)=>{await p.goto(origin+'/reclamar-anuncio');await claim(p);assert.equal(c.filter(x=>x.path==='/commerce').length,0);await p.locator('#reclamo-volver').click();await p.locator('#panel-seleccionar-anunciante.active').waitFor();assert(!await p.locator('#panel-alta-anunciante').isVisible());});
  await scenario('Sesión vencida conserva destino para nuevo ingreso',{stored:true,status:401},async p=>{await p.goto(origin+'/reclamar-anuncio');await p.locator('#panel-login.active').waitFor();await login(p);await claim(p);});
  await scenario('Fallo transitorio conserva sesión y destino',{stored:true,status:503},async(p,c,setStatus)=>{await p.goto(origin+'/reclamar-anuncio');await p.getByRole('button',{name:'Reintentar',exact:true}).waitFor();assert.equal(await p.evaluate(()=>localStorage.getItem('gld_suscriptor_token_v2')),'FIXTURE-TOKEN');await setStatus(200);await p.getByRole('button',{name:'Reintentar',exact:true}).click();await claim(p);});
  await scenario('Crear cuenta conserva destino al pasar a ingreso',{},async(p,c)=>{await p.goto(origin+'/reclamar-anuncio');await p.locator('#btnCrearCuentaSuscriptor').click();await p.waitForURL('**/crear-cuenta?continuar=reclamar-anuncio');await p.locator('#tab-login').click();await p.locator('#login-mail').fill(person.mail);await p.locator('#login-panel:not(.hidden)').waitFor();await p.locator('#login-clave').fill('ensayo-local');await p.locator('#login-btn').click();await p.waitForURL('**/reclamar-anuncio');await claim(p);});
  await scenario('Panel ordinario conserva acceso denegado para cuenta sin anuncio',{},async p=>{await p.goto(origin+'/anunciantes');await login(p);await p.locator('#panel-no-autorizado.active').waitFor();});
  await scenario('Destino ajeno no redirige',{},async p=>{await p.goto(origin+'/mi-guia?continuar=https://externo.invalid');await p.locator('#tab-login').click();await p.locator('#login-mail').fill(person.mail);await p.locator('#login-clave').fill('ensayo-local');await p.locator('#login-btn').click();await p.locator('#profile-view:not(.hidden)').waitFor();assert.equal(new URL(p.url()).pathname,'/mi-guia');});
  for(const stored of [false,true])await scenario('Registrar anuncio abre su formulario; sesión '+stored,{stored},async p=>{await p.goto(origin+'/registrar-anuncio');if(!stored)await login(p);await p.locator('#panel-alta-anunciante.active').waitFor();assert.equal(await p.locator('#alta-anunciante-modo').inputValue(),'CREAR');assert(!await p.locator('#panel-reclamo').isVisible());});
  await scenario('Crear cuenta tiene enlace propio',{},async(p,c)=>{await p.goto(origin+'/crear-cuenta');await p.locator('#auth-methods').waitFor();assert(!await p.locator('#register-panel').isVisible());await p.locator('#tab-register').click();await p.locator('#register-panel:not(.hidden)').waitFor();assert(!await p.locator('#auth-methods').isVisible());assert.equal(c.filter(x=>x.action==='federado_config').length,1);});
  await scenario('Ingreso tiene enlace propio',{},async(p,c)=>{await p.goto(origin+'/ingresar');await p.locator('#auth-methods').waitFor();assert(!await p.locator('#login-panel').isVisible());await p.locator('#tab-login').click();await p.locator('#login-panel:not(.hidden)').waitFor();assert(!await p.locator('#auth-methods').isVisible());assert.equal(c.filter(x=>x.action==='federado_config').length,1);});
  await scenario('Verificación requerida en vinculación: pantalla exclusiva y envío explícito',{},async(p,c)=>{await p.goto(origin+'/ingresar');await p.locator('#auth-methods').waitFor();await p.evaluate(()=>showVerification245('local@fixture.invalid',true));await p.locator('#verification-panel').waitFor();assert(!await p.locator('#register-panel').isVisible());assert(!await p.locator('#login-panel').isVisible());assert(await p.locator('#verify-code').isVisible());assert.equal(c.filter(x=>x.action==='solicitar_verificacion').length,1);await p.locator('#verify-code').fill('123456');await p.locator('#verify-btn').click();await p.locator('#auth-methods').waitFor();assert(!await p.locator('#verification-panel').isVisible());assert.equal(c.filter(x=>x.action==='confirmar_verificacion').length,1);});
  await scenario('Registro externo sin contraseña adicional y vuelta a correo',{},async(p,c)=>{await p.goto(origin+'/crear-cuenta');await p.locator('#auth-methods').waitFor();assert(!await p.locator('#federated-providers').isVisible());await p.evaluate(()=>{federatedPending240={proveedor:'google.com',id_token:'fixture',mail:'externo@fixture.invalid',nombre:'Cuenta externa',correo_verificado:true};showAuthStep240('choice');});await p.locator('#federated-new').click();await p.locator('#register-panel').waitFor();assert(!await p.locator('#auth-methods').isVisible());assert(!await p.locator('#reg-clave').isVisible());assert(await p.locator('#reg-clave').isDisabled());assert(await p.locator('#reg-origen').isVisible());assert.equal(await p.locator('#reg-mail').inputValue(),'externo@fixture.invalid');await p.locator('#auth-back').click();await p.locator('#tab-register').click();assert(await p.locator('#reg-clave').isVisible());assert(await p.locator('#reg-clave').isEnabled());assert.equal(c.filter(x=>x.action==='federado_config').length,1);});
  for(const stored of [false,true])await scenario('Evento Free abre formulario; sesión '+stored,{stored,assigned:true},async(p,c)=>{await p.goto(origin+'/cargar-evento-free');if(!stored)await login(p);await p.locator('#panel-dashboard.active #eventos-free-panel:not(.hidden-panel)').waitFor();await p.waitForFunction(()=>document.getElementById('eventos-free-msg').hidden===true&&document.getElementById('evf-guardar').textContent.includes('Crear'));await p.waitForTimeout(150);assert.equal(c.filter(x=>x.action==='getFreeEventsPanelData').length,1);assert(!c.some(x=>x.action==='createfreeevent'));await p.locator('#evf-nombre').fill('Ensayo local sin guardar');});
  await scenario('Evento Free elige anunciante cuando hay varios',{stored:true,assigned:'multiple'},async(p,c)=>{await p.goto(origin+'/cargar-evento-free');await p.locator('#panel-seleccionar-anunciante.active').waitFor();assert(!c.some(x=>x.action==='getFreeEventsPanelData'));await openAdvertiser(p);await p.locator('#panel-dashboard.active #eventos-free-panel:not(.hidden-panel)').waitFor();});
  await scenario('Evento sin anuncio informa requisito',{},async(p,c)=>{await p.goto(origin+'/cargar-evento-free');await login(p);await p.locator('#panel-no-autorizado.active').waitFor();assert.match(await p.locator('#panel-no-autorizado .info-banner').textContent(),/anuncio vinculado/);assert(!c.some(x=>x.action==='getFreeEventsPanelData'));});
  for(const config of [{enabled:false},{role:'MANAGER'}])await scenario('Evento respeta permisos '+JSON.stringify(config),{stored:true,assigned:true,...config},async(p,c)=>{await p.goto(origin+'/cargar-evento-free');await p.locator('#panel-dashboard.active').waitFor();await p.waitForFunction(()=>document.getElementById('dashboard-ready-prompt').textContent.includes('no tiene habilitada'));assert(!c.some(x=>x.action==='getFreeEventsPanelData'));assert(!await p.locator('#eventos-free-panel').isVisible());});
  await scenario('PR125: revocación y restitución de consulta en sesión abierta',{stored:true,assigned:true},async(p,c,setStatus,setActions)=>{
   await p.goto(origin+'/cargar-evento-free');
   await p.locator('#panel-dashboard.active #eventos-free-panel:not(.hidden-panel)').waitFor();
   await p.waitForFunction(()=>document.getElementById('eventos-free-msg').hidden===true);
   const before=c.filter(x=>x.action==='session').length;
   setActions(['modificar_datos.consultar','modificar_datos.editar']);
   await p.evaluate(()=>{window.dispatchEvent(new Event('focus'));window.dispatchEvent(new Event('focus'));});
   await p.waitForFunction(()=>document.getElementById('tab-eventos-free').style.display==='none'&&document.getElementById('eventos-free-panel').classList.contains('hidden-panel'));
   assert.equal(c.filter(x=>x.action==='session').length,before+1);
   setActions(['modificar_datos.consultar','modificar_datos.editar','eventos_free.consultar']);
   await p.evaluate(()=>window.dispatchEvent(new Event('focus')));
   await p.waitForFunction(()=>document.getElementById('tab-eventos-free').style.display!=='none');
   assert.equal(c.filter(x=>x.action==='session').length,before+2);
   assert.equal(await p.evaluate(()=>localStorage.getItem('gld_suscriptor_token_v2')),'FIXTURE-TOKEN');
   await openAdvertiser(p,{tab:'#tab-eventos-free'});
   await p.locator('#eventos-free-panel:not(.hidden-panel)').waitFor();
   assert(!await p.locator('#evf-guardar').isVisible());
   setActions(['modificar_datos.consultar','modificar_datos.editar','eventos_free.consultar','eventos_free.crear']);
   await p.evaluate(()=>window.dispatchEvent(new Event('focus')));
   await p.locator('#evf-guardar').waitFor({state:'visible'});
   await setStatus(401);
   await p.evaluate(()=>window.dispatchEvent(new Event('focus')));
   await p.locator('#panel-login.active').waitFor();
   assert.equal(await p.evaluate(()=>localStorage.getItem('gld_suscriptor_token_v2')),null);
  });
  }
  // Two independent Chromium contexts exercise a real local WebSocket upgrade.
  // The local wire fixture does not represent Cloudflare billing or deployment.
  {
   const http=require('node:http'),{createHash}=require('node:crypto'),connections=[],counts={connections:0,messages:0};
   const server=http.createServer((req,res)=>{if(req.url==='/cargar-evento-free')return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(fs.readFileSync(path.join(root,'plataforma/login.html')));if(req.url==='/fixture'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end('<!doctype html><title>WebSocket fixture</title>');return;}res.writeHead(404).end();});
   server.on('upgrade',(req,socket)=>{
    const protocols=String(req.headers['sec-websocket-protocol']||'').split(',').map(x=>x.trim());
    if(req.url!=='/permissions/signal'||protocols.length!==4||protocols[0]!=='gld-permissions155'||!['account','roles'].includes(protocols[2])){socket.destroy();return;}
    socket.on('error',()=>{});socket.on('data',()=>{});
    const key=createHash('sha1').update(req.headers['sec-websocket-key']+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
    socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+key+'\r\nSec-WebSocket-Protocol: gld-permissions155\r\n\r\n');
    connections.push({socket,scope:protocols[2],token:protocols[3]});counts.connections++;
   });
   await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
   const contexts=await Promise.all([browser.newContext(),browser.newContext()]);
   try{
    const pages=await Promise.all(contexts.map(context=>context.newPage()));
    const fixtureOrigin='http://127.0.0.1:'+server.address().port;
    const script=fs.readFileSync(path.join(root,'plataforma/sesion-persistente.js'),'utf8').replace('https://login.liqkoargentina.workers.dev',fixtureOrigin);
    if(!process.env.GLD_ONLY_MUTATIONS){
    const handshakes=[];
    for(const [index,page] of pages.entries()){
     const cdp=await contexts[index].newCDPSession(page);await cdp.send('Network.enable');
     cdp.on('Network.webSocketHandshakeResponseReceived',event=>handshakes.push(event.response));
     await page.goto(fixtureOrigin+'/fixture');
     await page.addScriptTag({content:script});
     await page.evaluate(index=>{window.testRefresh=0;window.testPermissionHandle=window.gldPermissionSignal155({kind:'subscriber',token:()=> 'fixture-'+index,active:()=>true,enabled:()=>true,refresh:async()=>{window.testRefresh++;}});window.testPermissionHandle.connect();},index);
     await page.waitForFunction(()=>window.testPermissionHandle.connected()&&window.testRefresh===1);
     assert.deepEqual(connections.filter(c=>c.token==='fixture-'+index).map(c=>c.scope).sort(),['account','roles']);
    }
    assert.equal(counts.connections,4);
    assert.equal(handshakes.length,4);
    for(const result of handshakes){assert.equal(result.status,101);assert.equal(Object.entries(result.headers).find(([name])=>name.toLowerCase()==='sec-websocket-protocol')?.[1],'gld-permissions155');}
    const notify=()=>{for(const c of connections.filter(c=>c.scope==='roles'&&!c.socket.destroyed)){const message=Buffer.from('revalidate');c.socket.write(Buffer.concat([Buffer.from([0x81,message.length]),message]));counts.messages++;}};
    for(let i=2;i<=4;i++){notify();for(const page of pages)await page.waitForFunction(n=>window.testRefresh===n,i);}
    connections.find(c=>c.scope==='roles'&&c.token==='fixture-0').socket.destroy();
    await pages[0].waitForFunction(()=>window.testRefresh===5);
    assert.equal(counts.connections,5);
    notify();await pages[0].waitForFunction(()=>window.testRefresh===6);await pages[1].waitForFunction(()=>window.testRefresh===5);
    assert.equal(counts.messages,8);
    for(const page of pages)await page.evaluate(()=>window.testPermissionHandle.dispose());
    await pages[0].waitForTimeout(650);
    assert.equal(counts.connections,5);
    console.log('PASS PR125: WebSocket local real, dos contextos, reconexión sin foco; '+JSON.stringify({...counts,revalidations:[6,5]}));
    }
    const {setupRoles192}=await import('../observabilidad/access-fixture201.mjs');
    const {source}=await import('../observabilidad/worker-source.mjs');
    const api=await import('data:text/javascript;base64,'+Buffer.from(source+'\nexport {ownerTeamRoute159,subscriberLoginV2,requestDb119,withPrivateCacheV46,issue2,issueSession,subscriberSession,roleRoutes155,roleActor192,advertiserActionGate155};').toString('base64'));
    const cleanup=[],h=setupRoles192({after:fn=>cleanup.push(fn)},api,true);
    const owner={id:'O',suscriptor_id:'O',anunciante_id:'X',rol:'PROPIETARIO',activo:true};
    h.rows.anunciantes.set('X',{id:'X',nombre:'Local'});
    h.rows.anunciantes_administracion.set('X',{id:'X',funcionalidades:'EVENTOS',revision_titularidad:'r1'});
    h.rows.suscriptor_anunciante.set('O',owner);
    // El Worker vigente exige sellos de fuente y autoridad de asignaciones
    // preparados antes de abrir las sesiones de ensayo.
    await h.sourceDb.prepareRelationshipAuthority192();
    await api.roleActor192(h.env,{kind:'prepare-authorization',legacy267:true});
    const auth=token=>({Authorization:'Bearer '+token,'Content-Type':'application/json'});
    const principal=await api.issue2(h.env,{sid:'P',rol:'SUPERADMIN_PRINCIPAL',persistent:true,sv:0});
    const url=new URL(fixtureOrigin+'/superadmin/roles');
    const roles=(token,body)=>api.roleRoutes155({env:h.env,db:h.sourceDb,url,path:url.pathname,request:new Request(url,{headers:auth(token),method:body?'POST':'GET',body:JSON.stringify(body)})});
    const policy=await (await roles(principal)).json();
    const editor=pages[0];
    await editor.goto(fixtureOrigin+'/fixture');
    await editor.route(url.href,async route=>{
     const req=route.request(),response=await roles(req.headers().authorization.slice(7),req.postDataJSON());
     await route.fulfill({status:response.status,json:await response.json()});
    });
    const save=async actions=>{
     const result=await editor.evaluate(async ({token,body})=>{
      const r=await fetch('/superadmin/roles',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)});
      return {ok:r.ok,data:await r.json()};
     },{token:principal,body:{revision:policy.revision,roles:policy.roles,advertiserActions:{...policy.advertiserActions,PROPIETARIO:actions}}});
     assert(result.ok,JSON.stringify(result.data));policy.revision=result.data.revision;
    };
    const send=h.roleSignals.push.bind(h.roleSignals);
    h.roleSignals.push=message=>{
     const frame=Buffer.from(message);
     for(const c of connections.filter(c=>c.scope==='roles'&&!c.socket.destroyed&&!c.token.startsWith('fixture-')))c.socket.write(Buffer.concat([Buffer.from([129,frame.length]),frame]));
     return send(message);
    };
    const token=await api.issueSession(h.env,{sid:'FIXTURE',sv:0,auth:[{anunciante_id:'A',anunciante_nombre:'Local',activo:true,rol:'PROPIETARIO',administracion:{funcionalidades:'EVENTOS_FREE'},configuracion_funcionalidades:{EVENTOS_FREE:{activo:true}}}]});
    const live={origin:fixtureOrigin,script,token,session:authorization=>api.subscriberSession({env:h.env,request:new Request(fixtureOrigin,{headers:{authorization}})})};
    const gate=()=>api.advertiserActionGate155({env:h.env,url:new URL(fixtureOrigin+'/events-new'),path:'/events-new',request:new Request(fixtureOrigin+'/events-new',{method:'POST',headers:auth(token),body:JSON.stringify({advertiserId:'A',action:'createFreeEvent'})})});
    const full=policy.advertiserActions.PROPIETARIO,limited=full.filter(key=>key!=='eventos_free.crear');
    await scenario('PR125: cambio real de matriz y acción Free con token abierto',{live},async page=>{
     await page.goto(fixtureOrigin+'/cargar-evento-free');
     const button=page.locator('#evf-guardar');
     await button.waitFor({state:'visible'});
     assert.equal(await gate(),null);
     await page.waitForFunction(()=>document.getElementById('eventos-free-msg').hidden===true);
     await save(limited);await button.waitFor({state:'hidden'});assert.equal((await gate()).status,403);
     await save(full);await button.waitFor({state:'visible'});assert.equal(await gate(),null);
    });
    const gh=pages[1],html=fs.readFileSync(path.join(root,'plataforma/administracion.html'),'utf8');
    const admin=await api.issue2(h.env,{sid:'A',rol:'ADMIN_LOCAL',perfil:'ADMINISTRADOR',permisos:{acciones:['Eventos.aprobar']},role_revision:policy.revision,sv:0,persistent:true});
    await gh.goto(fixtureOrigin+'/fixture');
    await gh.setContent('<main id="app">Panel</main><div id="login" style="display:none"><span id="loginMsg"></span></div><p id="ghSesionConexionEstado"></p>');
    await gh.route(url.href,async route=>{
     const response=await roles(route.request().headers().authorization.slice(7));
     await route.fulfill({status:response.status,json:await response.json()});
    });
    await gh.addScriptTag({content:script});
    await gh.addScriptTag({content:"window.GLD_ADMIN_WORKER_INFO195={permission_signal155:true};let TOKEN="+JSON.stringify(admin)+",GH_ADMIN_ACCESS={rol:'ADMIN_LOCAL'};const API=location.origin+'/superadmin';\n"+html.slice(html.indexOf('async function ghAdminRequestRaw143('),html.indexOf('let GH_EDIT_BASE=null;'))+"\nghPermissionSignal155.connect();"});
    await gh.waitForFunction(()=>ghPermissionSignal155.connected());
    const own=await roles(admin);
    assert.equal(own.status,200);
    assert.deepEqual(await own.json(),{success:true,perfil:'ADMINISTRADOR',acciones:policy.roles.ADMINISTRADOR.filter(key=>key==='Eventos.aprobar')});
    assert.equal((await roles(admin,{roles:policy.roles,revision:policy.revision})).status,403);
    await save(limited);
    await gh.locator('#login').waitFor({state:'visible'});
    assert.equal((await roles(admin)).status,401);
    console.log('PASS PR125: Gran Hermano revoca revisión con dos sesiones y matriz real');
    const ownerToken=await api.issueSession(h.env,{sid:'O',sv:0,auth:[owner]});
    await editor.route(u=>u.origin===fixtureOrigin&&['/commerce/team','/commerce/team/search','/commerce/team/responsables'].includes(u.pathname),async route=>{
     const req=route.request(),url=new URL(req.url()),report=h.env.__gldRequestReport119={operations:{}};
     const request=new Request(url,{method:req.method(),headers:req.headers(),body:req.postData()});
     const db=api.withPrivateCacheV46(api.requestDb119(h.sourceDb,report),h.env);
     const cache={get:async key=>key==='admin:index:subscribers:v2'?{results:[h.rows.suscriptores.get('A')]}:null};
     try{
      const response=await api.ownerTeamRoute159({request,url,path:url.pathname,db,env:h.env,cache});
      await route.fulfill({status:response.status,json:await response.json()});
     }catch(error){await route.fulfill({status:error.status||500,json:{message:error.message}});}
    });
    await editor.setContent('<details id="equipo-anunciante159"><summary>Equipo</summary><div id="equipo-contenido159"></div></details>');
    await editor.addScriptTag({path:path.join(root,'plataforma/equipo-anunciante159.js')});
    await editor.evaluate(token=>window.GLD_EQUIPO159.mount({base:location.origin,aid:'X',role:'PROPIETARIO',headers:()=>({Authorization:'Bearer '+token})}),ownerToken);
    await editor.locator('summary').click();
    await editor.locator('#equipo-buscar159').fill('a@example.invalid');
    const search=editor.waitForResponse(r=>new URL(r.url()).pathname==='/commerce/team/search');
    await editor.locator('#equipo-boton-buscar159').click();
    const found=await search;
    assert.equal(found.status(),200,await found.text());
    assert.equal((await found.json()).results[0].suscriptor_id,'A');
    await editor.locator('#equipo-busqueda159 button').click();
    await editor.locator('#equipo-rol159').selectOption('MANAGER');
    await editor.locator('#equipo-funciones159 input[data-action][value="eventos.consultar"]').check();
    const edit=editor.locator('#equipo-funciones159 input[data-action][value="eventos.editar"]');
    let previous;
    const checkEdit=async token=>{
     const url=new URL(fixtureOrigin+'/events-new');
     const request=new Request(url,{method:'POST',headers:auth(token),body:JSON.stringify({advertiserId:'X',action:'updateVipEvent',payload:{evento_id:'E'}})});
     return (await api.advertiserActionGate155({request,url,path:url.pathname,env:h.env}))?.status||200;
    };
    for(const [active,allowed] of [[true,true],[true,false],[true,true],[false,true]]){
     await edit.setChecked(allowed);
     await editor.locator('#equipo-activo159').setChecked(active);
     const pending=editor.waitForResponse(r=>r.url().includes('/team/responsables'));
     await editor.locator('#equipo-form159 [type=submit]').click();
     const response=await pending;
     assert.equal(response.status(),200,await response.text());
     if(previous)assert.equal(await checkEdit(previous),401);
     const login=await api.subscriberLoginV2({env:h.env,db:{...h.sourceDb,loginAccount:async()=>h.rows.suscriptores.get('A')},body:{mail:'a@example.invalid',clave:'NO_PERSISTIR'}});
     assert(login.success,login.message);
     previous=login.token;
     assert.equal(await checkEdit(previous),active&&allowed?200:403);
    }
    for(const width of [390,1280]){
     await editor.setViewportSize({width,height:844});
     await editor.locator('#equipo-rol159').selectOption('ADMINISTRADOR');
     assert(await editor.locator('#equipo-funciones159 input[value="modificar_datos.editar"]').count()>0,'Administrador: edición de información disponible');
     await editor.locator('#equipo-rol159').selectOption('MANAGER');
     assert.equal(await editor.locator('#equipo-funciones159 input[value^="modificar_datos."]').count(),0);
     assert.equal(await editor.locator('#equipo-acciones159').count(),0);
     const group=editor.locator('#equipo-funciones159 fieldset').filter({has:editor.locator('input[value="eventos.editar"]')});
     const all=group.locator('input:not([data-action])');await all.check();
     assert(await group.locator('input[data-action]').evaluateAll(nodes=>nodes.every(n=>n.checked)));
     await all.uncheck();assert(await group.locator('input[data-action]').evaluateAll(nodes=>nodes.every(n=>!n.checked)));
    }
    for(const role of ['ADMINISTRADOR','MANAGER']){
     await editor.evaluate(({token,role})=>window.GLD_EQUIPO159.mount({base:location.origin,aid:'X',role,headers:()=>({Authorization:'Bearer '+token})}),{token:previous,role});
     assert(await editor.locator('#equipo-anunciante159').isHidden());
    }
    console.log('PASS PR157: Equipo, búsqueda, ciclo individual y agrupación en móvil/escritorio');
    h.rows.suscriptores.set('B',{id:'B',suscriptor_id:'B',activo:true});
    await api.roleActor192(h.env,{kind:'prepare-authorization'});
    const matrix=(await h.call('roles')).body;
    const allowed=matrix.asignables.ADMINISTRADOR;
    const commercial=['Territorio.consultar','Comercial.consultar','Comercial.calcular'];
    assert.equal((await h.call('roles',{},true,{roles:{...matrix.roles,ADMINISTRADOR:allowed,LIDER_TERRITORIAL:commercial,ASESOR_COMERCIAL:commercial},revision:matrix.revision})).status,200);
    const territorial={paises:[{pais_id:'ARG',nombre:'Argentina'},{pais_id:'CHI',nombre:'Chile'}],provincias:[{provincia_id:'BUE',pais_id:'ARG',nombre:'Buenos Aires'},{provincia_id:'CBA',pais_id:'ARG',nombre:'Córdoba'},{provincia_id:'RM',pais_id:'CHI',nombre:'Metropolitana'}],ciudades:[{ciudad_id:'DOL',provincia_id:'BUE',nombre:'Dolores'},{ciudad_id:'BAL',provincia_id:'BUE',nombre:'Balcarce'},{ciudad_id:'COR',provincia_id:'CBA',nombre:'Córdoba'},{ciudad_id:'SAN',provincia_id:'RM',nombre:'Santiago'}]};
    h.setTerritory(territorial);
    const p=await contexts[0].newPage();
    await p.exposeFunction('ghAdminRequest_',async(path,data={},method='GET')=>{
     const r=await h.call(path.slice(1),method==='GET'?data:{},true,method==='GET'?null:data);
     if(r.status!==200)throw Error(JSON.stringify(r.body));return r.body;});
    await p.setContent('<section id="ghRolesReglas183"></section><div id="ghRolesEstado183"></div><button id="ghRolesGuardar183">Guardar</button><div id="ghRolesIndividual183"></div>');
    await p.addScriptTag({content:"let GH_ADMIN_ACCESS={rol:'SUPERADMIN_PRINCIPAL'},GH_ROLES_PACK183=null;const esc=String,informarAltura=()=>{};let territoryLoads=0;window.GLD_CATALOGO_TERRITORIAL={load:async()=>{territoryLoads++;return "+JSON.stringify(territorial)+"}};window.GLD_CIUDAD_ETIQUETA={label:c=>c.ciudad_id};"+html.slice(html.indexOf('const GH_INTERNAL_LABELS183='),html.indexOf('let GH_ROLE_SEARCH183='))+html.slice(html.indexOf('function ghRolesLabel183('),html.indexOf('async function ghRolesGuardar183('))});
    await p.evaluate(async()=>{await ghRolesCargar183();await ghRolesCargarAsignacion183();});
    assert.deepEqual([...allowed].sort(),[...matrix.operativos].sort());
    const expectedCatalog=Object.entries(matrix.catalogo).flatMap(([group,actions])=>actions.map(action=>group+'.'+action)).filter(key=>matrix.clasificacion[key].estado==='DELEGABLE').sort();
    for(const role of matrix.matriz.internos.map(row=>row.rol)){
     const selector='[data-gh-rule-role183="'+role+'"]';
     const keys=await p.locator(selector).evaluateAll(nodes=>nodes.map(n=>n.dataset.ghRuleAction183));
     assert.deepEqual(keys.sort(),expectedCatalog,role);
     const enabled=await p.locator(selector+':enabled').evaluateAll(nodes=>nodes.map(n=>n.dataset.ghRuleAction183));
     assert.deepEqual(enabled.sort(),[...matrix.asignables[role]].sort(),role);
    }

    for(const role of ['PROPIETARIO','ADMINISTRADOR','MANAGER']){
     const selector='[data-gh-action-role155="'+role+'"]';
     const keys=await p.locator(selector).evaluateAll(nodes=>nodes.map(n=>n.dataset.ghActionKey155));
     assert.deepEqual(keys.sort(),[...matrix.advertiserActionSupported[role]].sort(),role);
     const enabled=await p.locator(selector+':enabled').evaluateAll(nodes=>nodes.map(n=>n.dataset.ghActionKey155));
     assert.deepEqual(enabled.sort(),matrix.advertiserActionSupported[role].filter(key=>role!=='PROPIETARIO'||!matrix.advertiserActionLocked.includes(key)).sort(),role);
    }
    assert.equal(await p.locator('[data-gh-rule-role183="SUPERADMIN"]:enabled').count(),0);
    assert.equal(await p.locator('[data-gh-rule-role183="MODERADOR"],[data-gh-rule-role183="VENDEDOR"]').count(),0);
    assert.equal(await p.locator('#ghRolesReglas183>details').count(),6);
     const result=await p.evaluate(async actions=>{
     const f=document.querySelector('#ghAsignacion155'),inputs=f.elements;
     inputs.sid.value='B';
     const read=()=>f.onsubmit({preventDefault(){}});
     await read();
     const check=(kind,id)=>f.querySelector('[data-role-territory-kind155="'+kind+'"][value="'+id+'"]');
     const selected=()=>[...f.querySelectorAll('[data-role-territory-kind155="ciudad"]:checked')].map(n=>n.value).sort().join(',');
     const before=territoryLoads;
     for(const role of ['ADMINISTRADOR','LIDER_TERRITORIAL','ASESOR_COMERCIAL']){
      inputs.perfil.value=role;inputs.perfil.onchange();
      if(f.querySelector('select[name="ciudades"]')||f.querySelector('[data-role-territory155]').contains(inputs.activo))throw Error('Selector obsoleto o acceso mezclado');
      check('pais','ARG').click();
      if(selected()!=='BAL,COR,DOL'||!check('provincia','BUE').checked||!check('ciudad','DOL').disabled)throw Error(role+' país completo con herencia');
      check('pais','ARG').click();
      check('ciudad','DOL').click();check('ciudad','BAL').click();
      if(!check('provincia','BUE').indeterminate||check('provincia','BUE').checked||!check('pais','ARG').indeterminate)throw Error(role+' ciudades históricas no deben convertirse en provincia');
      check('provincia','BUE').click();
      if(selected()!=='BAL,DOL'||!check('provincia','BUE').checked||check('pais','ARG').checked)throw Error(role+' provincia completa');
      check('pais','CHI').click();check('ciudad','COR').click();
      if(selected()!=='BAL,COR,DOL,SAN')throw Error(role+' selección múltiple en tres niveles');
      inputs.activo.click();
      if(selected()!=='BAL,COR,DOL,SAN')throw Error(role+' acceso no debe cambiar jurisdicción');
      check('provincia','BUE').click();
      if(selected()!=='BAL,COR,DOL,SAN'||check('ciudad','DOL').disabled)throw Error(role+' conserva ciudades elegidas individualmente');
     }
     if(territoryLoads!==before)throw Error('Selección territorial hizo una consulta adicional');
     inputs.perfil.value='ADMINISTRADOR';inputs.perfil.onchange();
      for(const action of actions){
      const checks=[...f.querySelectorAll('[data-actions] input[data-gh-role-item183]')];
      if(!checks.some(c=>c.value===action))throw Error('sin acción '+action+' '+f.innerText.slice(-180));
      checks.forEach(c=>c.checked=c.value===action);
      inputs.activo.checked=true;if(!check('ciudad','DOL').checked)check('ciudad','DOL').click();
      await f.querySelector('[data-save]').onclick();
      await read();
      const current=[...f.querySelectorAll('[data-actions] input[data-gh-role-item183]:checked')];
      if(current.length!==1||current[0].value!==action)throw Error(action+': '+f.innerText.slice(-150));
      if(selected()!=='DOL'||!check('provincia','BUE').indeterminate||!check('pais','ARG').indeterminate)throw Error('No se restauró la jurisdicción guardada');
     }
     check('ciudad','DOL').click();check('pais','ARG').click();
     await f.querySelector('[data-save]').onclick();await read();
     if(!check('pais','ARG').checked||!check('ciudad','DOL').disabled||selected()!=='BAL,COR,DOL')throw Error('No restauró la concesión dinámica guardada');
     check('pais','ARG').click();check('ciudad','DOL').click();
     await f.querySelector('[data-save]').onclick();await read();
     if(selected()!=='DOL'||check('pais','ARG').checked)throw Error('No restauró la concesión individual');
     return actions.length;
    },allowed);
    assert.equal(result,allowed.length);
    await p.evaluate(async matrix=>{
     const host=document.createElement('div');document.body.append(host);
     GH_ADMIN_ACCESS={rol:'ADMIN_LOCAL',perfil:'ADMINISTRADOR',ciudades:['DOL'],permisos:{acciones:['Personal.modificar']}};
     const f=ghRolesAsignacion155(host,matrix,false);f.elements.sid.value='B';await f.onsubmit({preventDefault(){}});
     const leaves=[...f.querySelectorAll('[data-role-territory-kind155="ciudad"]')];
     if(leaves.length!==1||leaves[0].value!=='DOL'||!leaves[0].checked)throw Error('Jurisdicción delegada o asignación existente incorrecta');
     const country=f.querySelector('[data-role-territory-kind155="pais"]');
     if(country.checked||!country.disabled||!country.indeterminate)throw Error('Un alcance individual no puede conceder un país dinámico');
     country.click();
     if(!leaves[0].checked||leaves[0].disabled)throw Error('El alcance individual delegado debe conservar su ciudad');
     host.remove();GH_ADMIN_ACCESS={rol:'SUPERADMIN_PRINCIPAL'};
    },matrix);
    // Los seis desplegables y los perfiles internos se prueban con el mismo DOM y autoridad a ambas resoluciones.
    for(const width of [390,1280]){
     await p.setViewportSize({width,height:844});
     const expected=['Administrador de Plataforma','Líder Territorial','Asesor Comercial','Propietario','Administrador de Anuncio','Manager'];
     assert.deepEqual(await p.locator('#ghRolesReglas183>details>summary').allTextContents(),expected);
     for(let index=0;index<expected.length;index++){
      const details=p.locator('#ghRolesReglas183>details').nth(index);
      await details.locator(':scope > summary').click();
      assert(await details.locator('[data-gh-role-group183]').first().isVisible());
      await details.locator(':scope > summary').click();
     }
     for(const perfil of ['ADMINISTRADOR','LIDER_TERRITORIAL','ASESOR_COMERCIAL']){
      await p.evaluate(async perfil=>{GH_ADMIN_ACCESS={rol:'ADMIN_LOCAL',perfil,permisos:{acciones:[]}};await ghRolesCargar183(true);},perfil);
      assert.equal(await p.locator('#ghRolesReglas183 input:enabled').count(),0,perfil);
      assert(await p.locator('#ghRolesGuardar183').isDisabled());
     }
     await p.evaluate(async()=>{GH_ADMIN_ACCESS={rol:'SUPERADMIN_PRINCIPAL'};await ghRolesCargar183(true);});
    }
    report.push({name:'Matriz individual GH con autoridad SQLite',result:'PASS',acciones:result,viewports:[390,1280],roles:7});
    console.log('PASS PR157: matriz GH, asignaciones individuales y seis matrices en móvil/escritorio');
    cleanup.forEach(fn=>fn());
   }finally{for(const c of connections)c.socket.destroy();await Promise.all(contexts.map(context=>context.close()));await new Promise(resolve=>server.close(resolve));}
  }
  // Chromium ejecuta las funciones reales de Gran Hermano, aisladas de la carga de catálogos.
  {
   const context=await browser.newContext({serviceWorkers:'block'}),page=await context.newPage();
   const calls=[],errors=[];let authorized=true;
   page.on('pageerror',error=>errors.push(error.message));
   const html=fs.readFileSync(path.join(root,'plataforma/administracion.html'),'utf8');
   const start=html.indexOf('async function ghAdminRequestRaw143('),end=html.indexOf('let GH_EDIT_BASE=null;',start);
   assert(start>=0&&end>start);
   try{
    await context.route('https://fixture.invalid/**',async route=>{
     const u=new URL(route.request().url());
     if(u.pathname==='/gh-fixture')return route.fulfill({contentType:'text/html',body:'<main id="app" style="display:block">Panel delegado</main><div id="login" style="display:none"><span id="loginMsg"></span></div><p id="ghSesionConexionEstado"></p>'});
     assert.equal(u.pathname,'/superadmin/roles');
     calls.push(route.request().headers().authorization);
     return route.fulfill({status:authorized?200:401,json:authorized?{success:true}:{success:false,message:'Cambiaron los permisos del rol. Volvé a iniciar sesión.'}});
    });
    await page.goto(origin+'/gh-fixture');
    await page.addScriptTag({content:`let TOKEN='GH-FIXTURE',GH_ADMIN_ACCESS={rol:'ADMIN_LOCAL'};const API=location.origin+'/superadmin';localStorage.setItem('gld_superadmin_token',TOKEN);\n`+html.slice(start,end)});
    await page.evaluate(()=>Promise.all([ghRevalidarSesion155(),ghRevalidarSesion155()]));
    assert.equal(calls.length,1);assert(await page.locator('#app').isVisible());
    authorized=false;
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await page.locator('#login').waitFor({state:'visible'});
    assert.equal(calls.length,2);assert(!await page.locator('#app').isVisible());
    assert.equal(await page.evaluate(()=>localStorage.getItem('gld_superadmin_token')),null);
    assert.deepEqual(errors,[]);assert(calls.every(x=>x==='Bearer GH-FIXTURE'));
    report.push({name:'PR125: Gran Hermano delegado cierra sesión revocada al recuperar foco (funciones reales, API simulada)',result:'PASS',calls:calls.length});
    console.log('PASS PR125: Gran Hermano delegado retira acceso revocado en Chromium');
   }finally{await context.close();}
  }
  fs.mkdirSync('test-results',{recursive:true});fs.writeFileSync('test-results/reclamo-directo.json',JSON.stringify({date:new Date().toISOString(),environment:'Chromium aislado; autoridad SQLite para cambios de matriz, demás datos de prueba, sin credenciales ni mutaciones reales',report},null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
