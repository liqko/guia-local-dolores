const {chromium}=require('playwright');
const {openAdvertiser}=require('./navigation.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..'),origin='https://fixture.invalid';
const person={suscriptor_id:'FIXTURE',nombre:'Cuenta de ensayo',mail:'cuenta@fixture.invalid'};
const report=[];
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.GLD_CHROME||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 async function scenario(name,{stored=false,status=200,assigned=false,enabled=true,role='PROPIETARIO'}={},run){
  const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'}),calls=[],errors=[];
  const relation=id=>({anunciante_id:id,anunciante_nombre:'Anunciante '+id,rol:role,permisos_definidos:true,permisos:'',administracion:{funcionalidades:'EVENTOS_FREE'},configuracion_funcionalidades:{EVENTOS_FREE:{activo:enabled}}});
  const relations=assigned?(assigned==='multiple'?[relation('A'),relation('B')]:[relation('A')]):[];
  if(stored)await context.addInitScript(p=>{if(!sessionStorage.getItem('seeded')){localStorage.setItem('gld_suscriptor_session_v2',JSON.stringify(p));localStorage.setItem('gld_suscriptor_token_v2','FIXTURE-TOKEN');sessionStorage.setItem('seeded','1');}},person);
  await context.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.origin===origin){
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
    if(u.pathname==='/territory/public')data={success:true,paises:[{pais_id:'ARG',nombre:'Argentina'}],provincias:[{provincia_id:'BUE',nombre:'Buenos Aires',pais_id:'ARG'}],ciudades:[{ciudad_id:'DOL',nombre:'Dolores',provincia_id:'BUE'}]};
    if(u.pathname==='/publication/confirmed'){const city=u.searchParams.get('ciudad_id');data={city,revision:1,confirmedCutoff:1000,validator:'a'.repeat(64),hasVetoes:false,stale:false,modules:Object.fromEntries(Object.entries(require(path.join(root,'plataforma','paquete-ciudad.js')).lists).map(([name,[field]])=>[name,{success:true,[field]:[]}]))};data.modules.guide.results=[{anunciante_id:'EXISTENTE',nombre:'Anuncio existente'},{anunciante_id:'OTRO',nombre:'Anuncio existente'}];}
    if(u.pathname==='/advertiser/terms')data={success:true,aceptada:true,version:'2026-10-11',aceptacion:{usuario_id:person.suscriptor_id,version:'2026-10-11'}};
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
  // Two independent Chromium contexts exercise a real local WebSocket upgrade.
  // The local wire fixture does not represent Cloudflare billing or deployment.
  {
   const http=require('node:http'),{createHash}=require('node:crypto'),connections=[],counts={connections:0,messages:0};
   const server=http.createServer((req,res)=>{if(req.url==='/fixture'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end('<!doctype html><title>WebSocket fixture</title>');return;}res.writeHead(404).end();});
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
  fs.mkdirSync('test-results',{recursive:true});fs.writeFileSync('test-results/reclamo-directo.json',JSON.stringify({date:new Date().toISOString(),environment:'Chromium aislado; API simulada, sin credenciales ni mutaciones reales',report},null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
