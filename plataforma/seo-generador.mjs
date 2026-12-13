import {readFile, writeFile, mkdir, appendFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import './clasificacion.js';
const classification=globalThis.GLD_CLASSIFICATION;

// Contenido: exclusivamente edición pública de Hosting. Reglas: mismo catálogo público cacheado que Guía, una vez por generación.
const ORIGIN='https://guialocal.ar';
const HOSTING='https://anunciantes-guialocal.web.app';
const PUBLIC_CATALOG='https://login.liqkoargentina.workers.dev/catalogs/public/guide';
const escapeHtml = v => String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const slug = v => String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
  .replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,85);
const unique = a => [...new Set(a.filter(Boolean))];
const readable = row => row && typeof row==='object' && !row.contenido_adulto && !row.bloqueado18 && row.estado_moderacion!=='RECHAZADO';
const list = (book,name) => {
  const item=book?.modules?.[name];
  if(!item || item.success!==true)return [];
  const field=({guide:'results',events:'events',promos:'promos',activities:'actividades',pharmacy:'ciclos',ephemerides:'efemerides'})[name];
  return Array.isArray(item[field])?item[field]:[];
};
const appLink = (city,extra={}) => {
  const u=new URL('/descubrir',ORIGIN);
  for(const [k,v] of [['pais_id',city.pais_id],['provincia_id',city.provincia_id],['ciudad_id',city.ciudad_id],['pais',city.pais_visible],['provincia',city.provincia_visible],['ciudad',city.ciudad_visible]])if(v)u.searchParams.set(k,v);
  for(const [k,v] of Object.entries(extra))if(v)u.searchParams.set(k,v);
  return u.href;
};
const html = ({title,description,canonical,body,structured,destination}) => '<!doctype html>\n'+
  '<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<title>'+escapeHtml(title)+'</title><meta name="description" content="'+escapeHtml(description)+'">'+
  '<meta name="robots" content="index,follow"><link rel="canonical" href="'+canonical+'">'+
  '<meta property="og:type" content="website"><meta property="og:title" content="'+escapeHtml(title)+'">'+
  '<meta property="og:description" content="'+escapeHtml(description)+'">'+
  '<meta property="og:url" content="'+canonical+'">'+
  (structured?'<script type="application/ld+json">'+JSON.stringify(structured).replace(/</g,'\\u003c')+'</script>':'')+
  '<style>body{font:16px/1.55 system-ui,sans-serif;color:#24343c;margin:0;padding:0}a{color:#006699}.seo-info{max-width:960px;margin:auto;padding:14px 22px}h1{line-height:1.2;margin:.4em 0}.seo-detalles{max-width:960px;margin:auto;padding:16px 22px}li{margin:.6rem 0}</style></head><body>'+
  '<header class="seo-info"><a href="'+ORIGIN+'/">Guía Local</a></header><main><section class="seo-info"><h1>'+escapeHtml(title.split(' |')[0])+'</h1><p>'+escapeHtml(description)+'</p><p><a href="'+escapeHtml(destination)+'">Abrir Guía Local en pantalla completa</a></p></section>'+
  '<section class="seo-detalles" aria-label="Información publicada">'+body+'</section>'+
  '</main>'+
  '<footer class="seo-info"><a href="'+escapeHtml(destination)+'">Continuar en Guía Local</a></footer></body></html>';
