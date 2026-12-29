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
const seoStyles=":root{color-scheme:light dark;--gld-brand-yellow:#F1EE8D;--gld-brand-coral:#ED9E77;--gld-brand-aqua:#53A6A9;--bg:#eaf0ea;--surface:#fff;--ink:#263238;--muted:#465961;--link:#004d73;--border:#c6d0d3;--warm:#f5e1d4}\n@media(prefers-color-scheme:dark){:root{--bg:#111820;--surface:#202b35;--ink:#e6edf3;--muted:#b8c7d2;--link:#a8dcff;--border:#526778;--warm:#43342b}}\n*{box-sizing:border-box}body{font:16px/1.55 Manrope,\"Segoe UI\",Arial,sans-serif;background:var(--bg);color:var(--ink);margin:0;overflow-wrap:anywhere}a{color:var(--link);text-underline-offset:3px}a:focus-visible{outline:3px solid var(--link);outline-offset:3px}\n.seo-wrap{width:min(100%,980px);margin:auto;padding:0 16px}.seo-brand{background:var(--warm);border-bottom:4px solid var(--gld-brand-aqua)}.seo-brand .seo-wrap{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding-block:12px}.seo-brand-link{display:flex;align-items:center;gap:10px;text-decoration:none;color:var(--link);font-size:1.2rem;font-weight:800}.seo-brand-link img{width:48px;height:48px;object-fit:contain}.seo-slogan{font-size:.88rem;color:var(--muted)}.seo-nav{display:flex;gap:12px;flex-wrap:wrap;font-size:.9rem}.seo-info,.seo-detalles{background:var(--surface);border:1px solid var(--border);border-radius:.75rem;padding:clamp(16px,3vw,28px);margin:16px 0;box-shadow:0 2px 6px #00000012}h1,h2,h3{line-height:1.25;color:var(--link)}h1{font-size:clamp(1.5rem,4vw,2rem);margin:0 0 12px}p{margin:.6rem 0}ul{padding-inline-start:1.25rem}li{margin:.5rem 0}.seo-cta{display:inline-flex;align-items:center;min-height:44px;border-radius:.6rem;background:var(--gld-brand-aqua);color:#10282c;font-weight:700;padding:9px 16px;text-decoration:none}.seo-list{list-style:none;padding:0;display:grid;gap:12px}.seo-list>li{border:1px solid var(--border);border-radius:.75rem;padding:14px;margin:0;background:var(--surface)}.seo-list>li>a{font-weight:750;display:block}.seo-contact{border-top:1px solid var(--border);margin:12px 0;padding-top:8px}.seo-contact p{margin:.25rem 0;white-space:pre-line}.seo-footer{padding-block:16px 24px;color:var(--muted);font-size:.9rem}.seo-footer a{font-weight:600}@media(max-width:480px){.seo-wrap{padding-inline:10px}.seo-brand .seo-wrap{align-items:flex-start}.seo-nav{width:100%}.seo-cta{width:100%;justify-content:center}}\n.seo-advertiser{display:grid;gap:16px}.seo-business-head{display:flex;gap:16px;align-items:flex-start}.seo-business-logo{width:90px;height:90px;object-fit:contain;background:#fff;border:1px solid var(--border);border-radius:12px;flex:none}.seo-business-head>div{min-width:0}.seo-business-head h2{margin:0;font-size:1.18rem}.seo-business-head h2 a{text-decoration:none}.seo-business-head p{margin:.25rem 0;color:var(--muted)}.seo-description{white-space:pre-line}.seo-pills{display:flex;gap:6px;flex-wrap:wrap;list-style:none;padding:0;margin:.6rem 0}.seo-pills li{margin:0;background:var(--warm);border:1px solid var(--border);padding:3px 9px;border-radius:14px;font-size:.83rem}.seo-gallery{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr));gap:10px;margin:12px 0}.seo-gallery img{width:100%;height:160px;object-fit:contain;background:var(--bg);border-radius:10px}.seo-contact{display:grid;gap:3px}.seo-contact p{overflow-wrap:anywhere}.seo-subtitle{margin:.75rem 0 .25rem;font-size:1.05rem}.seo-related{border-top:1px solid var(--border);padding-top:12px;margin-top:16px}.seo-related ul{display:flex;gap:8px 16px;flex-wrap:wrap;list-style:none;padding:0}.seo-related li{margin:0}.seo-nav a,.seo-related a{display:inline-block;padding:6px 0}.seo-info>p:empty{display:none}.seo-list>li{padding:16px}.seo-list .seo-contact{margin:4px 0;padding-top:6px}.seo-list .seo-business-logo{width:64px;height:64px}@media(max-width:480px){.seo-business-head{gap:10px}.seo-business-logo{width:64px;height:64px}.seo-gallery{grid-template-columns:repeat(2,minmax(0,1fr))}.seo-gallery img{height:120px}}";
const html = ({title,description,canonical,body,structured,destination,summary=description,entryLabel='Abrir en Guía Local'}) => '<!doctype html>\n'+
  '<html lang="es"><head><link rel="icon" type="image/webp" href="/plataforma/assets/marca/logo-nuevo-ar.webp"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<title>'+escapeHtml(title)+'</title><meta name="description" content="'+escapeHtml(description)+'">'+
  '<meta name="robots" content="index,follow"><link rel="canonical" href="'+canonical+'">'+
  '<meta property="og:type" content="website"><meta property="og:title" content="'+escapeHtml(title)+'">'+
  '<meta property="og:description" content="'+escapeHtml(description)+'">'+
  '<meta property="og:url" content="'+canonical+'">'+
  (structured?'<script type="application/ld+json">'+JSON.stringify(structured).replace(/</g,'\\u003c')+'</script>':'')+
  '<style>'+seoStyles+'</style></head><body>'+ 
  '<header class="seo-brand"><div class="seo-wrap"><div><a class="seo-brand-link" href="'+ORIGIN+'/"><img src="/plataforma/assets/marca/logo-nuevo-ar.webp" alt="" width="48" height="48">Guía Local</a><div class="seo-slogan">Todo lo que ofrece la ciudad, en un solo lugar</div></div><nav class="seo-nav" aria-label="Navegación principal"><a href="'+ORIGIN+'/seo/">Todas las ciudades</a><a href="'+escapeHtml(destination)+'">Guía</a></nav></div></header>'+
  '<main class="seo-wrap"><section class="seo-info"><h1>'+escapeHtml(title.split(' |')[0])+'</h1><p>'+escapeHtml(summary)+'</p><p><a class="seo-cta" href="'+escapeHtml(destination)+'">'+escapeHtml(entryLabel)+'</a></p></section>'+
  '<section class="seo-detalles" aria-label="Información publicada">'+body+'</section></main>'+
  '<footer class="seo-wrap seo-footer"><a href="'+escapeHtml(destination)+'">Continuar en Guía Local</a></footer></body></html>';
