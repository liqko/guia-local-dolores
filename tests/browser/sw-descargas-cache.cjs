// Service Worker real en Chrome aislado: sólo servidor local y sin datos privados.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {createServer}=require('node:http');
const {readFileSync}=require('node:fs');
const sw=readFileSync('plataforma/sw.js','utf8');
const OFFLINE='/plataforma/offline.html';
const SHELL=['inicio.html','carcasa.html','anunciantes.html','eventos.html','promos.html','actividades.html','pwa-web.js'];
test('SW: no precarga otras pantallas; conserva navegación y modo sin conexión',async()=>{
  const accesses=[];
  let simulateOffline=false;
  const server=createServer((req,res)=>{
    const path=new URL(req.url,'http://localhost').pathname;
    accesses.push(path);
    if(simulateOffline && path.endsWith('.html')){req.socket.destroy();return;}
    res.setHeader('Cache-Control','no-store');
    if(path==='/plataforma/sw.js'){
      res.setHeader('Content-Type','text/javascript');
      return res.end(sw);
    }
    if(path===OFFLINE)return res.end('<!doctype html><html><body>GLD_OFFLINE_FALLBACK</body></html>');
    if(path.startsWith('/plataforma/assets/app/')&&path.endsWith('.js')){
      res.setHeader('Content-Type','text/javascript');
      return res.end('window.cachedVersion='+JSON.stringify(path));
    }
    if(path==='/plataforma/sesion-persistente.js'){
      res.setHeader('Content-Type','text/javascript');
      return res.end('window.liveScript=true');
    }
    if(path.startsWith('/plataforma/') && path.endsWith('.html')){
      res.setHeader('Content-Type','text/html');
      return res.end('<!doctype html><html><body>'+path+'</body></html>');
    }
    res.writeHead(404).end();
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({executablePath:process.env.GLD_CHROME||undefined,headless:true,args:['--no-sandbox']});
  try {
    const context=await browser.newContext({serviceWorkers:'allow'});
    const page=await context.newPage();
    await page.goto(origin+'/plataforma/inicio.html');
    await page.evaluate(async()=>{
      const registration=await navigator.serviceWorker.register('/plataforma/sw.js',{scope:'/plataforma/'});
      await navigator.serviceWorker.ready;
      if(!navigator.serviceWorker.controller)await new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true}));
      if(!registration.active)throw Error('SW not active');
    });
    await page.waitForTimeout(350);
    const precached=accesses.slice();
    assert.equal(precached.filter(p=>p===OFFLINE).length,1,'Página offline precargada exactamente una vez');
    for(const name of SHELL.filter(n=>n!=='inicio.html'))
      assert.equal(precached.filter(p=>p==='/plataforma/'+name).length,0,'Precarga inesperada de '+name);
    assert.equal(precached.filter(p=>p==='/plataforma/inicio.html').length,1,'Inicio no se descarga dos veces');
    await page.goto(origin+'/plataforma/eventos.html');
    assert((await page.locator('body').innerText()).includes('/plataforma/eventos.html'));
    const hash1='/plataforma/assets/app/0123456789abcdefabcd-paquete-ciudad.js';
    const hash2='/plataforma/assets/app/abcd0123456789abcdef-paquete-ciudad.js';
    const normal='/plataforma/sesion-persistente.js?v=87';
    async function requestAsset(path){
      return page.evaluate(async p=>{
        const response=await fetch(p);
        if(!response.ok)throw Error('Recurso no disponible '+p);
        return response.text();
      },path);
    }
    await requestAsset(hash1);
    await requestAsset(hash1);
    assert.equal(accesses.filter(p=>p===hash1).length,1,
      'Misma revisión inmutable: una sola descarga');
    await requestAsset(hash2);
    assert.equal(accesses.filter(p=>p===hash2).length,1,
      'La nueva revisión se descarga y no reutiliza una anterior');
    await requestAsset(normal);
    await requestAsset(normal);
    assert.equal(accesses.filter(p=>p==='/plataforma/sesion-persistente.js').length,2,
      'Scripts sin hash deben seguir comprobando actualizaciones');
    // Simular una caída real del servidor; Chrome conserva el Service Worker.
    simulateOffline=true;
    await page.reload();
    assert((await page.locator('body').innerText()).includes('/plataforma/eventos.html'),'Evento visitado debe seguir disponible offline');
    await page.goto(origin+'/plataforma/actividades.html');
    const offlineBody=await page.locator('body').innerText();
    console.log('OFFLINE_UNVISITED_TRACE',JSON.stringify({body:offlineBody.slice(0,350),url:page.url(),accesses}));
    assert(offlineBody.includes('GLD_OFFLINE_FALLBACK'),'Ruta no visitada usa offline general');
    await context.close();
    console.log(JSON.stringify({verified:true,initialRequests:precached,offlineVisited:true,offlineUnvisitedFallback:true}));
  } finally {
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
});

