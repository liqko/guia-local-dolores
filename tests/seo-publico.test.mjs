import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {generarSeoPublico,prepararSeoInstalado} from '../plataforma/seo-generador.mjs';

test('la verificación SEO ocurre después de confirmar el corte y conserva un aviso recuperable',async()=>{
  const workflow=await readFile(new URL('../.github/workflows/firebase-hosting-merge.yml',import.meta.url),'utf8');
  const verify=workflow.indexOf('node --test tests/seo-publico.test.mjs');
  assert(verify>workflow.indexOf('name: Confirmar el corte publicado'));
  assert(verify>workflow.indexOf('name: Comprobar carcasa y Eventos publicados'));
  const step=workflow.slice(workflow.indexOf('id: seo'));
  assert(step.includes("steps.confirmar.outcome == 'success'"));
  assert.match(step,/for delay in 0 5 15/);
  assert.match(step,/GITHUB_STEP_SUMMARY/);
  assert.match(step,/::error title=SEO pendiente::/);
});
test('SEO conserva la edición activa ante un paquete ausente y reintenta sobre la misma revisión',async t=>{
  const root=await mkdtemp(join(tmpdir(),'gld-seo-recovery-'));t.after(()=>rm(root,{recursive:true,force:true}));
  const cities=[{ciudad_id:'A',ciudad_visible:'Dolores',provincia_id:'BUE',pais_id:'ARG'}];
  const stage=join(root,'stage'),planPath=join(root,'seo.plan.json'),calls=[];
  let sitemap='',missing=true,cutoff=1,catalogMissing=false,tagsEnabled=true,catalogCutoff=null,approvedAt=null;
  const read=async input=>{
    const path=new URL(input).pathname;calls.push(path);
    if(path==='/catalogs/public/guide')return catalogMissing?new Response(null,{status:503}):Response.json({success:true,niveles_anunciante:[{nivel_id:'5',tags_habilitados:tagsEnabled}],prestaciones:[]},{headers:approvedAt===false?{}:approvedAt===null?{'X-GLD-Publication-Cutoff':String(catalogCutoff??cutoff)}:{'X-GLD-Commercial-Approved-At':String(approvedAt)}});
    if(path==='/sitemap.xml')return new Response(sitemap,{status:sitemap?200:404});
    if(path.endsWith('/territorio-cache.js'))return new Response('const published = '+JSON.stringify({data:{ciudades:cities}})+';',{headers:{etag:'W/"'+'1'.repeat(64)+'-br"'}});
    if(path.endsWith('/publicacion.json'))return Response.json({cutoff,manifest:{A:{key:'QQ',revision:7,deltas:[]}}},{headers:{etag:'"'+'2'.repeat(64)+'"'}});
    if(missing)return new Response(null,{status:404});
    return Response.json({city:'A',revision:7,modules:{events:{success:true,events:[{nombre_evento:'Visible'},{nombre_evento:'Restringido',bloqueado18:true}]}}});
  };
  await assert.rejects(prepararSeoInstalado(stage,{planPath,read}),/HTTP 404/);
  await assert.rejects(readFile(planPath),{code:'ENOENT'});
  missing=false;
  assert.equal((await prepararSeoInstalado(stage,{planPath,read})).changed,true);
  {const index=JSON.stringify({cutoff,manifest:{A:{key:'QQ',revision:7,deltas:[]}}}),territory='const published = '+JSON.stringify({data:{ciudades:cities}})+';';assert.deepEqual(JSON.parse(await readFile(planPath,'utf8')),{status:200,hash:createHash('sha256').update(gzipSync(index)).digest('hex'),rawHash:createHash('sha256').update(index).digest('hex'),territoryHash:createHash('sha256').update(gzipSync(territory)).digest('hex'),territoryRawHash:createHash('sha256').update(territory).digest('hex')});}
  const events=await readFile(join(stage,'seo/dolores-bue-arg/eventos/index.html'),'utf8');
  assert.match(events,/Visible/);
  assert.doesNotMatch(events,/Restringido/);
  sitemap=await readFile(join(stage,'sitemap.xml'),'utf8');
  cutoff++;
  calls.length=0;
  assert.deepEqual(await prepararSeoInstalado(join(root,'none'),{planPath,read}),{changed:false});
  assert.equal(calls.length,4);
  assert.equal(calls.filter(p=>p==='/catalogs/public/guide').length,1);
  assert(!calls.some(path=>path.includes('/completo-')));
  tagsEnabled=false;calls.length=0;
  assert.equal((await prepararSeoInstalado(stage,{planPath,read})).changed,true);
  assert.equal(calls.filter(p=>p==='/catalogs/public/guide').length,1);
  catalogCutoff=cutoff+1;calls.length=0;
  await assert.rejects(prepararSeoInstalado(join(root,'mismatch'),{planPath:join(root,'mismatch.plan'),read}),/no corresponde al corte/);
  assert(!calls.some(path=>path.includes('/completo-')));
  await assert.rejects(readFile(join(root,'mismatch.plan')),{code:'ENOENT'});
  catalogCutoff=null;approvedAt=false;calls.length=0;
  await assert.rejects(prepararSeoInstalado(join(root,'unapproved'),{planPath:join(root,'unapproved.plan'),read}),/sin edición aprobada/);
  assert(!calls.some(path=>path.includes('/completo-')));
  approvedAt=10;
  assert.equal((await prepararSeoInstalado(stage,{planPath,read})).changed,true);
  catalogMissing=true;
  await assert.rejects(prepararSeoInstalado(join(root,'invalid'),{planPath:join(root,'invalid.plan'),read}),/Catálogo público SEO HTTP 503/);
  await assert.rejects(readFile(join(root,'invalid.plan')),{code:'ENOENT'});
});