// Un único documento de redirección para alias y módulos temporalmente vacíos.
const redirectHtml=(title,target)=>'<!doctype html><html lang="es"><head><meta charset="utf-8"><title>'+escapeHtml(title)+'</title><link rel="canonical" href="'+escapeHtml(target)+'"><meta http-equiv="refresh" content="0;url='+escapeHtml(target)+'"></head><body><p><a href="'+escapeHtml(target)+'">'+escapeHtml(title)+'</a></p></body></html>';
const advertiserName=row=>String(row.nombre||row.titulo||row.nombre_sede||row.nombre_ref||'').trim();
// Las clasificaciones territoriales están resueltas por nombre en la copia pública.
const flatten=values=>values.flatMap(v=>Array.isArray(v)?v:typeof v==='string'?v.split(';'):v!=null?[v]:[]);
const catalogFields={categorias:'categoria',segmentos:'segmento',actividades_clave:'actividad',acciones:'accion',nodos:'nodo'};
const cleanName=v=>String(v??'').trim();
const codeOnly=v=>/^(?:[a-z]{2,5}[-_ ]?)?\d+$/i.test(v);
const cleanLabel=v=>cleanName(v).replace(/^(?:[a-z]{2,5}[-_ ]?)?\d+\s*[-–:]\s*/i,'').trim();
const labelIndex=(catalog,city)=>{
  const indexes=new Map();
  for(const [field,prefix] of Object.entries(catalogFields)){
    const index=new Map();
    for(const row of catalog?.clasificaciones?.[field]||[]){
      const name=cleanLabel(row.nombre);
      if(!name||codeOnly(name))continue;
      const local=field!=='nodos'||!row.ciudad_id||String(row.ciudad_id)===String(city.ciudad_id);
      // Un identificador de otro catálogo no debe convertirse en una denominación comercial.
      const value=classification.active(row)&&local?name:null;
      const keys=[row.id,row[prefix+'_id'],row.visible,row.nombre];
      for(const id of keys.slice(0,2)){
        const match=cleanName(id).match(/^(?:[a-z]{2,5}[-_ ]?)?(\d+)$/i);
        if(match)keys.push(String(Number(match[1])));
      }
      for(const key of keys.map(slug).filter(Boolean)){
        if(!index.has(key))index.set(key,value);
        else if(index.get(key)!==value)index.set(key,null);
      }
    }
    indexes.set(field,index);
  }
  return indexes;
};
const resolveLabels=(values,field,indexes)=>{
  const index=indexes.get(field),prefix=catalogFields[field];
  return unique(flatten(values).flatMap(v=>{
    const candidates=typeof v==='object'&&v!==null?[v[prefix+'_id'],v.id,v.nombre,v.visible]:[v];
    for(const candidate of candidates.map(cleanName).filter(Boolean)){
      const key=slug(candidate);
      if(index.has(key))return [index.get(key)];
      if(/^\d+$/.test(candidate)&&index.has(String(Number(candidate))))return [index.get(String(Number(candidate)))];
      if(codeOnly(candidate))continue;
      const prefixCode=candidate.match(/^((?:[a-z]{2,5}[-_ ]?)?\d+)\s*[-–:]\s*/i)?.[1];
      if(prefixCode){
        const id=slug(prefixCode);
        if(index.has(id))return [index.get(id)];
        if(/^\d+$/.test(prefixCode)&&index.has(String(Number(prefixCode))))return [index.get(String(Number(prefixCode)))];
        continue;
      }
      const name=cleanLabel(candidate);
      if(name&&!codeOnly(name))return [name];
    }
    return [];
  }));
};
const citySedes=(row,city)=>(Array.isArray(row.sedes)?row.sedes:[]).filter(s=>String(s.ciudad_id||'')===String(city.ciudad_id));
const sedeValues=(row,key,city)=>citySedes(row,city).map(s=>s[key]);
// Solo las reglas del catálogo público; jamás copiar sus otros datos a páginas SEO.
const seoCatalog=data=>{
  if(data?.success!==true||!Array.isArray(data.niveles_anunciante)||!Array.isArray(data.prestaciones)||!data.niveles_anunciante.some(r=>classification.active(r)&&classification.levelNumber(r)!==null))throw Error('Catálogo público SEO inválido');
  return {niveles:data.niveles_anunciante.filter(r=>classification.active(r)&&classification.levelNumber(r)!==null),prestaciones:data.prestaciones.filter(classification.active),terminos:Array.isArray(data.terminos_busqueda)?data.terminos_busqueda.filter(classification.active):[],clasificaciones:Object.fromEntries(Object.keys(catalogFields).map(k=>[k,Array.isArray(data[k])?data[k]:[]]))};
};
// No convertir en palabras clave fragmentos cortados por el límite comercial.
const completeTags=(value,max)=>{
  const raw=String(value||'');
  let visible=raw.slice(0,max);
  if(raw.length>max&&!/^\s*(?:[;,|#]|$)/.test(raw.slice(max))&&!/[;,|#]\s*$/.test(visible)){
    const last=Math.max(...[';',',','|','#'].map(separator=>visible.lastIndexOf(separator)));
    visible=last>=0?visible.slice(0,last):'';
  }
  return unique(visible.split(/[;,|#]+/).map(v=>v.trim()));
};
// Sólo datos de las sedes de la copia pública y con autorización explícita de nivel.
// En contacto único se reproduce la prioridad de Guía, sin publicar alternativas adicionales.
const seoPublicSedes=(row,city,rule)=>{
  const raw=rule.sedes_publicadas_max;
  const fallback=Number(row.nivel)===3?1:0;
  const candidate=raw===undefined||raw===null||raw===''?fallback:Number(raw);
  const max=Number.isSafeInteger(candidate)&&candidate>=0?Math.min(candidate,10000):fallback;
  const all=Array.isArray(row.sedes)?row.sedes:[];
  const limited=max?all.slice(0,max):all;
  // Sólo asociar datos de sede cuando la pertenencia territorial está acreditada.
  const local=limited.filter(s=>String(s.ciudad_id||'')===String(city.ciudad_id));
  return {limited,local};
};
const seoWeb=value=>{
  if(typeof value!=='string'||!value.trim())return '';
  try{const raw=value.trim(),u=new URL(/^https?:\/\//i.test(raw)?raw:/^[a-z][a-z0-9+.-]*:/i.test(raw)?'':raw.startsWith('//')?'https:'+raw:'https://'+raw);
    return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password&&u.hostname.includes('.')?u.href:'';
  }catch{return '';}
};
// El mismo tipo de dirección de imagen pública que usa Guía, sin resolver redes ni consultar APIs.
const seoImage=value=>{
  if(typeof value!=='string'||!value.trim())return '';
  try{
    const u=new URL(value.trim(),ORIGIN);
    if(u.protocol!=='https:'||u.username||u.password)return '';
    if(['drive.google.com','docs.google.com'].includes(u.hostname)){
      const id=u.pathname.match(/^\/file\/(?:u\/\d+\/)?d\/([A-Za-z0-9_-]+)(?:\/|$)/)?.[1]||(['/', '/open','/uc','/thumbnail'].includes(u.pathname)?u.searchParams.get('id'):'');
      return id&&/^[A-Za-z0-9_-]+$/.test(id)?(id==='1q04mtX9xZEa3Q9o9y1gLLAkdIvSs-XpB'?ORIGIN+'/plataforma/assets/marca/logo-nuevo-ar.webp':'https://lh3.googleusercontent.com/d/'+id):'';
    }
    return /\.(?:png|jpe?g|gif|webp|bmp|svg|ico)$/i.test(u.pathname)||(u.hostname==='lh3.googleusercontent.com'&&/^\/d\/[A-Za-z0-9_-]+(?:=s\d+)?$/.test(u.pathname))?u.href:'';
  }catch{return '';}
};
const seoMedia=(row,city,rule,limits)=>{
  const {local}=seoPublicSedes(row,city,rule);
  const allowed=k=>classification.flag(rule[k])===true;
  const logo=allowed('logo_habilitado')?seoImage(row.logo):'';
  const galleryEnabled=classification.flag(rule.imagenes_habilitadas);
  const gallery=galleryEnabled===true||(galleryEnabled===null&&allowed('galeria_habilitada'));
  // Mismo orden de posiciones y tope por sede que la tarjeta de Guía.
  const images=gallery?unique(local.flatMap(s=>Array.from({length:limits.imagenes_max},(_,i)=>seoImage(s['img'+(i+1)])))):[];
  return {logo,images};
};
const seoContact=(row,city,rule)=>{
  const allowed=k=>classification.flag(rule[k])===true;
  const permit=k=>classification.flag(rule[k])!==false;
  const {limited,local:sedes}=seoPublicSedes(row,city,rule);
  const mode=rule.contacto_modo;
  const single=mode==='direccion_o_alternativa'||(Number(row.nivel)===3&&mode!=='libre');
  const val=(s,k)=>typeof s[k]==='string'?s[k].trim():'';
  const clickable=allowed('contactos_enlace');
  const socialKeys=['instagram','facebook','youtube','tiktok','linkedin','x'];
  const socialNames={instagram:'Instagram',facebook:'Facebook',youtube:'YouTube',tiktok:'TikTok',linkedin:'LinkedIn',x:'X'};
  const rawVisible=rule.redes_visibles_max,rawLinks=rule.redes_enlaces_max;
  const explicitLimit=v=>v===null||v===undefined||String(v).trim()===''?0:Math.max(0,Math.min(20,Math.floor(Number(v)||0)));
  const socialMax=explicitLimit(rawVisible),socialLinks=explicitLimit(rawLinks);
  const phoneHref=(key,v)=>{
    if(!clickable)return '';
    const digits=v.replace(/[^0-9]/g,'');
    return digits.length>=7&&digits.length<=15?(key==='whatsapp'?'https://wa.me/'+digits:'tel:'+(v.trim().startsWith('+')?'+':'')+digits):'';
  };
  const networkField=(key,v,href)=>[socialNames[key],v,href];
  // Reproducir la separación de redes comunes y particulares de Guía.
  // De lo contrario, una red común no visible podría aparecer por la preferencia de otra sede.
  const configured=row.redes_web_comunes?.habilitado===true?row.redes_web_comunes:{};
  const common={};
  for(const key of socialKeys){
    const values=limited.map(s=>val(s,key));
    const explicit=val(configured,key);
    if(values.length&&values.every(v=>v&&v===values[0]))common[key]=values[0];
    else if(explicit&&values.every(v=>!v||v===explicit))common[key]=explicit;
  }
  const networks=(source,excludeCommon=false)=>{
    let shown=0,linked=0;const fields=[];
    const favorite=String(source.red_social_preferida||source.red_principal||'').toLowerCase().trim();
    const order=[...socialKeys].sort((a,b)=>Number(b===favorite)-Number(a===favorite));
    for(const key of order){
      const v=val(source,key);
      if(!v||(excludeCommon&&v===common[key])||shown>=socialMax)continue;
      const href=linked<socialLinks?seoWeb(v):'';
      fields.push(networkField(key,v,href));shown++;if(href)linked++;
    }
    return fields;
  };
  const rawContactMax=Number(rule.contactos_visibles_max);
  const limit=Number.isSafeInteger(rawContactMax)&&rawContactMax>0?Math.min(rawContactMax,20):Infinity;
  const contacts=sedes.map(s=>{
    const fields=[];
    const dir=val(s,'direccion');
    // No usar el contacto global como sustituto: podría corresponder a otra sede.
    if(single&&s===limited[0]){
      if(permit('direccion_habilitada')&&(dir||row.direccion)){
        if(dir&&allowed('direccion_habilitada'))fields.push(['Dirección',dir]);
      }else{
        const order=['telefono','whatsapp','instagram','facebook','youtube','tiktok','linkedin','x'];
        const available=k=>['telefono','whatsapp'].includes(k)?permit(k+'_habilitado'):Number(rule.redes_visibles_max??1)>0;
        const candidate=k=>available(k)&&(val(s,k)||row[k]);
        const chosen=order.find(k=>k===s.contacto_publico_elegido&&candidate(k))||order.find(candidate);
        if(['telefono','whatsapp'].includes(chosen)&&allowed(chosen+'_habilitado')&&val(s,chosen))fields.push([chosen==='telefono'?'Teléfono':'WhatsApp',val(s,chosen),phoneHref(chosen,val(s,chosen))]);
        else if(socialKeys.includes(chosen)&&socialMax>0&&val(s,chosen))fields.push(networkField(chosen,val(s,chosen),clickable&&socialLinks>0?seoWeb(val(s,chosen)):''));

      }
    }else if(!single){
      let slots=0;
      const add=(label,key,permission,hrefFor=()=>'',globalKey=key)=>{if(!permit(permission))return;const v=val(s,key);if(!v&&!row[globalKey])return;if(slots++<limit&&v&&allowed(permission))fields.push([label,v,hrefFor(v)]);};
      add('Dirección','direccion','direccion_habilitada');
      if(permit('direccion_habilitada')&&(dir||row.direccion)&&s.maps&&permit('mapa_habilitado')&&classification.flag(rule.contactos_enlace)!==false)slots++;
      for(const [key,label] of [['telefono','Teléfono'],['whatsapp','WhatsApp']])for(const suffix of ['','2','3','4','5'])add(label,key+suffix,key+'_habilitado',v=>phoneHref(key,v));
      for(const suffix of ['','2','3'])add('Correo electrónico','mail'+suffix,'mail_habilitado',v=>clickable&&/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(v)?'mailto:'+v:'');
      add('Sitio web','web','web_habilitada',v=>clickable?seoWeb(v):'','link');
      fields.push(...networks(s,true));
    }
    if(allowed('horarios_habilitados')&&val(s,'horarios_atencion'))fields.push(['Horarios de atención',val(s,'horarios_atencion')]);
    return {name:val(s,'nombre_sede'),fields};
  }).filter(x=>x.fields.length);
  if(!single&&sedes.length){
    const fields=networks(common);
    if(fields.length)contacts.push({name:'Redes del anunciante',fields});
  }
  return contacts;
};
const contactHtml=contacts=>contacts.map(s=>'<div class="seo-contact">'+(s.name?'<strong>'+escapeHtml(s.name)+'</strong>':'')+s.fields.map(([label,value,href])=>'<p><strong>'+escapeHtml(label)+':</strong> '+(href?'<a href="'+escapeHtml(href)+'">'+escapeHtml(value)+'</a>':escapeHtml(value))+'</p>').join('')+'</div>').join('');
const logoHtml=media=>media.logo?'<img class="seo-business-logo" src="'+escapeHtml(media.logo)+'" alt="Logo comercial" width="90" height="90" loading="lazy" decoding="async" referrerpolicy="no-referrer">':'';
const galleryHtml=media=>media.images.length?'<h2 class="seo-subtitle">Imágenes</h2><div class="seo-gallery">'+media.images.map((src,i)=>'<img src="'+escapeHtml(src)+'" alt="Imagen comercial '+(i+1)+'" loading="lazy" decoding="async" referrerpolicy="no-referrer">').join('')+'</div>':'';
const pillsHtml=values=>values.length?'<ul class="seo-pills">'+values.map(value=>'<li>'+escapeHtml(value)+'</li>').join('')+'</ul>':'';
const businessHtml=(visible,categories,{title='',gallery=false}={})=>'<div class="seo-advertiser"><div class="seo-business-head">'+logoHtml(visible.media)+'<div>'+title+pillsHtml(categories)+'</div></div>'+
  (visible.description?'<p class="seo-description">'+escapeHtml(visible.description)+'</p>':'')+
  (visible.prestaciones.length?'<div><strong>Prestaciones</strong>'+pillsHtml(visible.prestaciones)+'</div>':'')+
  (visible.contacts.length?'<div><h2 class="seo-subtitle">Datos de contacto y atención</h2>'+contactHtml(visible.contacts)+'</div>':'')+
  (gallery?galleryHtml(visible.media):'')+'</div>';
const commercialProjection=(row,city,catalog)=>{
  const rule=classification.findLevel(catalog?.niveles,row.nivel);
  if(!Object.keys(rule).length)return {description:'',tags:[],prestaciones:[],contacts:[],media:{logo:'',images:[]}};
  const allowed=k=>classification.flag(rule[k])===true;
  const limits=classification.rules(rule,row.nivel);
  const description=allowed('descripcion_habilitada')?String(row.descripcion||'').slice(0,limits.descripcion_max).trim():'';
  const tags=allowed('tags_habilitados')?completeTags(row.tags,limits.tags_max):[];
  const {local:sedes}=seoPublicSedes(row,city,rule);
  const names=new Map((catalog.prestaciones||[]).map(p=>[String(p.prestacion_id||p.id||''),String(p.nombre||'').trim()]));
  const prestaciones=allowed('servicios_iconos_habilitados')?unique(sedes.flatMap(s=>{
    const ids=String(s.servicios_iconos||'').split(',').map(v=>v.trim()).filter(v=>v!=='accesibilidad');
    const result=ids.map(id=>names.get(id));
    if((Array.isArray(s.acciones)?s.acciones:[]).some(a=>/accesib|accesible|movilidad reducida|silla de ruedas/i.test(String(a.nombre||a.descripcion||a.accion_id||''))))result.push(names.get('accesibilidad')||'Accesibilidad');
    return result;
  })):[];
  return {description,tags,prestaciones,contacts:seoContact(row,city,rule),media:seoMedia(row,city,rule,limits)};
};
const commercialLabels=(row,dimensions)=>unique(dimensions.filter(d=>d.folder!=='productos-y-servicios'&&d.folder!=='prestaciones').flatMap(d=>d.values.get(row)||[]));
const seoDimensions=[
 ['categorias','Categoría','categorias',(r,c)=>[r.categorias,r.categoria_id,r.categoria_ids,r.categorias_ids]],
 ['segmentos','Segmento','segmentos',(r,c)=>[r.segmento,r.segmento_id]],
 ['actividades-clave','Actividad','actividades_clave',(r,c)=>[r.actividad,r.actividades_clave,r.actividad_id,...sedeValues(r,'actividades',c)]],
 ['acciones','Acción','acciones',(r,c)=>[r.acciones,...sedeValues(r,'acciones',c)]],
 ['nodos','Nodo','nodos',(r,c)=>[r.nodos,...sedeValues(r,'nodos',c)]],
 ['prestaciones','Prestación',null,(r,c,p)=>p(r).prestaciones],
 ['productos-y-servicios','Productos y servicios',null,(r,c,p)=>p(r).tags.filter(v=>v&&!codeOnly(v))]
];
// Equivalencias lingüísticas, no un segundo catálogo comercial: sólo se aplican a etiquetas reales.
// El nombre oficial y sus sinónimos configurados tienen precedencia; las variantes de número
// y grafía no crean nuevos anunciantes ni atribuyen prestaciones.
const termTypes={categorias:['categoria'],segmentos:['segmento'],'actividades-clave':['actividad'],acciones:['accion'],nodos:['nodo'],prestaciones:['prestacion'],'productos-y-servicios':['producto','servicio']};
const equivalentKey=name=>{
  const k=slug(name);
  return k.split('-').map(w=>{
    if(/^(?:restaurants?|restaurantes?|restos?)$/.test(w))return 'restaurante';
    if(/ces$/.test(w)&&w.length>4)return w.slice(0,-3)+'z';
    if(/[aeiou]s$/.test(w)&&w.length>4&&!/is$|us$/.test(w))return w.slice(0,-1);
    if(/[lnr]es$/.test(w)&&w.length>5)return w.slice(0,-2);
    return w;
  }).join('-');
};
const aliasesFor=name=>{
  const key=equivalentKey(name);
  if(key==='restaurante')return ['restaurante','restaurantes','restaurant','restaurants','restó'];
  if(!key.includes('-')&&/[aeou]$/.test(key)&&key.length>4)return [key,key+'s'];
  return [];
};
const seoTerm=(name,folder,catalog)=>{
  const matches=(catalog?.terminos||[]).filter(t=>classification.active(t)&&termTypes[folder].includes(slug(t.tipo))&&[t.nombre,...String(t.sinonimos||'').split(/[,;]+/)].some(v=>equivalentKey(v)===equivalentKey(name)));
  return matches.length===1?matches[0]:null;
};
const seoAliases=(name,folder,catalog)=>{
  const term=seoTerm(name,folder,catalog);
  return unique([name,term?.nombre,...String(term?.sinonimos||'').split(/[,;]+/).map(v=>v.trim()),...aliasesFor(name)]).filter(v=>!codeOnly(v));
};
// Los nombres públicos pueden contener una actividad explícita aunque el campo actividad
// esté vacío. Usar sólo vocabulario acreditado por otras fichas de la misma categoría,
// nunca atribuir a todos los miembros de una categoría una actividad concreta.
const commercialActivities=(guide,city,indexes)=>{
  const categories=new Map(),explicit=new Map(),vocabulary=new Map();
  for(const row of guide){
    const cats=resolveLabels([row.categorias,row.categoria_id,row.categoria_ids,row.categorias_ids],'categorias',indexes);
    categories.set(row,cats);
    const raw=resolveLabels([row.actividad],'actividades_clave',indexes);
    const labels=unique([...raw,...raw.flatMap(v=>v.split(/[,;/]|\s+-\s+|\.\s+/).map(v=>v.trim()).filter(v=>v.length>2&&!codeOnly(v)))]);
    explicit.set(row,labels);
    for(const cat of cats){
      const key=slug(cat);
      if(!vocabulary.has(key))vocabulary.set(key,new Map());
      const dict=vocabulary.get(key);
      for(const label of labels){
        const word=slug(label);
        if(word.length<3||word.includes('-'))continue;
        const eq=equivalentKey(word);
        if(!dict.has(eq))dict.set(eq,label);
      }
    }
  }
  return new Map(guide.map(row=>{
    const labels=explicit.get(row),words=slug(advertiserName(row)).split('-');
    const observed=new Set(labels.map(equivalentKey));
    for(const cat of categories.get(row)){
      const dict=vocabulary.get(slug(cat));
      if(!dict)continue;
      for(const word of words){
        const eq=equivalentKey(word),label=dict.get(eq);
        if(!label||observed.has(eq))continue;
        // Conservar la denominación expresamente usada por el nombre publicado.
        const literal=eq==='restaurante'&&/^restaurantes?$/.test(word)?'Restaurante':label;
        labels.push(literal);observed.add(eq);
      }
    }
    return [row,labels];
  }));
};
const advertiserId=row=>String(row.anunciante_id||row.id||'').trim();
// Ruta estable incluso cuando cambia el nombre. Solo se utiliza el identificador de la copia pública.
const advertiserPath=(base,row)=>base+'/anunciantes/'+createHash('sha256').update(advertiserId(row)).digest('hex');
const safeRows = (items,caption,base,projection,dimensions) => {
  if(!items.length)return '';
  return '<ul class="seo-list">'+items.map(x=>{
    const name=advertiserName(x)||caption;
    const label=escapeHtml(name);
    const title=advertiserId(x)&&advertiserName(x)?'<a href="'+ORIGIN+'/'+advertiserPath(base,x)+'/">'+label+'</a>':label;
    const visible=projection(x);
    return '<li>'+businessHtml(visible,commercialLabels(x,dimensions),{title:'<h2>'+title+'</h2>'})+'</li>';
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
  // Reutilizar el sitemap de la edición activa, que ya se lee en el publicador.
  const historical=new Map(),aliasUrls=new Set();
  const previousSitemap=String(options.previousSitemap||'');
  const historicalUrls=[...previousSitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
  // Los alias válidos permanecen entre cortes aunque no formen parte de <urlset>.
  // Es metadato derivado del sitemap existente, no otra fuente ni otra solicitud.
  const encoded=previousSitemap.match(/<!-- gld-seo-aliases ([A-Za-z0-9_-]+) -->/)?.[1];
  if(encoded){
    const prior=JSON.parse(Buffer.from(encoded,'base64url').toString('utf8'));
    if(!Array.isArray(prior)||prior.some(v=>typeof v!=='string'))throw Error('Metadatos SEO de alias inválidos');
    historicalUrls.push(...prior);
  }
  for(const value of historicalUrls){
    let url;try{url=new URL(value);}catch{continue;}
    if(url.origin!==ORIGIN)continue;
    const parts=url.pathname.match(/^\/(seo\/[a-z0-9-]+)\/([a-z0-9-]+)\/([a-z0-9-]+)\/$/);
    if(!parts||codeOnly(parts[3]))continue;
    const prefix=parts[1]+'/'+parts[2];
    if(!historical.has(prefix))historical.set(prefix,new Set());
    historical.get(prefix).add(parts[3]);
  }
  const write=async (path,content,index=true) => {
    const absolute=join(hostingDir,path);
    await mkdir(join(absolute,'..'),{recursive:true});
    await writeFile(absolute,content,'utf8');
    const url=ORIGIN+'/'+path.replace(/\/index\.html$/,'/');
    if(index)urls.push(url);else aliasUrls.add(url);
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
    const guide=list(book,'guide').filter(row=>readable(row)&&advertiserName(row));
    const indexes=labelIndex(options.catalog,city);
    const activities=commercialActivities(guide,city,indexes);
    const projections=new Map(guide.map(row=>[row,commercialProjection(row,city,options.catalog)]));
    const projection=row=>projections.get(row);
    const dimensions=seoDimensions.map(([folder,label,field,getValues])=>{
      const groups=new Map(),values=new Map();
      for(const row of guide){
        const raw=getValues(row,city,projection);
        const names=field?unique([...resolveLabels(raw,field,indexes),...(folder==='actividades-clave'?activities.get(row):[])]):unique(raw);
        values.set(row,names);
        for(const name of names){
          const term=seoTerm(name,folder,options.catalog);
          const canonicalName=term?.nombre||name;
          const key=equivalentKey(canonicalName);
          if(!key)continue;
          if(!groups.has(key))groups.set(key,{name:canonicalName,rows:new Set(),terms:new Set(),paths:new Set(),names:new Set()});
          const group=groups.get(key);group.rows.add(row);group.names.add(canonicalName);
          for(const alias of seoAliases(name,folder,options.catalog)){
            group.terms.add(alias);
          }
          for(const alias of [name,term?.nombre,...String(term?.sinonimos||'').split(/[,;]+/)])if(slug(alias)&&!codeOnly(alias))group.paths.add(slug(alias));
          if(term?.nombre)group.name=term.nombre;
        }
      }
      // Conservar ruta de catálogo o variante histórica conocida; selección estable ante el orden del paquete.
      const canonicalGroups=new Map(),byRow=new Map();
      const previous=historical.get(base+'/'+folder)||new Set();
      for(const group of groups.values()){
        const preferred=seoTerm(group.name,folder,options.catalog)?.nombre;
        if(!preferred)group.name=[...group.names].sort((a,b)=>a.localeCompare(b,'es'))[0]||group.name;
        const pathKey=slug(group.name);
        if(!pathKey)continue;
        const equivalence=new Set([...group.terms].map(equivalentKey));
        for(const old of previous)if(equivalence.has(equivalentKey(old)))group.paths.add(old);
        canonicalGroups.set(pathKey,group);
        for(const row of group.rows){if(!byRow.has(row))byRow.set(row,[]);byRow.get(row).push([pathKey,group]);}
      }
      return {folder,label,groups:canonicalGroups,values,byRow};
    });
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
        const categories=commercialLabels(row,dimensions);
        const visible=projection(row);
        const description=unique([name+' en '+place,...categories,visible.description]).join(' · ').slice(0,160);
        // Las clasificaciones son buscables; los campos comerciales respetan el nivel publicado.
        
        const destination=appLink(city,{anunciante_id:id});
        const related=dimensions.filter(d=>d.folder!=='productos-y-servicios').flatMap(d=>(d.byRow.get(row)||[]).map(([k,g])=>link(base+'/'+d.folder+'/'+k,g.name)));
        const body=businessHtml(visible,categories,{gallery:true})+
          '<p><a class="seo-cta" href="'+escapeHtml(destination)+'">Consultar la ficha de '+escapeHtml(name)+'</a></p>'+
          '<nav class="seo-related" aria-label="Explorar Guía Local">'+back+'<p><a href="'+ORIGIN+'/'+base+'/comercios-y-servicios/">Todos los comercios y servicios de '+escapeHtml(town)+'</a></p>'+(related.length?'<ul>'+related.join('')+'</ul>':'')+'</nav>';
        await write(path+'/index.html',html({title,description,canonical,body,
          structured:{'@context':'https://schema.org','@type':'WebPage',name:title,url:canonical,description,mainEntity:{'@type':'Thing',name,url:canonical,description}},destination,summary:place,entryLabel:'Abrir ficha en Guía Local'}));
      }
      const title='Comercios y servicios en '+town+' | Guía Local';
      const description='Comercios, profesionales y servicios en '+place+': '+guide.length+' anuncios publicados en Guía Local.';
      await add('comercios-y-servicios',title,description,'<h1>'+escapeHtml(title.split(' |')[0])+'</h1><p>'+escapeHtml(description)+'</p>'+
        safeRows(guide,'Anunciante',base,projection,dimensions)+'<p><a href="'+appLink(city)+'">Ver buscador completo de Guía Local</a></p>');
      for(const {folder,label,groups} of dimensions)for(const [key,group] of groups){
        const rows=[...group.rows],name=group.name;
        const title=name+' en '+town+' | Guía Local';
        const description=name+' en '+place+': '+unique(rows.map(advertiserName)).join(', ').slice(0,120)+'.';
        const aliases=[...group.terms].filter(term=>term!==name);
        const related=folder==='categorias'?dimensions.filter(d=>d.folder!=='categorias'&&d.folder!=='productos-y-servicios').map(d=>{
          const matches=new Map(rows.flatMap(row=>d.byRow.get(row)||[]));
          const links=[...matches].map(([k,g])=>link(base+'/'+d.folder+'/'+k,[...g.terms].join(' / ')));
          return links.length?'<h3>'+escapeHtml(d.label)+'</h3><ul>'+links.join('')+'</ul>':'';
        }).join(''):'';
        await add(folder+'/'+key,title,description,(aliases.length?'<p>También conocido como: '+escapeHtml(aliases.join(' · '))+'</p>':'')+related+safeRows(rows,label,base,projection,dimensions)+'<p><a href="'+appLink(city)+'">Explorar en Guía Local</a></p>');
        // Las rutas nominales equivalentes se conservan como alias, excluidas del sitemap.
        for(const alias of group.paths)if(alias!==key&&!groups.has(alias)){
          const target=ORIGIN+'/'+base+'/'+folder+'/'+key+'/';
          await write(base+'/'+folder+'/'+alias+'/index.html',redirectHtml(title,target),false);
        }
      }
      const temas=[
        ['turismo-lgbt','Turismo LGBT',/\b(lgbt|lgbti|lgbtq|diversidad sexual)\b/i],
        ['pet-friendly','Comercios que aceptan mascotas',/\b(pet friendly|acepta mascotas|admite mascotas)\b/i],
        ['accesibilidad','Accesibilidad',/\b(accesibilidad|accesible|rampa)\b/i]
      ];
      for(const [key,name,pattern] of temas){
        const rows=guide.filter(row=>pattern.test([...projection(row).tags,...projection(row).prestaciones,...(dimensions.find(d=>d.folder==='acciones').values.get(row)||[])].join(' ')));
        if(rows.length<1)continue;
        const title=name+' en '+town+' | Guía Local';
        const description='Explorá establecimientos relacionados con '+name.toLowerCase()+' en '+place+'.';
        await add('temas/'+key,title,description,'<h1>'+escapeHtml(name+' en '+town)+'</h1><p>'+escapeHtml(description)+
          '</p>'+safeRows(rows,name,base,projection,dimensions)+'<p><a href="'+appLink(city)+'">Ver más en Guía Local</a></p>');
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
      // No perder el acceso a una sección territorial por ausencia temporal de publicaciones.
      // El destino conserva ciudad y módulo; la ruta vacía no entra al sitemap.
      if(!rows.length){
        const target=appLink(city,{seo_destino:segment==='promociones'?'promos':segment});
        await write(base+'/'+segment+'/index.html',redirectHtml(title,target),false);
        continue;
      }
      const description='Descubrí '+name.toLowerCase()+' publicados en '+place+' a través de Guía Local.';
      await add(segment,title,description,'<h1>'+escapeHtml(name+' en '+town)+'</h1><p>'+escapeHtml(description)+'</p>'+
        publicacionesHtml(rows,family)+'<p><a href="'+appLink(city,{seo_destino:segment==='promociones'?'promos':segment})+'">Abrir '+escapeHtml(name)+' dentro de Guía Local</a></p>');
    }
    if(sections.length){
      const cityTitle=place+' | Comercios, eventos y servicios | Guía Local';
      const cityDesc='Guía Local de '+place+': '+guide.length+' anunciantes y '+sections.length+' secciones con información publicada.';
      const canonical=ORIGIN+'/'+base+'/';
      const body='<h2>Información de '+escapeHtml(place)+'</h2><p>'+escapeHtml(cityDesc)+'</p>'+(guide.length?'<h2>Comercios y servicios</h2>'+safeRows(guide,'Anunciante',base,projection,dimensions):'')+'<h2>Explorar por rubro</h2><ul>'+
        sections.map(s=>link(s.path,s.title.replace(' | Guía Local',''))).join('')+'</ul><p><a href="'+appLink(city)+'">Abrir la plataforma en '+escapeHtml(town)+'</a></p>';
      await write(base+'/index.html',html({title:cityTitle,description:cityDesc,canonical,body:back+body.replace(/<h1>/g,'<h2>').replace(/<\/h1>/g,'</h2>'),
        structured:{'@context':'https://schema.org','@type':'CollectionPage',name:cityTitle,url:canonical},destination:appLink(city)}));
      cityLinks.push(link(base,town+(province?', '+province:'')));
    }
  }
  const directoryTitle='Ciudades de Guía Local | Comercios, eventos y servicios';
  const directoryDescription='Consultá los comercios, servicios y publicaciones disponibles por ciudad.';
  await write('seo/index.html',html({title:directoryTitle,description:directoryDescription,canonical:ORIGIN+'/seo/',body:'<ul>'+cityLinks.join('')+'</ul>',destination:ORIGIN+'/descubrir',structured:{'@context':'https://schema.org','@type':'CollectionPage',name:directoryTitle,url:ORIGIN+'/seo/'}}));
  const xml='<?xml version="1.0" encoding="UTF-8"?>\n'+(options.fingerprint?'<!-- gld-seo-sha256 '+options.fingerprint+' -->\n':'')+
    (aliasUrls.size?'<!-- gld-seo-aliases '+Buffer.from(JSON.stringify([...aliasUrls].sort())).toString('base64url')+' -->\n':'')+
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
  const result=await generarSeoPublico(stage,{edition:{cities,manifest},catalog,fingerprint,previousSitemap:sitemap.text,readBook:async path=>(await get('/'+path)).text});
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
