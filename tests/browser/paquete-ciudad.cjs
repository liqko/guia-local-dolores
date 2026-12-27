const { chromium } = require('playwright');
const { createServer } = require('node:http');
const { readFile, writeFile, cp, mkdtemp, rm } = require('node:fs/promises');
const { join } = require('node:path');
const assert = require('node:assert/strict');
const { tmpdir } = require('node:os');
const { lists,validPublicationIndex } = require('../../plataforma/paquete-ciudad.js');
const {createHash}=require('node:crypto');
const {installMeasurement} = require('../../scripts/auditar-en-vivo.cjs');

(async () => {
  const { prepareCityBooks } = await import('../../scripts/preparar-paquete-ciudad.mjs');
  const { ultimoCorte } = await import('../../scripts/publicacion-runtime-node.mjs');
  const root = await mkdtemp(join(tmpdir(), 'gld-hosting-'));
  await cp(join(__dirname, '../../plataforma'), join(root, 'plataforma'), { recursive: true });
  const catalog = join(root, 'plataforma/territorio-cache.js');
  const source = await readFile(catalog, 'utf8');
  const city = 'dolores';
  const book = { city, revision: 1, modules: Object.fromEntries(
    Object.entries(lists).map(([name, [field]]) => [name, {success:true,[field]:[]}]),
  )};
  book.modules.guide.results = [{id:'test', anunciante_id:'test', nombre:'Comercio de prueba', activo:true}];
  const retained = {id:'retained', anunciante_id:'retained', nombre:'Comercio que sigue activo', activo:true};
  book.modules.guide.results.push(retained);
  book.modules.pharmacy.version = 139;
  book.modules.pharmacy.ciudad_id = city;
  book.modules.pharmacy.ciclos=[{ciclo_id:'C',fecha_inicio:'2020-01-01',hora_inicio:'08:00',duracion_horas:24,farmacias_por_turno:1,activo:true,participantes:[{sede_id:'F',orden:1,activo:true}],sedes:[{sede_id:'F',nombre_sede:'Farmacia de prueba',direccion:'Calle de prueba'}]}];
  async function publish(batches) {
    const territory = {revision:1,data:{success:true,ciudades:[{ciudad_id:city,nombre:'Dolores',pais_id:'ar',provincia_id:'ba'}],paises:[{pais_id:'ar',nombre:'Argentina'}],provincias:[{provincia_id:'ba',nombre:'Buenos Aires',pais_id:'ar'}]}};
    await writeFile(catalog, source.replace('/* GLD_TERRITORY_SNAPSHOT */ null', JSON.stringify(territory)));
    const manifest=await prepareCityBooks({ initial:[book], batches }, root);
    const cutoff=ultimoCorte();
    await writeFile(join(root,'plataforma/paquetes-ciudad/publicacion.json'),JSON.stringify({cutoff,manifest}));
  }
  await publish([]);
  let published;
  let packageUnavailable = false;
  const server = createServer(async (req,res) => {
    let path = new URL(req.url,'http://localhost').pathname;
    // Reproduce Firebase Hosting cleanUrls para la ruta pública canónica.
    if(path==='/plataforma/anunciantes')path+='.html';
    const types = {js:'application/javascript',json:'application/json',html:'text/html',css:'text/css'};
    try {
      if(packageUnavailable && /\/(completo|cambios)-/.test(path))throw Error('Paquete caído');
      const body = path.endsWith('/publicacion.json') && published
        ? JSON.stringify(published) : await readFile(join(root,path));
      res.writeHead(200, {'Content-Type':types[path.split('.').at(-1)] || 'application/octet-stream','Cache-Control':'no-cache'});
      res.end(body);
    } catch {
      res.writeHead(404); res.end();
    }
  });
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({executablePath:process.env.GLD_CHROME,headless:true,args:['--no-sandbox']});
  try {
    const ctx = await browser.newContext({serviceWorkers:'block'});
    const measurement = installMeasurement(ctx,new Map([
      ['127.0.0.1','hosting'],['login.liqkoargentina.workers.dev','worker'],
    ]));
    const attempts = [];
    const packages = [];
    let territoryReads=0;
    const batches = [];
    let guideOnline, allowBatch = true;
    const deliveries=[];let authorityDown=false;
    await ctx.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin === origin) {
        if (url.pathname.startsWith('/plataforma/paquetes-ciudad/')) packages.push(url.pathname);
        if (url.pathname==='/plataforma/territorio-cache.js') territoryReads++;
        return route.continue();
      }
      if (url.hostname.endsWith('workers.dev')) {
        attempts.push(url.pathname);
        if(url.pathname==='/publication/confirmed'){
          const headers={'Access-Control-Allow-Origin':'*','Access-Control-Expose-Headers':'X-GLD-Consumption','X-GLD-Consumption':encodeURIComponent(JSON.stringify({firestore:{read_calls:0},cloudflare:{worker_requests:1}}))};
          const idx=published??JSON.parse(await readFile(join(root,'plataforma/paquetes-ciudad/publicacion.json'),'utf8'));
          const entry=idx.manifest[city];
          if(authorityDown||!validPublicationIndex(idx)||!entry){deliveries.push('unavailable');return route.fulfill({status:503,json:{success:false},headers});}
          let edition;
          try{edition=JSON.parse(await readFile(join(root,'plataforma/paquetes-ciudad',entry.key,'completo-'+entry.revision+'.json'),'utf8'));}
          catch{deliveries.push('unavailable');return route.fulfill({status:503,json:{success:false},headers});}
          const before=edition.modules.guide.results.length;
          if(guideOnline){const allowed=new Set(guideOnline.results.map(x=>x.anunciante_id));edition.modules.guide.results=edition.modules.guide.results.filter(x=>allowed.has(x.anunciante_id));}
          const hasVetoes=before!==edition.modules.guide.results.length;
          const metadata={city,revision:edition.revision,confirmedCutoff:idx.cutoff,stale:false,hasVetoes,validator:createHash('sha256').update(JSON.stringify(edition)).digest('hex')};
          if(url.searchParams.get('known')===metadata.validator){deliveries.push('unchanged');return route.fulfill({headers,json:{...metadata,unchanged:true}});}
          const from=Number(url.searchParams.get('from'));
          if(!hasVetoes&&entry.deltas.includes(from)){
           const delta=JSON.parse(await readFile(join(root,'plataforma/paquetes-ciudad',entry.key,'cambios-'+from+'-'+entry.revision+'.json'),'utf8'));
           deliveries.push('delta');return route.fulfill({headers,json:{...metadata,delta}});
          }
          deliveries.push('full');return route.fulfill({headers,json:{...edition,...metadata}});
        }
        if(url.pathname==='/guide'&&url.searchParams.get('vista')==='visibilidad-lote'&&allowBatch&&guideOnline){
          batches.push(url.searchParams.getAll('modulo'));
          return route.fulfill({json:{success:true,ciudad_id:city,modules:{
            guide:{success:true,results:guideOnline.results.map(({anunciante_id})=>({anunciante_id}))},
            ads:{success:true,publicidades:[]},
          }}});
        }
        if(url.pathname==='/guide'&&guideOnline)return route.fulfill({json:guideOnline,headers:{
          'x-gld-consumption':encodeURIComponent(JSON.stringify({firestore:{read_calls:0},cloudflare:{worker_requests:1}})),
        }});
        return route.fulfill({json:{success:true,version:169}});
      }
      return route.abort();
    });
    const page = await ctx.newPage();
    page.on('pageerror', error => console.log('PAGE',error.message));
    await page.goto(origin + '/plataforma/carcasa.html?pais_id=ar&provincia_id=ba&ciudad_id=dolores&ciudad=Dolores');
    const frame = page.frameLocator('#moduloCentralFrame');
    const rendered = name => frame.locator('#contenedor').getByText(name).first().waitFor({timeout:7000});
    await rendered('Comercio de prueba');
    await page.waitForTimeout(1200);
    assert.deepEqual(deliveries.splice(0),['full']);assert.deepEqual(packages,[],'Cloudflare distribuye; Hosting no entrega datos ordinarios');
    assert.equal(territoryReads,1,'Carcasa y Guía comparten el catálogo territorial');
    const watched = new Set(['/guide','/events-new','/promos','/actividades','/publicidad','/farmacias']);
    assert.deepEqual(attempts.filter(path => watched.has(path)), []);
    console.log('Primera apertura real de la pantalla: un paquete, cero consultas a las seis rutas sustituidas.');
    await page.reload();
    await rendered('Comercio de prueba');
    await page.waitForTimeout(1200);
    assert.deepEqual(deliveries.splice(0),['unchanged']);assert.deepEqual(packages,[]);
    assert.deepEqual(attempts.filter(path => watched.has(path)), []);
    console.log('Recarga en Chromium con IndexedDB: cero pedidos de paquete.');
    // Recuperación histórica autónoma: se pierde sólo el cuerpo local, no su prueba.
    const originalStored=await page.evaluate(city=>new Promise((resolve,reject)=>{const r=indexedDB.open('gld-paquetes-ciudad',1);r.onerror=()=>reject(r.error);r.onsuccess=()=>{const db=r.result,tx=db.transaction('ciudades','readonly'),store=tx.objectStore('ciudades'),body=store.get(city),proof=store.get(['confirmation',city]);tx.oncomplete=()=>{db.close();resolve({body:body.result,proof:proof.result});};};}),city);
    assert(originalStored.proof?.guideDigest,'La última copia autorizada conserva prueba local');
    assert.deepEqual(Object.keys(originalStored.proof.moduleDigests).sort(),Object.keys(book.modules).sort());
    await page.evaluate(city=>new Promise((resolve,reject)=>{const r=indexedDB.open('gld-paquetes-ciudad',1);r.onerror=()=>reject(r.error);r.onsuccess=()=>{const db=r.result,tx=db.transaction('ciudades','readwrite');tx.objectStore('ciudades').delete(city);tx.oncomplete=()=>{db.close();resolve();};tx.onabort=()=>reject(tx.error);};}),city);
    authorityDown=true;await page.reload();
    const historicalOnly=await page.evaluate(city=>window.GLD_PAQUETE_CIUDAD.get(city),city);
    assert.equal(historicalOnly.stale,true);assert.deepEqual(historicalOnly.modules,{});
    assert.deepEqual(deliveries.splice(0),['unavailable']);assert.deepEqual(packages.splice(0),['/plataforma/paquetes-ciudad/'+Buffer.from(city).toString('base64url')+'/completo-1.json']);
    await page.locator('#gld-historical-block-link').click();
    await page.locator('#list').getByText('Comercio de prueba',{exact:true}).waitFor({timeout:7000});
    assert((await page.locator('#edition-age').textContent()).includes('Respaldo histórico'));
    await page.locator('#module').selectOption('Farmacias');
    await page.locator('#list').getByText('Ciclo publicado (histórico, no indica farmacia de turno)',{exact:true}).waitFor();
    assert.equal(await page.locator('#list a').count(),0);
    assert.equal(await page.locator('#list').getByText('Farmacia de prueba',{exact:true}).count(),0);
    authorityDown=false;
    await page.goto(origin+'/plataforma/carcasa.html?pais_id=ar&provincia_id=ba&ciudad_id=dolores&ciudad=Dolores');
    await rendered('Comercio de prueba');assert.deepEqual(deliveries.splice(0),['full']);assert.deepEqual(packages,[]);
    console.log('Hosting autónomo: un archivo exacto, huella previa, sólo vista histórica; vuelta a autoridad exige confirmación.');
    await publish([{city,from:1,revision:2,changes:{guide:{upsert:[{id:'test',anunciante_id:'test',nombre:'Comercio actualizado',activo:true}],remove:[]}}}]);
    await page.reload();
    await rendered('Comercio actualizado');
    await page.waitForTimeout(1200);
    assert.deepEqual(deliveries.splice(0),['delta']);assert.deepEqual(packages,[]);
    assert.deepEqual(attempts.filter(path => watched.has(path)), []);
    console.log('Recarga tras publicar un cambio: un pedido de diferencias, ficha actualizada.');

    const staleRow=frame.locator('#contenedor').getByText('Comercio actualizado').first();
    await ctx.setOffline(true);
    await page.waitForFunction(()=>!navigator.onLine);
    const since=Date.now();
    const next={id:'new',anunciante_id:'new',nombre:'Comercio del siguiente corte'};
    guideOnline={success:true,results:[retained,next]};
    published={cutoff:ultimoCorte(),manifest:{[city]:{key:Buffer.from(city).toString('base64url'),revision:2,deltas:[1]}}};
    await page.waitForTimeout(1100);
    assert(await staleRow.isVisible());
    console.log('Sin conexión, la ficha anterior siguió visible durante '+(Date.now()-since)+' ms observados.');
    packages.length=0;
    const reconnected=Date.now();
    const reload=page.waitForEvent('framenavigated',{predicate:frame=>frame===page.mainFrame(),timeout:7000});
    await ctx.setOffline(false);
    await reload;
    await rendered('Comercio que sigue activo');
    assert.deepEqual(batches,[],'Los vetos son parte de la misma respuesta confirmada');
    assert(!await staleRow.isVisible());
    assert.equal(await frame.getByText(next.nombre).count(),0);
    assert.deepEqual(deliveries.splice(0),['full']);assert.deepEqual(packages,[]);
    console.log('Ficha retirada al reconectar en '+(Date.now()-reconnected)+' ms.');
    // Con autoridad indisponible, el navegador no puede aceptar Hosting ni datos vivos.
    authorityDown=true;
    await page.reload();
    const unavailable=await page.evaluate(city=>window.GLD_PAQUETE_CIUDAD.get(city),city);
    assert.equal(unavailable.stale,true);assert.deepEqual(unavailable.modules,{});
    assert(!await staleRow.isVisible());assert.equal(await frame.getByText(next.nombre).count(),0);
    assert.deepEqual(deliveries.splice(0),['unavailable']);assert.deepEqual(packages,[]);
    authorityDown=false;
    await page.reload();await rendered(retained.nombre);
    assert.deepEqual(deliveries.splice(0),['unchanged']);assert(!await staleRow.isVisible());
    const oldCatalog=await readFile(catalog,'utf8');
    const edited={...retained,nombre:'Edición urgente'};
    const added={...next,nombre:'Alta urgente'};
    await publish([
      {city,from:1,revision:2,changes:{guide:{upsert:[{...book.modules.guide.results[0],nombre:'Comercio actualizado'}],remove:[]}}},
      {city,from:2,revision:3,changes:{guide:{upsert:[edited,added],remove:['test']}}},
    ]);
    await writeFile(catalog,oldCatalog);
    const previousIndex=published;
    published={...published,manifest:{[city]:{...published.manifest[city],revision:3,deltas:[2]}}};
    guideOnline={success:true,results:[retained,next]};
    packages.length=0;
    await page.reload();
    await rendered(edited.nombre);
    await rendered(added.nombre);
    assert(!await staleRow.isVisible());
    assert.deepEqual(deliveries.splice(0),['full'],'La base vetada no permite aplicar delta');assert.deepEqual(packages,[]);
    const currentIndex=published;
    published=previousIndex;
    await page.reload();
    assert.equal((await page.evaluate(city=>window.GLD_PAQUETE_CIUDAD.get(city),city)).stale,true);
    assert(!await staleRow.isVisible());assert.deepEqual(packages,[]);
    published={...published,manifest:{[city]:{key:'ruta/inválida',revision:4,deltas:[3]}}};
    await page.reload();
    assert.equal((await page.evaluate(city=>window.GLD_PAQUETE_CIUDAD.get(city),city)).stale,true);
    assert(!await staleRow.isVisible());assert.deepEqual(packages,[]);
    published=currentIndex;await page.reload();await rendered(edited.nombre);await rendered(added.nombre);
    const evidence=await measurement();
    assert(evidence.hosting.requests>0&&evidence.hosting.bodyBytes>0);
    assert(evidence.requests.some(row=>row.path==='/publication/confirmed'&&row.status===200&&row.bodyBytes>0&&row.consumption?.firestore?.read_calls===0));
    assert(evidence.requests.every(row=>row.path===null?!['hosting','worker'].includes(row.service):!row.path.includes('?')));
    console.log('Revisión urgente del mismo corte: alta, edición, baja y reversión del índice comprobadas.');
    packages.length=0;deliveries.length=0;
    const guideFrame=page.frames().find(current=>current.parentFrame()===page.mainFrame()&&current.url().includes('anunciantes'));
    assert(guideFrame,'Carcasa abrió el marco principal');
    assert(await guideFrame.evaluate(()=>window.GLD_PAQUETE_CIUDAD===parent.GLD_PAQUETE_CIUDAD));
    const eventEdition=await guideFrame.evaluate(city=>window.GLD_PAQUETE_CIUDAD.module(city,'events'),city);
    assert.deepEqual(eventEdition,{success:true,events:[]});
    assert.deepEqual(packages,[],'La consulta de Eventos en el marco reutiliza el lector de Carcasa');assert.deepEqual(deliveries,[]);

    const firstNavigation=await ctx.newPage();
    territoryReads=0;
    await firstNavigation.goto(origin+'/plataforma/anunciantes.html?pais_id=ar&provincia_id=ba&ciudad_id=dolores');
    const locations=await firstNavigation.evaluate(()=>Promise.all([
      jsonpApi({action:'ubicaciones'}),jsonpApi({action:'ubicaciones'})
    ]));
    assert(locations.every(data=>data.ciudades.some(item=>item.ciudad_id==='dolores')));
    assert.equal(territoryReads,1,'Guía autónoma obtiene el catálogo una sola vez');
    await firstNavigation.close();
    const pharmacy=await ctx.newPage();deliveries.length=0;attempts.length=0;
    await pharmacy.goto(origin+'/plataforma/farma_turnos.html?ciudad_id='+city);
    await pharmacy.locator('#list').getByText('Farmacia de prueba',{exact:true}).first().waitFor();
    assert.equal(deliveries.length,1,'Apertura directa de Farmacias usa el lector único');
    const beforeDates=attempts.length;
    for(const button of ['#next','#prev','#today']){await pharmacy.locator(button).click();await pharmacy.locator('#list').getByText('Farmacia de prueba',{exact:true}).first().waitFor();}
    assert.equal(attempts.length,beforeDates,'Cambiar fecha no consulta Worker');assert.deepEqual(packages,[]);await pharmacy.close();
    // Sin sondeos en sesión abierta: confirmar veto público al reingresar.
    // Cruzar el corte siguiente en todos los horarios de ejecución.
    const active=await ctx.newPage();await active.clock.install({time:new Date(published.cutoff+12*3600000-300000)});
    await active.goto(origin+'/plataforma/carcasa.html?pais_id=ar&provincia_id=ba&ciudad_id=dolores&ciudad=Dolores');
    await active.bringToFront();
    const activeGuide=active.frameLocator('#moduloCentralFrame').locator('#contenedor');
    await activeGuide.getByText(added.nombre).first().waitFor({timeout:10000});
    await active.waitForTimeout(600);deliveries.length=0;packages.length=0;
    guideOnline={success:true,results:[retained]};
    await active.clock.fastForward(601000);
    assert.deepEqual(deliveries,[],'Sin confirmaciones periódicas durante diez minutos de sesión abierta');
    await active.reload();
    await activeGuide.getByText(edited.nombre).first().waitFor({timeout:15000});
    await activeGuide.getByText(added.nombre).first().waitFor({state:'hidden',timeout:15000});
    await activeGuide.getByText(edited.nombre).first().waitFor({timeout:15000});
    assert.deepEqual(deliveries,['full'],'Una confirmación al reingresar aplica el veto vigente');
    assert.deepEqual(packages,[]);
    console.log('Sesión abierta: cero sondeos en diez minutos; al reingresar se aplica el veto de misma revisión.');
    await active.close();

  } finally {
    await browser.close();
    server.close();
    await rm(root, { recursive: true, force: true });
  }
})().catch(error => { console.error(error); process.exit(1); });
