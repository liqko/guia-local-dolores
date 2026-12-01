// Navegador aislado, datos públicos reales; no crea cuentas ni modifica fichas.
const {chromium}=require('playwright');
const {createServer}=require('node:http');
const {readFile,writeFile,mkdir,mkdtemp,cp,rm}=require('node:fs/promises');
const {createHash}=require('node:crypto');
const assert=require('node:assert/strict');
const path=require('node:path');
const {tmpdir}=require('node:os');
const LIVE='https://anunciantes-guialocal.web.app';
const CITY='DOL (BUE - ARG)';
const query='?pais_id=ARG&provincia_id=BUE&ciudad_id='+encodeURIComponent(CITY)+'&ciudad=Dolores';
const mode=process.argv[2]||'public';
const candidate=mode==='candidate';
const generic=process.argv.includes('--generic');
const institutionalOnly=process.argv.includes('--institutional-only');
let fixture;
const report={mode,started:new Date().toISOString(),scope:'Carcasa y Eventos públicos sin sesión, Chrome aislado, service worker habilitado. No mide autenticación ni facturación.',steps:[]};
const remote=new Map();
async function fromLive(p){
 if(!remote.has(p))remote.set(p,(async()=>{
  const r=await fetch(LIVE+p,{signal:AbortSignal.timeout(30000)});
  assert(r.ok,'Origen público '+p+' HTTP '+r.status);
  return {body:Buffer.from(await r.arrayBuffer()),type:r.headers.get('content-type')};
 })());
 return remote.get(p);
}
(async()=>{
 let server,stage,origin=LIVE;
 if(candidate){
  stage=await mkdtemp(path.join(tmpdir(),'gld-assets-'));
  await cp('plataforma',path.join(stage,'plataforma'),{recursive:true});
  if(!institutionalOnly)await writeFile(path.join(stage,'plataforma/territorio-cache.js'),(await fromLive('/plataforma/territorio-cache.js')).body);
  if(generic){fixture=await require('./preparar-publicacion-generica.cjs')(stage,fromLive,CITY);report.fixture={...fixture,old:undefined};}
  const {versionarRecursos}=await import('../../scripts/versionar-recursos-publicos.mjs');
  report.assets=await versionarRecursos(stage);
  // El servidor usa archivos candidatos y la publicación real, sin fichas ficticias.
  server=createServer(async(req,res)=>{
   try{
    let p=new URL(req.url,'http://localhost').pathname;
    if(p==='/descubrir')p='/plataforma/carcasa.html';
    let body,type;
    if(!institutionalOnly&&!generic&&(p==='/plataforma/territorio-cache.js'||p.startsWith('/plataforma/paquetes-ciudad/'))){
     ({body,type}=await fromLive(p));
    }else{
     body=await readFile(path.join(stage,p));
     type=({'html':'text/html','js':'text/javascript','json':'application/json','css':'text/css','webp':'image/webp','svg':'image/svg+xml','png':'image/png','jpg':'image/jpeg','txt':'text/plain; charset=utf-8'})[p.split('.').at(-1)]||'application/octet-stream';
    }
    const etag='"'+createHash('sha256').update(body).digest('hex')+'"';
    const headers={'Content-Type':type,'ETag':etag,'Cache-Control':p.startsWith('/plataforma/assets/app/')?'public, max-age=31536000, immutable':'no-cache, max-age=0, must-revalidate'};
    if(req.headers['if-none-match']===etag){res.writeHead(304,headers);return res.end();}
    res.writeHead(200,headers);res.end(body);
   }catch(error){res.writeHead(404);res.end();}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  origin='http://127.0.0.1:'+server.address().port;
 }
 const browser=await chromium.launch({executablePath:process.env.GLD_CHROME,headless:true,args:['--no-sandbox']});
 try{
  async function checkInstitutional(){
   // Perfil persistente: medir transferencia HTTP del navegador sin intervención del SW.
   const profile=await mkdtemp(path.join(tmpdir(),'gld-institutional-profile-'));
   let ctx;
   try{
    const launch=()=>chromium.launchPersistentContext(profile,{executablePath:process.env.GLD_CHROME,headless:true,args:['--no-sandbox'],serviceWorkers:'block'});
    ctx=await launch();
    let tab=ctx.pages()[0]||await ctx.newPage();
    report.institutional=[];
    async function visit(name,reload=false){
     if(reload)await tab.reload({waitUntil:'load'});else await tab.goto(origin+'/plataforma/'+name+'.html'+(name==='carcasa'?query:''),{waitUntil:'load',timeout:60000});
     await tab.locator('#gldPieGlobal').scrollIntoViewIfNeeded();
     await tab.waitForFunction(()=>{
      const root=document.querySelector('#gldPieGlobal')?.shadowRoot;
      const logo=document.querySelector('#gldMarcaGlobal img');
      return logo?.complete&&logo.naturalWidth&&root?.querySelector('link')?.sheet&&Array.from(root.querySelectorAll('img')).every(img=>img.complete&&img.naturalWidth);
     });
     assert.equal(await tab.locator('#gldPieGlobal iframe').count(),0);
     assert.equal(await tab.locator('#gldPieGlobal .gld-footer-socials a').count(),5);
     const assets=await tab.evaluate(()=>performance.getEntriesByType('resource').filter(entry=>
      /\/assets\/app\/[^/]+-(?:marca-global|pie[-.]|logo-guia-local|fondo-ciudad)/.test(entry.name)
     ).map(entry=>({file:new URL(entry.name).pathname,bytes:entry.transferSize,body:entry.encodedBodySize})));
     assert.equal(new Set(assets.map(entry=>entry.file)).size,13,'Marca, estilos, fragmento y gráficos compartidos');
     assert(assets.some(a=>a.file.endsWith('-logo-guia-local.webp')));
     assert(assets.some(a=>a.file.endsWith('-fondo-ciudad.webp')));
     const first=report.institutional[0];
     if(first){
      assert.deepEqual(assets.map(a=>a.file).sort(),first.assets.map(a=>a.file).sort());
      assert(assets.every(a=>a.bytes===0),'Reutilización institucional sin transferencia: '+name);
     }else assert(assets.every(a=>a.bytes>0),'Primera visita fría');
     report.institutional.push({page:name,reload,assets,transfer:assets.reduce((n,a)=>n+a.bytes,0)});
     console.log(JSON.stringify(report.institutional.at(-1)));
    }
    for(const name of ['inicio','carcasa','login','administracion','suscriptores'])await visit(name);
    await visit('suscriptores',true);
    await ctx.close();ctx=await launch();tab=ctx.pages()[0]||await ctx.newPage();
    await visit('inicio');
    report.institutionalReopened=true;
   }finally{await ctx?.close();await rm(profile,{recursive:true,force:true});}
  }
  if(candidate&&institutionalOnly){await checkInstitutional();return;}
  const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'allow'});
  let rows=[],pending=[],errors=[];
  context.on('requestfinished',request=>{
   const row={url:request.url(),method:request.method(),resource:request.resourceType(),serviceWorker:!!request.serviceWorker()};
   rows.push(row);
   pending.push((async()=>{
    try{
     const r=await request.response();row.status=r.status();row.fromServiceWorker=r.fromServiceWorker();
     const sizes=await request.sizes();row.bodyBytes=sizes.responseBodySize>=0?sizes.responseBodySize:null;row.headerBytes=sizes.responseHeadersSize>=0?sizes.responseHeadersSize:null;
     const h=await r.allHeaders();row.workerVersion=h['x-gld-worker-version']||null;
     row.requestId=h['x-gld-request-id']||null;
     row.consumption=h['x-gld-consumption']?JSON.parse(decodeURIComponent(h['x-gld-consumption'])):null;
    }catch(e){row.measurementError=String(e);}
   })());
  });
  context.on('requestfailed',r=>rows.push({url:r.url(),method:r.method(),failed:r.failure()?.errorText}));
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  async function finish(action){
   await page.waitForTimeout(1800);await Promise.all(pending);
   const worker=rows.filter(r=>new URL(r.url).hostname==='login.liqkoargentina.workers.dev');
   const hosting=rows.filter(r=>new URL(r.url).origin===origin);
   const timings=[];
   for(const frame of page.frames())try{timings.push(...await frame.evaluate(()=>[...performance.getEntriesByType('resource'),...performance.getEntriesByType('navigation')].map(e=>({url:e.name,start:performance.timeOrigin+e.startTime,transfer:e.transferSize,encoded:e.encodedBodySize,decoded:e.decodedBodySize,type:e.entryType}))));}catch{}
   const step={action,at:new Date().toISOString(),workerRequests:worker.length,workerPaths:worker.map(r=>new URL(r.url).pathname),hostingRequests:hosting.length,hostingBodyBytesObserved:hosting.reduce((n,r)=>n+(r.bodyBytes||0),0),hostingBodyBytesUnknown:hosting.filter(r=>r.bodyBytes==null).length,timings,rows,errors:[...errors]};
   report.steps.push(step);console.log(JSON.stringify({...step,rows:undefined,timings:undefined}));rows=[];pending=[];errors=[];
   return step;
  }
  async function guideReady(){
   await page.frameLocator('#moduloCentralFrame').locator('#contenedor').waitFor({state:'attached',timeout:30000});
   await page.waitForFunction(()=>window.GLD_PAQUETE_CIUDAD?.get);
   const book=await page.evaluate(city=>window.GLD_PAQUETE_CIUDAD.get(city),CITY);
   assert(book?.modules?.events?.success===true,'Libro real de Dolores');
   return book;
  }
  await page.goto(origin+'/descubrir'+query,{waitUntil:'load',timeout:60000});
  const book=await guideReady();report.revision=book.revision;
  const first=await finish('carcasa: primera apertura sin copia');
  if(generic)assert.equal(first.workerRequests,0,'Carcasa obtiene Efemérides del libro');
  await page.reload({waitUntil:'load'});await guideReady();
  const reload=await finish('carcasa: recarga con copia vigente');
  if(mode!=='baseline'){
   assert(!reload.workerPaths.includes('/'),'Sin consulta de versión al Worker');
   assert(!reload.rows.some(r=>r.url.includes('/paquetes-ciudad/')),'Sin nuevo paquete');
   assert(!reload.rows.some(r=>new URL(r.url).searchParams.has('_v')),'Sin URL aleatoria');
   assert(reload.timings.some(r=>r.url.includes('/plataforma/assets/app/')),'Recursos con revisión en URL');
   assert(reload.timings.filter(r=>r.url.includes('/plataforma/assets/app/')).every(r=>r.transfer===0),'Recursos inmutables reutilizados sin transferencia en la recarga');
  }
  // No se fabrican credenciales. Se comprueba la barrera y después se navega al
  // documento público dentro del marco para comprobar su lectura compartida.
  await page.locator('#modulosMenu').evaluate(el=>el.open=true);
  await page.locator('#moduloEventos').click();
  await page.locator('#gldSubscriberOverlay.activo').waitFor({timeout:5000});
  assert.equal(await page.locator('#moduloCentralFrame').getAttribute('data-modulo'),'guia');
  await page.locator('#gldSubscriberClose').click();
  const frame=page.frames().find(f=>f.parentFrame()===page.mainFrame()&&f.url().includes('anunciantes'));
  assert(frame,'Marco público de Guía');
  await frame.goto(origin+'/plataforma/eventos.html'+query,{waitUntil:'load'});
  await frame.waitForFunction(()=>!document.body.classList.contains('gld-modulo-preparando'),{timeout:20000});
  const count=await frame.evaluate(()=>eventosData.length);report.eventsShown=count;
  const events=await finish('eventos: abrir documento público en carcasa (sin login sintético)');
  if(generic)assert.equal(events.workerRequests,0,'Publicidad de Eventos en el libro');
  if(mode!=='baseline'){
   assert(!events.workerPaths.includes('/events-new'),'Eventos usa el libro');
   assert(!events.rows.some(r=>r.url.includes('/paquetes-ciudad/')),'Comparte el libro de Carcasa');
   const ids=new Set(book.modules.events.events.map(e=>String(e.evento_id||e.id)));
   assert((await frame.evaluate(()=>eventosData.map(e=>String(e.evento_id||e.id)))).every(id=>ids.has(id)),'Fichas de la publicación real');
  }
  await frame.locator('#search').fill('Dolores');await frame.locator('#search').fill('');
  const options=await frame.locator('#categoryFilter option').evaluateAll(o=>o.map(x=>x.value).filter(Boolean));
  if(options.length){await frame.locator('#categoryFilter').selectOption(options[0]);await frame.locator('#categoryFilter').selectOption('');}
  const filters=await finish('eventos: buscar y filtrar');assert.equal(filters.workerRequests,0);
  await frame.goto(origin+'/plataforma/eventos.html'+query,{waitUntil:'load'});
  await frame.waitForFunction(()=>!document.body.classList.contains('gld-modulo-preparando'));
  const again=await finish('eventos: volver a abrir');
  if(mode!=='baseline')assert(!again.workerPaths.includes('/events-new'));
  if(generic){
   assert.equal(again.workerRequests,0);
   await frame.goto(origin+'/plataforma/actividades.html'+query,{waitUntil:'load'});
   await frame.waitForFunction(()=>!document.body.classList.contains('gld-modulo-preparando'));
   assert.equal((await finish('actividades: datos y publicidad del libro')).workerRequests,0);
   await frame.goto(origin+'/plataforma/empleo.html'+query,{waitUntil:'load'});
   await frame.waitForFunction(()=>!!document.querySelector('#public-list')?.textContent.trim()&&!document.querySelector('#public-list').textContent.includes('Cargando'));
   assert.equal((await finish('empleo: abrir listado público')).workerRequests,0);
   await frame.locator('#f-q').fill('administración');await frame.locator('#buscar').click();
   await frame.locator('#f-q').fill('');await frame.locator('#buscar').click();
   assert.equal((await finish('empleo: buscar desde copia local')).workerRequests,0);
  }
  // Apertura directa con almacenamiento vacío, fuera de la carcasa.
  await context.close();
  const direct=await browser.newContext({serviceWorkers:'block'});const dp=await direct.newPage();let eventReads=0,books=0;
  direct.on('request',r=>{const u=new URL(r.url());if(u.pathname==='/events-new')eventReads++;if(u.pathname.includes('/paquetes-ciudad/'))books++;});
  await dp.goto(origin+'/plataforma/eventos.html'+query,{waitUntil:'load'});
  await dp.waitForFunction(()=>!document.body.classList.contains('gld-modulo-preparando'));
  if(mode!=='baseline'){assert.equal(eventReads,0);assert.equal(books,1);}
  report.direct={eventReads,books,events:await dp.evaluate(()=>eventosData.length)};
  const historical=book.modules.events.events.find(e=>/^\d{4}-\d{2}-\d{2}$/.test(e.fecha_desde||''));
  if(historical){
   await dp.clock.setFixedTime(new Date(historical.fecha_desde+'T15:00:00Z'));
   await dp.reload({waitUntil:'load'});
   await dp.waitForFunction(()=>!document.body.classList.contains('gld-modulo-preparando'));
   report.historical={clock:historical.fecha_desde,events:await dp.evaluate(()=>eventosData.length),reason:'Validar tarjetas reales vencidas sin crear ni alterar registros'};
   assert(report.historical.events>0,'Las fichas reales se presentan en su fecha vigente');
   await dp.locator('#events').getByText(historical.nombre_evento,{exact:true}).first().waitFor({timeout:5000});
   const readsBefore=eventReads;
   await dp.locator('#search').fill(historical.nombre_evento);
   assert((await dp.evaluate(()=>eventosFiltrados.length))>0,'Búsqueda de la ficha real');
   await dp.locator('#search').fill('');
   const categories=await dp.locator('#categoryFilter option').evaluateAll(opts=>opts.map(o=>o.value).filter(Boolean));
   if(categories.length){
    await dp.locator('#categoryFilter').selectOption(categories[0]);
    assert((await dp.evaluate(()=>eventosFiltrados.length))>0,'Categoría de fichas reales');
    await dp.locator('#categoryFilter').selectOption('');
   }
   assert.equal(eventReads,readsBefore,'Búsqueda y categoría no consultan Eventos');
   report.historical.filtersWithoutEventRequests=true;
  }
  await direct.close();
  if(candidate&&!generic)await checkInstitutional();
  if(generic){
   const upgrade=await browser.newContext({serviceWorkers:'block'}),up=await upgrade.newPage();let fetched=[];
   upgrade.on('request',r=>{if(r.url().includes('/paquetes-ciudad/'))fetched.push(r.url());});
   await up.goto(origin+'/plataforma/offline.html');
   await up.evaluate(book=>new Promise((resolve,reject)=>{const req=indexedDB.open('gld-paquetes-ciudad',1);req.onupgradeneeded=()=>req.result.createObjectStore('ciudades',{keyPath:'city'});req.onsuccess=()=>{const db=req.result,tx=db.transaction('ciudades','readwrite');tx.objectStore('ciudades').put(book);tx.oncomplete=()=>{db.close();resolve();};tx.onerror=reject;};req.onerror=reject;}),fixture.old);
   await up.goto(origin+'/descubrir'+query,{waitUntil:'load'});
   await up.waitForFunction(()=>!!window.GLD_PAQUETE_CIUDAD);
   const updated=await up.evaluate(city=>window.GLD_PAQUETE_CIUDAD.get(city),CITY);
   assert(updated.modules.employment);assert(updated.modules.ephemerides);assert.equal(fetched.length,1);assert(fetched[0].includes('/cambios-'));
   report.legacyUpgrade={requests:1,delta:true,modules:Object.keys(updated.modules).length};
   await upgrade.close();
  }
 }finally{
  await browser.close();server?.close();if(stage)await rm(stage,{recursive:true,force:true});
  report.finished=new Date().toISOString();
  await mkdir('test-results',{recursive:true});
  await writeFile('test-results/carcasa-eventos-'+mode+(institutionalOnly?'-institutional':'')+'.json',JSON.stringify(report,null,2));
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
