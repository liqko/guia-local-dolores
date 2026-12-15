const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { chromium } = require('playwright');

function section(file, start, end) {
  const source = readFileSync(file, 'utf8');
  const first = source.indexOf(start);
  const last = source.indexOf(end, first);
  assert(first >= 0 && last > first, file);
  return source.slice(first, last);
}


async function checkBrandAlias(browser){
  // Fuente del evento Free publicado en Dolores (14/12/2026).
  // Se conserva la URL de los datos; sólo cambia la dirección de presentación.
  const old='https://drive.google.com/file/d/1q04mtX9xZEa3Q9o9y1gLLAkdIvSs-XpB/view?usp=sharing';
  const path='/plataforma/assets/marca/logo-nuevo-ar.webp';
  const bytes=readFileSync('.'+path);
  const versioned='/plataforma/assets/app/'+require('node:crypto').createHash('sha256').update(bytes).digest('hex').slice(0,20)+'-logo-nuevo-ar.webp';
  const media=readFileSync('plataforma/imagenes-publicas.js','utf8').replaceAll(path,versioned);
  const loader=readFileSync('plataforma/tarjetas-imagenes.js','utf8');
  const form=readFileSync('plataforma/commerce-form.js','utf8');
  const ev=section('plataforma/eventos.html','function safeUrl(','function normalizeInstagramUrlForEmbed(')+'\n'+section('plataforma/eventos.html','function renderCategoryBlock(','function renderBanner(');
  let requests=0,transferred=0;
  const server=require('node:http').createServer((req,res)=>{
    if(req.url===versioned){requests++;transferred+=bytes.length;res.writeHead(200,{'Content-Type':'image/webp','Cache-Control':'public, max-age=31536000, immutable','Content-Length':bytes.length});return res.end(bytes);}
    if(req.url==='/favicon.ico'){res.writeHead(204);return res.end();}
    res.writeHead(200,{'Content-Type':'text/html','Cache-Control':'no-store'});res.end('<!doctype html><main id="cards"></main><main id="forms"></main>');
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  const context=await browser.newContext({viewport:{width:1024,height:768},serviceWorkers:'block'});
  const page=await context.newPage();
  const foreign=[];
  page.on('request',req=>{if(!req.url().startsWith(origin))foreign.push(req.url());});
  try{
    await page.goto(origin+'/usuario');
    await page.addScriptTag({content:media});await page.addScriptTag({content:loader});
    await page.addScriptTag({content:ev+'\nconst formatRangoFechasHumano=()=>"",horaHumana=()=>"",getPartners=()=>[];'});
    await page.evaluate(old=>{
      const record={nivel:'FREE',nombre_evento:'ACTO DE CIERRE CICLO LECTIVO Y EXPOSICIÓN ANUAL',organizador:'GUIA LOCAL',logo_organizador:old};
      const card=buildEventCardElement(record,0);
      document.getElementById('cards').appendChild(card);GLD_CARD_IMAGES.refresh(card);
      if(record.logo_organizador!==old||card.querySelector('.gallery-mainimg')||!card.querySelector('.free-publication-label'))throw Error('Contrato Free alterado');
    },old);
    const img=page.locator('.free-shared-logo');await img.waitFor({state:'attached'});
    await page.waitForFunction(()=>document.querySelector('.free-shared-logo').naturalWidth>0);
    assert.equal(await img.getAttribute('src'),origin+versioned);
    assert.equal(requests,1);assert.equal(transferred,bytes.length);
    for(const administrative of [false,true]){
      await page.goto(origin+(administrative?'/gran-hermano':'/anunciante'));
      await page.addScriptTag({content:media});await page.addScriptTag({content:form});
      await page.evaluate(({old,administrative})=>{
        const api=GLD_COMMERCE_FORM.create({administrative,htmlEscape:s=>String(s??'').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;'),current:()=>({catalogs:{niveles_anunciante:[{nivel_id:'CONFIG_GENERAL_ANUNCIANTES'}]},session:{},sharedNetworks:true})});
        document.getElementById('forms').innerHTML=api.buildCommerceFieldsMarkup({logo:old},{},[]);
      },{old,administrative});
      await page.locator('.image-field img').scrollIntoViewIfNeeded();
      await page.waitForFunction(()=>document.querySelector('.image-field img').naturalWidth>0);
      assert.equal(await page.locator('.image-field img').getAttribute('src'),origin+versioned);
      assert.equal(await page.locator('input[name="logo"]').inputValue(),old);
    }
    assert.deepEqual(foreign,[]);
    assert.equal(requests,1,'Las tres vistas reutilizan una única descarga física en caché');
    assert.equal(transferred,bytes.length);
    console.log(JSON.stringify({scenario:'logo institucional, tres renderizados reales aislados',physicalRequests:requests,bodyBytes:transferred,foreignRequests:foreign.length,sourcePreserved:true}));
  }finally{await context.close();await new Promise(resolve=>server.close(resolve));}
}

async function run() {
  const browser = await chromium.launch({ executablePath: process.env.GLD_CHROME, args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const images = [];
    await page.route('**/*', route => {
      const path = new URL(route.request().url()).pathname;
      if (path === '/') return route.fulfill({ contentType:'text/html', body:'<main id="efem"></main><main id="cards"></main>' });
      assert(['efem.jpg','promo.jpg','logo.jpg'].includes(path.slice(1)));
      images.push(path);
      return route.fulfill({ status: 404 });
    });
    await page.goto('https://fixture.invalid');
    await page.addScriptTag({content:readFileSync('plataforma/imagenes-publicas.js','utf8')});
    await page.addScriptTag({content:readFileSync('plataforma/tarjetas-imagenes.js','utf8')});
    await page.addScriptTag({content:readFileSync('plataforma/efemerides-calendario.js','utf8')});
    await page.addScriptTag({ content: `
      ${section('plataforma/carcasa.html','function efemEsc(','let efemGeneration=')}
      ${section('plataforma/promos.html','function renderCards(','function toggleExtras(')}
      const itemsPerPage=10, hasMeaningfulData=()=>true, buildBannerSequence=()=>[];
      const safeUrl=String, escapeHtml=efemEsc;
      const buildCatLabel=()=>'', getWhatsAppForCom=()=>'', makeMapLink=()=>'';
      const initPromoBanners=()=>{}, renderPaginator=()=>{};
      document.querySelector('#efem').innerHTML=efemHoyCardHtml({
        tipo:'NACIONAL', pais_id:'AR', nombre:'Aniversario', descripcion:'Descripción histórica', imagen:'/efem.jpg'
      });
      renderCards([{anunciante:'Comercio',promo:'Oferta vigente',otros:'Información adicional',img:'/promo.jpg',logo:'/logo.jpg'}]);
    ` });
    assert.equal(await page.locator('.efem-hoy-badge.nacional').textContent(),'NACIONAL');
    for (const selector of ['.efem-hoy-img','.promo-img-wrap','.logo-comercio']) {
      const locator = page.locator(selector);
      await locator.waitFor({ state:'attached' });
      await page.waitForFunction(selector => document.querySelector(selector)?.style.display === 'none', selector);
      assert.equal(await locator.count(), 1);
    }
    for (const text of ['Aniversario','Descripción histórica','Comercio','Oferta vigente','Información adicional']) {
      await page.getByText(text, { exact:true }).waitFor();
    }
    assert.deepEqual(images.sort(), ['/efem.jpg','/logo.jpg','/promo.jpg']);
    console.log('Usuario: tres imágenes con HTTP 404, una solicitud por imagen y texto de ambas tarjetas visible.');
    await checkBrandAlias(browser);
  } finally { await browser.close(); }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
