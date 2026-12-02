/* GA4 public analytics. Visible consent release. No requests to Guía Local backend. */
(function(){
'use strict';
if(window.GLD_ANALYTICS)return;
const ID='G-CNR1Y6VW06', KEY='gld_analytics_consent_v1';
const modules={'carcasa':'carcasa','anunciantes':'guia','promos':'promociones','eventos':'eventos','actividades':'actividades','empleo':'empleo','farma_turnos':'farmacias'};
const route=location.pathname.replace(/\/$/,'').split('/').pop().replace(/\.html$/,'');
const page=route==='descubrir'?'carcasa':route;
const module=modules[page];if(!module||['admin','panel'].includes(new URLSearchParams(location.search).get('modo')))return;
let started=false,observer,mutation;const seen=new Set(),timers=new Map(),observed=new WeakSet(),intersecting=new WeakSet();
const allowed=new Set(['module_view','advertiser_impression','advertiser_open','advertiser_contact','advertiser_share','advertiser_favorite','category_select','ad_impression','ad_click','content_impression','content_click','city_view','search_use']);
const safe=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(v)?v:'';
const preference=()=>{try{return localStorage.getItem(KEY)}catch(_){return null}};
function city(){try{return safe(new URLSearchParams(location.search).get('ciudad_id')||JSON.parse(localStorage.getItem('gld_ciudad_contexto')||'{}')?.ciudad_id)}catch(_){return ''}}
let lastCity='';
function emit(name,params={}){
 if(!started||preference()!=='yes'||!allowed.has(name))return;
 if(name==='city_view'){const current=city();if(!current||current===lastCity)return;lastCity=current;}
 const out={module_name:params.module_name==='farmacias'?'farmacias':module,city_id:city(),page_location:location.origin+'/plataforma/'+page+'.html',page_referrer:'',page_title:'Guía Local - '+module};
 for(const k of ['advertiser_id','branch_id','category_id','channel','ad_id','content_id']){const v=safe(params[k]);if(v)out[k]=v;}
 window.gtag('event',name,out);
}
function info(el){return {advertiser_id:el.dataset.gldAdvertiser||'',branch_id:el.dataset.gldBranch||'',ad_id:el.dataset.gldAd||'',content_id:el.dataset.gldContent||'',module_name:el.dataset.gldModule||''}}
const selector='[data-gld-advertiser],[data-gld-ad],[data-gld-content]';
function scan(){document.querySelectorAll(selector).forEach(el=>{if(!observed.has(el)){observed.add(el);observer?.observe(el)}})}
function visible(el){return intersecting.has(el)&&document.visibilityState==='visible'&&el.isConnected&&el.getClientRects().length>0}
function start(){
 if(started||preference()!=='yes')return;started=true;
 window.dataLayer=window.dataLayer||[];window.gtag=window.gtag||function(){window.dataLayer.push(arguments)};
 window.gtag('js',new Date());
 window.gtag('config',ID,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,page_location:location.origin+'/plataforma/'+page+'.html',page_referrer:'',page_title:'Guía Local - '+module});
 const tag=document.createElement('script');tag.async=true;tag.src='https://www.googletagmanager.com/gtag/js?id='+ID;document.head.append(tag);
 if(module!=='carcasa')emit('module_view');else if(city())emit('city_view');
 const direct=new URLSearchParams(location.search);if(module==='guia'&&safe(direct.get('anunciante_id')))emit('advertiser_open',{advertiser_id:direct.get('anunciante_id'),branch_id:direct.get('sede_id')||''});
 if('IntersectionObserver' in window){
 observer=new IntersectionObserver(entries=>{for(const entry of entries){const el=entry.target;if(!entry.isIntersecting){intersecting.delete(el);clearTimeout(timers.get(el));timers.delete(el);continue}intersecting.add(el);if(timers.has(el))continue;
 const p=info(el),key=[p.advertiser_id,p.branch_id,p.ad_id,p.content_id].join('|');if(![p.advertiser_id,p.ad_id,p.content_id].some(safe)||seen.has(key))continue;
 timers.set(el,setTimeout(()=>{timers.delete(el);if(!visible(el)||seen.has(key)||preference()!=='yes')return;seen.add(key);emit(p.ad_id?'ad_impression':p.content_id?'content_impression':'advertiser_impression',p)},1000));}}, {threshold:0,rootMargin:'0px'});
 mutation=new MutationObserver(scan);mutation.observe(document.body,{childList:true,subtree:true});scan();
 }
 document.addEventListener('click',e=>{
 const target=e.target.closest?.('a,button');if(!target)return;
 const card=target.closest(selector),p=card?info(card):{};let u;try{u=new URL(target.href)}catch(_){}
 if(p.ad_id&&target.matches('a'))emit('ad_click',p);
 else if(p.content_id){emit('content_click',p);}
 else if(p.advertiser_id){
 let channel='';
 if(target.matches('.gld-ruta-open'))channel='directions';
 else if(u?.protocol==='tel:')channel='phone';
 else if(u?.protocol==='mailto:')channel='email';
 else if(u&&/^(wa\.me|api\.whatsapp\.com)$/.test(u.hostname))channel='whatsapp';
 else if(u&&/^(www\.)?(instagram\.com|facebook\.com|tiktok\.com|youtube\.com)$/.test(u.hostname))channel='social';
 else if(u&&u.origin!==location.origin&&/^https?:$/.test(u.protocol))channel='website';
 if(channel)emit('advertiser_contact',{...p,channel});
 else if(target.matches('.gld-share-anunciante-btn'))emit('advertiser_share',p);
 else if(target.matches('.gld-fav-anunciante-btn'))emit('advertiser_favorite',p);
 }
 },true);
 document.addEventListener('change',e=>{if(e.target.matches?.('#selectSegmentoCategoria,#selectClasificacion'))emit('category_select',{category_id:String(e.target.value).replace(/^(SEG|CAT):/,'')})});
 let searchTimer;document.addEventListener('input',e=>{if(!e.target.matches?.('#buscadorGlobal,#f-q'))return;clearTimeout(searchTimer);if(e.target.value.trim())searchTimer=setTimeout(()=>emit('search_use'),650);});
}
function choose(value){try{localStorage.setItem(KEY,value)}catch(_){return}if(value==='yes'){window['ga-disable-'+ID]=false;start()}else{window['ga-disable-'+ID]=true;for(const t of timers.values())clearTimeout(t);timers.clear();}}
function controls(){if(window.GLD_POPUPS)return;let sameParent=false;try{sameParent=window.parent!==window&&window.parent.location.origin===location.origin&&/\/(?:carcasa(?:\.html)?|descubrir)\/?$/.test(window.parent.location.pathname)}catch(_){}if(sameParent)return;
 const box=document.createElement('div');box.setAttribute('role','region');box.setAttribute('aria-label','Preferencias de estadísticas');box.style.cssText='position:fixed;bottom:max(12px,env(safe-area-inset-bottom));left:12px;right:12px;max-width:520px;margin:auto;z-index:2147483647;padding:12px;background:#fff;color:#222;border:1px solid #bbb;border-radius:10px;box-shadow:0 4px 20px #0003;font:14px system-ui;display:flex;flex-wrap:wrap;align-items:center;gap:8px;';const msg=document.createElement('span');msg.textContent='¿Permitís estadísticas de uso con Google Analytics? ';box.append(msg);
 for(const [label,value] of [['Aceptar','yes'],['Rechazar','no']]){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>{choose(value);box.style.display='none';};box.append(b)}
 const link=document.createElement('a');link.href='/plataforma/privacidad.html';link.textContent=' Privacidad';box.append(link);document.body.append(box);
 if(preference())box.style.display='none';
 const settings=document.createElement('button');settings.type='button';settings.textContent='Preferencias de estadísticas';settings.style.cssText='position:fixed;bottom:0;left:0;z-index:2000;font:12px system-ui;background:#fff;color:#222;border:1px solid #bbb;padding:4px 8px;';settings.onclick=()=>{box.style.display='flex';};document.body.append(settings);
}
window.GLD_ANALYTICS={emit,preference,choose,refreshCity:()=>emit('city_view')};
window.addEventListener('storage',e=>{if(e.key===KEY){if(e.newValue==='yes'){window['ga-disable-'+ID]=false;start()}else window['ga-disable-'+ID]=true}});
 function ready(){controls();start()}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});else ready();
})();
