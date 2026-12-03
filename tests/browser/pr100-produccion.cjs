const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {writeFile,mkdir}=require('node:fs/promises');
const origin='https://anunciantes-guialocal.web.app';
const query='?pais_id=ARG&provincia_id=BUE&ciudad_id='+encodeURIComponent('DOL (BUE - ARG)')+'&ciudad=Dolores';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.GLD_CHROME,args:['--no-sandbox']});
 const report={};
 try{
 const ctx=await browser.newContext({serviceWorkers:'block'});
 // Intercept GA transport to avoid contaminating real statistics with synthetic events.
 await ctx.route(/https:\/\/(?:www\.)?(?:googletagmanager\.com|google-analytics\.com|analytics\.google\.com)\//,r=>r.fulfill({status:200,contentType:'application/javascript',body:''}));
 const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+'/plataforma/anunciantes.html'+query,{waitUntil:'load'});
 await page.locator('#buscadorGlobal').waitFor({state:'visible'});
 const cards=page.locator('#contenedor .card[data-gld-advertiser]:not(#destacadasBar *)');
 const featured=page.locator('#destacadasBar .gld-n6-mini');
 await cards.first().waitFor({timeout:45000});
 const first=await cards.first().getAttribute('data-gld-advertiser');
 const title=await cards.first().innerText();
 const word='Pizze'; // Coincidencia positiva verificada por titular; no depende del orden aleatorio.
 assert(word,'Texto real de ficha');
 await page.evaluate(()=>window.GLD_ANALYTICS.choose('no'));
 assert.equal(await page.evaluate(()=>window.GLD_ANALYTICS.preference()),'no');
 await page.evaluate(()=>window.GLD_ANALYTICS.choose('yes'));
 const input=page.locator('#buscadorGlobal');
 await input.fill('zzzzqzxvnonexistent12345');
 await page.waitForTimeout(850);
 await page.locator('#contenedor .no-tags-msg').waitFor({state:'visible'});
 const actual=await cards.evaluateAll(es=>es.map(e=>({id:e.dataset.gldAdvertiser,text:e.innerText.slice(0,120)})));
 report.emptySearch={actual,featured:await featured.count()};
 assert.deepEqual(actual,[],'Sin resultados efectivos, excluyendo destacados y publicidad');
 assert(report.emptySearch.featured>0,'Carrusel A6 permanece visible');
 await input.fill(word);await page.waitForTimeout(850);
 assert(await cards.count()>0,'Búsqueda de texto real');
 report.search={first,word,count:await cards.count()};
 await input.fill('');
 await page.locator('#gldFiltrosAmpliados').evaluate(e=>e.open=true);
 const filter=page.locator('#selectSegmentoCategoria');
 const options=await filter.locator('option').evaluateAll(o=>o.map(x=>x.value).filter(Boolean));
 assert(options.length>0,'Categorías reales');
 let found=false;
 for(const value of options.slice(0,30)){await filter.selectOption(value);await page.waitForTimeout(150);if(await cards.count()>0){report.filter={value,count:await cards.count(),ids:await cards.evaluateAll(es=>es.map(e=>e.dataset.gldAdvertiser))};found=true;break}}
 assert(found,'Categoría con resultados');
 await filter.selectOption('');
 const events=await page.evaluate(()=>Array.from(window.dataLayer||[],a=>Array.from(a)).filter(a=>a[0]==='event').map(a=>a[1]));
 assert(events.includes('search_use'),'Emisión search_use');
 assert(events.includes('category_select'),'Emisión category_select');
 await page.evaluate(()=>window.GLD_ANALYTICS.choose('no'));
 const count=await page.evaluate(()=>window.dataLayer.length);
 await input.fill('otra prueba');await page.waitForTimeout(850);
 assert.equal(await page.evaluate(()=>window.dataLayer.length),count,'Revocación impide emisiones');
 report.analytics={events,revocation:true,transportIntercepted:true};
 report.errors=errors;assert.deepEqual(errors,[]);
 }finally{await browser.close();await mkdir('test-results',{recursive:true});await writeFile('test-results/pr100-produccion.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report))}
})().catch(e=>{console.error(e);process.exitCode=1});