const advertiserName=row=>String(row.nombre||row.titulo||row.nombre_sede||row.nombre_ref||'').trim();
// Las clasificaciones territoriales están resueltas por nombre en la copia pública.
const labels=values=>unique(values.flatMap(v=>Array.isArray(v)?v:typeof v==='string'?v.split(';'):v?[v]:[]).map(v=>typeof v==='object'?String(v?.nombre||'').trim():String(v??'').trim()));
const citySedes=(row,city)=>(Array.isArray(row.sedes)?row.sedes:[]).filter(s=>String(s.ciudad_id||'')===String(city.ciudad_id));
const sedeLabels=(row,key,city)=>labels(citySedes(row,city).map(s=>s[key]));
// Solo las reglas del catálogo público; jamás copiar sus otros datos a páginas SEO.
const seoCatalog=data=>{
  if(data?.success!==true||!Array.isArray(data.niveles_anunciante)||!Array.isArray(data.prestaciones)||!data.niveles_anunciante.some(r=>classification.active(r)&&classification.levelNumber(r)!==null))throw Error('Catálogo público SEO inválido');
  return {niveles:data.niveles_anunciante.filter(r=>classification.active(r)&&classification.levelNumber(r)!==null),prestaciones:data.prestaciones.filter(classification.active)};
};
const commercialProjection=(row,city,catalog)=>{
  const rule=classification.findLevel(catalog?.niveles,row.nivel);
  if(!Object.keys(rule).length)return {description:'',tags:[],prestaciones:[]};
  const allowed=k=>classification.flag(rule[k])===true;
  const limits=classification.rules(rule,row.nivel);
  const description=allowed('descripcion_habilitada')?String(row.descripcion||'').slice(0,limits.descripcion_max).trim():'';
  const tags=allowed('tags_habilitados')?unique(String(row.tags||'').slice(0,limits.tags_max).split(/[;,|#]+/).map(v=>v.trim())):[];
  const max=Number(rule.sedes_publicadas_max);
  const all=citySedes(row,city);
  const sedes=Number.isSafeInteger(max)&&max>0?all.slice(0,max):all;
  const names=new Map((catalog.prestaciones||[]).map(p=>[String(p.prestacion_id||p.id||''),String(p.nombre||'').trim()]));
  const prestaciones=allowed('servicios_iconos_habilitados')?unique(sedes.flatMap(s=>{
    const ids=String(s.servicios_iconos||'').split(',').map(v=>v.trim()).filter(v=>v!=='accesibilidad');
    const result=ids.map(id=>names.get(id));
    if((Array.isArray(s.acciones)?s.acciones:[]).some(a=>/accesib|accesible|movilidad reducida|silla de ruedas/i.test(String(a.nombre||a.descripcion||a.accion_id||''))))result.push(names.get('accesibilidad')||'Accesibilidad');
    return result;
  })):[];
  return {description,tags,prestaciones};
};
const commercialLabels=(row,city)=>labels([row.categorias,row.segmento,row.actividad,row.actividades_clave,...sedeLabels(row,'actividades',city),...sedeLabels(row,'acciones',city),...sedeLabels(row,'nodos',city)]);
// Variantes de búsqueda en la misma página, sin duplicar URLs ni inventar oferta.
const searchVariants=name=>{
  const words=String(name).trim().split(/\s+/);
  if(words.length!==1)return [name];
  const w=words[0];
  const plural=/[aeiouáéó]$/i.test(w)?w+'s':/z$/i.test(w)?w.slice(0,-1)+'ces':/[rlnd]$/i.test(w)?w+'es':w;
  return unique([w,plural]);
};
const equivalentGroups=[
 ['restaurante','restaurantes','restaurant','restaurants','restorán','restoranes'],
 ['pizzería','pizzerías'],['parrilla','parrillas'],['cafetería','cafeterías'],
 ['hotel','hoteles'],['farmacia','farmacias'],['carnicería','carnicerías']
];
const equivalents=name=>equivalentGroups.find(group=>group.some(term=>slug(term)===slug(name)))||searchVariants(name);
const searchLabels=(row,city,projection)=>unique([...commercialLabels(row,city),...projection(row).prestaciones].flatMap(equivalents));
const advertiserId=row=>String(row.anunciante_id||row.id||'').trim();
// Ruta estable incluso cuando cambia el nombre. Solo se utiliza el identificador de la copia pública.
const advertiserPath=(base,row)=>base+'/anunciantes/'+createHash('sha256').update(advertiserId(row)).digest('hex');
const safeRows = (items,caption,base,projection,city) => {
  if(!items.length)return '';
  return '<ul>'+items.map(x=>{
    const name=advertiserName(x)||String(x.actividad||caption);
    const label=escapeHtml(name);
    const title=advertiserId(x)&&advertiserName(x)?'<a href="'+ORIGIN+'/'+advertiserPath(base,x)+'/">'+label+'</a>':label;
    const visible=projection(x);
    const desc=unique([...searchLabels(x,city,projection),visible.description]).join(' · ');
    return '<li>'+title+(desc?': '+escapeHtml(desc):'')+'</li>';
  }).join('')+'</ul>';
};
// Indexar los mismos nombres, categorías y etiquetas que llegan del paquete público.
// No crear palabras clave ficticias ni nuevas URLs por cada publicación.
const textoPublicacion=(row,keys)=>keys.map(k=>row?.[k]).flatMap(v=>
  Array.isArray(v)?v:typeof v==='string'&&v.includes(';')?v.split(';'):[v]
).map(v=>typeof v==='object'&&v!==null?String(v.nombre||v.descripcion||''):String(v??'').trim())
 .filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i);
const publicacionesHtml=(rows,family)=>{
  const fields=family==='events'
    ? {title:['nombre_evento','titulo','nombre'],detail:['categoria','tipo','disciplina','organizador','lugar','fecha_desde','fecha_hasta','etiquetas','tags','palabras_clave','descripcion']}
    : family==='promos'
    ? {title:['promo','titulo','nombre'],detail:['anunciante','categoria','rubro','tipo','etiquetas','tags','palabras_clave','descripcion','desde','hasta']}
    : {title:['nombre_actividad','titulo','nombre','actividad'],detail:['categoria','tipo','disciplina','organizador','lugar','etiquetas','tags','palabras_clave','descripcion']};
  return '<ul>'+rows.slice(0,100).map(row=>{
    const title=textoPublicacion(row,fields.title)[0]|| (family==='events'?'Evento':family==='promos'?'Promoción':'Actividad');
    const details=textoPublicacion(row,fields.detail).map(v=>v.slice(0,240)).join(' · ').slice(0,600);
    return '<li><strong>'+escapeHtml(title)+'</strong>'+(details?': '+escapeHtml(details):'')+'</li>';
  }).join('')+'</ul>';
};
const parseCities = source => {
  const match=source.match(/^const published = (.+);$/m);
  if(!match)throw Error('No se encuentra el catálogo territorial publicado');
  const published=JSON.parse(match[1].replace(/^\s*\/\* GLD_TERRITORY_SNAPSHOT \*\/\s*/,''));
  return published.data.ciudades.filter(c=>c.activa!==false);
};
const parsePublished = source => {
  const cityMatch=source.match(/^const paquetes = .*?JSON\.parse\(("(?:\\.|[^"\\])*")\);$/m);
  if(!cityMatch)throw Error('No se encuentra el manifiesto de paquetes de ciudad');
  return {cities:parseCities(source), manifest:JSON.parse(JSON.parse(cityMatch[1]))};
};

export async function generarSeoPublico(hostingDir,options={}){
  const root=join(hostingDir,'plataforma');
  const {cities,manifest}=options.edition??parsePublished(await readFile(join(root,'territorio-cache.js'),'utf8'));
  const urls=[];
  const write=async (path,content) => {
    const absolute=join(hostingDir,path);
    await mkdir(join(absolute,'..'),{recursive:true});
    await writeFile(absolute,content,'utf8');
    urls.push(ORIGIN+'/'+path.replace(/\/index\.html$/,'/'));
  };
  const used=new Set(),cityLinks=[];
  for(const city of cities){
    const info=manifest[city.ciudad_id];
    if(!info)continue;
    const path='plataforma/paquetes-ciudad/'+info.key+'/completo-'+info.revision+'.json';
    if(!/^[A-Za-z0-9_-]+$/.test(info.key)||!Number.isSafeInteger(info.revision))throw Error('Referencia SEO de paquete inválida');
    const book=JSON.parse(await (options.readBook?.(path)??readFile(join(hostingDir,path),'utf8')));
    if(book.city!==city.ciudad_id||book.revision!==info.revision||!book.modules)throw Error('El paquete público no corresponde a la edición SEO');
    const town=String(city.ciudad_visible||'').trim();
    const province=String(city.provincia_visible||'').trim();
    const place=[town,province].filter(Boolean).join(', ');
    const citySlug=slug(town)+'-'+slug(city.provincia_id||'')+'-'+slug(city.pais_id||'');
    if(!town || used.has(citySlug))continue;
    used.add(citySlug);
    const base='seo/'+citySlug;
    const guide=list(book,'guide').filter(readable);
    const projections=new Map(guide.map(row=>[row,commercialProjection(row,city,options.catalog)]));
    const projection=row=>projections.get(row);
    const sections=[];
    const back='<nav aria-label="Navegación territorial"><a href="'+ORIGIN+'/seo/">Todas las ciudades</a> · <a href="'+ORIGIN+'/'+base+'/">Guía Local en '+escapeHtml(town)+'</a></nav>';
    const link=(path,title)=>'<li><a href="'+ORIGIN+'/'+path+'/">'+escapeHtml(title)+'</a></li>';
    const add=async (suffix,title,description,body,kind='CollectionPage')=>{
      const path=base+'/'+suffix;
      const canonical=ORIGIN+'/'+path+'/';
      const schema={'@context':'https://schema.org','@type':kind,name:title,description,url:canonical,
        isPartOf:{'@type':'WebSite',name:'Guía Local',url:ORIGIN}};
      const destino = suffix==='farmacias-de-turno' ? 'farmacias' : suffix==='efemerides' ? 'efemerides' : ['eventos','promociones','actividades'].includes(suffix) ? ({promociones:'promos'}[suffix]||suffix) : 'guia';
      await write(path+'/index.html',html({title,description,canonical,body:back+body.replace(/<h1>/g,'<h2>').replace(/<\/h1>/g,'</h2>'),structured:schema,destination:appLink(city,destino==='guia'?{}:{seo_destino:destino})}));
      sections.push({path,title});
    };
    if(guide.length){
      const written=new Set();
      for(const row of guide){
        const id=advertiserId(row),name=advertiserName(row);
        if(!id||!name||written.has(id))continue;
        written.add(id);
        const path=advertiserPath(base,row),canonical=ORIGIN+'/'+path+'/';
        const title=name+' en '+town+' | Guía Local';
        const categories= searchLabels(row,city,projection);
        const visible=projection(row);
        const description=unique([name+' en '+place,...categories,visible.description]).join(' · ').slice(0,160);
        // Las clasificaciones son buscables; los campos comerciales respetan el nivel publicado.
        
        const details=unique([...textoPublicacion(row,['actividad']),visible.description]);
        const destination=appLink(city,{anunciante_id:id});
        const body=back+'<p><a href="'+ORIGIN+'/'+base+'/comercios-y-servicios/">Todos los comercios y servicios de '+escapeHtml(town)+'</a></p>'+
          (categories.length?'<p>'+escapeHtml(categories.join(' · '))+'</p>':'')+
          details.map(v=>'<p>'+escapeHtml(v)+'</p>').join('')+
          (visible.prestaciones.length?'<p>Prestaciones: '+escapeHtml(visible.prestaciones.join(' · '))+'</p>':'')+
          '<p><a href="'+escapeHtml(destination)+'">Consultar la ficha de '+escapeHtml(name)+'</a></p>';
        await write(path+'/index.html',html({title,description,canonical,body,
          structured:{'@context':'https://schema.org','@type':'WebPage',name:title,url:canonical,description,mainEntity:{'@type':'Thing',name,url:canonical,description}},destination}));
      }
      const title='Comercios y servicios en '+town+' | Guía Local';
      const description='Comercios, profesionales y servicios en '+place+': '+guide.length+' anuncios publicados en Guía Local.';
      await add('comercios-y-servicios',title,description,'<h1>'+escapeHtml(title.split(' |')[0])+'</h1><p>'+escapeHtml(description)+'</p>'+
        safeRows(guide,'Anunciante',base,projection,city)+'<p><a href="'+appLink(city)+'">Ver buscador completo de Guía Local</a></p>');
      const groups=new Map();
      for(const row of guide){
        for(const category of labels([row.categorias])){
          const key=String(category).trim();
          if(!key)continue;
          if(!groups.has(key))groups.set(key,[]);
          groups.get(key).push(row);
        }
      }
      const slugs=new Set();
      for(const [category,rows] of groups){
        const catSlug=slug(category);
        if(!catSlug||slugs.has(catSlug)||rows.length<1)continue;
        slugs.add(catSlug);
        const t=category+' en '+town+' | Guía Local';
        const d=category+' en '+place+': '+unique(rows.map(advertiserName)).join(', ').slice(0,120)+'.';
        await add('categorias/'+catSlug,t,d,'<h1>'+escapeHtml(category+' en '+town)+'</h1><p>'+escapeHtml(d)+'</p>'+
          '<p>Actividades y servicios: '+escapeHtml(unique(rows.flatMap(row=>searchLabels(row,city,projection))).join(' · '))+'</p>'+safeRows(rows,category,base,projection,city)+'<p><a href="'+appLink(city)+'">Abrir Guía Local</a></p>');
      }
      // Reutilizar las mismas clasificaciones públicas que usa el buscador.
      const dimensions=[
        ['segmentos', 'Segmento', row=>labels([row.segmento])],
        ['actividades-clave', 'Actividad', row=>labels([row.actividad,row.actividades_clave,...sedeLabels(row,'actividades',city)])],
        ['acciones', 'Acción', row=>labels([row.acciones,...sedeLabels(row,'acciones',city)])],
        ['nodos', 'Nodo', row=>labels([row.nodos,...sedeLabels(row,'nodos',city)])],
        ['prestaciones','Prestación',row=>projection(row).prestaciones]
      ];
      for(const [folder,label,getValues] of dimensions){
        const groups=new Map();
        for(const row of guide)for(const value of getValues(row)){
          const name=typeof value==='string'?value.trim():String(value?.nombre||value?.descripcion||'').trim();
          if(!name)continue;
          if(!groups.has(name))groups.set(name,[]);
          groups.get(name).push(row);
        }
        const slugs=new Set();
        for(const [name,rows] of groups){
          const key=slug(name);
          if(!key||slugs.has(key)||rows.length<1)continue;
          slugs.add(key);
          const terms=equivalents(name);
          const title=searchVariants(name).at(-1)+' en '+town+' | Guía Local';
          const description=terms.join(' / ')+' en '+place+': '+unique(rows.map(advertiserName)).join(', ').slice(0,120)+'.';
          await add(folder+'/'+key,title,description,'<h1>'+escapeHtml(name+' en '+town)+'</h1><p>'+escapeHtml(description)+
            '</p>'+safeRows(rows,label,base,projection,city)+'<p><a href="'+appLink(city)+'">Explorar en Guía Local</a></p>');
        }
      }
      const temas=[
        ['turismo-lgbt','Turismo LGBT',/\b(lgbt|lgbti|lgbtq|diversidad sexual)\b/i],
        ['pet-friendly','Comercios que aceptan mascotas',/\b(pet friendly|acepta mascotas|admite mascotas)\b/i],
        ['accesibilidad','Accesibilidad',/\b(accesibilidad|accesible|rampa)\b/i]
      ];
      for(const [key,name,pattern] of temas){
        const rows=guide.filter(row=>pattern.test([...projection(row).tags,...projection(row).prestaciones,...sedeLabels(row,'acciones',city)].join(' ')));
        if(rows.length<1)continue;
        const title=name+' en '+town+' | Guía Local';
        const description='Explorá establecimientos relacionados con '+name.toLowerCase()+' en '+place+'.';
        await add('temas/'+key,title,description,'<h1>'+escapeHtml(name+' en '+town)+'</h1><p>'+escapeHtml(description)+
          '</p>'+safeRows(rows,name,base,projection,city)+'<p><a href="'+appLink(city)+'">Ver más en Guía Local</a></p>');
      }
    }
    // Farmacias: crear únicamente para ciudades con programación pública.
    const pharmacies=list(book,'pharmacy');
    if(pharmacies.length){
      const title='Farmacias de turno en '+town+' | Guía Local';
      const description='Consultá las farmacias de turno en '+place+', sus direcciones y cómo llegar desde Guía Local.';
      await add('farmacias-de-turno',title,description,'<h1>'+escapeHtml('Farmacias de turno en '+town)+'</h1>'+
        '<p>'+escapeHtml(description)+'</p><p>Los turnos cambian periódicamente. Verificá el turno vigente en la plataforma.</p>'+
        '<p><a href="'+appLink(city)+'">Consultar farmacia de turno actualizada</a></p>','WebPage');
    }
    // Efemérides: no inventar fechas; los calendarios se consultan desde la aplicación.
    const ephemerides=list(book,'ephemerides');
    if(ephemerides.length){
      const title='Efemérides de '+town+' | Guía Local';
      const description='Consultá las efemérides y fechas de interés publicadas para '+place+'.';
      await add('efemerides',title,description,'<h1>'+escapeHtml('Efemérides de '+town)+'</h1><p>'+escapeHtml(description)+'</p>'+
        '<p><a href="'+appLink(city)+'">Ver efemérides de hoy</a></p>','WebPage');
    }
    for(const [family,name,segment] of [['events','Eventos','eventos'],['activities','Actividades','actividades'],['promos','Promociones','promociones']]){
      const rows=list(book,family).filter(readable);
      const title=name+' en '+town+' | Guía Local';
      const description='Descubrí '+name.toLowerCase()+' publicados en '+place+' a través de Guía Local.';
      await add(segment,title,description,'<h1>'+escapeHtml(name+' en '+town)+'</h1><p>'+escapeHtml(description)+'</p>'+
        (rows.length?publicacionesHtml(rows,family):'<p>Consultá en Guía Local las publicaciones disponibles para esta ciudad.</p>')+'<p><a href="'+appLink(city,{seo_destino:segment==='promociones'?'promos':segment})+'">Abrir '+escapeHtml(name)+' dentro de Guía Local</a></p>');
    }
    if(sections.length){
      const cityTitle='Guía Local en '+town+' | Comercios, eventos y servicios';
      const cityDesc='Descubrí lo que ofrece '+place+': comercios, servicios, actividades y más.';
      const canonical=ORIGIN+'/'+base+'/';
      const body='<h1>'+escapeHtml('Guía Local en '+town)+'</h1><p>'+escapeHtml(cityDesc)+'</p><ul>'+
        sections.map(s=>link(s.path,s.title.replace(' | Guía Local',''))).join('')+'</ul><p><a href="'+appLink(city)+'">Abrir la plataforma en '+escapeHtml(town)+'</a></p>';
      await write(base+'/index.html',html({title:cityTitle,description:cityDesc,canonical,body:back+body.replace(/<h1>/g,'<h2>').replace(/<\/h1>/g,'</h2>'),
        structured:{'@context':'https://schema.org','@type':'CollectionPage',name:cityTitle,url:canonical},destination:appLink(city)}));
      cityLinks.push(link(base,town+(province?', '+province:'')));
    }
  }
  const directoryTitle='Ciudades de Guía Local | Comercios, eventos y servicios';
  await write('seo/index.html','<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+directoryTitle+'</title><meta name="robots" content="index,follow"><link rel="canonical" href="'+ORIGIN+'/seo/"></head><body><main><h1>Ciudades de Guía Local</h1><p>Consultá los comercios, servicios y publicaciones disponibles por ciudad.</p><ul>'+cityLinks.join('')+'</ul><p><a href="'+ORIGIN+'/">Inicio de Guía Local</a></p></main></body></html>');
  const xml='<?xml version="1.0" encoding="UTF-8"?>\n'+(options.fingerprint?'<!-- gld-seo-sha256 '+options.fingerprint+' -->\n':'')+
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+
    unique([ORIGIN+'/',ORIGIN+'/descubrir',...urls]).sort().map(url=>'  <url><loc>'+escapeHtml(url)+'</loc></url>').join('\n')+'\n</urlset>\n';
  await writeFile(join(hostingDir,'sitemap.xml'),xml,'utf8');
  await writeFile(join(hostingDir,'robots.txt'),'User-agent: *\nAllow: /\nSitemap: '+ORIGIN+'/sitemap.xml\n','utf8');
  return {cities:used.size,pages:urls.length};
}

export async function prepararSeoInstalado(stage,{read=fetch,planPath}={}){
  const get=async(path,optional=false)=>{
    const response=await read(HOSTING+path,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000),headers:{'Accept-Encoding':'identity'}});
    if(optional&&response.status===404)return {response,text:''};
    if(!response.ok)throw Error('SEO no pudo leer '+path+' (HTTP '+response.status+')');
    return {response,text:await response.text()};
  };
  const [index,territory,sitemap,commercial]=await Promise.all([
    get('/plataforma/paquetes-ciudad/publicacion.json'),get('/plataforma/territorio-cache.js'),get('/sitemap.xml',true),
    read(PUBLIC_CATALOG,{redirect:'error',signal:AbortSignal.timeout(20000)}).then(async r=>{
      if(!r.ok)throw Error('Catálogo público SEO HTTP '+r.status);
      return {catalog:seoCatalog(await r.json()),cutoff:r.headers.get('X-GLD-Publication-Cutoff'),approvedAt:r.headers.get('X-GLD-Commercial-Approved-At')};
    }),
  ]);
  const {manifest,schema,cutoff}=JSON.parse(index.text);
  const {catalog}=commercial;
  // El Worker 234 identifica el corte confirmado o la transición comercial aprobada.
  // No mezclar dos cortes ni aceptar un catálogo sin procedencia acreditada.
  const validStamp=value=>typeof value==='string'&&/^\d+$/.test(value)&&Number.isSafeInteger(Number(value))&&Number(value)>0;
  if(!Number.isSafeInteger(cutoff)||cutoff<=0)throw Error('Corte de Hosting SEO inválido');
  if(commercial.cutoff!==null){
    if(!validStamp(commercial.cutoff)||Number(commercial.cutoff)!==cutoff)throw Error('El catálogo comercial SEO no corresponde al corte de Hosting');
  }else if(!validStamp(commercial.approvedAt))throw Error('Catálogo comercial SEO sin edición aprobada');
  if(!manifest||typeof manifest!=='object'||Array.isArray(manifest))throw Error('Índice SEO inválido');
  const cities=parseCities(territory.text);
  const fingerprint=createHash('sha256').update(await readFile(new URL(import.meta.url))).update(await readFile(new URL('./clasificacion.js',import.meta.url))).update(JSON.stringify({cities,manifest,schema,catalog})).digest('hex');
  if(sitemap.text.includes('<!-- gld-seo-sha256 '+fingerprint+' -->'))return {changed:false};
  // Huella de Firebase (SHA-256 del gzip del contenido leído); se contrasta con el inventario autenticado al publicar.
  const fileHash=text=>createHash('sha256').update(gzipSync(text)).digest('hex');
  if(!planPath)throw Error('Falta la huella de la edición vigente para publicar SEO');
  await mkdir(stage,{recursive:true});
  const result=await generarSeoPublico(stage,{edition:{cities,manifest},catalog,fingerprint,readBook:async path=>(await get('/'+path)).text});
  await writeFile(planPath,JSON.stringify({status:index.response.status,hash:fileHash(index.text),rawHash:createHash('sha256').update(index.text).digest('hex'),territoryHash:fileHash(territory.text),territoryRawHash:createHash('sha256').update(territory.text).digest('hex')}));
  return {changed:true,...result};
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const dir=process.argv[2];
  if(!dir)throw Error('Uso: node plataforma/seo-generador.mjs <hosting-public> [--live]');
  const result=process.argv.includes('--live')?await prepararSeoInstalado(dir,{planPath:process.env.GLD_HOSTING_PLAN}):await generarSeoPublico(dir);
  if(process.env.GITHUB_OUTPUT)await appendFile(process.env.GITHUB_OUTPUT,'changed='+Boolean(result.changed)+'\n');
  console.log(result);
}
