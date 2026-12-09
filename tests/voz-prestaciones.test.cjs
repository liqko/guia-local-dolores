const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');
const source=fs.readFileSync('plataforma/busqueda-voz.js','utf8');
function fixture(supported=true){
 let rec,events=0,confirms=0,starts=0,now=0,seq=0,stops=0,aborts=0;const timers=new Map(),listeners={};let observer;
 const make=()=>({dataset:{},attrs:{},listeners:{},setAttribute(k,v){this.attrs[k]=v},addEventListener(k,fn){this.listeners[k]=fn;this[k]=fn},before(el){this.wrap=el},append(...els){this.children=els},after(el){this.status=el},isConnected:true,disabled:false,readOnly:false,maxLength:100,value:'',dispatchEvent(e){assert.equal(e.type,'input');events++;this.listeners.input?.(e)}});
 const input=make(),window={addEventListener(k,fn){listeners[k]=fn}};if(supported)window.SpeechRecognition=function(){rec=this;this.start=()=>starts++;this.abort=()=>{aborts++;this.onerror?.({error:'aborted'});this.onend?.()};this.stop=()=>{stops++;this.onend?.()}};
 const document={createElement:make,head:{appendChild(){}}};
 function advance(ms){const until=now+ms;while(true){const next=[...timers].filter(([,t])=>t.at<=until).sort((a,b)=>a[1].at-b[1].at)[0];if(!next)break;now=next[1].at;timers.delete(next[0]);next[1].fn()}now=until}
 vm.runInNewContext(source,{window,document,setTimeout:(fn,ms)=>{const id=++seq;timers.set(id,{fn,at:now+ms});return id},clearTimeout:id=>timers.delete(id),MutationObserver:class{constructor(fn){observer=fn}observe(){}},Event:class{constructor(type){this.type=type}}});
 const btn=window.GLDVozBusqueda.mount(input,{confirm:()=>confirms++});
 return {input,btn,window,make,advance,disable(){input.disabled=true;observer()},hide(){listeners.pagehide()},get timers(){return timers.size},get rec(){return rec},get events(){return events},get confirms(){return confirms},get starts(){return starts},get stops(){return stops},get aborts(){return aborts}};
}
const p=(text,isFinal=true)=>Object.assign([{transcript:text}],{isFinal});
test('voz: acción explícita, texto literal, resultado único y finalización manual',()=>{
 const a=fixture();assert.equal(a.starts,0);a.btn.click();assert.equal(a.starts,1);assert.equal(a.rec.continuous,true);
 const event={results:[p('Hola quiero buscar'),p('una panadería'),p('parcial',false)]};a.rec.onresult(event);a.rec.onresult(event);
 assert.equal(a.events,0);a.btn.click();assert.equal(a.input.value,'Hola quiero buscar una panadería');assert.equal(a.events,1);assert.equal(a.confirms,1);assert.equal(a.btn.attrs['aria-pressed'],'false');assert.equal(a.timers,0);
});
test('voz: quince segundos, pausa y reinicio ante fin anticipado sin perder segmentos',()=>{
 const a=fixture();a.btn.click();a.rec.onresult({results:[p('Hola quiero buscar')]});const first=a.rec;a.advance(2000);first.onend();a.advance(150);assert.equal(a.starts,2);first.onresult({results:[p('intruso')]});a.rec.onresult({results:[p('una panadería')]});a.advance(12849);assert.equal(a.events,0);a.advance(1);assert.equal(a.input.value,'Hola quiero buscar una panadería');assert.equal(a.events,1);assert.equal(a.confirms,1);assert.equal(a.stops,1);assert.equal(a.timers,0);
});
test('voz: silencio recuperable y plazo compartido; no confirma vacío',()=>{
 const a=fixture();a.input.value='texto previo';a.btn.click();a.rec.onerror({error:'no-speech'});a.advance(150);assert.equal(a.starts,2);a.advance(14850);assert.equal(a.input.value,'texto previo');assert.equal(a.confirms,0);assert.equal(a.btn.attrs['aria-pressed'],'false');assert.equal(a.timers,0);
});
test('voz: permisos, error, recuperación y eventos tardíos',()=>{
 const a=fixture();a.input.value='original';a.btn.click();const first=a.rec;first.onerror({error:'not-allowed'});assert.match(a.input.wrap.status.textContent,/no autorizado/);assert.equal(a.input.value,'original');assert.equal(a.events,0);assert.equal(a.timers,0);
 a.btn.click();first.onend();first.onresult({results:[p('intruso')]});a.rec.onerror({error:'network'});assert.equal(a.events,0);a.btn.click();a.rec.onresult({results:[p('nuevo')]});a.btn.click();assert.equal(a.input.value,'nuevo');assert.equal(a.confirms,1);
});
test('voz: stop sin end, excepción, longitud máxima, sin duplicaciones',()=>{
 const a=fixture();a.input.maxLength=4;a.btn.click();a.rec.onresult({results:[p('abcdef')]});const r=a.rec;r.stop=()=>{};a.btn.click();a.advance(1000);assert.equal(a.input.value,'abcd');assert.equal(a.confirms,1);r.onend();assert.equal(a.confirms,1);assert.equal(a.timers,0);
 a.btn.click();a.rec.onresult({results:[p('otra')]});a.rec.stop=()=>{throw Error('stop')};a.btn.click();assert.equal(a.input.value,'otra');assert.equal(a.confirms,2);
});
test('voz: preservar búsqueda escrita, controles inhabilitados y navegación',()=>{
 const a=fixture();a.btn.click();a.rec.onresult({results:[p('voz')]});a.input.value='escrita';a.input.listeners.input();assert.equal(a.input.value,'escrita');assert.equal(a.confirms,0);assert.equal(a.timers,0);
 a.btn.click();a.disable();assert.equal(a.btn.disabled,true);assert.equal(a.btn.attrs['aria-pressed'],'false');assert.equal(a.confirms,0);a.input.disabled=false;a.btn.click();a.hide();assert.equal(a.confirms,0);assert.equal(a.timers,0);
});
test('voz: navegador incompatible, montaje único, sin transporte propio ni interpretación',()=>{assert.equal(fixture(false).btn,null);const a=fixture();assert.equal(a.window.GLDVozBusqueda.mount(a.input),null);assert.deepEqual(Object.keys(a.window.GLDVozBusqueda),['mount']);assert.doesNotMatch(source,/\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|normalizeQuery)\s*\(/);});
test('voz: conexiones a las seis pantallas',()=>{for(const [file,id] of [['inicio.html','buscarCiudad'],['anunciantes.html','buscadorGlobal'],['eventos.html','search'],['actividades.html','search'],['empleo.html','f-q'],['promos.html','search']]){const s=fs.readFileSync('plataforma/'+file,'utf8');assert.ok(s.includes('/plataforma/busqueda-voz.js'));assert.ok(s.includes("GLDVozBusqueda?.mount(document.getElementById('"+id+"')"));}});
test('prestaciones: alta idempotente por catálogo existente',async()=>{const s=fs.readFileSync('plataforma/administracion.html','utf8');const part=s.slice(s.indexOf('let GH_PRESTACION_CREANDO=false;'),s.indexOf('async function ghNuevaPrestacion_()'));let calls=0;const cache={prestaciones:[{prestacion_id:'otro',nombre:'Rampa de acceso'}]};const ctx={GH_CATALOG_CACHE:cache,confirm:()=>true,alert:()=>{},ghGuardarCatalogo:async(tipo,id,row)=>{assert.equal(tipo,'prestaciones');calls++;cache.prestaciones.push(row)}};vm.createContext(ctx);vm.runInContext(part,ctx);await vm.runInContext('ghAgregarAccesibilidad_()',ctx);assert.equal(calls,7);await vm.runInContext('ghAgregarAccesibilidad_()',ctx);assert.equal(calls,7);});


