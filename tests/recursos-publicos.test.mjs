import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cp,mkdtemp,readFile,writeFile,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {versionarRecursos,prepararFavicons} from '../scripts/versionar-recursos-publicos.mjs';
test('Recursos publicados: revisión por contenido, imágenes intactas y actualización automática',async()=>{
 const stage=await mkdtemp(join(tmpdir(),'gld-build-'));
 try{
  await cp('plataforma',join(stage,'plataforma'),{recursive:true});
  const originals=Object.fromEntries(await Promise.all((await readdir(join(stage,'plataforma'))).filter(p=>p.endsWith('.html')).map(async p=>[p,await readFile(join(stage,'plataforma',p),'utf8')])));
  const reset=async()=>{for(const [p,s] of Object.entries(originals))await writeFile(join(stage,'plataforma',p),s);};
  await writeFile(join(stage,'404.html'),originals['404.html']);
  await prepararFavicons(stage);
  for(const name of Object.keys(originals)){
   const page=await readFile(join(stage,'plataforma',name),'utf8');
   assert.deepEqual(page.match(/<link\b[^>]*\brel=["'](?:shortcut )?icon["'][^>]*>/gi),['<link rel="icon" type="image/webp" href="/plataforma/assets/marca/logo-nuevo-ar.webp">'],name);
  }
  const first=await versionarRecursos(stage);
  assert(first.resources>10);
  const html=await readFile(join(stage,'plataforma/carcasa.html'),'utf8');
  assert(!/<script\b[^>]*src=["']\/plataforma\/(?!assets\/app\/|territorio-cache\.js)/.test(html));
  assert(html.includes('src="/plataforma/territorio-cache.js"'));
  const telemetry=first.files['/plataforma/telemetria.js'];
  assert(html.includes('src="'+telemetry+'"'));
  const logo='/plataforma/assets/marca/logo-nuevo-ar.webp',fondo='/plataforma/assets/marca/fondo-ciudad.webp';
  assert.equal(first.files[logo],first.files['/plataforma/assets/marca/logo-guia-local.png']);
  assert.equal(first.files[logo],first.files['/plataforma/assets/marca/pie-guia-local.png']);
  for(const path of [logo,fondo]){
   assert.match(first.files[path],/\.webp$/);
   assert.deepEqual(await readFile(join(stage,first.files[path])),await readFile(join(stage,path)));
  }
  assert((await readFile(join(stage,first.files[logo]))).length===28958);
  assert((await readFile(join(stage,first.files[fondo]))).length<(await readFile(join(stage,'plataforma/assets/marca/fondo-ciudad.jpg'))).length);
  for(const path of [...Object.keys(originals).map(p=>'plataforma/'+p),'404.html']){
   const page=await readFile(join(stage,path),'utf8');
   assert.deepEqual(page.match(/<link\b[^>]*\brel=["'](?:shortcut )?icon["'][^>]*>/gi),['<link rel="icon" type="image/webp" href="'+first.files[logo]+'">'],path);
  }
  const ecosystem=await readFile(join(stage,'plataforma/nosotros.html'),'utf8');
  assert(!ecosystem.includes('data:image/webp;base64,'));
  for(const [name,size] of [['ecosistema-acp-media.webp',28410],['ecosistema-acp-contenidos.webp',16902],['logo-nuevo-ar.webp',28958]]){
   const original='/plataforma/assets/marca/'+name;
   const versioned=first.files[original];
   assert(versioned,name);
   assert.equal(ecosystem.split('src="'+versioned+'"').length-1,2,name);
   const source=await readFile(join(stage,original));
   assert.equal(source.length,size,name);
   assert.deepEqual(await readFile(join(stage,versioned)),source,name);
  }
  const imageHelper=first.files['/plataforma/imagenes-publicas.js'];
  const cardLoader=first.files['/plataforma/tarjetas-imagenes.js'];
  assert(imageHelper&&cardLoader);
  const media=await readFile(join(stage,imageHelper),'utf8');
  assert(media.includes("new URL('"+first.files[logo]+"'"));
  for(const name of ['eventos','actividades','promos','farma_turnos','anunciantes']){
   const page=await readFile(join(stage,'plataforma',name+'.html'),'utf8');
   assert(page.includes('src="'+imageHelper+'"'),name+' normalización');
   assert(page.includes('src="'+cardLoader+'"'),name+' carga compartida');
  }
  for(const name of ['login','administracion','carcasa']){
   const page=await readFile(join(stage,'plataforma',name+'.html'),'utf8');
   assert(page.includes('src="'+imageHelper+'"'),name+' normalización');
  }
  const component=first.files['/plataforma/marca-global.js'];
  const brand=await readFile(join(stage,component),'utf8');
  assert(!/\bfetch\s*\(|DOMParser|gldPieCss|pie-componente\.txt/.test(brand),'No debe descargar otro documento');
  assert(brand.includes("const LOGO='"+first.files[logo]+"'"));
  assert(brand.includes('src=\\"'+first.files[logo]+'\\"'));
  assert(brand.includes('https://qr.afip.gob.ar/?qr=QTyAs8_WRdZQ-dCG6_xlQA'));
  assert(brand.includes('https://www.afip.gob.ar/images/f960/DATAWEB.jpg'));
  const markup=JSON.parse(brand.match(/const PIE=("(?:[^"\\]|\\.)*");/)[1]);
  const info=markup.match(/<section class="gld-footer-info"[\s\S]*?<\/section>/)[0];
  const acp=markup.match(/<section class="gld-footer-production"[\s\S]*?<\/section>/)[0];
  assert(!info.includes('gld-fiscal'));
  assert.equal((acp.match(/class="gld-fiscal"/g)||[]).length,1);
  assert(acp.indexOf('gld-footer-production-brand')<acp.indexOf('gld-footer-meta'));
  assert(acp.indexOf('gld-footer-meta')<acp.indexOf('gld-fiscal'));
  assert(brand.includes('href=\\"mailto:hola@guialocal.ar\\"'));
  assert(brand.includes('shadow.append(estilo(CSS_PIE),template.content.cloneNode(true))'));
  assert.equal(first.files['/plataforma/pie-componente.txt'],undefined);
  for(const [name,source] of Object.entries(originals)){
   if(!/marca-global\.js/.test(source))continue;
   const page=await readFile(join(stage,'plataforma',name),'utf8');
   assert.equal((page.match(/<script\b[^>]*\bsrc=["'][^"']*-marca-global\.js["'][^>]*>/gi)||[]).length,1,name);
   assert(page.includes('src="'+component+'"'),name);
   assert(!/data-gld-(?:pie-css|pie|marca-css|logo|fondo)=/.test(page),name);
  }
  const legacy=await readFile(join(stage,'plataforma/pie.html'),'utf8');
  assert(legacy.includes('src="'+component+'"'));
  assert(legacy.includes('data-gld-pie-solo="1"'));
  assert(!/<footer\b|telemetria\.js|pie\.css/.test(legacy));
  assert(html.includes("url:'./empleo'"));
  assert(JSON.parse(await readFile('firebase.json','utf8')).hosting.cleanUrls);
  await reset();
  const again=await versionarRecursos(stage);
  assert.deepEqual(again.files,first.files);
  await reset();
  const sourceLogo=join(stage,logo);
  const saved=await readFile(sourceLogo);
  await writeFile(sourceLogo,Buffer.concat([saved,Buffer.from([0])]));
  const changedLogo=await versionarRecursos(stage);
  assert.notEqual(changedLogo.files[logo],first.files[logo]);
  assert.equal(changedLogo.files[fondo],first.files[fondo]);
  assert.equal(changedLogo.files['/plataforma/assets/marca/pie-acp-media.png'],first.files['/plataforma/assets/marca/pie-acp-media.png']);
  assert.notEqual(changedLogo.files['/plataforma/marca-global.js'],component);
  assert.notEqual(changedLogo.files['/plataforma/imagenes-publicas.js'],imageHelper);
  await writeFile(sourceLogo,saved);
  await reset();
  await writeFile(join(stage,'plataforma/territorio-cache.js'),'window.GLD_CATALOGO_TERRITORIAL={revision:2};');
  const changed=await versionarRecursos(stage);
  assert.equal(changed.files['/plataforma/territorio-cache.js'],undefined);
  assert.equal(first.files['/plataforma/territorio-cache.js'],undefined);
  assert.equal(changed.files['/plataforma/paquete-ciudad.js'],first.files['/plataforma/paquete-ciudad.js']);
  const built=await readFile(join(stage,'plataforma/carcasa.html'),'utf8');
  await versionarRecursos(stage);
  assert.equal(await readFile(join(stage,'plataforma/carcasa.html'),'utf8'),built);
 }finally{await rm(stage,{recursive:true,force:true});}
});
