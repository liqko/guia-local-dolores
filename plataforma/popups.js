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
 if(queue[0].id==='install'&&(Date.now()-lastInteraction<15000||document.hidden||searchFocused())){if(!retry)retry=setTimeout(()=>{retry=null;next()},15000);return;}
 if(document.body.classList.contains('gld-bloqueado-total')||document.querySelector('#gldSubscriberOverlay.activo,#gldCityPrefOverlay.activo')){setTimeout(next,500);return;}
 while(queue.length){const item=queue.shift();if(!item.eligible||item.eligible()){active=item;break}}
 if(!active)return;
 const item=active;
 const previousFocus=document.activeElement;
 dialog=document.createElement('dialog');dialog.setAttribute('aria-label',item.title);
 dialog.style.cssText='width:calc(100% - 32px);max-width:440px;box-sizing:border-box;border:1px solid var(--gld-theme-border,#ddd);border-radius:16px;padding:24px;background:var(--gld-theme-surface,#fff);color:var(--gld-theme-text,#203844);font:16px/1.5 system-ui;box-shadow:0 12px 48px #0005;';
 const title=document.createElement('h2');title.textContent=item.title;title.style.cssText='margin:0 0 12px;font-size:1.35rem';dialog.append(title);
 const p=document.createElement('p');p.textContent=item.text;dialog.append(p);
 if(item.link){const a=document.createElement('a');a.href=item.link;a.textContent='Política de privacidad';a.target='_blank';a.rel='noopener';dialog.append(a)}
 const actions=document.createElement('div');actions.style.cssText='display:flex;flex-wrap:wrap;gap:10px;margin-top:20px;';
 function finish(action){const current=dialog;if(!current)return;dialog=null;active=null;current.close();current.remove();try{previousFocus?.focus({preventScroll:true});action?.()}finally{next()}}
 const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','Cerrar aviso');close.style.cssText='position:absolute;right:8px;top:8px;width:40px;height:40px;border:0;background:transparent;color:inherit;font:26px system-ui;cursor:pointer';close.onclick=()=>finish(item.dismiss);dialog.append(close);title.style.paddingRight='28px';
 for(const action of item.actions){const b=document.createElement('button');b.type='button';b.textContent=action.label;b.style.cssText='flex:1;min-height:44px;padding:10px;border:1px solid #006699;border-radius:8px;background:var(--gld-theme-surface,#fff);color:var(--gld-theme-text,#203844);font:inherit;cursor:pointer;';b.onclick=()=>finish(action.run);actions.append(b)}
 dialog.append(actions);dialog.addEventListener('cancel',e=>{e.preventDefault();finish(item.dismiss)});document.body.append(dialog);dialog.showModal();item.shown?.();
}
function consent(force=false){enqueue({id:'analytics',priority:0,title:'Estadísticas de uso',text:'¿Permitís que Guía Local mida el uso de la plataforma con Google Analytics? Podés aceptar o rechazar y cambiar tu decisión cuando quieras.',link:'/plataforma/privacidad.html',eligible:()=>force||!window.GLD_ANALYTICS?.preference(),actions:[{label:'Aceptar',run:()=>window.GLD_ANALYTICS?.choose('yes')},{label:'Rechazar',run:()=>window.GLD_ANALYTICS?.choose('no')}],dismiss:()=>window.GLD_ANALYTICS?.choose('no')});}
function canOfferInstall(){return !!installPrompt&&!installed()&&read('gld_app_installed_v1')!=='1'&&read('gld_app_popup_never_v1')!=='1'&&Date.now()-Number(read(KEY)||0)>=WEEK;}
function offerInstall(){
 if(!entryReady||offered||!canOfferInstall())return;
 offered=true;
 enqueue({id:'install',priority:10,title:'Instalá Guía Local',text:'Accedé directamente desde la pantalla de inicio de tu dispositivo.',eligible:canOfferInstall,shown:()=>write(KEY,Date.now()),actions:[
 {label:'Instalar aplicación',run:async()=>{const event=installPrompt;installPrompt=null;if(!event||installed())return;try{await event.prompt();const choice=await event.userChoice;if(choice?.outcome==='accepted')write('gld_app_installed_v1','1')}catch(_){/* No navigation: retain search and filters. */}}},
 {label:'Ahora no'},
 {label:'Ya la tengo / No volver a mostrar',run:()=>write('gld_app_popup_never_v1','1')}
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
