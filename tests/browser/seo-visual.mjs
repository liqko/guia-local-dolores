import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {generarSeoPublico} from '../../plataforma/seo-generador.mjs';
const root=await mkdtemp(join(tmpdir(),'gld-seo-visual-'));
let browser;
try {
 const city={ciudad_id:'A',ciudad_visible:'Dolores',provincia_id:'BUE',provincia_visible:'Buenos Aires',pais_id:'ARG'};
 const image='https://example.org/publico.webp';
 const rows=[{anunciante_id:'robla-fixture',nombre:'Multiespacio de prueba',nivel:5,categorias:['Gastronomía'],actividad:'Multiespacio',descripcion:'Cafetería y espacio para encuentros culturales. Información ficticia utilizada exclusivamente en pruebas.',logo:image,sedes:[{ciudad_id:'A',nombre_sede:'Sede de prueba',direccion:'Calle de prueba 123',telefono:'+54 2245 123456',whatsapp:'+54 2245 234567',horarios_atencion:'Lunes a viernes 9 a 18\nSábado 10 a 14',servicios_iconos:'tarjetas',img1:image,img2:'https://example.org/segunda.webp'}]},{anunciante_id:'otro',nombre:'Cafetería de prueba',nivel:3,categorias:['Gastronomía'],actividad:'Cafetería',sedes:[{ciudad_id:'A',direccion:'Calle de prueba 456',telefono:'NO-PUBLICAR'}]}];
 const catalog={niveles:[{nivel_id:'5',logo_habilitado:true,imagenes_habilitadas:true,imagenes_max:2,descripcion_habilitada:true,direccion_habilitada:true,telefono_habilitado:true,whatsapp_habilitado:true,horarios_habilitados:true,contactos_enlace:true,servicios_iconos_habilitados:true},{nivel_id:'3',direccion_habilitada:true,telefono_habilitado:true}],prestaciones:[{prestacion_id:'tarjetas',nombre:'Tarjetas de crédito'}]};
 let reads=0;
 await generarSeoPublico(root,{edition:{cities:[city],manifest:{A:{key:'QQ',revision:1}}},catalog,readBook:async()=>{reads++;return JSON.stringify({city:'A',revision:1,modules:{guide:{success:true,results:rows}}})}});
 assert.equal(reads,1);
 const base='seo/dolores-bue-arg';
 const pages={ficha:base+'/anunciantes/'+createHash('sha256').update('robla-fixture').digest('hex'),rubro:base+'/categorias/gastronomia',ciudad:base,directorio:'seo'};
 const logo=await readFile('plataforma/assets/marca/logo-nuevo-ar.webp');
 const placeholder='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 160"><rect width="240" height="160" fill="#e2edea"/><path d="M0 140 80 60 130 115 170 80 240 150" fill="#53a6a9"/><text x="120" y="26" text-anchor="middle" font-size="13" fill="#24343c">Imagen de prueba</text></svg>';
 browser=await chromium.launch({executablePath:process.env.GLD_CHROME||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 await mkdir('test-results/seo-visual',{recursive:true});
 let checks=0;const results=[];
 for(const [viewport,width,height] of [['escritorio',1366,900],['movil',390,844]])for(const scheme of ['light','dark']){
   const context=await browser.newContext({viewport:{width,height},colorScheme:scheme,deviceScaleFactor:1,javaScriptEnabled:true});
   await context.route('**/*',async route=>{
     const url=new URL(route.request().url());
     if(url.hostname==='guialocal.ar'&&url.pathname==='/plataforma/assets/marca/logo-nuevo-ar.webp')return route.fulfill({contentType:'image/webp',body:logo});
     if(url.hostname==='example.org'&&url.pathname.endsWith('.webp'))return route.fulfill({contentType:'image/svg+xml',body:placeholder});
     if(url.hostname==='guialocal.ar'&&Object.values(pages).some(p=>url.pathname==='/'+p+'/'))return route.fulfill({contentType:'text/html',body:await readFile(join(root,url.pathname,'index.html'))});
     return route.abort();
   });
   for(const [kind,path] of Object.entries(pages)){
     const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(String(e)));
     await page.goto('https://guialocal.ar/'+path+'/',{waitUntil:'load'});
     await page.locator('img').evaluateAll(imgs=>{for(const i of imgs)i.loading='eager'});
     await page.evaluate(async()=>{await Promise.all(Array.from(document.images,i=>i.decode().catch(()=>{})))});
     const result=await page.evaluate(()=>{
       const cta=document.querySelector('.seo-cta'),h1=document.querySelector('h1'),rect=cta.getBoundingClientRect();
       return {overflow:document.documentElement.scrollWidth>innerWidth,heading:h1.textContent,headingCount:document.querySelectorAll('h1').length,cta:{height:rect.height,left:rect.left,right:rect.right,top:rect.top},bg:getComputedStyle(document.body).backgroundColor,images:Array.from(document.images).map(i=>({ok:i.complete&&i.naturalWidth>0,src:i.getAttribute('src')})),canonical:document.querySelector('link[rel=canonical]').href,href:cta.href,body:document.body.innerText};
     });
     assert.equal(result.overflow,false,kind+' '+viewport+' '+scheme);
     assert.equal(result.headingCount,1);
     assert(result.cta.height>=44&&result.cta.left>=0&&result.cta.right<=width&&result.cta.top<height);
     assert.equal(result.bg,scheme==='dark'?'rgb(17, 24, 32)':'rgb(234, 240, 234)');
     assert(result.images.every(i=>i.ok));assert.equal(result.canonical,'https://guialocal.ar/'+path+'/');assert.deepEqual(errors,[]);
     assert(!result.body.includes('NO-PUBLICAR'));
     if(kind==='ficha'){assert(result.href.includes('anunciante_id=robla-fixture'));assert(result.body.includes('Calle de prueba 123'));assert(result.body.includes('Tarjetas de crédito'));assert(result.body.includes('Horarios de atención'));assert(result.images.length>=3);}
     if(kind==='rubro'){assert(result.body.includes('Multiespacio de prueba'));assert(result.body.includes('Calle de prueba 456'));}
     await page.screenshot({path:'test-results/seo-visual/'+kind+'-'+viewport+'-'+scheme+'.png',fullPage:true,animations:'disabled'});
     results.push({kind,viewport,scheme,heading:result.heading,images:result.images.length,cta:result.cta,overflow:result.overflow});checks++;await page.close();
   }
   await context.close();
 }
 assert.equal(checks,16);
 await writeFile('test-results/seo-visual/resultado.json',JSON.stringify({checks,reads,results},null,2));
 console.log('SEO visual: '+checks+'/16 páginas-vistas aprobadas; '+reads+' lectura de fixture, cero peticiones externas (rutas interceptadas).');
}finally{if(browser)await browser.close();await rm(root,{recursive:true,force:true});}
