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
// Sólo la publicación autorizada del dictado necesita su comprobación productiva.
const publishedFiles=mode==='public'?require('node:child_process').execFileSync('git',['log','-1','--format=%(trailers:key=GLD-Hosting-Files,valueonly,unfold)'],{encoding:'utf8'}).trim().split(','):[];
const voicePublication=publishedFiles.includes('/plataforma/busqueda-voz.js');
const commercePublication=publishedFiles.includes('/plataforma/commerce-form.js');
const distributionPath='/publication/confirmed';
const isBookPath=p=>p===distributionPath||p.startsWith('/plataforma/paquetes-ciudad/');
const classifyBooks=rows=>{
 const paths=rows.map(r=>new URL(r.url).pathname).filter(p=>p.startsWith('/plataforma/paquetes-ciudad/'));
 const confirmations=rows.filter(r=>new URL(r.url).pathname===distributionPath);
 return {index:paths.filter(p=>p==='/plataforma/paquetes-ciudad/publicacion.json').length,packages:paths.filter(p=>p!=='/plataforma/paquetes-ciudad/publicacion.json').length+confirmations.filter(r=>r.edition!=='unchanged').length,confirmed:confirmations.length,unchanged:confirmations.filter(r=>r.edition==='unchanged').length};
};
let fixture,protocol=false,protocolBook,protocolDelta;
const physicalAssets=[];
const {validBook}=require('../../plataforma/paquete-ciudad.js');
const report={mode,started:new Date().toISOString(),scope:'Carcasa, módulos y consumos públicos sin sesión, Chrome aislado, service worker habilitado. No mide autenticación ni facturación.',steps:[]};
let checkpoint='inicio';
const mark=name=>{checkpoint=name;console.log('[Carcasa, módulos y consumos] '+name);};
const reportPath='test-results/carcasa-eventos-'+mode+'.json';
const fs=require('node:fs');
const watchdog=setTimeout(()=>{
 report.failure='Tiempo máximo excedido: '+checkpoint;
 report.finished=new Date().toISOString();
 fs.mkdirSync('test-results',{recursive:true});
 fs.writeFileSync(reportPath,JSON.stringify(report,null,2));
 console.error(report.failure);process.exit(1);
},mode==='public'?240000:480000);
async function bounded(name,fn,ms=30000){
 mark(name);let timer;
 try{return await Promise.race([Promise.resolve().then(fn),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Timeout: '+name)),ms);})]);}
 finally{clearTimeout(timer);}
}
async function newContext(browser,options){
 const ctx=await bounded('crear contexto',()=>browser.newContext(options));
 ctx.setDefaultTimeout(20000);ctx.setDefaultNavigationTimeout(60000);return ctx;
}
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
  await writeFile(path.join(stage,'plataforma/territorio-cache.js'),(await fromLive('/plataforma/territorio-cache.js')).body);
  if(generic){fixture=await require('./preparar-publicacion-generica.cjs')(stage,fromLive,CITY);report.fixture={...fixture,old:undefined};}
  protocol=(await readFile(path.join(stage,'plataforma/paquete-ciudad.js'),'utf8')).includes('const books=confirmedClient(');
  if(protocol){
   if(generic){
    const idx=JSON.parse(await readFile(path.join(stage,'plataforma/paquetes-ciudad/publicacion.json'),'utf8')),entry=idx.manifest[CITY];
    protocolBook={...JSON.parse(await readFile(path.join(stage,'plataforma/paquetes-ciudad',entry.key,'completo-'+entry.revision+'.json'),'utf8')),confirmedCutoff:idx.cutoff,stale:false};
    protocolDelta=JSON.parse(await readFile(path.join(stage,'plataforma/paquetes-ciudad',entry.key,'cambios-'+fixture.old.revision+'-'+entry.revision+'.json'),'utf8'));
   }else{
    // Datos reales ya autorizados por Worker 234; una sola captura, sin fabricar fichas.
    const response=await fetch('https://login.liqkoargentina.workers.dev'+distributionPath+'?ciudad_id='+encodeURIComponent(CITY),{signal:AbortSignal.timeout(30000)});
    assert(response.ok,'Edición real autorizada: HTTP '+response.status);
    protocolBook=await response.json();
   }
   assert(validBook(protocolBook,CITY)&&protocolBook.stale===false&&Number.isSafeInteger(protocolBook.confirmedCutoff),'Edición real no vigente o inválida');
   protocolBook={...protocolBook,validator:createHash('sha256').update(JSON.stringify(protocolBook)).digest('hex'),hasVetoes:!generic};
   report.transport='Chromium candidato con adaptación HTTP local del protocolo sobre edición autorizada capturada; no es Worker candidato instalado, no acredita CPU ni factura';
   // Playwright.route deshabilita la caché HTTP de todo el contexto. Mantener el
   // control físico original mediante servidor HTTP real y sólo cambiar el origen
   // de la ruta en el árbol temporal de ensayo, antes de versionar sus recursos.
   const reader=path.join(stage,'plataforma/paquete-ciudad.js');
   const code=await readFile(reader,'utf8'),remote='https://login.liqkoargentina.workers.dev/publication/confirmed?ciudad_id=';
   assert.equal(code.split(remote).length,2,'Ruta única del distribuidor en el lector');
   await writeFile(reader,code.replace(remote,'/publication/confirmed?ciudad_id='));
  }
  const {versionarRecursos}=await import('../../scripts/versionar-recursos-publicos.mjs');
  report.assets=await versionarRecursos(stage);
  // El servidor usa archivos candidatos y la publicación real, sin fichas ficticias.
  server=createServer(async(req,res)=>{
   try{
    const target=new URL(req.url,'http://localhost');let p=target.pathname;
    if(p.startsWith('/plataforma/assets/app/'))physicalAssets.push({path:p,method:req.method,conditional:!!req.headers['if-none-match']});
    if(protocol&&p===distributionPath){
     const headers={'content-type':'application/json','cache-control':'no-store'};
     if(target.searchParams.get('ciudad_id')!==CITY){res.writeHead(404,headers);return res.end(JSON.stringify({success:false}));}
     const {city,revision,confirmedCutoff,stale,validator,hasVetoes}=protocolBook,meta={city,revision,confirmedCutoff,stale,validator,hasVetoes};
     const body=target.searchParams.get('known')===validator?{...meta,unchanged:true}:protocolDelta&&Number(target.searchParams.get('from'))===protocolDelta.from?{...meta,delta:protocolDelta}:protocolBook;
     res.writeHead(200,headers);return res.end(JSON.stringify(body));
    }
    if(p==='/descubrir')p='/plataforma/carcasa.html';
    if(p==='/descubrir-sw.js')p='/plataforma/descubrir-sw.js';
    if(/^\/plataforma\/[a-z_-]+$/i.test(p))p+='.html';
    let body,type;
    if(!generic&&(p==='/plataforma/territorio-cache.js'||p.startsWith('/plataforma/paquetes-ciudad/'))){
     ({body,type}=await fromLive(p));
    }else{
     body=await readFile(path.join(stage,p));
     type=({'html':'text/html','js':'text/javascript','json':'application/json','css':'text/css','svg':'image/svg+xml','png':'image/png','webp':'image/webp','jpg':'image/jpeg','jpeg':'image/jpeg','woff':'font/woff','woff2':'font/woff2'})[p.split('.').at(-1)]||'application/octet-stream';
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
 mark('iniciar Chromium');const browser=await chromium.launch({executablePath:process.env.GLD_CHROME,headless:true,args:['--no-sandbox']});

 try{
  const context=await newContext(browser,{viewport:{width:390,height:844},serviceWorkers:'allow'});
  if(voicePublication)await context.addInitScript(()=>{
   // Simula sólo el proveedor de reconocimiento, no el buscador ni sus datos.
   window.SpeechRecognition=class{
    constructor(){window.__gldVoiceProbe=this;this.abortedAt=null;}
    start(){}
    stop(){} // Reproduce un motor que omite end.
    abort(){this.abortedAt=performance.now();}
   };
  });
  let rows=[],pending=[],errors=[];
  context.on('requestfinished',request=>{
   const row={url:request.url(),method:request.method(),resource:request.resourceType(),serviceWorker:!!request.serviceWorker()};
   rows.push(row);
   const measure=async()=>{
    const r=await request.response();
    const [sizes,h]=await Promise.all([request.sizes(),r.allHeaders()]);
    const edition=new URL(row.url).pathname===distributionPath?await r.json().then(body=>body.unchanged===true?'unchanged':body.delta?'delta':body.modules?'full':'invalid').catch(()=> 'invalid'):null;
    return {edition,status:r.status(),fromServiceWorker:r.fromServiceWorker(),bodyBytes:sizes.responseBodySize>=0?sizes.responseBodySize:null,
      headerBytes:sizes.responseHeadersSize>=0?sizes.responseHeadersSize:null,workerVersion:h['x-gld-worker-version']||null,
      requestId:h['x-gld-request-id']||null,consumption:h['x-gld-consumption']?JSON.parse(decodeURIComponent(h['x-gld-consumption'])):null};
   };
   let timer;
   const expiry=new Promise(resolve=>{timer=setTimeout(()=>resolve({measurementError:'Chromium no entregó los tamaños o cabeceras'}),5000);});
   pending.push(Promise.race([measure(),expiry]).then(result=>Object.assign(row,result))
     .catch(error=>{row.measurementError=String(error);}).finally(()=>clearTimeout(timer)));
  });
  context.on('requestfailed',r=>rows.push({url:r.url(),method:r.method(),failed:r.failure()?.errorText}));
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  async function finish(action){
   mark(action+' mediciones');await page.waitForTimeout(1800);await bounded(action+' solicitudes',()=>Promise.all(pending));
   const worker=rows.filter(r=>new URL(r.url).hostname==='login.liqkoargentina.workers.dev'||protocol&&new URL(r.url).pathname===distributionPath);
   const hosting=rows.filter(r=>new URL(r.url).origin===origin&&!(protocol&&new URL(r.url).pathname===distributionPath));
   const timings=[];let uncommittedFrames=0;
   for(const frame of page.frames()){
    // Un marco adjunto sin navegación confirmada aún no tiene contexto JS.
    // Su solicitud sigue en rows. about:blank sí es un documento evaluable.
    if(!frame.url()){uncommittedFrames++;continue;}
    timings.push(...await bounded(action+' performance '+frame.url(),()=>frame.evaluate(()=>[...performance.getEntriesByType('resource'),...performance.getEntriesByType('navigation')].map(e=>({url:e.name,start:performance.timeOrigin+e.startTime,transfer:e.transferSize,encoded:e.encodedBodySize,decoded:e.decodedBodySize,type:e.entryType})))));
   }
   const step={action,uncommittedFrames,at:new Date().toISOString(),workerRequests:worker.length,workerPaths:worker.map(r=>new URL(r.url).pathname),hostingRequests:hosting.length,hostingBodyBytesObserved:hosting.reduce((n,r)=>n+(r.bodyBytes||0),0),hostingBodyBytesUnknown:hosting.filter(r=>r.bodyBytes==null).length,timings,rows,errors:[...errors]};
   step.cityBookRequests=classifyBooks(rows);report.steps.push(step);console.log(JSON.stringify({...step,rows:undefined,timings:undefined}));rows=[];pending=[];errors=[];
   return step;
  }
  async function guideReady(){
   await page.frameLocator('#moduloCentralFrame').locator('#contenedor').waitFor({state:'attached',timeout:30000});
   mark('esperar lector de ciudad');await page.waitForFunction(()=>window.GLD_PAQUETE_CIUDAD?.get);
   const book=await bounded('obtener libro de ciudad',()=>page.evaluate(city=>window.GLD_PAQUETE_CIUDAD.get(city),CITY));
   assert(book?.modules?.events?.success===true,'Libro real de Dolores');
   return book;
  }
  mark('primera apertura Carcasa');await page.goto(origin+'/descubrir'+query,{waitUntil:'load',timeout:60000});
  const book=await guideReady();report.revision=book.revision;
  const first=await finish('carcasa: primera apertura sin copia');
  if(protocol||mode==='public'){assert.equal(first.cityBookRequests.confirmed,1);assert.equal(first.cityBookRequests.packages,1);assert.equal(first.cityBookRequests.index,0);}
  if(generic)assert.equal(first.workerRequests,protocol?1:0,'Carcasa obtiene Efemérides del libro');
  const assetBoundary=physicalAssets.length;
  mark('recarga Carcasa');await page.reload({waitUntil:'load'});await guideReady();
  const reload=await finish('carcasa: recarga con copia vigente');
  if(mode!=='baseline'){
   assert(!reload.workerPaths.includes('/'),'Sin consulta de versión al Worker');
   assert.equal(reload.cityBookRequests.packages,0,'Sin nuevo paquete');
   assert(reload.cityBookRequests.index<=1,'Máximo una consulta de índice por recarga; P4-0006-T01: objetivo económico pendiente, cero consultas redundantes');
   if(protocol||mode==='public'){assert.equal(reload.cityBookRequests.confirmed,1,'Una confirmación por recarga');assert.equal(reload.cityBookRequests.unchanged,1);assert.equal(reload.cityBookRequests.index,0);}
   report.pendingEconomic={id:'P4-0006-T01',targetIndexRequests:0,observed:reload.cityBookRequests.index,closed:reload.cityBookRequests.index===0};
   assert(!reload.rows.some(r=>new URL(r.url).searchParams.has('_v')),'Sin URL aleatoria');
   assert(reload.timings.some(r=>r.url.includes('/plataforma/assets/app/')),'Recursos con revisión en URL');
   const transferred=reload.timings.filter(r=>r.url.includes('/plataforma/assets/app/')&&r.transfer!==0);
   report.immutableReload={transferred,originRequests:physicalAssets.slice(assetBoundary)};
   console.log('Recarga inmutables',JSON.stringify(report.immutableReload));
   assert(reload.timings.filter(r=>r.url.includes('/plataforma/assets/app/')).every(r=>r.transfer===0),'Recursos inmutables reutilizados sin transferencia en la recarga');
   if(candidate)assert.deepEqual(report.immutableReload.originRequests,[],'Sin solicitudes físicas de recursos inmutables durante la recarga');
  }
  // No se fabrican credenciales. Se comprueba la barrera y después se navega al
  // documento público dentro del marco para comprobar su lectura compartida.
  mark('barrera de acceso Eventos');await page.locator('#modulosMenu').evaluate(el=>el.open=true);
  await page.locator('#moduloEventos').click();
  await page.locator('#gldSubscriberOverlay.activo').waitFor({timeout:5000});
  assert.equal(await page.locator('#moduloCentralFrame').getAttribute('data-modulo'),'guia');
  await page.locator('#gldSubscriberClose').click();
  const frame=page.frames().find(f=>f.parentFrame()===page.mainFrame()&&f.url().includes('anunciantes'));
  assert(frame,'Marco público de Guía');
  if(commercePublication){
   mark('prestaciones: cotejar recurso compartido y referencias publicadas');
   const source=await readFile('plataforma/commerce-form.js');
   const resource='/plataforma/assets/app/'+createHash('sha256').update(source).digest('hex').slice(0,20)+'-commerce-form.js';
   const refs=[];
   for(const name of ['login','administracion']){
    const html=(await fromLive('/plataforma/'+name+'.html')).body.toString();
    const matches=[...html.matchAll(/<script\b[^>]*\bsrc=["'](\/plataforma\/(?:assets\/app\/[a-f0-9]{20}-)?commerce-form\.js)(?:\?[^"']*)?["']/gi)];
    assert.equal(matches.length,1,name+' consumidor único');
    const ref=matches[0][1];
    assert(ref===resource||ref==='/plataforma/commerce-form.js',name+' revisión correcta');
    assert((await fromLive(ref)).body.equals(source),name+' bytes publicados');
    refs.push({name,ref});
   }
   // Reutilizar la copia comercial ya obtenida por Carcasa; no consultar
   // Firestore ni solicitar una copia privada o activar una publicación.
   const catalog=book.commercialCatalog;
   assert(Array.isArray(catalog?.prestaciones)&&catalog.prestaciones.length,'Catálogo comercial público disponible');
   const batch=JSON.parse(await readFile('auditorias/prestaciones-167-lote.json','utf8')).items.filter(x=>x.esperado===null&&x.activo===true);
   assert.equal(batch.length,53,'Altas previamente confirmadas por el titular');
   const byId=new Map(catalog.prestaciones.map(x=>[String(x.prestacion_id||x.id),x]));
   const supplemental=batch.filter(x=>!byId.has(x.prestacion_id));
   // El corte puede no incluir las altas privadas ya confirmadas. Se usan
   // sólo como entradas del ensayo local, no como nueva autoridad de datos.
   for(const x of supplemental)byId.set(x.prestacion_id,x);
   const prestaciones=[...byId.values()].filter(x=>x.activo!==false&&x.eliminado!==true);
   assert(prestaciones.some(x=>String(x.prestacion_id||x.id)==='tarjetas'),'Registro histórico en la copia');
   const ctx=await newContext(browser,{serviceWorkers:'block'});
   try{
    const pg=await ctx.newPage(),requests=[],pageErrors=[];
    pg.on('request',req=>requests.push(req.url()));
    pg.on('pageerror',error=>pageErrors.push(error.message));
    await pg.route('**/*',route=>route.abort());
    await pg.setContent('<main id="selector"></main>');
    // Ejecutar los bytes realmente descargados desde el consumidor publicado.
    await pg.addScriptTag({content:(await fromLive(refs[0].ref)).body.toString()});
    const result=await pg.evaluate(prestaciones=>{
     const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
     const catalogs={segmentos:[],categorias:[],ciudades:[],prestaciones,niveles_anunciante:[{nivel_id:'CONFIG_GENERAL_ANUNCIANTES'}]};
     const api=GLD_COMMERCE_FORM.create({htmlEscape:escape,current:()=>({catalogs})});
     const root=document.getElementById('selector');
     const render=selected=>{
      root.innerHTML=api.buildCommerceFieldsMarkup({}, {}, [{servicios_iconos:selected}]);
      return [...root.querySelectorAll('details')].filter(el=>el.querySelector('[name="servicios_iconos_opcion"]'));
     };
     const groups=render('').map(el=>({name:el.querySelector('summary').textContent,rows:[...el.querySelectorAll('[name="servicios_iconos_opcion"]')].map(input=>({id:input.value,name:input.parentElement.textContent.trim()}))}));
     const fresh=groups.flatMap(g=>g.rows.map(x=>x.id));
     const credit=root.querySelector('[name="servicios_iconos_opcion"][value="tarjetas_credito"]');
     if(!credit)throw Error('Falta crédito');
     credit.closest('details').open=true;credit.click();
     const newValue=api.buildCommerceSedesPayload(root,false).sedes[0].servicios_iconos;
     render('tarjetas');
     const historic=root.querySelector('[name="servicios_iconos_opcion"][value="tarjetas"]');
     if(!historic)throw Error('Selección anterior ausente');
     const prior={checked:historic.checked,label:historic.parentElement.textContent.trim(),specific:[...root.querySelectorAll('[name="servicios_iconos_opcion"]:checked')].map(x=>x.value)};
     historic.closest('details').open=true;historic.click();
     root.querySelector('[name="servicios_iconos_opcion"][value="tarjetas_debito"]').click();
     const replacement=api.buildCommerceSedesPayload(root,false).sedes[0].servicios_iconos;
     return {groups,fresh,newValue,prior,replacement};
    },prestaciones);
    const order=['Generales','Accesibilidad','Gastronomía','Alojamiento turístico'];
    const cmp=(a,b)=>a.localeCompare(b,'es',{sensitivity:'base'})||a.localeCompare(b,'es');
    const rank=g=>order.includes(g)?order.indexOf(g):order.length;
    const groupNames=result.groups.map(g=>g.name);
    assert.deepEqual(groupNames,[...groupNames].sort((a,b)=>rank(a)-rank(b)||cmp(a,b)));
    for(const group of result.groups)assert.deepEqual(group.rows,[...group.rows].sort((a,b)=>cmp(a.name,b.name)||cmp(a.id,b.id)));
    assert.equal(new Set(result.fresh).size,result.fresh.length);
    assert(result.fresh.includes('tarjetas_credito')&&result.fresh.includes('tarjetas_debito')&&!result.fresh.includes('tarjetas'));
    assert.equal(result.newValue,'tarjetas_credito');
    assert.deepEqual(result.prior,{checked:true,label:'Tarjetas (selección anterior, tipo sin especificar)',specific:['tarjetas']});
    assert.equal(result.replacement,'tarjetas_debito');
    assert.deepEqual(requests,[]);assert.deepEqual(pageErrors,[]);
    report.commercePublication={refs,resource,catalogPublic:catalog.prestaciones.length,confirmedBatchInputs:supplemental.length,activeInputs:prestaciones.length,groups:result.groups.map(g=>({name:g.name,options:g.rows.length})),newOptions:result.fresh.length,legacyPreserved:true,separateCards:true,localRequests:0,scope:'recurso productivo cotejado; DOM aislado, copia pública y altas confirmadas del lote si faltan, sin sesión privada ni guardado'};
    console.log('Selector publicado',JSON.stringify(report.commercePublication));
   }finally{await ctx.close();}
   // Preservar la revisión del dictado ya publicada, sin repetir su ensayo.
   const guideHtml=(await fromLive('/plataforma/anunciantes.html')).body.toString();
   const voiceRef=guideHtml.match(/<script\b[^>]*\bsrc=["'](\/plataforma\/(?:assets\/app\/[a-f0-9]{20}-)?busqueda-voz\.js)(?:\?[^"']*)?["']/i)?.[1];
   assert(voiceRef,'Referencia de dictado conservada');
   assert((await fromLive(voiceRef)).body.equals(await readFile('plataforma/busqueda-voz.js')),'Dictado #184 intacto');
  }
  if(voicePublication){
   mark('dictado publicado: huella y referencias de los seis consumidores');
   const source=await readFile('plataforma/busqueda-voz.js'),hash=createHash('sha256').update(source).digest('hex').slice(0,20);
   const resource='/plataforma/assets/app/'+hash+'-busqueda-voz.js',refs=[];
   for(const name of ['inicio','anunciantes','eventos','actividades','empleo','promos']){
    const html=(await fromLive('/plataforma/'+name+'.html')).body.toString();
    const matches=[...html.matchAll(/<script\b[^>]*\bsrc=["'](\/plataforma\/(?:assets\/app\/[a-f0-9]{20}-)?busqueda-voz\.js)(?:\?[^"']*)?["']/gi)];
    assert.equal(matches.length,1,name+' consumidor único del dictado');
    const ref=matches[0][1];assert(ref===resource||ref==='/plataforma/busqueda-voz.js',name+' referencia a revisión publicada');
    assert((await fromLive(ref)).body.equals(source),name+' bytes del recurso publicado');
    refs.push({name,ref});
   }
   mark('dictado publicado: frase y resultados reales en Guía');
   const input=frame.locator('#buscadorGlobal'),mic=frame.locator('.gld-voz-busqueda');
   const ids=()=>frame.locator('#contenedor [data-card-actions]').evaluateAll(els=>els.map(el=>el.getAttribute('data-card-actions')).filter(Boolean).sort());
   await frame.locator('#contenedor [data-card-actions]').first().waitFor({state:'attached',timeout:20000});
   await input.fill('panadería');const written=await ids();assert(written.length>0,'Panaderías en edición real');
   await input.fill('');
   await mic.click();assert.equal(await mic.getAttribute('aria-pressed'),'true');
   const phrase='estoy buscando una panadería';
   await frame.evaluate(text=>{
    const probe=window.__gldVoiceProbe;const field=document.getElementById('buscadorGlobal');
    const confirm=document.getElementById('gldBuscarConfirmar');probe.inputs=0;probe.confirms=0;
    field.addEventListener('input',()=>probe.inputs++);confirm.addEventListener('click',()=>probe.confirms++);
    probe.onspeechstart();probe.emittedAt=performance.now();
    probe.onresult({results:[Object.assign([{transcript:text}],{isFinal:true})]});
   },phrase);
   assert.match(await frame.locator('.gld-voz-estado').textContent(),/Escuchando.*panadería/);
   await frame.waitForFunction(()=>window.__gldVoiceProbe.abortedAt!==null&&document.getElementById('buscadorGlobal').value==='estoy buscando una panadería',null,{timeout:4000});
   const result=await frame.evaluate(()=>{const p=window.__gldVoiceProbe;return {elapsedMs:Math.round(p.abortedAt-p.emittedAt),inputs:p.inputs,confirms:p.confirms}});
   assert(result.elapsedMs>=1750&&result.elapsedMs<=2300,'Pausa real de 1,8 s (tolerancia de planificación Chromium): '+result.elapsedMs);
   assert.equal(result.inputs,1);assert.equal(result.confirms,1);assert.equal(await mic.getAttribute('aria-pressed'),'false');
   assert.deepEqual(await ids(),written,'Dictado y búsqueda escrita sobre los mismos anunciantes reales');
   const consumption=await finish('guía: dictado automático y búsqueda escrita sin nueva distribución');
   assert.equal(consumption.workerRequests,0);assert.equal(consumption.cityBookRequests.packages,0);
   report.voicePublication={...result,source:resource,refs,results:written.length,workerRequests:consumption.workerRequests,recognition:'eventos simulados; reloj real, interfaz y datos productivos, no micrófono físico'};
   console.log('Dictado publicado',JSON.stringify(report.voicePublication));
   await input.fill('');
   await finish('guía: restaurar búsqueda inicial');
  }
  mark('navegar módulo público');await frame.goto(origin+'/plataforma/eventos.html'+query,{waitUntil:'load'});
  await frame.waitForFunction(()=>!document.body.classList.contains('gld-modulo-preparando'),{timeout:20000});
  const count=await frame.evaluate(()=>eventosData.length);report.eventsShown=count;
  const events=await finish('eventos: abrir documento público en carcasa (sin login sintético)');
  if(generic)assert.equal(events.workerRequests,0,'Publicidad de Eventos en el libro');
  if(mode!=='baseline'){
   assert(!events.workerPaths.includes('/events-new'),'Eventos usa el libro');
   assert(!events.rows.some(r=>isBookPath(new URL(r.url).pathname)),'Comparte el libro de Carcasa');
   const ids=new Set(book.modules.events.events.map(e=>String(e.evento_id||e.id)));
   assert((await frame.evaluate(()=>eventosData.map(e=>String(e.evento_id||e.id)))).every(id=>ids.has(id)),'Fichas de la publicación real');
  }
  // P4-0036-T01: medir renderizado de las imágenes reales de Eventos en
  // el mismo navegador aislado, incluyendo carga diferida y recuperaciones.
  if(candidate&&process.env.GLD_IMAGE_AUDIT==='1'){
   const images=frame.locator('#events img');
   const results=[];
   for(let i=0,n=await images.count();i<n;i++){
    const img=images.nth(i);
    if(!await img.isVisible())continue;
    await img.scrollIntoViewIfNeeded({timeout:5000});
    const data=await img.evaluate(async el=>{
     const start=Date.now();
     while(Date.now()-start<8000&&(!el.currentSrc||!el.complete))await new Promise(r=>setTimeout(r,50));
     return {source:el.currentSrc||el.getAttribute('src')||el.dataset.gldImageSrc||'',kind:el.className,complete:el.complete,loaded:el.naturalWidth>0,width:el.naturalWidth,height:el.naturalHeight};
    });
    results.push(data);
   }
   report.imageAudit={rendered:results.length,loaded:results.filter(x=>x.loaded).length,failed:results.filter(x=>!x.loaded),images:results};
   const imageStep=await finish('eventos: visualización y consumo de imágenes de la edición real');
   const imageRows=[...events.rows,...imageStep.rows].filter(x=>x.resource==='image');
   report.imageAudit.network={requestsObserved:imageRows.length,bodyBytesObserved:imageRows.reduce((sum,x)=>sum+(x.bodyBytes||0),0),unknownSizes:imageRows.filter(x=>x.bodyBytes==null).length};
   const legacy='1q04mtX9xZEa3Q9o9y1gLLAkdIvSs-XpB';
   const registered=book.modules.events.events.some(e=>String(e.logo_organizador||'').includes(legacy));
   const visible=await frame.locator('.free-shared-logo').count();
   if(registered&&visible){
    const brand=results.filter(x=>String(x.kind).includes('free-shared-logo')&&x.source.includes('-logo-nuevo-ar.webp'));
    assert(brand.length>0&&brand.every(x=>x.loaded),'Logo institucional Free debe cargar desde recurso canónico');
    assert(!imageRows.some(x=>x.url.includes(legacy)),'No volver a descargar el logo obsoleto');
   }
   console.log('P4-0036-T01 imágenes reales',JSON.stringify(report.imageAudit));
  }
  await frame.locator('#search').fill('Dolores');await frame.locator('#search').fill('');
  const options=await frame.locator('#categoryFilter option').evaluateAll(o=>o.map(x=>x.value).filter(Boolean));
  if(options.length){await frame.locator('#categoryFilter').selectOption(options[0]);await frame.locator('#categoryFilter').selectOption('');}
  const filters=await finish('eventos: buscar y filtrar');assert.equal(filters.workerRequests,0);
  mark('navegar módulo público');await frame.goto(origin+'/plataforma/eventos.html'+query,{waitUntil:'load'});
  await frame.waitForFunction(()=>!document.body.classList.contains('gld-modulo-preparando'));
  const again=await finish('eventos: volver a abrir');
  if(mode!=='baseline')assert(!again.workerPaths.includes('/events-new'));
  if(generic){
   assert.equal(again.workerRequests,0);
   mark('navegar módulo público');await frame.goto(origin+'/plataforma/actividades.html'+query,{waitUntil:'load'});
   await frame.waitForFunction(()=>!document.body.classList.contains('gld-modulo-preparando'));
   assert.equal((await finish('actividades: datos y publicidad del libro')).workerRequests,0);
   mark('navegar módulo público');await frame.goto(origin+'/plataforma/empleo.html'+query,{waitUntil:'load'});
   await frame.waitForFunction(()=>!!document.querySelector('#public-list')?.textContent.trim()&&!document.querySelector('#public-list').textContent.includes('Cargando'));
   assert.equal((await finish('empleo: abrir listado público')).workerRequests,0);
   await frame.locator('#f-q').fill('administración');await frame.locator('#buscar').click();
   await frame.locator('#f-q').fill('');await frame.locator('#buscar').click();
   assert.equal((await finish('empleo: buscar desde copia local')).workerRequests,0);
  }
  if(protocol){
   await page.locator('#efemeridesHoyGo').click();
   await page.waitForFunction(()=>!!document.getElementById('efemeridesHoyFecha')?.textContent.trim());
   await page.locator('#farmaTurnoGo').click();
   const summaries=await finish('carcasa: acceder a Efemérides y Farmacias de turno');
   assert.equal(summaries.workerRequests,0,'Resúmenes públicos usan la misma edición');
   // La página histórica no es el paquete vigente ni un bypass de revocación.
   await page.waitForFunction(async()=>!!(await navigator.serviceWorker.getRegistration('/plataforma/offline.html'))?.active);
   await context.setOffline(true);
   await page.locator('#gld-historical-notice a').click();
   await page.locator('#edition-age:not([hidden])').waitFor({timeout:15000});
   const historical=await page.locator('#edition-age').innerText();
   assert(historical.includes('No confirma vigencia actual'));
   const offlineRows=await page.locator('#list .entry').count();
   if(book.modules.guide.results.some(r=>r.nombre&&!r.bloqueado18&&!r.contenido_adulto))assert(offlineRows>0,'Copia previamente confirmada disponible offline');
   const offlineStep=await finish('offline: última guía pública autorizada');
   assert.equal(offlineStep.workerRequests,0);
   report.offline={historical,rows:offlineRows,requests:offlineStep.workerRequests};
   await context.setOffline(false);
  }
  // Apertura directa con almacenamiento vacío, fuera de la carcasa.
  await bounded('cerrar contexto principal',()=>context.close(),10000);
  const direct=await newContext(browser,{serviceWorkers:'block'});const dp=await direct.newPage();
  let eventReads=0,books=0;
  const directBookPaths=[];
  direct.on('request',r=>{
   const u=new URL(r.url());
   if(u.pathname==='/events-new')eventReads++;
   if(isBookPath(u.pathname)){books++;directBookPaths.push(u.pathname);}
  });
  await dp.goto(origin+'/plataforma/eventos.html'+query,{waitUntil:'load'});
  await dp.waitForFunction(()=>!document.body.classList.contains('gld-modulo-preparando'));
  report.direct={eventReads,books,bookPaths:[...directBookPaths],events:await dp.evaluate(()=>eventosData.length)};
  if(mode!=='baseline'){assert.equal(eventReads,0);assert.equal(books,1);}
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
  await bounded('cerrar contexto directo',()=>direct.close(),10000);
  if(protocol){
   // Misma garantía de la apertura directa de Eventos, extendida a cada documento.
   const pages=[['Guía','anunciantes.html','#contenedor'],['Promociones','promos.html','#search'],['Actividades','actividades.html','#search'],['Empleo','empleo.html','#public-list'],['Farmacias','farma_turnos.html','#list']];
   report.directModules=[];
   for(const [name,file,selector] of pages){
    const ctx=await newContext(browser,{serviceWorkers:'block'});
    const observed=[];ctx.on('request',r=>observed.push(new URL(r.url()).pathname));
    const pg=await ctx.newPage();await pg.goto(origin+'/plataforma/'+file+query,{waitUntil:'load',timeout:60000});
    await pg.locator(selector).waitFor({state:'attached'});
    await pg.waitForFunction(()=>!!window.GLD_PAQUETE_CIUDAD);
    const data=await pg.evaluate(city=>window.GLD_PAQUETE_CIUDAD.get(city),CITY);assert(validBook(data,CITY),name+' libro autorizado');
    await pg.waitForTimeout(1200);
    const forbidden=['/guide','/events-new','/promos','/actividades','/empleo/publicas','/farmacias','/publicidad','/efemerides'];
    assert.deepEqual(observed.filter(p=>forbidden.includes(p)),[],name+' sin rutas ordinarias alternativas');
    assert.equal(observed.filter(isBookPath).length,1,name+' apertura directa');
    const before=observed.length;
    if(name==='Guía'){
      await pg.locator('#buscadorGlobal').fill('Dolores');await pg.locator('#gldBuscarConfirmar').click();
      await pg.locator('#buscadorGlobal').fill('');await pg.locator('#gldBuscarConfirmar').click();
    }else if(name==='Promociones'){
      await pg.locator('#search').fill('Dolores');await pg.locator('#search').fill('');
      const chip=pg.locator('#categoriesBar .category-chip').first();
      if(await chip.count()){await chip.click();await chip.click();}
    }else if(name==='Actividades'){
      await pg.locator('#search').fill('Dolores');await pg.locator('#search').fill('');
      const cats=await pg.locator('#categoryFilter option').evaluateAll(o=>o.map(x=>x.value).filter(Boolean));
      if(cats.length){await pg.locator('#categoryFilter').selectOption(cats[0]);await pg.locator('#categoryFilter').selectOption('');}
    }else if(name==='Empleo'){
      await pg.locator('#f-q').fill('administración');await pg.locator('#buscar').click();
      await pg.locator('#f-q').fill('');await pg.locator('#buscar').click();
      await pg.locator('[data-public-type="BUSCO"]').click();
      await pg.locator('[data-public-type="OPORTUNIDADES"]').click();
    }else if(name==='Farmacias'){
      for(const button of ['#next','#prev','#today'])await pg.locator(button).click();
    }
    await pg.waitForTimeout(1000);
    assert.deepEqual(observed.slice(before).filter(p=>isBookPath(p)||forbidden.includes(p)),[],name+' acciones locales sin nueva distribución');
    report.directModules.push({name,bookRequests:1,alternativeRequests:0,dynamicActions:true,extraDistributionRequests:0});
    await ctx.close();
   }
   // Efemérides y Publicidad son proyecciones del mismo libro, no documentos autónomos.
   assert(book.modules.ephemerides?.success===true,'Efemérides publicada');
   assert(Object.values(book.schema||{}).some(spec=>spec.family==='ads'),'Publicidad publicada');
  }
  if(generic){
   const upgrade=await newContext(browser,{serviceWorkers:'block'});const up=await upgrade.newPage();let fetched=[];
   upgrade.on('request',r=>{if(isBookPath(new URL(r.url()).pathname))fetched.push(r.url());});
   await up.goto(origin+'/plataforma/offline.html');
   await up.evaluate(book=>new Promise((resolve,reject)=>{const req=indexedDB.open('gld-paquetes-ciudad',1);req.onupgradeneeded=()=>req.result.createObjectStore('ciudades',{keyPath:'city'});req.onsuccess=()=>{const db=req.result,tx=db.transaction('ciudades','readwrite');tx.objectStore('ciudades').put(book);tx.oncomplete=()=>{db.close();resolve();};tx.onerror=reject;};req.onerror=reject;}),protocol?{...fixture.old,confirmedCutoff:protocolBook.confirmedCutoff,stale:false,hasVetoes:false,validator:'a'.repeat(64)}:fixture.old);
   await up.goto(origin+'/descubrir'+query,{waitUntil:'load'});
   await up.waitForFunction(()=>!!window.GLD_PAQUETE_CIUDAD);
   const updated=await up.evaluate(city=>window.GLD_PAQUETE_CIUDAD.get(city),CITY);
   assert(updated.modules.employment);assert(updated.modules.ephemerides);assert.equal(fetched.length,1);assert(protocol?new URL(fetched[0]).searchParams.get('from')===String(fixture.old.revision):fetched[0].includes('/cambios-'));
   report.legacyUpgrade={requests:1,delta:true,modules:Object.keys(updated.modules).length};
   await upgrade.close();
  }
 }catch(error){
  report.checkpoint=checkpoint;throw error;
 }finally{
  try{await bounded('cerrar Chromium',()=>browser.close(),15000);}finally{server?.closeAllConnections();server?.close();if(stage)await rm(stage,{recursive:true,force:true});}
  report.finished=new Date().toISOString();
  await mkdir('test-results',{recursive:true});
  await writeFile('test-results/carcasa-eventos-'+mode+'.json',JSON.stringify(report,null,2));
 }
})().then(()=>{clearTimeout(watchdog);},e=>{report.failure=String(e);report.checkpoint??=checkpoint;fs.mkdirSync('test-results',{recursive:true});fs.writeFileSync(reportPath,JSON.stringify(report,null,2));console.error(report.checkpoint,e);clearTimeout(watchdog);process.exit(1);});
