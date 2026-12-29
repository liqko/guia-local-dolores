(function(){
 'use strict';
 const seed=Math.random().toString(36),normal=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const hash=v=>{let n=2166136261;for(const c of seed+v)n=Math.imul(n^c.charCodeAt(0),16777619);return n>>>0;};
 const id=b=>String(b.publicidad_id||b.id||b.titulo||JSON.stringify(b));
 const level=b=>[4,5,6].includes(Number(b.nivel))?Number(b.nivel):4;
 const types={COMERCIAL:'Publicidad comercial',INTERES_PUBLICO:'Campaña de interés público',INSTITUCIONAL_GUIA_LOCAL:'Institucional Guía Local'};
 function kind(row){
  const explicit=row.tipo_publicidad;
  if(explicit!=null&&explicit!=='')return Object.hasOwn(types,explicit)?explicit:'';
  return [1,2].includes(Number(row.nivel))&&row.posiciones===0?'INTERES_PUBLICO':'COMERCIAL';
 }
 function communitySequence(pool,slots,offset){
  const campaigns=pool.filter(b=>kind(b)==='INTERES_PUBLICO').sort((a,b)=>hash(id(a))-hash(id(b)));
  const institutional=pool.filter(b=>kind(b)==='INSTITUCIONAL_GUIA_LOCAL').sort((a,b)=>hash(id(a))-hash(id(b)));
  const groups=[campaigns,institutional].filter(g=>g.length);
  if(!groups.length)return [];
  return Array.from({length:slots},(_,i)=>{
   const n=offset+i,group=groups[n%groups.length],turn=Math.floor(n/groups.length);
   return creative(group[turn%group.length],Math.floor(turn/group.length));
  });
 }
 const linked=(b,c)=>!!b.contenido_id&&b.cta_tipo===c.linkedType&&c.contentIds?.has(String(b.contenido_id));
 function rank(context){
  const stem=v=>normal(v).split(/[^a-z0-9+]+/).filter(Boolean).map(t=>t.length>3?t.replace(/s$/,''):t);
  const query=stem(context.query),categories=new Set((context.categories||[]).map(normal)),advertisers=new Set((context.advertisers||[]).map(String));
  return b=>{
   if(linked(b,context))return -1;
   if(!context.constrained)return 0;
   const data=[b.titulo,...(Array.isArray(b.tags)?b.tags:String(b.tags||'').split(/[,;\n]+/)),b.busqueda147?.texto||''];
   const words=new Set(stem(data.join(' ')));
   if(query.length&&query.every(t=>words.has(t))||advertisers.has(String(b.anunciante_id)))return 0;
   const cats=[...(b.categoria_ids||[]),...(b.busqueda147?.categoria_ids||[]),...(b.segmentacion||[]).flatMap(s=>[s.categoria_id,s.categoria_nombre].filter(Boolean))].map(normal);
   return cats.some(c=>categories.has(c)&&!['general','*'].includes(c))?1:2;
  };
 }
 function sequence(rows,slots,context={}){
  slots=Math.max(0,Math.floor(Number(slots)||0));if(!slots)return [];
  const relevance=rank(context);
  const pool=[...new Map((rows||[]).map(b=>[id(b),b])).values()];
  if(!pool.length)return [];
  const ordinary=pool.filter(b=>kind(b)==='COMERCIAL');
  const offset=context.offset??(Math.max(1,Number(context.page)||1)-1)*(Number(context.slotsPerPage)||slots);
  if(!ordinary.length)return communitySequence(pool,slots,offset);
  const tiers=new Map();
  for(const row of ordinary){
   const score=relevance(row);
   if(!tiers.has(score))tiers.set(score,[]);
   tiers.get(score).push(row);
  }
  const cycle=[];
  let size=0;
  for(const score of [-1,0,1,2]){
   if(!tiers.has(score))continue;
   if(size&&!Number.isFinite(context.totalSlots))break;
   const tier=tiers.get(score);
   const groups=wheel147(score===2&&size?tier.filter(b=>level(b)===6):tier);
   const count=groups.reduce((n,g)=>n+g.length,0);
   if(score===2&&size&&size+count>context.totalSlots)break;
   cycle.push(...groups);
   size+=count;
  }
  if(!size)return [];
  let result=Array.from({length:slots},(_,i)=>{
   const position=offset+i,turn=Math.floor(position/size);
   let index=position%size;
   for(const group of cycle){
    if(index>=group.length){index-=group.length;continue;}
    const pieces=group[(index+turn)%group.length].map(row=>creative(row,turn));
    return pieces.length>1?{...pieces[0],shared:pieces}:pieces[0];
   }
  });
  const extra=communitySequence(pool,Math.floor((offset+result.length)/2)-Math.floor(offset/2),Math.floor(offset/2));
  let next=0;
  result=result.map((row,i)=>(offset+i+1)%2===0&&extra[next]?{...row,community:extra[next++]}:row);
  return result;
 }
 function creative(row,turn){
  const media=Array.isArray(row.media_items)?row.media_items:row.media;
  if(!Array.isArray(media)||!media.length)return row;
  const rotate=level(row)===6&&row.rotacion_creatividades===true;
  if(row.formato==='IMAGEN'||row.formato==='SHORT'){
   const choices=[...new Map(media.map(m=>[m.url,m])).values()];
   return {...row,media_items:[choices[rotate||row.formato==='SHORT'?turn%choices.length:0]]};
  }
  if(row.formato==='CARRUSEL'){
   const groups=[...new Set(media.map(m=>m.conjunto||1))];
   return {...row,media_items:media.filter(m=>(m.conjunto||1)===groups[rotate?turn%groups.length:0])};
  }
  return row;
 }
 // Cada pieza ocupa un único lugar por vuelta. Las imágenes de un mismo
 // anunciante necesitan espacios distintos dentro del nivel.
 function wheel147(pool){
  const groups=[];
  for(const priority of [6,5,4]){
   const images=new Map(),slots=[];
   for(const row of pool.filter(b=>level(b)===priority).sort((a,b)=>hash(id(a))-hash(id(b)))){
    if(row.formato!=='IMAGEN'){slots.push([row]);continue;}
    const key=String(row.anunciante_id||id(row));
    if(!images.has(key))images.set(key,[]);
    images.get(key).push(row);
   }
   const sets=[...images.values()];
   const count=Math.max(Math.ceil(sets.reduce((n,g)=>n+g.length,0)/3),...sets.map(g=>g.length));
   const shared=Array.from({length:count},()=>[]);
   let next=0;
   for(const rows of sets)for(const row of rows)shared[next++%count].push(row);
   slots.push(...shared);
   if(slots.length)groups.push(slots.sort((a,b)=>hash(id(a[0]))-hash(id(b[0]))));
  }
  return groups;
 }
 function pageSlots(start,size,cada){
  const offset=Math.floor(start/cada),end=Math.floor((start+size)/cada);
  return {offset,slots:Math.max(0,end-offset),index:n=>{const i=(start+n)/cada;return Number.isInteger(i)?i-offset-1:-1;}};
 }
function pubInternalDestination106(raw){
 const value=String(raw||'').trim();
 if(!value||/[\\\s]/.test(value))return '';
 try{
  const url=new URL(/^(?:www\.)?guialocal\.ar\//i.test(value)?'https://'+value:value);
  if(url.protocol!=='https:'||!['guialocal.ar','www.guialocal.ar'].includes(url.hostname)||url.port||url.username||url.password||url.pathname==='/')return '';
  url.hostname='www.guialocal.ar';return url.href;
 }catch{return '';}
}
 function safeUrl(raw){if(!String(raw||'').trim())return '';try{const u=new URL(raw,location.href);return ['https:','http:'].includes(u.protocol)?u.href:'';}catch{return '';}}
 function youtube(raw){try{const u=new URL(raw);if(!['youtube.com','www.youtube.com','m.youtube.com','youtu.be'].includes(u.hostname))return '';const v=u.hostname==='youtu.be'?u.pathname.slice(1):u.searchParams.get('v')||u.pathname.match(/\/(?:shorts|embed)\/([^/?]+)/)?.[1];return /^[\w-]{11}$/.test(v||'')?'https://www.youtube.com/embed/'+v+'?autoplay=0&mute=0&controls=1&fs=0&rel=0&playsinline=1':'';}catch{return '';}}
 function render(b,index){
  if(b.community){
   const {community,...paid}=b;
   return render(paid,index)+render(community,index);
  }
  if(b.shared)return '<section aria-label="Publicidad compartida" style="display:flex;overflow-x:auto;scroll-snap-type:x mandatory">'+b.shared.map(x=>'<div style="flex:0 0 min(100%,360px);scroll-snap-align:start">'+render(x,index)+'</div>').join('')+'</section>';

  if(b.bloqueado18)return window.GLD_ADULT?.card()||'';
  const type=kind(b),heading=types[type];if(!heading)return '';
  const media=Array.isArray(b.media_items)?b.media_items:Array.isArray(b.media)?b.media:[],format=String(b.formato||'').toUpperCase();
  const fallback=b.img||typeof b.media==='string'&&b.media||'',first=media[0]?.url||fallback;
  let content='';
  if(/\.(mp4|webm|ogg)(?:$|[?#])/i.test(first)&&safeUrl(first)){
   content='<div class="banner-media" style="width:min(100%,360px);max-width:100%;aspect-ratio:9/16;margin:auto"><video data-gld-publicidad-native src="'+esc(safeUrl(first))+'" controls playsinline preload="metadata" style="display:block;width:100%;height:100%;object-fit:contain"></video></div>';
  }else if(format==='SHORT'||youtube(first)){
   const src=youtube(first);if(!src)return '';
   content='<div class="banner-media" style="width:min(100%,360px);max-width:100%;aspect-ratio:9/16;margin:auto;overflow:hidden"><iframe data-gld-publicidad-video src="'+esc(src)+'" title="Video de la publicidad" loading="lazy" sandbox="allow-scripts allow-same-origin allow-presentation" allow="encrypted-media; picture-in-picture" style="display:block;width:100%;height:100%;border:0"></iframe></div>';
  }else{
   const images=(media.length?media:[{url:first}]).map(m=>safeUrl(m.url)).filter(Boolean);
   if(!images.length)return '';
   const imageHtml=url=>'<img src="'+(window.GLD_MEDIA?.imageAttr?window.GLD_MEDIA.imageAttr(url):esc(url))+'" alt="Publicidad" loading="lazy" '+(own?'draggable="false" ':'')+'style="flex:0 0 100%;'+(own?'min-width:0;':'')+'width:100%;height:auto;object-fit:contain;scroll-snap-align:start">';
   const own=format==='CARRUSEL'&&images.length>1;
   content='<div class="banner-media"'+(own?' data-gld-own-track tabindex="0" role="group" aria-label="Imágenes del carrusel propio"':'')+' style="width:min(100%,360px);max-width:100%;aspect-ratio:auto;height:auto;display:flex;'+(own?'justify-content:flex-start;align-items:center;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch;':'')+'overflow-x:auto;scroll-snap-type:x mandatory">'+images.map(imageHtml).join('')+'</div>';
   if(own){
    const button=(dir,label,icon)=>'<button type="button" data-gld-own-step="'+dir+'" aria-label="'+label+'" '+(dir<0?'disabled ':'')+'style="min-width:44px;min-height:44px;cursor:pointer">'+icon+'</button>';
    content='<div data-gld-own-carousel style="width:min(100%,360px);min-width:0;max-width:100%">'+content+'<div style="display:flex;align-items:center;justify-content:center;gap:12px;margin-top:6px">'+button(-1,'Imagen anterior','&#10094;')+'<span data-gld-own-position aria-live="polite" aria-atomic="true">1 / '+images.length+'</span>'+button(1,'Imagen siguiente','&#10095;')+'</div></div>';
   }
  }
  const ficha=b.cta_tipo==='FICHA_ANUNCIANTE'&&String(b.anunciante_id||'').trim();
  const linked=['EVENTO','ACTIVIDAD'].includes(b.cta_tipo)&&/^https:\/\/anunciantes-guialocal\.web\.app\/plataforma\/(?:eventos|actividades)\.html\?/.test(b.cta||'');
  const href=linked?b.cta:ficha?new URL('anunciantes.html?ciudad_id='+encodeURIComponent(b.ciudad_id||'')+'&anunciante_id='+encodeURIComponent(b.anunciante_id),location.href).href:pubInternalDestination106(b.cta||b.cta_destino||'');
  return '<aside class="banner-tarjeta" data-gld-ad="'+esc(b.publicidad_id||b.id||'')+'" data-gld-advertiser="'+esc(b.anunciante_id||'')+'" data-contenido-adulto="'+(b.contenido_adulto===true)+'" data-tipo-publicidad="'+esc(type)+'" aria-label="'+esc(heading)+'"><small>'+esc(heading)+'</small>'+content+(href?'<a class="cta-btn" href="'+esc(href)+'" target="'+(ficha?'_self':'_top')+'">'+esc(b.cta_texto||'Ver anunciante')+'</a>':'')+'</aside>';
 }
 // CONTRATO DE EXPOSICIÓN PÚBLICA NIVEL 6 (titular, 06/12/2026; documento comercial A.1).
 // No es contratación ni el formato compartido de hasta 3 anunciantes/una imagen por anunciante.
 // Agrupa publicidad Nivel 6 elegible sin aplicar ese límite comercial, incluso con pocos o cero resultados.
 // La publicidad pertinente de cualquier nivel va primero. No otorga nuevos formatos, cupos ni derechos.
 // No confundir con el carrusel resumido de fichas Nivel 6 desde la segunda página de Guía.
 function fullSequence(rows,ordinary,context){
  const total=Number(context.totalSlots);
  return total>ordinary.length?sequence(rows,total,{...context,page:1,offset:0}):ordinary;
 }
 function exceptional(rows,ordinary=[],context={}){
  if(!context.constrained&&!context.linkedType)return [];
  const unique=new Map();
  for(const b of rows||[]){
   if(kind(b)!=='COMERCIAL'||level(b)!==6||b.bloqueado18)continue;
   const advertiser=String(b.anunciante_id||id(b));
   if(!unique.has(advertiser))unique.set(advertiser,[]);
   unique.get(advertiser).push(b);
  }
  if(!unique.size)return [];
  // La suficiencia corresponde a toda la búsqueda, no a una página aislada.
  const rendered=fullSequence(rows,ordinary,context);
  const shown=new Set((rendered||[]).flatMap(x=>x.shared||[x]).filter(b=>kind(b)==='COMERCIAL'&&level(b)===6).map(b=>String(b.anunciante_id||id(b))));
  if([...unique.keys()].every(a=>shown.has(a)))return [];
  // Si falta cualquiera, el contrato exige TODOS los Nivel 6, una pieza por anunciante.
  const turn=Math.max(0,(Number(context.page)||1)-1);
  return [...unique.entries()].sort((a,b)=>hash(a[0])-hash(b[0])).map(([,pieces])=>{
   pieces.sort((a,b)=>hash(id(a))-hash(id(b)));
   return pieces[turn%pieces.length];
  });
 }
 function exceptionalHtml(rows,ordinary,context){
  const rendered=fullSequence(rows,ordinary,context);
  const pieces=exceptional(rows,rendered,context);
  const shown=new Set(rendered.flatMap(x=>x.shared||[x]).map(id));
  const missing=rows.filter(b=>linked(b,context)&&kind(b)==='COMERCIAL'&&!b.bloqueado18&&!shown.has(id(b))&&!pieces.some(p=>id(p)===id(b)));
  const strip=(items,label,index)=>{
   if(!items.length)return '';
   const content=items.map((p,i)=>'<div style="flex:0 0 min(86vw,360px);scroll-snap-align:start">'+render(creative(p,(context.page||1)-1),'excepcional-'+index+'-'+i)+'</div>').join('');
  return '<section class="gld-publicidad-excepcional" aria-label="Publicidad comercial '+label+'" style="width:100%;max-width:100%;margin:14px 0"><h3 style="font-size:1rem;margin:0 0 10px">Publicidad comercial</h3><div role="region" aria-label="Carrusel de publicidad '+label+'" tabindex="0" style="display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;padding:5px 2px 12px">'+content+'</div></section>';
   };
  if(!pieces.length&&!missing.length)return '';
  const relevance=rank(context);
  const relevant=new Set();
  for(const row of rendered){
   if(relevance(row)<(context.constrained?2:0))relevant.add(id(row));
  }
  const free=Math.max(1,Number(context.totalSlots||0)-relevant.size);
  const groups=Math.max(1,Math.min(free,Math.floor(pieces.length/2)));
  let html=strip(missing.sort((a,b)=>level(b)-level(a)),'vinculada','v');
  for(let i=0;i<groups;i++)html+=strip(pieces.slice(Math.floor(i*pieces.length/groups),Math.floor((i+1)*pieces.length/groups)),'Nivel 6',i);
  return html;
 }
 function initOwnCarousels(){
  document.querySelectorAll('[data-gld-own-carousel]').forEach(carousel=>{
   if(carousel.dataset.wired)return;
   const track=carousel.querySelector('[data-gld-own-track]'),prev=carousel.querySelector('[data-gld-own-step="-1"]'),next=carousel.querySelector('[data-gld-own-step="1"]'),position=carousel.querySelector('[data-gld-own-position]');
   if(!track||!prev||!next||!position)return;
   carousel.dataset.wired='1';
   const count=track.children.length;
   const current=()=>Math.max(0,Math.min(count-1,Math.round(track.scrollLeft/(track.clientWidth||1))));
   const sync=()=>{
    const i=current(),label=(i+1)+' / '+count;
    if(position.textContent!==label)position.textContent=label;
    prev.disabled=i===0;next.disabled=i===count-1;
   };
   const move=delta=>{
    const i=Math.max(0,Math.min(count-1,current()+delta));
    track.scrollTo({left:i*track.clientWidth,behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
   };
   prev.addEventListener('click',()=>move(-1));next.addEventListener('click',()=>move(1));
   track.addEventListener('scroll',sync,{passive:true});
   track.addEventListener('keydown',e=>{
    if(e.target!==track||!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();move(e.key==='ArrowLeft'?-1:1);
   });
   sync();
  });
 }
 function init(){
  initOwnCarousels();
  document.querySelectorAll('video[data-gld-publicidad-native]').forEach(video=>{if(video.dataset.wired)return;video.dataset.wired='1';if(typeof IntersectionObserver!=='undefined')new IntersectionObserver(entries=>{for(const entry of entries)if(!entry.isIntersecting)video.pause();},{threshold:0.01}).observe(video);});
  document.querySelectorAll('[data-gld-publicidad-video]').forEach(frame=>{
   if(frame.dataset.wired)return;frame.dataset.wired='1';const src=frame.getAttribute('src');let seen=false;
   if(typeof IntersectionObserver!=='undefined')new IntersectionObserver(entries=>{for(const entry of entries){if(entry.isIntersecting){seen=true;if(frame.getAttribute('src')==='about:blank')frame.src=src;}else if(seen)frame.src='about:blank';}},{threshold:0.01}).observe(frame);
  });
 }
 window.GLD_PUBLICIDAD={sequence,pageSlots,render,init,exceptional,exceptionalHtml};
})();
