'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const source=fs.readFileSync('plataforma/anunciantes.html','utf8');
const styles=[...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map(m=>m[1]).join('\n');
const start=source.indexOf('<section class="gld-search-panel"'),end=source.indexOf('</section>',start)+10;
assert(start>=0&&end>start);
const markup=source.slice(start,end);
const appearance=fs.readFileSync('plataforma/apariencia.js','utf8');
const a=source.indexOf('        function cargarAccesosDirectos(){'),b=source.indexOf('        const actividadesElegidas=new Set();',a);
const c=source.indexOf('        function actualizarAccesosDirectos(){'),d=source.indexOf('        accesosDirectos.addEventListener',c);
assert(a>=0&&b>a&&c>=0&&d>c);
const code=source.slice(a,b)+source.slice(c,d);
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.GLD_CHROME||process.env.CHROME_PATH,args:['--no-sandbox']});
 try{
 for(const width of [1280,390,320])for(const theme of ['light','dark']){
 const page=await browser.newPage({viewport:{width,height:900},serviceWorkers:'block'});
 const requests=[],errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 await page.route('**/*',r=>{if(r.request().url()==='https://fixture.invalid/')return r.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+styles+'</style></head><body>'+markup+'</body></html>'});requests.push(r.request().url());return r.abort()});
 await page.goto('https://fixture.invalid/');
 await page.addScriptTag({content:appearance});
 await page.evaluate(t=>document.documentElement.dataset.gldTheme=t,theme);
 await page.addScriptTag({content:`
 const el=id=>document.getElementById(id),accesosDirectos=el('accesosDirectos'),selectSegmento=el('selectSegmento'),selectCategoria=el('selectCategoria'),selectSegmentoCategoria=el('selectSegmentoCategoria'),selectClasificacion=el('selectClasificacion'),buscadorGlobal=el('buscadorGlobal'),cercaCheck=el('gld-cerca'),cercaRadio=el('gld-cerca-radio'),accionesOpciones=el('accionesOpciones'),filtrosActivosAviso=el('filtrosActivosAviso'),limpiarFiltrosGuia=el('limpiarFiltrosGuia');
 const catalogosGlobales={actividades:[{actividad_id:'A',nombre:'Turismo'}],acciones:[{accion_id:'P',nombre:'Pet Friendly'},{accion_id:'E',nombre:'Eco Friendly'}],segmentosPublicos:[]},anunciantesData=[],actividadesElegidas=new Set(),turismoAgrupado=new Map();
 selectSegmento.add(new Option('Gobierno','G'));selectSegmentoCategoria.add(new Option('Comercio','C'));
 for(const id of ['P','E']){const x=document.createElement('input');x.type='checkbox';x.value=id;accionesOpciones.append(x)}
 const accionesSeleccionadas=()=>Array.from(accionesOpciones.querySelectorAll('input:checked'),x=>x.value);
 function actualizarResumenAcciones(){} function aplicarFiltrosGuia_(){actualizarAccesosDirectos()}
 ${code}
 cargarAccesosDirectos();accesosDirectos.addEventListener('click',gldAccesoClick);el('accesosAcciones').addEventListener('click',gldAccesoClick);
 `});
 const more=page.locator('#gldFiltrosAmpliados>summary'),quick=page.locator('#gldBusquedaRapida>summary'),category=page.locator('#selectSegmentoCategoria'),pet=page.getByRole('button',{name:'Pet Friendly',includeHidden:true});
 const metrics=await page.evaluate(()=>{const q=s=>document.querySelector(s),css=s=>getComputedStyle(q(s)),box=s=>q(s).getBoundingClientRect();return {more:box('#gldFiltrosAmpliados>summary').width,panel:box('.gld-search-panel').width,moreColor:css('#gldFiltrosAmpliados>summary').color,moreBg:css('#gldFiltrosAmpliados>summary').backgroundColor,quickFont:css('#gldBusquedaRapida>summary').fontSize,categoryFont:css('#selectSegmentoCategoria').fontSize,quickWeight:css('#gldBusquedaRapida>summary').fontWeight,categoryWeight:css('#selectSegmentoCategoria').fontWeight,quickBg:css('#gldBusquedaRapida>summary').backgroundColor,categoryBg:css('#selectSegmentoCategoria').backgroundColor,scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth}});
 assert(metrics.more>=metrics.panel*.47);assert.equal(metrics.moreColor,'rgb(255, 255, 255)');assert.equal(metrics.moreBg,'rgb(23, 92, 96)');assert.equal(metrics.quickFont,metrics.categoryFont);assert.equal(metrics.quickWeight,metrics.categoryWeight);assert.equal(metrics.quickBg,metrics.categoryBg);assert(metrics.scroll<=metrics.client+1);
 await pet.click();assert.equal(await pet.getAttribute('aria-pressed'),'true');
 // El borde tiene una transición CSS de 150 ms: comprobar su valor final, sin suprimirla.
 await page.waitForFunction(({theme})=>{const e=document.querySelector('#accesosAcciones button[aria-label="Pet Friendly"]');return e&&getComputedStyle(e).borderColor===(theme==='dark'?'rgb(241, 238, 141)':'rgb(23, 92, 96)')},{theme},{timeout:2000});
 const marker=await pet.evaluate(e=>{const p=getComputedStyle(e,'::after');return {content:p.content,bg:p.backgroundColor,fg:p.color,border:getComputedStyle(e).borderColor}});
 assert.match(marker.content,/✓/);assert.equal(marker.bg,theme==='dark'?'rgb(241, 238, 141)':'rgb(23, 92, 96)');assert.equal(marker.border,marker.bg);
 await quick.click();assert(!await pet.isVisible());assert.equal(await pet.getAttribute('aria-pressed'),'true');await quick.click();assert(await pet.isVisible());assert.equal(await pet.getAttribute('aria-pressed'),'true');
 await more.click();assert(!await quick.isVisible());await more.click();assert(await quick.isVisible());await pet.click();assert.equal(await pet.getAttribute('aria-pressed'),'false');
 await category.selectOption('C');assert.equal(await category.inputValue(),'C');
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
 console.log(JSON.stringify({width,theme,metrics,marker,requests:0,scope:'real markup, styles and selection functions; fixture catalog, no live services'}));
 await page.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
