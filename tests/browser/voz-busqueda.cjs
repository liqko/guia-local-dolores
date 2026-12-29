'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const source=fs.readFileSync('plataforma/busqueda-voz.js','utf8');
const cases=[['inicio.html','buscarCiudad',null],['anunciantes.html','buscadorGlobal','gldBuscarConfirmar'],['eventos.html','search',null],['actividades.html','search',null],['empleo.html','f-q','buscar'],['promos.html','search',null]];
async function run(){
 const browser=await chromium.launch({executablePath:process.env.GLD_CHROME||process.env.CHROME_PATH,args:['--no-sandbox']});
 try{
  const evidence=[];
  for(const [file,id,confirm] of cases){
   const html=fs.readFileSync('plataforma/'+file,'utf8');
   const mounting=html.match(/<script>([^<]*GLDVozBusqueda\?\.mount\(document\.getElementById\('[^']+'\)[^<]*)<\/script>/)?.[1];
   assert(mounting&&mounting.includes("getElementById('"+id+"')"),file+' montaje real no localizado');
   const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
   const requests=[];const errors=[];
   page.on('pageerror',e=>errors.push(String(e)));
   await page.route('**/*',route=>{requests.push(route.request().url());return route.abort()});
   await page.clock.install();
   await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+1000)); // Aislar el umbral de 1 ms del tiempo real de Playwright.
   await page.addInitScript(()=>{}); // No navegación ni acceso a servicios externos.
   await page.setContent('<main><input type="search" id="'+id+'">'+(confirm?'<button id="'+confirm+'">Buscar</button>':'')+'</main>');
   await page.evaluate(({id,confirm})=>{
    window.measure={inputs:0,confirms:0,starts:0,stops:0,aborts:0,ends:0,active:0,last:''};
    const field=document.getElementById(id);
    field.addEventListener('input',()=>{measure.inputs++;measure.last=field.value});
    if(confirm)document.getElementById(confirm).addEventListener('click',()=>{measure.confirms++;measure.last=field.value});
    function assertInactive(probe){if(probe.listening)throw Error('Reconocimiento ya activo');}
    window.SpeechRecognition=class{
     constructor(){window.rec=this;this.listening=false;}
     start(){assertInactive(this);this.listening=true;measure.starts++;measure.active++;}
     end(){if(this.listening){this.listening=false;measure.active--;measure.ends++;}this.onend?.();}
     stop(){measure.stops++;this.end();}
     abort(){measure.aborts++;if(!this.listening)throw Error('abort tras end');this.listening=false;measure.active--;this.onerror?.({error:'aborted'});this.onend?.();}
    };
    window.emitVoice=(...parts)=>rec.onresult({results:parts.map(transcript=>Object.assign([{transcript}],{isFinal:true}))});
    window.emitPartial=(text,partial)=>rec.onresult({results:[Object.assign([{transcript:text}],{isFinal:true}),Object.assign([{transcript:partial}],{isFinal:false})]});
   },{id,confirm});
   await page.addScriptTag({content:source});
   await page.addScriptTag({content:mounting});
   await page.evaluate(()=>document.dispatchEvent(new Event('DOMContentLoaded')));
   const field=page.locator('#'+id),mic=page.getByRole('button',{name:'Dictar búsqueda'}),status=page.getByRole('status');
   assert.equal(await mic.count(),1);assert(await mic.isVisible());
   const box=await mic.boundingBox();assert(box.width>=44&&box.height>=44);
   const parts=file==='anunciantes.html'?['Hola, disculpame la molestia,','quisiera encontrar una carnicería en Dolores']:['Hola quiero buscar','una panadería'];
   const query=parts.join(' ');
   await field.fill(query);
   if(confirm)await page.locator('#'+confirm).click();
   const written=await page.evaluate(()=>({...measure}));
   await page.evaluate(()=>Object.assign(measure,{inputs:0,confirms:0,last:''}));
   await mic.click();
   assert.equal(await page.getByRole('button',{name:'Finalizar dictado'}).getAttribute('aria-pressed'),'true');
   await page.evaluate(text=>emitVoice(text),parts[0]);
   await page.clock.runFor(700);
   await page.evaluate(()=>rec.end());
   await page.clock.runFor(150);
   await page.evaluate(text=>{rec.onspeechstart();emitVoice(text)},parts[1]);
   assert.equal(await page.evaluate(()=>measure.inputs),0);
   if(file==='inicio.html'){
    // Actividad parcial sostenida y máximo original sin confirmar parciales.
    for(let i=0;i<14;i++){
     await page.evaluate(([text,n])=>emitPartial(text,'continuación '+n),[parts[1],i]);
     await page.clock.runFor(1000);
    }
    await page.clock.runFor(149);
    assert.equal(await page.evaluate(()=>measure.inputs),0);
    await page.clock.runFor(1);
   }else{
    // Texto definitivo visible, speechend ausente/tardío y stop sin end.
    await page.evaluate(()=>{rec.stop=()=>{measure.stops++;};});
    assert.match(await status.textContent(),/Escuchando/);
    await page.clock.runFor(1200);
    if(file==='eventos.html')await page.evaluate(()=>rec.onspeechend());
    await page.clock.runFor(599);
    assert.equal(await page.evaluate(()=>measure.inputs),0);
    await page.clock.runFor(1);
   }
   assert.equal(await field.inputValue(),query);
   assert.equal(await mic.getAttribute('aria-pressed'),'false');
   const spoken=await page.evaluate(()=>({...measure}));
   assert.equal(spoken.inputs,written.inputs,file+' input único');
   assert.equal(spoken.confirms,written.confirms,file+' confirmación única');assert.equal(spoken.last,written.last);
   assert.equal(spoken.starts,2,file+' recuperación temprana');
   const normalEnd=file==='inicio.html';
   assert.equal(spoken.stops,normalEnd?1:0,file+' stop');
   assert.equal(spoken.ends,normalEnd?2:1,file+' end natural');
   assert.equal(spoken.aborts,normalEnd?0:1,file+' abort sólo si sigue activo');
   assert.equal(spoken.active,0,file+' micrófono liberado');
   // Eventos tardíos y el watchdog no deben reabrir ni confirmar otra vez.
   await page.evaluate(()=>{rec.onspeechend();rec.onend();emitVoice('intruso');});
   await page.clock.runFor(16000);
   assert.deepEqual(await page.evaluate(()=>({...measure})),spoken,file+' sin duplicación ni reinicio tardío');
   assert.equal(await field.inputValue(),query);
   await mic.click();await page.evaluate(()=>rec.onerror({error:'not-allowed'}));assert.match(await status.textContent(),/no autorizado/);assert.equal(await mic.getAttribute('aria-pressed'),'false');
   await mic.click();await page.evaluate(()=>emitVoice('no sobrescribir'));await field.fill('búsqueda escrita');assert.equal(await mic.getAttribute('aria-pressed'),'false');assert.equal(await field.inputValue(),'búsqueda escrita');
   assert.equal(requests.length,0,file+' solicitudes inesperadas');assert.deepEqual(errors,[]);
   evidence.push({file,written:{inputs:written.inputs,confirms:written.confirms},spoken:{inputs:spoken.inputs,confirms:spoken.confirms,starts:spoken.starts,stops:spoken.stops,ends:spoken.ends,aborts:spoken.aborts,active:spoken.active},network_requests:requests.length,recognition:'simulated'});
   await page.close();
  }
  console.log(JSON.stringify({voice_browser:evidence,app_requests:0,scope:'real Chromium DOM, production mount and voice module; simulated speech and search listeners, not live providers'}));
 }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