test('guía: destacado abre su ficha, volver restaura resultados y búsqueda abandona la ficha sin recargar',()=>{
 const html=fs.readFileSync('plataforma/anunciantes.html','utf8');
 const start=html.indexOf('let gldEstadoAnteriorFicha_=null;'),end=html.indexOf('function actualizarBotonesModulosVisibles()',start);
 assert.ok(start>=0&&end>start);
 const handlers={},buttonHandlers={},inputHandlers={},buscadorGlobal={value:'',addEventListener:(name,fn)=>inputHandlers[name]=fn};
 const aviso={hidden:true,querySelector:()=>({})},destacadasBar={innerHTML:''};
 const controls={fichaCompartidaAviso:aviso,verTodaGuia:{addEventListener:(name,fn)=>buttonHandlers.back=fn},gldBuscarConfirmar:{addEventListener:(name,fn)=>buttonHandlers.search=fn},gldFiltrosAmpliados:{open:true,addEventListener(){}}};
 const doc={getElementById:id=>controls[id],addEventListener:(name,fn)=>handlers[name]=fn};
 const fichaCompartida=new Map(),normalizar=s=>s.toLowerCase().trim(),serviciosData=[{id:'black',nombre:'Destacado',nivel:6,sedes:[]},{id:'guerra',nombre:'Guerra',nivel:3,sedes:[]}];
 const window={GLD_PAGINACION:{pageCount:(n,size)=>Math.max(1,Math.ceil(n/size)),clamp:(p,t)=>Math.max(1,Math.min(p,t)),slice:(a,p,s)=>a.slice((p-1)*s,p*s)}};
 vm.runInNewContext(fs.readFileSync('plataforma/anunciantes-utilidades.js','utf8'),{globalThis:window});
 const observed={ids:[],renders:0},select={value:''},cercaCheck={checked:false};
 const ctx={
  document:doc,window,GLD_ANUNCIANTES_UI:window.GLD_ANUNCIANTES_UI,URL,location:{href:'https://guialocal.ar/plataforma/anunciantes.html',origin:'https://guialocal.ar'},
  fichaCompartida,buscadorGlobal,normalizar,serviciosData,selectClasificacion:select,selectSegmento:select,selectCategoria:select,
  accionesSeleccionadas:()=>[],actividadesElegidas:new Set(),canonicalSegmentoIds:()=>[],canonicalCategoriaIds:()=>[],sedesPublicables_:x=>x.sedes,
  textoGlobalItem:x=>x.nombre,cercaCheck,cercaPosicion:null,cercaRadio:{value:'2'},compararNivelesGuia:(a,b)=>b.nivel-a.nivel,
  getDestacadas:xs=>xs.filter(x=>x.nivel===6),resultadosPorPagina:10,paginaActual:1,totalPaginas:1,publicidadContexto:{},paginationBar:{},
  buildPaginationBar(){},renderDestacadas(){},renderDestacadasCarrusel(){},renderNormales(xs){observed.ids=xs.map(x=>x.id).join(',');observed.renders++},
  contenedor:{},destacadasBar,actualizarAccesosDirectos(){},setTimeout(){},scrollInicioResultados_(){},requestAnimationFrame(){},actualizarFlechas(){}
 };
 vm.runInNewContext(html.slice(start,end)+'\nrender();',ctx);
 buscadorGlobal.value='Guerra';inputHandlers.input();
 assert.equal(observed.ids,'guerra');
 const click=()=>{const link={href:'https://guialocal.ar/plataforma/anunciantes.html?anunciante_id=black',closest:()=>true};let prevented=false;handlers.click({button:0,target:{closest:()=>link},preventDefault(){prevented=true}});assert.equal(prevented,true);};
 click();assert.equal(observed.ids,'black');assert.equal(aviso.hidden,false);assert.equal(buscadorGlobal.value,'Guerra');
 buttonHandlers.back();assert.equal(observed.ids,'guerra');assert.equal(aviso.hidden,true);
 click();buscadorGlobal.value='Guerra';inputHandlers.input();assert.equal(observed.ids,'guerra');assert.equal(fichaCompartida.has('anunciante_id'),false);
 click();buttonHandlers.search();assert.equal(observed.ids,'guerra');assert.equal(fichaCompartida.has('anunciante_id'),false);
 const count=observed.renders;buttonHandlers.search();assert.equal(observed.renders,count);
 click();inputHandlers.keydown({key:'Enter',isComposing:false,preventDefault(){}});assert.equal(observed.ids,'guerra');
 click();buscadorGlobal.value='';inputHandlers.input();assert.equal(fichaCompartida.has('anunciante_id'),false);assert.equal(aviso.hidden,true);
});