test('genera SEO y sitemap por ciudad desde copia pública sin consultar APIs', async()=>{
  const root=await mkdtemp(join(tmpdir(),'gld-seo-'));
  try {
    await mkdir(join(root,'plataforma','paquetes-ciudad','Y2l1ZGFkMQ'),{recursive:true});
    const cities=[{ciudad_id:'ciudad1',ciudad_visible:'Dolores',provincia_id:'BUE',provincia_visible:'Buenos Aires',pais_id:'ARG',activa:true}];
    const territory='const published = /* GLD_TERRITORY_SNAPSHOT */ '+JSON.stringify({data:{ciudades:cities}})+';\n'+
      'const paquetes = /* GLD_CITY_BOOKS */ JSON.parse('+JSON.stringify(JSON.stringify({ciudad1:{key:'Y2l1ZGFkMQ',revision:7,deltas:[]}}))+');\n';
    await writeFile(join(root,'plataforma','territorio-cache.js'),territory);
    const book={city:'ciudad1',revision:7,modules:{
      guide:{success:true,results:[
        {nombre:'Peluquería A',categorias:['Peluquerías'],estado_moderacion:'PUBLICADO'},
        {nombre:'Peluquería B',categorias:['Peluquerías'],estado_moderacion:'PUBLICADO'}]},
      pharmacy:{success:true,ciclos:[{ciclo_id:'t1'}]},
      ephemerides:{success:true,efemerides:[{nombre:'Día X'}]},
      events:{success:true,events:[{nombre_evento:'Torneo de fútbol juvenil',categoria:'Deportes',organizador:'Club local',etiquetas:['torneo','fútbol']}]},
      activities:{success:true,actividades:[{titulo:'Actividad de prueba'}]},
      promos:{success:true,promos:[{promo:'Descuento en indumentaria',anunciante:'Comercio de prueba',categoria:'Ropa',tags:['oferta']}]}
    }};
    await writeFile(join(root,'plataforma','paquetes-ciudad','Y2l1ZGFkMQ','completo-7.json'),JSON.stringify(book));
    const result=await generarSeoPublico(root);
    assert.equal(result.cities,1);
    const xml=await readFile(join(root,'sitemap.xml'),'utf8');
    assert.match(xml,/seo\/dolores-bue-arg\/farmacias-de-turno\//);
    assert.match(xml,/seo\/dolores-bue-arg\/categorias\/peluquerias\//);
    assert.match(xml,/seo\/dolores-bue-arg\/eventos\//);
    const html=await readFile(join(root,'seo','dolores-bue-arg','farmacias-de-turno','index.html'),'utf8');
    assert.match(html,/<title>Farmacias de turno en Dolores/);
    assert.match(html,/rel="canonical"/);
    assert.doesNotMatch(html,/<iframe\b/i);
    assert.match(html,/<a href="https:\/\/guialocal\.ar\/descubrir\?/);
    assert.match(html,/seo_destino=farmacias/);
    assert.match(html,/ciudad_id=ciudad1/);
    const eventos=await readFile(join(root,'seo','dolores-bue-arg','eventos','index.html'),'utf8');
    assert.match(eventos,/seo_destino=eventos/);
    assert.match(eventos,/Torneo de fútbol juvenil/);
    assert.match(eventos,/Deportes/);
    assert.match(eventos,/Club local/);
    const promos=await readFile(join(root,'seo','dolores-bue-arg','promociones','index.html'),'utf8');
    assert.match(promos,/seo_destino=promos/);
    assert.match(promos,/Descuento en indumentaria/);
    assert.match(promos,/Comercio de prueba/);
    assert.match(promos,/oferta/);
    const actividades=await readFile(join(root,'seo','dolores-bue-arg','actividades','index.html'),'utf8');
    assert.match(actividades,/seo_destino=actividades/);
    const guia=await readFile(join(root,'seo','dolores-bue-arg','comercios-y-servicios','index.html'),'utf8');
    assert.doesNotMatch(guia,/seo_destino=/);
    const carcasa=await readFile('plataforma/carcasa.html','utf8');
    assert.match(carcasa,/entradaSeo\.get\('ciudad_id'\)/);
    assert.match(carcasa,/cargarCentro\(destinoSeo,\{disparador:MODULOS\[destinoSeo\]\?\.nav\}\)/);
    assert.match(carcasa,/destinoSeo==='farmacias'\?'farmaTurnoGo'/);

    const robots=await readFile(join(root,'robots.txt'),'utf8');
    assert.match(robots,/Sitemap: https:\/\/guialocal\.ar\/sitemap\.xml/);
  } finally {await rm(root,{recursive:true,force:true});}
});

test('SEO enlaza todo el directorio, fichas por nombre y rubros únicos, sin exponer restringidos ni consultar otra fuente',async t=>{
  const root=await mkdtemp(join(tmpdir(),'gld-seo-discovery-'));t.after(()=>rm(root,{recursive:true,force:true}));
  const cities=[{ciudad_id:'A',ciudad_visible:'Dolores',provincia_id:'BUE',provincia_visible:'Buenos Aires',pais_id:'ARG'}];
  const manifest={A:{key:'QQ',revision:7}};
  const rows=Array.from({length:65},(_,i)=>({anunciante_id:'id-'+i,nombre:'Local '+i,categorias:['Comercios']}));
  rows.push({anunciante_id:'carniceria',nombre:'Carnicería Especial',nivel:5,tags:'Carne premium;Cortes especiales',actividad:'Carnicería',categorias:['Alimentos'],descripcion:'Carne fresca',sedes:[{ciudad_id:'A',servicios_iconos:'tarjetas,inactiva,desconocida',actividades:[{nombre:'Producción local'}],acciones:[{nombre:'Pet friendly'},{nombre:'Accesible'}],nodos:[{nombre:'Parque termal'}]},{ciudad_id:'B',servicios_iconos:'otra',acciones:[{nombre:'Otra ciudad'}]}]});
  rows.push({anunciante_id:'adult',nombre:'Reservado Adulto',contenido_adulto:true,categorias:['Alimentos']},{anunciante_id:'blocked',nombre:'Reservado Bloqueado',bloqueado18:true},{anunciante_id:'rejected',nombre:'Reservado Rechazado',estado_moderacion:'RECHAZADO'});
  const book={city:'A',revision:7,modules:{guide:{success:true,results:rows}}};
  const calls=[];
  const catalog={niveles:[{nivel_id:'5',descripcion_habilitada:true,tags_habilitados:true,servicios_iconos_habilitados:true,tags_max:300}],prestaciones:[{prestacion_id:'tarjetas',nombre:'Tarjetas de crédito'},{prestacion_id:'otra',nombre:'Prestación otra ciudad'}]};
  const generate=()=>generarSeoPublico(root,{edition:{cities,manifest},catalog,readBook:async path=>{calls.push(path);return JSON.stringify(book);}});
  await generate();
  assert.deepEqual(calls,['plataforma/paquetes-ciudad/QQ/completo-7.json']);
  const xml=await readFile(join(root,'sitemap.xml'),'utf8');
  const base='seo/dolores-bue-arg';
  const file=path=>readFile(join(root,path,'index.html'),'utf8');
  const directory=await file('seo'),city=await file(base),guide=await file(base+'/comercios-y-servicios');
  assert.match(directory,/href="https:\/\/guialocal\.ar\/seo\/dolores-bue-arg\//);
  assert.match(city,/comercios-y-servicios\//);
  assert.match(guide,/Local 64/);
  assert.doesNotMatch(guide,/Carne premium|Cortes especiales/);
  assert(!guide.includes('<details'));
  assert.doesNotMatch(guide,/<iframe\b/i);
  assert.match(xml,/actividades-clave\/carniceria\//);
  const category=await file(base+'/actividades-clave/carniceria');
  const hash=createHash('sha256').update('carniceria').digest('hex');
  const path=base+'/anunciantes/'+hash;
  assert.match(category,/Carne fresca/);
  assert.doesNotMatch(category,/Carne premium|Cortes especiales/);
  assert.match(category,/Tarjetas de crédito/);
  assert.doesNotMatch(category,/Otra ciudad/);
  assert(category.includes('href="https://guialocal.ar/'+path+'/'));
  assert(xml.includes('https://guialocal.ar/'+path+'/'));
  const individual=await file(path);
  assert.match(individual,/<title>Carnicería Especial en Dolores/);
  assert.match(individual,/anunciante_id=carniceria/);
  for(const page of [directory,city,guide,category,individual])assert.doesNotMatch(page,/<iframe\b/i);
  assert.match(individual,/Carne fresca/);
  assert.doesNotMatch(individual,/Carne premium|Cortes especiales|Etiquetas:/);
  assert.match(individual,/Tarjetas de crédito/);
  assert(xml.includes('/prestaciones/tarjetas-de-credito/'));
  assert(!xml.includes('/prestaciones/prestacion-otra-ciudad/'));
  assert.doesNotMatch(individual,/inactiva|desconocida|Prestación otra ciudad/);
  for(const [slug,label] of [['actividades-clave/produccion-local','Producción local'],['acciones/pet-friendly','Pet friendly'],['acciones/accesible','Accesible'],['nodos/parque-termal','Parque termal'],['temas/pet-friendly','Pet friendly']]){
    assert(xml.includes('/'+slug+'/'));
    assert((await file(base+'/'+slug)).includes('Carnicería Especial'));
    assert(individual.includes(label));
  }
  assert(!xml.includes('/acciones/otra-ciudad/'));
  assert.doesNotMatch(individual,/Otra ciudad/);
  assert.match(individual,/comercios-y-servicios\//);
  assert.equal((xml.match(/\/anunciantes\//g)||[]).length,66);
  for(const id of ['adult','blocked','rejected']){
    assert(!xml.includes(createHash('sha256').update(id).digest('hex')));
  }
  assert.doesNotMatch(guide,/Reservado/);
  assert.doesNotMatch(category,/Reservado/);
  const home=await readFile('plataforma/inicio.html','utf8');
  assert.match(home,/href="\/seo\//);
  // Cambio de nombre: se mantiene la ruta publicada, sin crear un duplicado.
  rows[65].nombre='Carnicería Renombrada';
  await generate();
  assert.match(await file(path),/<title>Carnicería Renombrada en Dolores/);
  catalog.niveles[0].tags_habilitados=false;
  catalog.niveles[0].servicios_iconos_habilitados=false;
  catalog.niveles[0].descripcion_habilitada=false;
  await generate();
  assert.doesNotMatch(await file(path),/Carne premium|Cortes especiales|Tarjetas de crédito|Carne fresca/);
  assert.doesNotMatch(await file(base+'/comercios-y-servicios'),/Carne fresca|Carne premium|Tarjetas de crédito/);
  assert.doesNotMatch(await file(base+'/actividades-clave/carniceria'),/Carne fresca|Carne premium|Tarjetas de crédito/);
  assert.doesNotMatch(await readFile(join(root,'sitemap.xml'),'utf8'),/prestaciones\/tarjetas-de-credito/);
});

 test('la publicidad ausente o averiada no impide construir resultados comerciales',async()=>{
 const source=await readFile('plataforma/anunciantes.html','utf8');
 const helper=source.match(/function publicidadSegura_\(method,fallback,\.\.\.args\)\{[^\n]+/)[0];
 const sequence=source.match(/function buildBannerSequence\(slots\)\{[^\n]+/)[0];
 const window={};
 const api=new Function('window','banners','publicidadContexto',helper+'\n'+sequence+'\nreturn {publicidadSegura_,buildBannerSequence};')(window,[],{});
 assert.deepEqual(api.buildBannerSequence(2),[]);
 window.GLD_PUBLICIDAD={sequence(){throw Error('fallo publicitario');}};
 assert.deepEqual(api.buildBannerSequence(2),[]);
 assert.equal(api.publicidadSegura_('render',''), '');
 window.GLD_PUBLICIDAD={sequence(){return ['banner'];}};
 assert.deepEqual(api.buildBannerSequence(2),['banner']);
 const shell=await readFile('plataforma/carcasa.html','utf8');
 assert.match(shell,/url:'\.\/anunciantes',label:'Guía'/);
 });

test('cobertura comercial conserva rutas y reúne variantes en categorías',async t=>{
 const root=await mkdtemp(join(tmpdir(),'gld-seo-variants-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const cities=[{ciudad_id:'A',ciudad_visible:'Dolores',provincia_id:'BUE',pais_id:'ARG'}];
 const rows=[{anunciante_id:'r',nombre:'Local R',categorias:[{nombre:'Gastronomía'}],actividad:'Restaurant'},{anunciante_id:'p',nombre:'Local P',categorias:['Gastronomía'],actividad:'Pizzería'}];
 await generarSeoPublico(root,{edition:{cities,manifest:{A:{key:'QQ',revision:1}}},catalog:{terminos:[{tipo:'actividad',nombre:'Restaurant',sinonimos:'restaurante,restaurantes'},{tipo:'actividad',nombre:'Pizzería',sinonimos:'pizzerías'}]},readBook:async()=>JSON.stringify({city:'A',revision:1,modules:{guide:{success:true,results:rows}}})});
 const base=join(root,'seo/dolores-bue-arg');
 const category=await readFile(join(base,'categorias/gastronomia/index.html'),'utf8');
 assert.match(category,/actividades-clave\/restaurant\//);assert.match(category,/actividades-clave\/pizzeria\//);assert.match(category,/restaurantes/i);assert.match(category,/pizzerías/i);assert.match(category,/Local R/);assert.match(category,/Local P/);
 const activity=await readFile(join(base,'actividades-clave/restaurant/index.html'),'utf8');
 assert.match(activity,/restaurantes/i);assert.doesNotMatch(activity,/Local P/);
 const xml=await readFile(join(root,'sitemap.xml'),'utf8');
 assert.equal((xml.match(/actividades-clave\/restaurant\//g)||[]).length,1);
});

test('SEO multiciudad resuelve IDs y equivalencias sin términos, conserva alias nominales y no crea páginas vacías',async t=>{
 const root=await mkdtemp(join(tmpdir(),'gld-seo-multiciudad-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const cities=[{ciudad_id:'A',ciudad_visible:'Dolores',provincia_id:'BUE',pais_id:'ARG'},{ciudad_id:'B',ciudad_visible:'Castelli',provincia_id:'BUE',pais_id:'ARG'}];
 const manifest={A:{key:'QQ',revision:1},B:{key:'Qg',revision:1}};
 const catalog={terminos:[],clasificaciones:{categorias:[{categoria_id:'CAT026',nombre:'Salud Humana'},{categoria_id:'CAT031',nombre:'Farmacias'},{categoria_id:'CAT010',nombre:'Gastronomía'}],acciones:[{accion_id:'ACC005',nombre:'Accesible'}]},niveles:[{nivel_id:'5',tags_habilitados:true,tags_max:300,descripcion_habilitada:true}],prestaciones:[]};
 const rows={A:[{anunciante_id:'a',nombre:'Comercio A',categorias:['031','CAT026','CAT999'],actividad:'Restaurant',nivel:5,tags:'Comidas preparadas',sedes:[{ciudad_id:'A',acciones:[{accion_id:'ACC005'}]}]},{anunciante_id:'b',nombre:'Comercio B',categorias:[{categoria_id:'CAT010'}],actividad:'Restaurantes'}],B:[{anunciante_id:'c',nombre:'Comercio C',categorias:['CAT031'],actividad:'Farmacia'}]};
 const reads=[];
 await generarSeoPublico(root,{edition:{cities,manifest},catalog,previousSitemap:'<urlset><url><loc>https://guialocal.ar/seo/dolores-bue-arg/actividades-clave/restaurante/</loc></url><url><loc>https://guialocal.ar/seo/dolores-bue-arg/categorias/031/</loc></url></urlset>',readBook:async path=>{reads.push(path);const city=path.includes('/QQ/')?'A':'B';return JSON.stringify({city,revision:1,modules:{guide:{success:true,results:rows[city]}}});}});
 const xml=await readFile(join(root,'sitemap.xml'),'utf8');
 const file=(city,path)=>readFile(join(root,'seo',city+'-bue-arg',path,'index.html'),'utf8');
 assert.equal(reads.length,2);
 assert.doesNotMatch(xml,/\/(?:031|cat026|cat999|eventos|promociones)\//i);
 assert.match(xml,/dolores-bue-arg\/categorias\/salud-humana\//);
 assert.match(xml,/castelli-bue-arg\/categorias\/farmacias\//);
 const matches=[...xml.matchAll(/dolores-bue-arg\/actividades-clave\/(restaurant(?:es)?)\//g)];
 assert.equal(matches.length,1);
 const canonical=matches[0][1];
 const alias=canonical==='restaurant'?'restaurantes':'restaurant';
 const page=await file('dolores','actividades-clave/'+canonical);
 assert.match(page,/Comercio A/);assert.match(page,/Comercio B/);assert.doesNotMatch(page,/Comercio C|CAT026|CAT999/);
 assert.match(await file('dolores','actividades-clave/'+alias),/http-equiv="refresh"/);
 assert.match(await file('dolores','actividades-clave/restaurante'),/http-equiv="refresh"/);
 await assert.rejects(file('dolores','categorias/031'),{code:'ENOENT'});
 const next=join(root,'next');
 await generarSeoPublico(next,{edition:{cities,manifest},catalog,previousSitemap:xml,readBook:async path=>{const city=path.includes('/QQ/')?'A':'B';return JSON.stringify({city,revision:1,modules:{guide:{success:true,results:rows[city]}}});}});
 assert.match(await readFile(join(next,'seo/dolores-bue-arg/actividades-clave/restaurante/index.html'),'utf8'),/http-equiv="refresh"/);
 assert.doesNotMatch(await readFile(join(next,'sitemap.xml'),'utf8'),/loc>[^<]*\/actividades-clave\/restaurante\//);

 assert.match(await file('dolores','categorias/farmacias'),/Comercio A/);
 assert.doesNotMatch(await file('castelli','categorias/farmacias'),/Comercio A/);
 assert.match(await file('dolores','productos-y-servicios/comidas-preparadas'),/Comercio A/);
 const individual=await file('dolores','anunciantes/'+createHash('sha256').update('a').digest('hex'));
 assert.match(individual,/categorias\/farmacias\//);assert.match(individual,/acciones\/accesible\//);assert.doesNotMatch(individual,/CAT026|CAT999/);
});

test('actividades acreditadas por nombres y actividad compuesta; etiquetas cortadas no crean páginas',async t=>{
 const root=await mkdtemp(join(tmpdir(),'gld-seo-real-regression-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const cities=[{ciudad_id:'A',ciudad_visible:'Dolores',provincia_id:'BUE',pais_id:'ARG'}],manifest={A:{key:'QQ',revision:1}};
 const catalog={terminos:[],clasificaciones:{categorias:[{categoria_id:'CAT010',nombre:'Gastronomía'},{categoria_id:'CAT002',nombre:'Alimentos'}]},niveles:[{nivel_id:'5',tags_habilitados:true,tags_max:15}],prestaciones:[]};
 const rows=[{id:'bar',nombre:'Bar A',actividad:'Gastronomía, Bar/Restó',categoria_ids:['CAT010']},{id:'r',nombre:'RESTAURANTE 1817',categoria_ids:['CAT010']},{id:'b',nombre:'TANO RESTO BAR',categoria_ids:['CAT010']},{id:'unknown',nombre:'Local C',categoria_ids:['CAT010']},{id:'other',nombre:'RESTAURANTE D',categoria_ids:['CAT002']},{id:'tags',nombre:'Comercio E',nivel:5,tags:'Pan fresco, depilación',categoria_ids:['CAT002']}];
 await generarSeoPublico(root,{edition:{cities,manifest},catalog,readBook:async()=>JSON.stringify({city:'A',revision:1,modules:{guide:{success:true,results:rows}}})});
 const xml=await readFile(join(root,'sitemap.xml'),'utf8'),base=join(root,'seo/dolores-bue-arg');
 const rest=[...xml.matchAll(/\/actividades-clave\/(restaurante|resto)\//g)];
 assert.equal(rest.length,1);
 const page=await readFile(join(base,'actividades-clave',rest[0][1],'index.html'),'utf8');
 assert.match(page,/RESTAURANTE 1817/);assert.match(page,/TANO RESTO BAR/);assert.match(page,/Bar A/);assert.doesNotMatch(page,/Local C|RESTAURANTE D/);
 assert.match(xml,/categorias\/gastronomia\//);assert.match(xml,/productos-y-servicios\/pan-fresco\//);assert.doesNotMatch(xml,/productos-y-servicios\/dep\//);
});

test('las rutas de módulos sin publicaciones conservan el acceso territorial sin indexar contenido vacío',async t=>{
 const root=await mkdtemp(join(tmpdir(),'gld-seo-module-continuity-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const cities=[{ciudad_id:'B',ciudad_visible:'Balcarce',provincia_id:'BUE',provincia_visible:'Buenos Aires',pais_id:'ARG'}],manifest={B:{key:'Qg',revision:1}};
 const modules={events:{success:true,events:[]},activities:{success:true,actividades:[]},promos:{success:true,promos:[]}};
 const generate=dir=>generarSeoPublico(dir,{edition:{cities,manifest},readBook:async()=>JSON.stringify({city:'B',revision:1,modules})});
 await generate(root);
 const xml=await readFile(join(root,'sitemap.xml'),'utf8');
 for(const [route,dest] of [['actividades','actividades'],['eventos','eventos'],['promociones','promos']]){
   const page=await readFile(join(root,'seo/balcarce-bue-arg',route,'index.html'),'utf8');
   assert.match(page,/http-equiv="refresh" content="0;url=https:\/\/guialocal\.ar\/descubrir\?/);
   assert.match(page,/ciudad_id=B/);
   assert(page.includes('seo_destino='+dest));
   assert(!xml.includes('<loc>https://guialocal.ar/seo/balcarce-bue-arg/'+route+'/</loc>'));
 }
 modules.activities.actividades=[{titulo:'Actividad publicada',nombre:'Actividad publicada'}];
 const next=join(root,'next');await generate(next);
 const page=await readFile(join(next,'seo/balcarce-bue-arg/actividades/index.html'),'utf8');
 assert.doesNotMatch(page,/http-equiv="refresh"/);
 assert.match(page,/Actividad publicada/);
 assert.match(page,/rel="canonical" href="https:\/\/guialocal\.ar\/seo\/balcarce-bue-arg\/actividades\//);
 assert((await readFile(join(next,'sitemap.xml'),'utf8')).includes('<loc>https://guialocal.ar/seo/balcarce-bue-arg/actividades/</loc>'));
});

test('entrada SEO con identidad Guía Local y contactos públicos limitados por nivel y sede',async t=>{
 const root=await mkdtemp(join(tmpdir(),'gld-seo-entry-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const cities=[{ciudad_id:'A',ciudad_visible:'Dolores',provincia_id:'BUE',pais_id:'ARG'}];
 const rows=[
  {anunciante_id:'a',nombre:'Comercio A',nivel:3,categorias:['Alimentos'],sedes:[{ciudad_id:'A',direccion:'Calle & <prueba>',telefono:'111-PRIVADO',whatsapp:'222-PRIVADO',horarios_atencion:'Lunes 9 a 18'},{ciudad_id:'A',direccion:'SEGUNDA-SEDE'}]},
  {anunciante_id:'b',nombre:'Comercio B',nivel:5,categorias:['Alimentos'],sedes:[{ciudad_id:'A',direccion:'Calle B',telefono:'333-PERMITIDO',whatsapp:'444-EXCESO',horarios_atencion:'Martes 10 a 19'},{ciudad_id:'B',direccion:'OTRA-CIUDAD'}]},
  {anunciante_id:'c',nombre:'Comercio C',nivel:6,categorias:['Alimentos'],sedes:[{ciudad_id:'A',direccion:'NO-AUTORIZADA',telefono:'555-NO-AUTORIZADO'}]}
 ];
 const catalog={niveles:[{nivel_id:'3',direccion_habilitada:true,telefono_habilitado:true,whatsapp_habilitado:true,horarios_habilitados:false,sedes_publicadas_max:0},{nivel_id:'5',direccion_habilitada:true,telefono_habilitado:true,whatsapp_habilitado:true,horarios_habilitados:true,contactos_visibles_max:2},{nivel_id:'6',direccion_habilitada:false}],prestaciones:[]};
 const calls=[];
 await generarSeoPublico(root,{edition:{cities,manifest:{A:{key:'QQ',revision:1}}},catalog,readBook:async path=>{calls.push(path);return JSON.stringify({city:'A',revision:1,modules:{guide:{success:true,results:rows}}});}});
 assert.equal(calls.length,1);
 const base='seo/dolores-bue-arg',page=id=>readFile(join(root,base,'anunciantes',createHash('sha256').update(id).digest('hex'),'index.html'),'utf8');
 const a=await page('a'),b=await page('b'),c=await page('c'),category=await readFile(join(root,base,'categorias/alimentos/index.html'),'utf8');
 for(const html of [a,b,c,category]){
   assert.match(html,/class="seo-brand"/);
   assert.match(html,/logo-nuevo-ar\.webp/);
   assert.match(html,/Todo lo que ofrece la ciudad, en un solo lugar/);
   assert.match(html,/prefers-color-scheme:dark/);
   assert.match(html,/class="seo-cta"/);
   assert.doesNotMatch(html,/<iframe\b|<meta http-equiv="refresh"/i);
   assert.doesNotMatch(html,/111-PRIVADO|222-PRIVADO|SEGUNDA-SEDE|Lunes 9 a 18|444-EXCESO|OTRA-CIUDAD|NO-AUTORIZADA|555-NO-AUTORIZADO/);
 }
 assert.match(a,/Calle &amp; &lt;prueba&gt;/);
 assert.match(b,/333-PERMITIDO/);assert.match(b,/Martes 10 a 19/);
 assert.match(category,/Calle B/);assert.match(category,/Calle &amp; &lt;prueba&gt;/);
 assert.match(a,/anunciante_id=a/);
 const xml=await readFile(join(root,'sitemap.xml'),'utf8');
 assert(xml.includes('https://guialocal.ar/'+base+'/anunciantes/'+createHash('sha256').update('a').digest('hex')+'/'));
});

test('SEO comercial conserva permisos explícitos de medios, enlaces y territorialidad',async t=>{
 const root=await mkdtemp(join(tmpdir(),'gld-seo-media-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const city={ciudad_id:'A',ciudad_visible:'Dolores',provincia_id:'BUE',pais_id:'ARG'};
 const rows=[
  {anunciante_id:'media',nivel:5,nombre:'Comercio con información',logo:'https://example.org/logo.webp',categorias:['Alimentos'],descripcion:'Descripción pública',sedes:[{ciudad_id:'A',direccion:'Calle 100',telefono:'+54 2245 123456',whatsapp:'+54 2245 234567',mail:'publico@example.org',web:'https://example.org/comercio',instagram:'https://instagram.com/publico',facebook:'https://facebook.com/extra',img1:'https://example.org/imagen-1.webp',img2:'https://example.org/imagen-2.jpg',img3:'https://example.org/imagen-3.jpg',horarios_atencion:'Lunes 9 a 18'},{ciudad_id:'B',direccion:'NO-OTRA-CIUDAD',img1:'https://example.org/no-otra-ciudad.webp'}]},
  {anunciante_id:'restricted',nivel:3,nombre:'Comercio gratuito',categorias:['Alimentos'],logo:'https://example.org/no-logo.webp',sedes:[{ciudad_id:'A',direccion:'Calle 200',telefono:'999-PRIVADO',web:'https://example.org/no-web',img1:'https://example.org/no-img.webp',instagram:'https://instagram.com/no-red'}]},
  {anunciante_id:'comun',nivel:5,nombre:'Comercio con sedes',categorias:['Alimentos'],sedes:[{ciudad_id:'A',instagram:'https://instagram.com/comun',facebook:'https://facebook.com/comun-no-visible',red_social_preferida:'facebook'},{ciudad_id:'A',instagram:'https://instagram.com/comun',facebook:'https://facebook.com/comun-no-visible'}]},
  {anunciante_id:'unsafe',nivel:5,nombre:'Comercio seguro',categorias:['Alimentos'],logo:'javascript:alert(1)',sedes:[{ciudad_id:'A',web:'javascript:alert(1)',img1:'javascript:alert(1)',img2:'https://example.org/archivo.mp4'}]}
 ];
 const catalog={niveles:[{nivel_id:'5',logo_habilitado:true,imagenes_habilitadas:true,imagenes_max:2,direccion_habilitada:true,telefono_habilitado:true,whatsapp_habilitado:true,mail_habilitado:true,web_habilitada:true,contactos_enlace:true,horarios_habilitados:true,descripcion_habilitada:true,redes_visibles_max:1,redes_enlaces_max:1},{nivel_id:'3',direccion_habilitada:true,telefono_habilitado:true,logo_habilitado:false,imagenes_habilitadas:false,web_habilitada:false,redes_visibles_max:0}],prestaciones:[]};
 const generate=()=>generarSeoPublico(root,{edition:{cities:[city],manifest:{A:{key:'QQ',revision:1}}},catalog,readBook:async()=>JSON.stringify({city:'A',revision:1,modules:{guide:{success:true,results:rows}}})});
 await generate();
 const base='seo/dolores-bue-arg',page=id=>readFile(join(root,base,'anunciantes',createHash('sha256').update(id).digest('hex'),'index.html'),'utf8');
 const media=await page('media'),restricted=await page('restricted'),unsafe=await page('unsafe'),category=await readFile(join(root,base,'categorias/alimentos/index.html'),'utf8');
 assert.match(media,/class="seo-business-logo" src="https:\/\/example.org\/logo.webp"/);
 assert.match(media,/imagen-1.webp/);assert.match(media,/imagen-2.jpg/);
 assert.doesNotMatch(media,/imagen-3.jpg|NO-OTRA-CIUDAD|no-otra-ciudad|facebook.com\/extra/);
 assert.match(media,/href="https:\/\/wa.me\/542245234567"/);
 assert.match(media,/href="mailto:publico@example.org"/);
 assert.match(media,/href="https:\/\/example.org\/comercio"/);
 assert.match(media,/href="https:\/\/instagram.com\/publico"/);
 const common=await page('comun');assert.match(common,/instagram.com\/comun/);assert.doesNotMatch(common,/comun-no-visible/);
 assert.doesNotMatch(restricted,/no-logo|no-img|no-web|no-red|999-PRIVADO/);
 assert.doesNotMatch(unsafe,/(?:src|href)="javascript:/i);
 assert.doesNotMatch(category,/imagen-1.webp|imagen-2.jpg|no-logo|no-red|999-PRIVADO/);
 assert.match(category,/Calle 100/);assert.match(category,/Calle 200/);
 catalog.niveles[0].logo_habilitado=false;catalog.niveles[0].imagenes_habilitadas=false;catalog.niveles[0].contactos_enlace=false;
 await generate();const after=await page('media');
 assert.doesNotMatch(after,/https:\/\/example.org\/logo.webp|imagen-1.webp|href="https:\/\/wa.me\/|href="mailto:/);
});

test('publicación SEO aislada excluye el despliegue general y rechaza cambios ajenos',async t=>{
  const {execFileSync}=await import('node:child_process');
  const workflow=await readFile(new URL('../.github/workflows/firebase-hosting-merge.yml',import.meta.url),'utf8');
  const recoveryStart=workflow.indexOf('\n  recover_seo:\n');
  const general=workflow.slice(workflow.indexOf('\n  build_and_deploy:\n'),recoveryStart);
  const recovery=workflow.slice(recoveryStart);
  assert(recoveryStart>0&&general.length>0);
  assert.match(general,/!contains\(github\.event\.head_commit\.message, 'GLD-SEO-Only'\)/);
  assert.match(recovery,/needs: \[control_integral_previo\]/);
  assert.match(recovery,/github\.event_name == 'push' && contains\(github\.event\.head_commit\.message, 'GLD-SEO-Only'\) && needs\.control_integral_previo\.result == 'success'/);
  assert.match(recovery,/github\.event_name == 'workflow_dispatch' && inputs\.recover_seo/);
  assert(recovery.indexOf('Comprobar alcance SEO del push')<recovery.indexOf('Regenerar y recuperar SEO'));
  const script=recovery.match(/<<'GLD_SEO_SCOPE'\n([\s\S]*?)\n\s+GLD_SEO_SCOPE/)[1].split('\n').map(line=>line.slice(10)).join('\n');
  const root=await mkdtemp(join(tmpdir(),'gld-seo-scope-'));t.after(()=>rm(root,{recursive:true,force:true}));
  const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
  git('init','-q');git('config','user.email','fixture@example.org');git('config','user.name','SEO fixture');
  await mkdir(join(root,'plataforma'));await mkdir(join(root,'worker'));await writeFile(join(root,'plataforma','seo-generador.mjs'),'before');await writeFile(join(root,'worker','worker.txt'),'before');git('add','.');git('commit','-qm','base');
  const before=git('rev-parse','HEAD');
  const run=(from,to)=>execFileSync(process.execPath,['--input-type=module','-e',script],{cwd:root,encoding:'utf8',env:{...process.env,GLD_SEO_BEFORE:from,GITHUB_SHA:to},stdio:['ignore','pipe','pipe']});
  await writeFile(join(root,'plataforma','seo-generador.mjs'),'after');git('add','.');git('commit','-qm','seo');const seo=git('rev-parse','HEAD');
  assert.match(run(before,seo),/Alcance SEO aislado verificado/);
  assert.throws(()=>run(seo,seo));
  assert.throws(()=>run('invalid',seo));
  await writeFile(join(root,'worker','worker.txt'),'after');git('add','.');git('commit','-qm','worker');const mixed=git('rev-parse','HEAD');
  assert.throws(()=>run(before,mixed),/Publicación SEO aislada rechazada/);
});
