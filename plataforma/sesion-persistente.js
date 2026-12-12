/* Signed session upgrades stay local; no Firestore operations. */
(function(){
 'use strict';
 if(window.__gldSessionV87)return;window.__gldSessionV87=true;
 const origin='https://login.liqkoargentina.workers.dev';
 const keys={subscriber:'gld_suscriptor_token_v2',admin:'gld_superadmin_token'};
 const nativeFetch=window.fetch.bind(window),aliases=new Map();
 const read=k=>{try{return localStorage.getItem(k)||'';}catch{return '';}};
 const known=new Set(Object.values(keys).map(read).filter(Boolean));
 const payload=token=>{try{return JSON.parse(atob(token.split('.')[0].replace(/-/g,'+').replace(/_/g,'/')));}catch{return null;}};
 // Local navigation hint only; server authorization remains authoritative.
 window.gldTieneSesionLocal=function(){
  return Object.values(keys).some(key=>{
   const token=read(key),p=payload(token);
   return !!(token.split('.').length===2&&p?.sid&&(p.typ==='GLD_SUBSCRIBER'||p.rol)&&
    ((p.persistent===true&&p.exp===null)||Number(p.exp)>Date.now()));
  });
 };
 // The shared signed-session client subscribes only while an authenticated panel is open.
 window.gldPermissionSignal155=function({kind,token,active,refresh,enabled}){
  const channels=new Map();let identity='',running=false,dirty=false,closed=false,opening=null,retryTimer=null,retries=0;
  const stop=()=>{identity='';opening=null;dirty=false;retries=0;if(retryTimer!==null)clearTimeout(retryTimer);retryTimer=null;const sockets=[...channels.values()];channels.clear();for(const socket of sockets)try{socket.close();}catch{}};
  // Reconnect only after an established channel is interrupted, with a bounded
  // burst of retries. There is no polling or heartbeat.
  const retry=()=>{if(retryTimer!==null||closed||!enabled()||!active()||retries>=3)return;
   const expected=identity;retryTimer=setTimeout(()=>{retryTimer=null;if(identity!==expected||!active()||closed)return;retries++;connect();},500*2**retries);
  };
  const connected=()=>['account','roles'].every(scope=>channels.get(scope)?.readyState===1&&channels.get(scope)?.protocol==='gld-permissions155');
  const signal=()=>{if(closed||!active())return;dirty=true;if(running)return;running=true;
   (async()=>{try{while(dirty&&!closed&&active()){dirty=false;await refresh();}}finally{running=false;}})().catch(()=>{});
  };
  const connect=()=>{
   if(closed||!enabled()||!active()||typeof WebSocket!=='function'){stop();return;}
   const current=token();if(!current){stop();return;}
   if(identity!==current){stop();identity=current;}
   const created=[];
   for(const scope of ['account','roles']){
    const existing=channels.get(scope);if(existing&&(existing.readyState===0||existing.readyState===1))continue;
    try{
     const socket=new WebSocket(origin.replace(/^http(s?):/,'ws$1:')+'/permissions/signal',['gld-permissions155',kind,scope,current]);
     channels.set(scope,socket);
     let openedAt=0;
     socket.addEventListener('open',()=>{if(socket.protocol!=='gld-permissions155'){socket.close(1002,'Protocolo incorrecto');return;}openedAt=Date.now();},{once:true});
     created.push(new Promise(resolve=>{
      socket.addEventListener('open',()=>resolve(socket.protocol==='gld-permissions155'),{once:true});socket.addEventListener('error',()=>resolve(false),{once:true});socket.addEventListener('close',()=>resolve(false),{once:true});
     }));
     socket.addEventListener('message',event=>{if(channels.get(scope)===socket&&event.data==='revalidate')signal();});
     socket.addEventListener('close',()=>{if(channels.get(scope)!==socket)return;channels.delete(scope);
      if(openedAt&&Date.now()-openedAt>=30000)retries=0;
      if(openedAt||retries>0)retry();
     });
    }catch{}
   }
   if(created.length){const pending=Promise.all(created);opening=pending;pending.then(opened=>{if(opening===pending&&identity===current){opening=null;if(opened.some(Boolean))signal();}});}
  };
  const visible=()=>{if(!document.hidden){retries=0;connect();}};
  window.addEventListener('focus',visible);window.addEventListener('online',visible);
  document.addEventListener('visibilitychange',visible);window.addEventListener('pagehide',stop);
  return {connect,stop,connected,dispose(){closed=true;stop();window.removeEventListener('focus',visible);window.removeEventListener('online',visible);document.removeEventListener('visibilitychange',visible);window.removeEventListener('pagehide',stop);}};
 };
 window.addEventListener('storage',e=>{if(Object.values(keys).includes(e.key)&&e.oldValue)known.add(e.oldValue);});
 window.fetch=async function(input,options){
  let url;try{url=new URL(typeof input==='string'||input instanceof URL?String(input):input.url,location.href);}catch{return nativeFetch(input,options);}
  if(url.origin!==origin)return nativeFetch(input,options);
  const headers=new Headers(options?.headers||(input instanceof Request?input.headers:undefined));
  const old=(headers.get('Authorization')||'').replace(/^Bearer\s+/i,'');
  let sent=aliases.get(old)||old;
  const p=payload(sent),requestKind=p?.typ==='GLD_SUBSCRIBER'?'subscriber':p?.rol?'admin':null;
  if(requestKind){const current=read(keys[requestKind]),live=payload(current);if(current&&live?.sid===p.sid){known.add(old);sent=current;}else if(known.has(old)){sent='';}}
  if(sent!==old){if(sent)headers.set('Authorization','Bearer '+sent);else headers.delete('Authorization');}
  const method=String(options?.method||(input instanceof Request?input.method:'GET')).toUpperCase();
  let r;
  for(let attempt=0;;attempt++){
   r=await nativeFetch(input,{...options,headers});
   if(method!=='GET'||r.status!==503||attempt>=5)break;
   const pending=await r.clone().json().catch(()=>null);
   if(pending?.code!=='COMMERCE_COPY_PREPARING')break;
   await new Promise((resolve,reject)=>{
    const signal=options?.signal||(input instanceof Request?input.signal:null);
    if(signal?.aborted)return reject(signal.reason||new DOMException('Aborted','AbortError'));
    const abort=()=>{clearTimeout(timer);reject(signal.reason||new DOMException('Aborted','AbortError'));};
    const timer=setTimeout(()=>{signal?.removeEventListener('abort',abort);resolve();},Math.min(5000,1000*2**attempt));
    signal?.addEventListener('abort',abort,{once:true});
   });
  }
  // Una concesión temporal del panel administrativo nunca debe renovar ni
  // sustituir el token de la sesión personal guardada en este navegador.
  if(window.GLD_ADMIN_PANEL155?.grant)return r;
  const token=r.headers.get('X-GLD-Session-Token'),kind=r.headers.get('X-GLD-Session-Kind'),key=keys[kind];
  if(token&&key&&read(key)===sent){try{known.add(sent);known.add(token);localStorage.setItem(key,token);aliases.set(sent,token);window.dispatchEvent(new CustomEvent('gld-session-updated',{detail:{kind}}));}catch{}}
  return r;
 };
})();
