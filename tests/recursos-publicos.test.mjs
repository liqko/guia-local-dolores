import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cp,mkdtemp,readFile,writeFile,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {versionarRecursos} from '../scripts/versionar-recursos-publicos.mjs';
test('Recursos publicados: revisión por contenido, variantes optimizadas y actualización automática',async()=>{
 const stage=await mkdtemp(join(tmpdir(),'gld-build-'));
 try{
  await cp('plataforma',join(stage,'plataforma'),{recursive:true});
  const originals=Object.fromEntries(await Promise.all((await readdir(join(stage,'plataforma'))).filter(p=>p.endsWith('.html')).map(async p=>[p,await readFile(join(stage,'plataforma',p),'utf8')])));
  const reset=async()=>{for(const [p,s] of Object.entries(originals))await writeFile(join(stage,'plataforma',p),s);};
  const first=await versionarRecursos(stage);
  assert(first.resources>10);
  const html=await readFile(join(stage,'plataforma/carcasa.html'),'utf8');
  assert(!/<script\b[^>]*src=["']\/plataforma\/(?!assets\/app\/|territorio-cache\.js)/.test(html));
  assert(html.includes('src="/plataforma/territorio-cache.js"'));
  const footer=await readFile(join(stage,'plataforma/pie.html'),'utf8');
  const telemetry=first.files['/plataforma/telemetria.js'];
  assert(html.includes('src="'+telemetry+'"'));
  assert(footer.includes('src="'+telemetry+'"'));
  for(const [image,optimized] of [['logo-guia-local.png','logo-guia-local.webp'],['fondo-ciudad.jpg','fondo-ciudad.webp']]){
   const original='/plataforma/assets/marca/'+image;
   const bytes=await readFile(join(stage,first.files[original]));
   assert.deepEqual(bytes,await readFile(join(stage,'plataforma/assets/marca',optimized)));
   assert(bytes.length<(await readFile(join(stage,original))).length);
   assert.match(first.files[original],/\.webp$/);
  }
  const empleo=await readFile(join(stage,'plataforma/empleo.html'),'utf8');
  assert(empleo.includes('href="'+first.files['/plataforma/empleo.css']+'"'));
  for(const name of ['inicio.html','login.html','administracion.html','suscriptores.html','carcasa.html','nosotros.html']){
   const page=await readFile(join(stage,'plataforma',name),'utf8');
   const tag=page.match(/<script\b[^>]*src=["'][^"']*-marca-global\.js["'][^>]*>/i)?.[0];
   assert(tag,name);
   for(const [key,source] of [['marca-css','/plataforma/marca-global.css'],['pie-css','/plataforma/pie.css'],['pie','/plataforma/pie-componente.txt'],['logo','/plataforma/assets/marca/logo-guia-local.png'],['fondo','/plataforma/assets/marca/fondo-ciudad.jpg']]){
    assert.equal((tag.match(new RegExp(' data-gld-'+key+'=','g'))||[]).length,1,name+' '+key);
    assert(tag.includes('data-gld-'+key+'="'+first.files[source]+'"'),name+' '+key);
   }
  }
  const fragment=await readFile(join(stage,first.files['/plataforma/pie-componente.txt']),'utf8');
  assert(!/<script\b|<iframe\b|src="https?:/i.test(fragment));
  assert(fragment.includes('href="mailto:hola@guialocal.ar"'));
  const brand=await readFile(join(stage,first.files['/plataforma/marca-global.js']),'utf8');
  assert.equal(brand,await readFile(join(stage,'plataforma/marca-global.js'),'utf8'));
  assert(brand.includes("resources.gldPie||'/plataforma/pie'"));
  assert(html.includes('data-gld-pie="'+first.files['/plataforma/pie-componente.txt']+'"'));
  assert(html.includes("url:'./empleo'"));
  assert(JSON.parse(await readFile('firebase.json','utf8')).hosting.cleanUrls);
  await reset();
  const again=await versionarRecursos(stage);
  assert.deepEqual(again.files,first.files);
  await reset();
  const cssPath=join(stage,'plataforma/pie.css');
  const css=await readFile(cssPath,'utf8');
  await writeFile(cssPath,css+'\n/* cambio de estilo */');
  const footerStyle=await versionarRecursos(stage);
  assert.notEqual(footerStyle.files['/plataforma/pie.css'],first.files['/plataforma/pie.css']);
  assert.equal(footerStyle.files['/plataforma/pie-componente.txt'],first.files['/plataforma/pie-componente.txt']);
  assert.equal(footerStyle.files['/plataforma/marca-global.js'],first.files['/plataforma/marca-global.js']);
  const login=await readFile(join(stage,'plataforma/login.html'),'utf8');
  assert(login.includes('data-gld-pie-css="'+footerStyle.files['/plataforma/pie.css']+'"'));
  await writeFile(cssPath,css);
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
