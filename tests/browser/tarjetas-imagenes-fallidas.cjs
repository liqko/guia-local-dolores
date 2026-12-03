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

async function run() {
  const browser = await chromium.launch({ executablePath: process.env.GLD_CHROME, args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const images = [];
    await page.route('**/*', route => {
      const path = new URL(route.request().url()).pathname;
      if (path === '/') return route.fulfill({ contentType:'text/html', body:'<main id="efem"></main><main id="cards"></main>' });
      assert(['efem.jpg','promo.jpg','logo.jpg'].includes(path.slice(1)),path);
      images.push(path);
      return route.fulfill({ status: 404 });
    });
    await page.goto('https://fixture.invalid');
    await page.addScriptTag({ content: `
      ${section('plataforma/carcasa.html','function efemEsc(','const efemCalendars=')}
      ${section('plataforma/promos.html','const promosExtrasAbiertos','function renderPaginator(')}
      const itemsPerPage=10, hasMeaningfulData=()=>true, buildBannerSequence=()=>[];
      const safeUrl=value=>String(value??''), escapeHtml=efemEsc, GLD_MEDIA={imageUrl:value=>value};
      const buildCatLabel=()=>'', getWhatsAppForCom=()=>'', makeMapLink=()=>'';
      const initPromoBanners=()=>{}, renderPaginator=()=>{};
      document.querySelector('#efem').innerHTML=efemHoyCardHtml({
        nombre:'Aniversario', descripcion:'Descripción histórica', imagen:'/efem.jpg'
      });
      renderCards([{anunciante:'Comercio',promo:'Oferta vigente',otros:'Información adicional',img:'/promo.jpg',logo:'/logo.jpg'}]);
    ` });
    for (const selector of ['.efem-hoy-img','.promo-img-wrap','.logo-comercio']) {
      const locator = page.locator(selector);
      await locator.waitFor({ state:'attached' });
      await page.waitForFunction(selector => document.querySelector(selector)?.style.display === 'none', selector);
      assert.equal(await locator.count(), 1);
    }
    const showDetails=page.getByRole('button', { name: 'VER MÁS' });
    assert.equal(await showDetails.getAttribute('aria-expanded'),'false');
    assert.equal(await page.getByText('Información adicional').isVisible(),false);
    await showDetails.click();
    for (const text of ['Aniversario','Descripción histórica','Comercio','Oferta vigente','Información adicional']) {
      await page.getByText(text, { exact:true }).waitFor();
    }
    assert.deepEqual(images.sort(), ['/efem.jpg','/logo.jpg','/promo.jpg']);
    await page.evaluate(()=>{
      window.promoRows=[
        {anunciante:'Comercio 1',promo:'Oferta 1',otros:'Términos publicados'},
        {anunciante:'Comercio 2',promo:'Oferta 2',extras:{condiciones:'Hasta agotar stock'}},
        {anunciante:'Comercio 3',promo:'Oferta 3',otros:' ',extras:{condiciones:' '}}
      ];
      renderCards(window.promoRows);
    });
    const cards=page.locator('#cards .card');
    assert.equal(await cards.nth(2).getByRole('button',{name:'VER MÁS'}).count(),0);
    await cards.nth(0).getByRole('button',{name:'VER MÁS'}).press('Enter');
    assert(await cards.nth(0).getByText('Términos publicados').isVisible());
    assert(!await cards.nth(1).getByText('Hasta agotar stock').isVisible());
    await page.evaluate(()=>renderCards(window.promoRows));
    const closeDetails=cards.nth(0).getByRole('button',{name:'VER MENOS'});
    assert.equal(await closeDetails.getAttribute('aria-expanded'),'true');
    await closeDetails.click();
    assert(!await cards.nth(0).getByText('Términos publicados').isVisible());
    assert.deepEqual(images.sort(), ['/efem.jpg','/logo.jpg','/promo.jpg']);
    console.log('Promociones: el detalle publicado abre con teclado, conserva la expansión al repintar y cierra sin solicitudes.');
    console.log('Usuario: tres imágenes con HTTP 404, una solicitud por imagen y texto de ambas tarjetas visible.');
  } finally { await browser.close(); }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
