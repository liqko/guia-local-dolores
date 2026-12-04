/* Entrada de voz compartida: sólo activa por petición del usuario. */
(function(){
  'use strict';
  if(window.GLDVozBusqueda)return;
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  let active=null;
  const MAX_LISTEN_MS=15000;
  function normalizeQuery(raw){
    const original=String(raw||'').trim();
    let q=original.replace(/^[¿¡\s]+/,'').replace(/^(?:hola|buen[oa]s? (?:d[ií]as|tardes|noches))[,!.\s]+/i,'');
    q=q.replace(/^(?:por favor[,\s]+)?(?:quiero|quisiera|necesito|estoy buscando|busco|me gustar[ií]a|d[oó]nde puedo|d[oó]nde hay)(?:\s+(?:buscar|encontrar|comprar|conseguir))?\s+/i,'');
    if(q!==original)q=q.replace(/^(?:un|una|unos|unas)\s+/i,'').replace(/[,\s]+por favor[.!?]*$/i,'').replace(/[?!]+$/,'').trim();
    return q||original;
  }
  function mount(input,options={}){
    if(!Recognition||!input||input.dataset.gldVozMounted)return null;
    const button=document.createElement('button');
    button.type='button';button.className='gld-voz-busqueda';
    button.setAttribute('aria-label','Dictar búsqueda');button.setAttribute('aria-pressed','false');
    button.innerHTML='<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8"/></svg>';
    const status=document.createElement('span');
    status.className='gld-voz-estado';status.setAttribute('role','status');
    const host=options.host||input.parentElement;
    const wrap=document.createElement('span');wrap.className='gld-voz-wrap';input.before(wrap);wrap.append(input,button);wrap.after(status);
    input.dataset.gldVozMounted='1';
    function sync(){button.disabled=input.disabled||input.readOnly;}
    sync();new MutationObserver(sync).observe(input,{attributes:true,attributeFilter:['disabled','readonly']});
    let timer=null;
    function finish(rec){if(active!==rec)return;clearTimeout(timer);timer=null;active=null;button.setAttribute('aria-pressed','false');button.setAttribute('aria-label','Dictar búsqueda');}
    button.addEventListener('click',()=>{
      if(active){try{active.stop();}catch(_){}return;}
      let rec;
      try{rec=new Recognition();}catch(_){status.textContent='No se pudo iniciar el micrófono.';return;}
      active=rec;rec.lang='es-AR';rec.continuous=true;rec.interimResults=false;rec.maxAlternatives=1;
      button.setAttribute('aria-pressed','true');button.setAttribute('aria-label','Finalizar dictado');
      status.textContent='Escuchando…';
      let accepted=false, timedOut=false;
      const submit=()=>{
        if(active!==rec||accepted||!transcript.trim())return;
        accepted=true;
        if(!input.isConnected||input.disabled||input.readOnly)return;
        const value=normalizeQuery(transcript);
        input.value=input.maxLength>0?value.slice(0,input.maxLength):value;
        input.dispatchEvent(new Event('input',{bubbles:true}));
        if(options.confirm)options.confirm();
        status.textContent='Búsqueda dictada: '+input.value;
      };
      let transcript='';
      rec.onresult=e=>{
        if(active!==rec||accepted)return;
        transcript=Array.from(e.results).filter(result=>result.isFinal).map(result=>String(result[0]?.transcript||'').trim()).filter(Boolean).join(' ');
        if(transcript)status.textContent='Escuchando… '+transcript;
      };
      rec.onerror=e=>{if(active!==rec)return;status.textContent=e.error==='not-allowed'||e.error==='service-not-allowed'?'Micrófono no autorizado. Podés escribir la búsqueda.':e.error==='aborted'?'Dictado cancelado.':'No se pudo reconocer la voz. Podés reintentar o escribir.';finish(rec);};
      rec.onend=()=>{if(active!==rec)return;submit();if(!accepted)status.textContent=timedOut?'Tiempo de dictado agotado. Podés reintentar.':'Dictado finalizado. Podés reintentar.';finish(rec);};
      try{rec.start();timer=setTimeout(()=>{if(active!==rec)return;timedOut=true;try{rec.stop();}catch(_){submit();finish(rec);}},MAX_LISTEN_MS);}catch(_){status.textContent='No se pudo iniciar el micrófono.';finish(rec);}
    });
    return button;
  }
  const css=document.createElement('style');
  css.textContent='.gld-voz-wrap{display:flex!important;align-items:center;gap:6px;min-width:0;width:100%}.gld-voz-wrap>input{flex:1;min-width:0;width:100%!important}.gld-voz-wrap>.gld-voz-busqueda{flex:0 0 44px}.buscador-global:has(.gld-voz-wrap){display:flex!important;flex-wrap:wrap;align-items:center}.buscador-global:has(.gld-voz-wrap) .gld-voz-wrap{flex:1;width:auto}.buscador-global:has(.gld-voz-wrap) #gldBuscarConfirmar{position:static;transform:none;flex:0 0 auto}.buscador-global:has(.gld-voz-wrap) #buscadorGlobal{padding-right:12px!important}'+'.gld-voz-busqueda{display:inline-flex!important;align-items:center;justify-content:center;vertical-align:middle;width:44px!important;min-width:44px;min-height:44px;padding:6px!important;margin:4px 0;border:1px solid currentColor;border-radius:8px;background:var(--gld-theme-surface,#fff);color:var(--gld-theme-link,#006699);cursor:pointer}.gld-voz-busqueda:focus-visible{outline:3px solid currentColor;outline-offset:2px}.gld-voz-busqueda[aria-pressed="true"]{background:#175c60;color:white}.gld-voz-estado{display:block;font-size:.85rem;color:var(--gld-theme-text,#263238)}.gld-voz-estado:empty{display:none}';
  if(Recognition)(document.head||document.documentElement).appendChild(css);
  window.GLDVozBusqueda=Object.freeze({mount,normalizeQuery});
})();
