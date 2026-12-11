/* Shared editorial form. Frontend candidate; no writes until authorized server contract exists. */
(function(root){
'use strict';
const KEY='DESCUBRIR_CIUDAD';
const text=v=>String(v??'').trim();
const id=v=>text(v?.ciudad_id||v?.id);
const norm=v=>text(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[_-]+/g,' ');
const list=v=>Array.isArray(v)?v:typeof v==='string'?v.split(/[;,|]/).map(text).filter(Boolean):[];
function safeUrl(value){try{const u=new URL(text(value));return u.protocol==='https:'&&!u.username&&!u.password?u:null;}catch{return null;}}
function driveUrl(value){const u=safeUrl(value);if(!u||!['drive.google.com','docs.google.com','lh3.googleusercontent.com'].includes(u.hostname))return '';const v=root.GLD_MEDIA?.imageUrl(u.href)||'';return /^https:\/\/lh3\.googleusercontent\.com\/d\/[A-Za-z0-9_-]+$/.test(v)?v:'';}
function youtubeUrl(value){const u=safeUrl(value);if(!u)return '';let v='';if(u.hostname==='youtu.be')v=u.pathname.split('/')[1];else if(['youtube.com','www.youtube.com','m.youtube.com'].includes(u.hostname))v=u.pathname==='/watch'?u.searchParams.get('v'):u.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)\/?$/)?.[1];return /^[A-Za-z0-9_-]{11}$/.test(v||'')?'https://www.youtube.com/watch?v='+v:'';}
function limit(r,k){const n=r?.[k];return Number.isSafeInteger(n)&&n>=0?n:0;}
function node(tag,content,attrs={}){const n=document.createElement(tag);if(content!=null)n.textContent=content;for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;}
function action(label,fn){const n=node('button',label,{type:'button'});n.addEventListener('click',fn);return n;}
function field(label,control){const n=node('label',label);n.append(control);return n;}
function opts(select,rows,label,value,title){select.replaceChildren(node('option',label,{value:''}),...rows.map(r=>node('option',title(r),{value:value(r)})));}
function cityPlaces(book,city){
 const guide=book?.modules?.guide;if(!guide?.success||!Array.isArray(guide.results))throw Error('No está disponible la Guía confirmada de esta ciudad.');
 const catalogs=book.commercialCatalog||guide.commercialCatalog||guide;
 const names=new Map();
 for(const [collection,key] of [['categorias','categoria_id'],['segmentos','segmento_id'],['actividades_clave','actividad_id']]){
  for(const item of list(catalogs[collection]))if(item&&typeof item==='object')names.set(text(item[key]||item.id),text(item.nombre));
 }
 const classified=v=>/^(?:lugares? de interes|sitios? de interes)(?: (?:turistico|historico|cultural))?$/.test(norm(v));
 const match=v=>classified(v&&typeof v==='object'?v.nombre||names.get(text(v.categoria_id||v.segmento_id||v.actividad_id||v.id)):names.get(text(v))||v);
 const result=[];
 for(const a of guide.results){
  if(a.bloqueado18||a.contenido_adulto===true)continue;
  const aId=text(a.id||a.anunciante_id);if(!aId)continue;
  const base=[...list(a.categoria_ids||a.categoria_id),...list(a.categorias||a.categoria),a.segmento_id,a.segmento].some(match);
  for(const s of list(a.sedes)){
   if(!s||typeof s!=='object'||text(s.ciudad_id)!==city||s.bloqueado18||s.contenido_adulto===true)continue;
   const sid=text(s.sede_id||s.id);if(!sid)continue;
   if(!base&&![...list(s.categoria_ids),...list(s.actividades),...list(s.relaciones?.actividades),...list(s.actividad_ids)].some(match))continue;
   result.push({anunciante_id:aId,sede_id:sid,nombre:text(a.nombre),sede:s,perfil:a});
  }
 }
 return result.sort((a,b)=>a.nombre.localeCompare(b.nombre,'es'));
}
const labels={direccion:'Dirección',telefono:'Teléfono',whatsapp:'WhatsApp',mail:'Correo',email:'Correo',web:'Sitio web',link:'Sitio web',maps:'Mapa',instagram:'Instagram',facebook:'Facebook',youtube:'YouTube',tiktok:'TikTok',linkedin:'LinkedIn',x:'X',lat:'Latitud',lng:'Longitud',descripcion:'Descripción original',actividad:'Actividad',horarios:'Horarios'};
function details(place){
 const a=place.perfil||{},s=place.sede||{},common=a.redes_web_comunes?.habilitado===true?a.redes_web_comunes:{};
 const values={...a,...s,...Object.fromEntries(Object.keys(common).filter(k=>/^(instagram|facebook|youtube|tiktok|linkedin|x|web)\d*$/.test(k)).map(k=>[k,common[k]]))};
 const dl=node('dl');for(const [k,v] of Object.entries(values)){const base=k.replace(/\d+$/,'');if(!labels[base]||!['string','number'].includes(typeof v)||!text(v))continue;dl.append(node('dt',labels[base]+k.slice(base.length)),node('dd',text(v)));}
 const media=node('div');const images=[...new Set([a.logo,...Object.entries(values).filter(([k])=>/^img\d+$/.test(k)).map(([,v])=>v)].map(v=>root.GLD_MEDIA?.imageUrl(v)).filter(v=>safeUrl(v)))];for(const url of images){const img=node('img',null,{src:url,alt:'Imagen del anuncio',loading:'lazy'});img.style.cssText='width:120px;max-width:100%;height:auto;margin:4px;border-radius:8px';media.append(img);}if(images.length)dl.append(node('dt','Imágenes del anuncio'),node('dd'));if(images.length)dl.lastChild.append(media);return dl;
}
function mount(host,{cities=[],rules={},readBook,context='Gran Hermano'}={}){
 host.replaceChildren();const card=node('section',null,{class:'card gld-descubrir-editor'});host.append(card);
 const title=node('h2','Descubrí la ciudad');const note=node('p','Interfaz en preparación. El contenido no se guarda ni publica hasta integrar el Worker.',{class:'muted',role:'status'});
 const city=node('select'),place=node('select'),data=node('div'),desc=node('textarea',null,{rows:'8',placeholder:'Historia, características y datos de interés del lugar'}),status=node('p','',{role:'status'});
 const source=node('details');source.append(node('summary','Información recuperada del anuncio'),data);source.open=true;
 const draft=new Map();let rows=[],active=null,seq=0;
 const galleries={};
 function gallery(key,label,validate,kind){
  const max=limit(rules,key),section=node('section',null,{class:'card'}),items=node('div'),input=node('input',null,{type:'url',placeholder:kind==='image'?'https://drive.google.com/file/d/…':'https://www.youtube.com/watch?v=…'});
  section.append(node('h3',label),node('p','Máximo por ficha: '+max,{class:'muted'}),items,field('Enlace',input));
  const add=action('Agregar enlace',()=>{if(!active)return;const v=validate(input.value);if(!v){status.textContent='El enlace no es válido.';return;}const arr=active[key];if(arr.includes(v)||arr.length>=max)return;arr.push(v);input.value='';render();});
  section.append(add);
  function render(){items.replaceChildren();const arr=active?.[key]||[];arr.forEach((v,i)=>{const item=node('div',null,{class:'item'});if(kind==='image'){const img=node('img',null,{src:v,alt:'Imagen '+(i+1),loading:'lazy'});img.style.maxWidth='180px';item.append(img);}else{item.append(node('a','Ver video '+(i+1),{href:v,target:'_blank',rel:'noopener noreferrer'}));}
   const up=action('Subir',()=>{[arr[i-1],arr[i]]=[arr[i],arr[i-1]];render();});up.disabled=i===0;const down=action('Bajar',()=>{[arr[i+1],arr[i]]=[arr[i],arr[i+1]];render();});down.disabled=i===arr.length-1;item.append(up,down,action('Eliminar',()=>{arr.splice(i,1);render();}));items.append(item);});
   input.disabled=add.disabled=!active||arr.length>=max;
  }
  galleries[key]=render;return section;
 }
 const image=gallery('imagenes_max','Galería de imágenes · Google Drive',driveUrl,'image'),video=gallery('videos_max','Galería de videos · YouTube',youtubeUrl,'video');
 const editor=node('div');editor.append(source,field('Descripción ampliada',desc),image,video);
 const save=node('button','Guardar ficha',{type:'button',disabled:''});editor.append(save);editor.hidden=true;
 opts(city,cities,'Seleccioná una ciudad',id,c=>root.GLD_CIUDAD_ETIQUETA?.label(c)||text(c.ciudad_visible||c.ciudad||c.nombre||id(c)));
 opts(place,[],'Seleccioná un lugar',()=>'',()=> '');place.disabled=true;
 city.addEventListener('change',async()=>{const turn=++seq;editor.hidden=true;active=null;rows=[];opts(place,[],'Seleccioná un lugar',()=>'',()=> '');place.disabled=true;if(!city.value){status.textContent='';return;}status.textContent='Cargando lugares…';try{const selected=city.value,book=await readBook(selected);if(turn!==seq)return;rows=cityPlaces(book,selected);opts(place,rows,'Seleccioná un lugar',r=>r.anunciante_id+'|'+r.sede_id,r=>r.nombre+(r.sede.direccion?' · '+r.sede.direccion:''));place.disabled=!rows.length;status.textContent=rows.length?'':'No se encontraron lugares con clasificación de interés en la edición disponible.';}catch(e){if(turn===seq)status.textContent=e.message;}});
 place.addEventListener('change',()=>{const p=rows.find(r=>r.anunciante_id+'|'+r.sede_id===place.value);editor.hidden=!p;if(!p){active=null;return;}const k=city.value+'|'+place.value;if(!draft.has(k))draft.set(k,{descripcion:'',imagenes_max:[],videos_max:[]});active=draft.get(k);desc.value=active.descripcion;data.replaceChildren(details(p));Object.values(galleries).forEach(fn=>fn());});
 desc.addEventListener('input',()=>{if(active)active.descripcion=desc.value;});
 card.append(title,note,node('p',context+' · contenido editorial independiente de la titularidad.',{class:'muted'}),field('Ciudad',city),field('Lugar de interés',place),status,editor);
 return {destroy(){seq++;host.replaceChildren();}};
}
root.GLD_DESCUBRIR={KEY,mount,cityPlaces,driveUrl,youtubeUrl,limit};
})(globalThis);