// Identidad real publicada, usando exactamente los tags que genera el empaquetador.
// No ejecutar módulos funcionales ni tráfico externo: medir únicamente el componente.
test('Identidad permanente: un componente, pie local y caché entre interfaces y reinicio',async()=>{
  const {mkdtemp,cp,readFile,rm,readdir}=require('node:fs/promises');
  const {tmpdir}=require('node:os');
  const {join}=require('node:path');
  const {versionarRecursos}=await import('../../scripts/versionar-recursos-publicos.mjs');
  const dir=await mkdtemp(join(tmpdir(),'gld-identidad-'));
  let server,context;
  try{
    const stage=join(dir,'stage'),profile=join(dir,'profile');
    await cp('plataforma',join(stage,'plataforma'),{recursive:true});
    const result=await versionarRecursos(stage);
    const component=result.files['/plataforma/marca-global.js'];
    const logo=result.files['/plataforma/assets/marca/logo-nuevo-ar.webp'];
    const fondo=result.files['/plataforma/assets/marca/fondo-ciudad.webp'];
    const pages=['inicio','carcasa','login','administracion','suscriptores','nosotros','planes-servicios','app-prueba','privacidad'];
    const fixtures=new Map();
    for(const name of pages){
      const html=await readFile(join(stage,'plataforma',name+'.html'),'utf8');
      const tags=[...html.matchAll(/<script\b[^>]*\bsrc=["'][^"']*-marca-global\.js["'][^>]*>\s*<\/script>/gi)];
      assert.equal(tags.length,1,name);
      assert(tags[0][0].includes(component),name);
      fixtures.set('/plataforma/'+name+'.html','<!doctype html><html lang="es"><head><meta charset="utf-8">'+tags[0][0]+'</head><body><main style="min-height:900px">'+(name==='carcasa'?'<a id="gldCuentaSuperior" href="/mi-guia">Cuenta</a>':'')+'</main></body></html>');
    }
    const assets=new Map();
    for(const name of await readdir(join(stage,'plataforma/assets/app'))){
      const path='/plataforma/assets/app/'+name;
      assets.set(path,await readFile(join(stage,path)));
    }
    const accesses=[];
    server=createServer((req,res)=>{
      const path=new URL(req.url,'http://localhost').pathname;
      const asset=assets.get(path);
      if(asset){
        const type=path.endsWith('.js')?'text/javascript':path.endsWith('.webp')?'image/webp':path.endsWith('.png')?'image/png':path.endsWith('.svg')?'image/svg+xml':'application/octet-stream';
        accesses.push({path,bytes:asset.length});
        res.writeHead(200,{'Content-Type':type,'Cache-Control':'public, max-age=31536000, immutable'});
        res.end(asset);return;
      }
      if(fixtures.has(path)){
        res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache'});
        res.end(fixtures.get(path));return;
      }
      if(/\/pie(?:\.html|\.css)?$|pie-componente|marca-global\.css$/.test(path))accesses.push({path,bytes:0,legacy:true});
      res.writeHead(404).end();
    });
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const origin='http://127.0.0.1:'+server.address().port;
    const launch=()=>chromium.launchPersistentContext(profile,{executablePath:process.env.GLD_CHROME||undefined,headless:true,serviceWorkers:'block',args:['--no-sandbox','--no-proxy-server','--host-resolver-rules=MAP www.afip.gob.ar ~NOTFOUND, MAP qr.afip.gob.ar ~NOTFOUND']});
    context=await launch();
    let page=context.pages()[0]||await context.newPage();
    const check=async(name,reload=false)=>{
      if(reload)await page.reload({waitUntil:'load'});
      else await page.goto(origin+'/plataforma/'+name+'.html',{waitUntil:'load'});
      await page.locator('#gldMarcaGlobal').waitFor();
      assert.equal(await page.locator('#gldNavegacionGlobal').count(),1);
      assert.equal(await page.locator('#gldPieGlobal footer.gld-footer').count(),1);
      const logos=await page.evaluate(()=>({upper:document.querySelector('#gldMarcaGlobal img').getAttribute('src'),lower:document.querySelector('#gldPieGlobal').shadowRoot.querySelector('.gld-footer-brand img').getAttribute('src')}));
      assert.deepEqual(logos,{upper:logo,lower:logo},name);
      assert.equal(await page.locator('#gldPieGlobal a.gld-fiscal').getAttribute('href'),'https://qr.afip.gob.ar/?qr=QTyAs8_WRdZQ-dCG6_xlQA');
      if(name==='carcasa'){
        assert.equal(await page.locator('#gldNavegacionGlobal #gldCuentaSuperior').count(),1);
        assert.equal(await page.locator('#gldCuentaSuperior').count(),1);
      }
      await page.locator('#gldPieGlobal footer').scrollIntoViewIfNeeded();
      await page.waitForFunction(()=>{const imgs=[...document.querySelector('#gldPieGlobal').shadowRoot.querySelectorAll('img')].filter(i=>i.getAttribute('src').startsWith('/'));return imgs.length===7&&imgs.every(i=>i.complete&&i.naturalWidth>0);});
      await page.waitForFunction(p=>performance.getEntriesByType('resource').some(e=>new URL(e.name).pathname===p),fondo);
    };
    await check('inicio');
    const dimensions=async(width)=>{
      await page.setViewportSize({width,height:900});
      return page.evaluate(()=>{
        const root=document.getElementById('gldPieGlobal').shadowRoot;
        const box=selector=>{
          const element=root.querySelector(selector),r=element.getBoundingClientRect();
          return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,cx:(r.left+r.right)/2,cy:(r.top+r.bottom)/2};
        };
        return {section:box('.gld-footer-production'),brand:box('.gld-footer-production-brand'),meta:box('.gld-footer-meta'),fiscal:box('.gld-fiscal'),align:getComputedStyle(root.querySelector('.gld-footer-meta')).textAlign};
      });
    };
    const desktop=await dimensions(1200);
    assert(desktop.brand.right<=desktop.meta.left&&desktop.meta.right<=desktop.fiscal.left,'Tres columnas sin superposición');
    assert(Math.abs(desktop.brand.cy-desktop.meta.cy)<2&&Math.abs(desktop.meta.cy-desktop.fiscal.cy)<2,'Los tres bloques comparten eje horizontal');
    assert.equal(desktop.align,'left');
    assert(desktop.fiscal.right<=desktop.section.right&&desktop.brand.left>=desktop.section.left);
    const mobile=await dimensions(390);
    assert(mobile.brand.right<=mobile.fiscal.left&&mobile.meta.right<=mobile.fiscal.left,'Data Fiscal no invade el contenido móvil');
    assert(mobile.fiscal.right<=mobile.section.right&&mobile.brand.left>=mobile.section.left);
    assert(mobile.brand.bottom<=mobile.meta.top);
    console.log('PIE_ALINEACION '+JSON.stringify({desktop,mobile}));
    const cold=accesses.slice();
    assert.equal(cold.filter(x=>x.path===component).length,1);
    assert.equal(cold.filter(x=>x.path===logo).length,1);
    assert.equal(cold.filter(x=>x.path===fondo).length,1);
    assert.equal(cold.length,9,'JS institucional y ocho imágenes únicas');
    assert(!cold.some(x=>x.legacy));
    for(const name of pages.slice(1))await check(name);
    await check(pages.at(-1),true);
    assert.equal(accesses.length,cold.length,'La navegación y recarga no descargan recursos permanentes');
    await context.close();context=null;
    context=await launch();
    page=context.pages()[0]||await context.newPage();
    await check('inicio');
    assert.equal(accesses.length,cold.length,'Reapertura con el mismo perfil: sin transferencia institucional');
    console.log('INSTITUCIONAL_CONSUMO '+JSON.stringify({firstRequests:cold.length,firstBodyBytes:cold.reduce((sum,r)=>sum+r.bytes,0),subsequentRequests:accesses.length-cold.length,subsequentBodyBytes:accesses.slice(cold.length).reduce((sum,r)=>sum+r.bytes,0),pages:pages.length,profileRestart:true,legacyRequests:accesses.filter(x=>x.legacy).length}));
  }finally{
    if(context)await context.close();
    if(server)await new Promise(resolve=>server.close(resolve));
    await rm(dir,{recursive:true,force:true});
  }
});
