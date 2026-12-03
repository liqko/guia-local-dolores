/* Gestor de avisos de Guía Local. Estado exclusivamente local. */
(function(){
'use strict';
if(window.GLD_POPUPS)return;
const WEEK=7*86400000, KEY='gld_app_popup_last_v1';
const read=k=>{try{return localStorage.getItem(k)}catch(_){return null}};
const write=(k,v)=>{try{localStorage.setItem(k,String(v))}catch(_){}};
const installed=()=>window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const queue=[];let active=null,dialog=null,installPrompt=null,ready=false,offered=false,scheduled=false, entryReady=false, lastInteraction=0, retry=null;
function enqueue(item){if(active?.id===item.id||queue.some(x=>x.id===item.id))return;queue.push(item);queue.sort((a,b)=>a.priority-b.priority);next();}
function searchFocused(){try{const outer=document.activeElement;const el=outer?.tagName==='IFRAME'?outer.contentDocument?.activeElement:outer;return !!el?.matches('input:not([type=button]):not([type=submit]):not([type=checkbox]):not([type=radio]),textarea,select,[contenteditable=true]')}catch(_){return false}}
function next(){
 if(!ready||active||!queue.length)return;
 if(!queue[0].manual&&(Date.now()-lastInteraction<15000||document.hidden||searchFocused())){if(!retry)retry=setTimeout(()=>{retry=null;next()},15000);return;}
 if(document.body.classList.contains('gld-bloqueado-total')||document.querySelector('#gldSubscriberOverlay.activo,#gldCityPrefOverlay.activo')){setTimeout(next,500);return;}
 while(queue.length){const item=queue.shift();if(!item.eligible||item.eligible()){active=item;break}}
 if(!active)return;
 const item=active;
 dialog=document.createElement('section');dialog.setAttribute('role','region');dialog.setAttribute('aria-label',item.title);
 dialog.style.cssText='position:fixed;z-index:90000;right:16px;bottom:max(16px,env(safe-area-inset-bottom));width:calc(100% - 32px);max-width:420px;max-height:calc(100dvh - 32px);overflow:auto;box-sizing:border-box;border:1px solid var(--gld-theme-border,#ddd);border-top:4px solid #006699;border-radius:16px;padding:20px;background:var(--gld-theme-surface,#fff);color:var(--gld-theme-text,#203844);font:16px/1.5 system-ui;box-shadow:0 8px 32px #0003;';
 const brand=document.createElement('p');brand.textContent='Guía Local';brand.style.cssText='font-weight:700;font-size:14px;margin:0 0 8px;color:var(--gld-theme-text,#203844);';dialog.append(brand);
 const title=document.createElement('h2');title.textContent=item.title;title.style.cssText='margin:0 0 12px;font-size:1.35rem';dialog.append(title);
 const p=document.createElement('p');p.textContent=item.text;p.style.margin='0 0 12px';dialog.append(p);
 if(item.detail){const detail=document.createElement('p');detail.textContent=item.detail;detail.style.cssText='font-size:14px;font-weight:600;margin:0 0 12px;text-align:center';dialog.append(detail)}
 function clarification(){const note=document.createElement('div');note.id='gld-popup-consent-detail';note.style.cssText='flex-basis:100%;font-size:13px;text-align:center;line-height:1.45';note.append(document.createTextNode('Permitir estadísticas de uso · '));const a=document.createElement('a');a.href=item.link;a.textContent='Política de privacidad';a.target='_blank';a.rel='noopener';a.style.color='inherit';note.append(a);return note;}
 const actions=document.createElement('div');actions.style.cssText='display:flex;flex-wrap:wrap;gap:10px;margin-top:20px;';
 function finish(action){const current=dialog;if(!current)return;dialog=null;active=null;current.remove();try{action?.()}finally{if(queue.length)setTimeout(next,15000)}}
 const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','Cerrar aviso');close.style.cssText='position:absolute;right:8px;top:8px;width:40px;height:40px;border:0;background:transparent;color:inherit;font:26px system-ui;cursor:pointer';close.onclick=()=>finish(item.dismiss);dialog.append(close);title.style.paddingRight='28px';
 for(const action of item.actions){const b=document.createElement('button');b.type='button';b.textContent=action.label;b.style.cssText='flex:1;min-height:44px;padding:10px;border:1px solid #006699;border-radius:8px;background:var(--gld-theme-surface,#fff);color:var(--gld-theme-text,#203844);font:inherit;cursor:pointer;';if(action.primary)b.style.cssText+='background:#006699;color:#fff;font-weight:700;flex-basis:100%;';if(action.full)b.style.cssText+='flex-basis:100%;';if(action.secondary)b.style.cssText+='flex-basis:100%;border-color:transparent;font-size:14px;';if(action.described)b.setAttribute('aria-describedby','gld-popup-consent-detail');b.onclick=()=>finish(action.run);actions.append(b);if(action.described&&item.link)actions.append(clarification())}
 dialog.append(actions);dialog.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();finish(item.dismiss)}});document.body.append(dialog);item.shown?.();
}
function consent(force=false){enqueue({id:'analytics',priority:0,manual:force,title:'¡Ayudanos a mejorar Guía Local!',text:'Para que cada día sea más fácil y útil para vos.',detail:'Tu privacidad está protegida.',link:'/plataforma/privacidad.html',eligible:()=>force||!window.GLD_ANALYTICS?.preference(),actions:[{label:'Sí, acepto',primary:true,described:true,run:()=>window.GLD_ANALYTICS?.choose('yes')},{label:'No, gracias',full:true,run:()=>window.GLD_ANALYTICS?.choose('no')}],dismiss:()=>window.GLD_ANALYTICS?.choose('no')});}
function canOfferInstall(){return !!installPrompt&&!installed()&&read('gld_app_installed_v1')!=='1'&&read('gld_app_popup_never_v1')!=='1'&&Date.now()-Number(read(KEY)||0)>=WEEK;}
function offerInstall(){
 if(!entryReady||offered||!canOfferInstall())return;
 offered=true;
 enqueue({id:'install',priority:10,title:'¡Tu ciudad, a un toque!',text:'Instalala y entrá desde el ícono, sin buscarla cada vez.',eligible:canOfferInstall,shown:()=>write(KEY,Date.now()),actions:[
 {label:'Instalar ahora',primary:true,run:async()=>{const event=installPrompt;installPrompt=null;if(!event||installed())return;try{await event.prompt();const choice=await event.userChoice;if(choice?.outcome==='accepted')write('gld_app_installed_v1','1')}catch(_){/* No navigation: retain search and filters. */}}},
 {label:'Ahora no'},
 {label:'Ya la tengo / No volver a mostrar',secondary:true,run:()=>write('gld_app_popup_never_v1','1')}
 ]});
}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;offerInstall();});
window.addEventListener('appinstalled',()=>{installPrompt=null;write('gld_app_installed_v1','1');if(active?.id==='install')dialog?.querySelector('[aria-label="Cerrar aviso"]')?.click();});
function begin(){if(scheduled)return;scheduled=true;setTimeout(()=>{ready=true;entryReady=true;consent();offerInstall();next()},10000);}
window.GLD_POPUPS={enqueue,consent,begin};
function init(){if(!document.body||!window.GLD_ANALYTICS)return;
 function interaction(){lastInteraction=Date.now()}
 for(const type of ['input','keydown','pointerdown'])document.addEventListener(type,interaction,true);
 const frame=document.getElementById('moduloCentralFrame'), observed=new WeakSet();
 function watchFrame(){try{const doc=frame?.contentDocument;if(!doc||observed.has(doc))return;observed.add(doc);for(const type of ['input','keydown','pointerdown'])doc.addEventListener(type,interaction,true)}catch(_){}}
 frame?.addEventListener('load',watchFrame);watchFrame();
const button=document.createElement('button');button.type='button';button.textContent='Preferencias de estadísticas';button.style.cssText='display:block;margin:12px auto;padding:8px 12px;border:1px solid var(--gld-theme-border,#ccc);border-radius:8px;background:var(--gld-theme-surface,#fff);color:var(--gld-theme-text,#203844);font:14px system-ui;';button.onclick=()=>{ready=true;consent(true)};document.body.append(button);}
document.addEventListener('DOMContentLoaded',init,{once:true});
if(document.readyState==='complete')init();
})();
