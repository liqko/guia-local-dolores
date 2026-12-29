/* Entrada de voz compartida: sólo activa por petición del usuario. */
(function(){
  'use strict';
  if(window.GLDVozBusqueda)return;
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  let active=null;
  const MAX_LISTEN_MS=15000;
  const SPEECH_PAUSE_MS=1800;
  window.addEventListener('pagehide',()=>active?.cancel('Dictado cancelado.'));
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
    function sync(){
      button.disabled=input.disabled||input.readOnly;
      if(button.disabled&&active?.input===input)active.cancel('Dictado cancelado. Podés escribir cuando se habilite la búsqueda.');
    }
    sync();new MutationObserver(sync).observe(input,{attributes:true,attributeFilter:['disabled','readonly']});
    input.addEventListener('input',()=>{
      if(active?.input===input)active.cancel('Dictado cancelado: se modificó la búsqueda escrita.');
    });
    button.addEventListener('click',()=>{
      if(active){
        if(active.input===input)active.stop();
        else status.textContent='Finalizá el dictado que está activo.';
        return;
      }
      if(!input.isConnected||input.disabled||input.readOnly)return;
      let rec=null,deadline=null,retry=null,watchdog=null,pause=null,stopping=false,awaitingFinal=false,segments=[],current=[];
      const session={input,stop,cancel};
      active=session;
      button.setAttribute('aria-pressed','true');
      button.setAttribute('aria-label','Finalizar dictado');
      status.textContent='Escuchando…';
      function transcript(){return [...segments,...current].filter(Boolean).join(' ');}
      function finish(accept,message){
        if(active!==session)return;
        active=null;
        clearTimeout(deadline);clearTimeout(retry);clearTimeout(watchdog);clearPause();
        const recognition=rec;rec=null;
        if(recognition){try{recognition.abort();}catch(_){}}
        button.setAttribute('aria-pressed','false');
        button.setAttribute('aria-label','Dictar búsqueda');
        const value=transcript();
        if(accept&&value&&input.isConnected&&!input.disabled&&!input.readOnly){
          input.value=input.maxLength>0?value.slice(0,input.maxLength):value;
          status.textContent='Búsqueda dictada: '+input.value;
          input.dispatchEvent(new Event('input',{bubbles:true}));
          if(options.confirm)options.confirm();
        }else status.textContent=message||'No se reconoció ninguna palabra. Podés reintentar o escribir.';
      }
      function cancel(message){finish(false,message);}
      function clearPause(){clearTimeout(pause);pause=null;}
      function armPause(){
        if(active!==session||stopping)return;
        clearPause();
        // Texto definitivo disponible: no esperar speechend/end del motor.
        pause=setTimeout(()=>{if(transcript()&&!awaitingFinal)finish(true);else stop();},SPEECH_PAUSE_MS);
      }
      function stop(){
        if(active!==session||stopping)return;
        stopping=true;clearTimeout(deadline);clearTimeout(retry);clearPause();
        if(!rec){finish(true);return;}
        status.textContent='Finalizando dictado…';
        // Algunos navegadores no emiten end tras stop; liberar el micrófono igualmente.
        watchdog=setTimeout(()=>finish(true),1000);
        try{rec.stop();}catch(_){finish(true);}
      }
      function restart(){
        if(active!==session||stopping)return;
        retry=setTimeout(begin,150);
      }
      function begin(){
        if(active!==session||stopping)return;
        if(!input.isConnected||input.disabled||input.readOnly){cancel('Dictado cancelado.');return;}
        let recognition;
        try{recognition=new Recognition();}catch(_){cancel('No se pudo iniciar el micrófono. Podés escribir la búsqueda.');return;}
        rec=recognition;current=[];awaitingFinal=false;
        let interim='';
        recognition.lang='es-AR';recognition.continuous=true;recognition.interimResults=true;recognition.maxAlternatives=1;
        recognition.onspeechstart=()=>{
          if(active!==session||rec!==recognition||stopping)return;
          awaitingFinal=true;clearPause();
        };
        recognition.onspeechend=()=>{
          if(active!==session||rec!==recognition||stopping)return;
          if(pause===null)armPause();
        };
        recognition.onresult=e=>{
          if(active!==session||rec!==recognition)return;
          const previous=current.join(' '),previousInterim=interim;
          const results=Array.from(e.results);
          current=results.filter(result=>result.isFinal).map(result=>String(result[0]?.transcript||'').trim()).filter(Boolean);
          interim=results.filter(result=>!result.isFinal).map(result=>String(result[0]?.transcript||'').trim()).filter(Boolean).join(' ');
          if(!stopping){
            // Resultados nuevos son actividad aunque speechend se demore o falte.
            // Los parciales prolongan escucha, nunca se confirman como texto definitivo.
            if((current.join(' ')!==previous||interim!==previousInterim)&&(current.length||interim)){
              awaitingFinal=!!interim;armPause();
            }
            status.textContent='Escuchando…'+(transcript()?' '+transcript():'');
          }
        };
        recognition.onerror=e=>{
          if(active!==session||rec!==recognition)return;
          if(e.error==='no-speech'){
            // Una interrupción temprana no reinicia el plazo de pausa ni el máximo.
            segments.push(...current);current=[];rec=null;awaitingFinal=false;
            try{recognition.abort();}catch(_){}
            if(stopping)finish(true);else{if(transcript()&&pause===null)armPause();restart();}
            return;
          }
          const message=e.error==='not-allowed'||e.error==='service-not-allowed'?'Micrófono no autorizado. Podés escribir la búsqueda.':e.error==='audio-capture'?'Micrófono no disponible. Podés reintentar o escribir.':e.error==='aborted'?'Dictado cancelado.':'No se pudo reconocer la voz. Podés reintentar o escribir.';
          cancel(message);
        };
        recognition.onend=()=>{
          if(active!==session||rec!==recognition)return;
          segments.push(...current);current=[];rec=null;awaitingFinal=false;
          // end ya liberó el reconocimiento; finish no debe abortar una sesión cerrada.
          if(stopping)finish(true);else{if(transcript()&&pause===null)armPause();restart();}
        };
        try{recognition.start();}catch(_){cancel('No se pudo iniciar el micrófono. Podés reintentar o escribir.');}
      }
      deadline=setTimeout(stop,MAX_LISTEN_MS);
      begin();
    });
    return button;
  }
  const css=document.createElement('style');
  css.textContent='.gld-voz-wrap{display:flex!important;align-items:center;gap:6px;min-width:0;width:100%}.gld-voz-wrap>input{flex:1;min-width:0;width:100%!important}.gld-voz-wrap>.gld-voz-busqueda{flex:0 0 44px}.buscador-global:has(.gld-voz-wrap){display:flex!important;flex-wrap:wrap;align-items:center}.buscador-global:has(.gld-voz-wrap) .gld-voz-wrap{flex:1;width:auto}.buscador-global:has(.gld-voz-wrap) #gldBuscarConfirmar{position:static;transform:none;flex:0 0 auto}.buscador-global:has(.gld-voz-wrap) #buscadorGlobal{padding-right:12px!important}'+'.gld-voz-busqueda{display:inline-flex!important;align-items:center;justify-content:center;vertical-align:middle;width:44px!important;min-width:44px;min-height:44px;padding:6px!important;margin:4px 0;border:1px solid currentColor;border-radius:8px;background:var(--gld-theme-surface,#fff);color:var(--gld-theme-link,#006699);cursor:pointer}.gld-voz-busqueda:focus-visible{outline:3px solid currentColor;outline-offset:2px}.gld-voz-busqueda[aria-pressed="true"]{background:#175c60;color:white}.gld-voz-estado{display:block;font-size:.85rem;color:var(--gld-theme-text,#263238)}.gld-voz-estado:empty{display:none}';
  if(Recognition)(document.head||document.documentElement).appendChild(css);
  window.GLDVozBusqueda=Object.freeze({mount});
})();
