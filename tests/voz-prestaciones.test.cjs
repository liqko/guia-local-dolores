const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');
const source=fs.readFileSync('plataforma/busqueda-voz.js','utf8');
function fixture(supported=true){
 let rec,events=0,confirms=0,starts=0;
 const make=()=>({dataset:{},attrs:{},setAttribute(k,v){this.attrs[k]=v},addEventListener(k,fn){this[k]=fn},before(el){this.wrap=el},append(...els){this.children=els},after(el){this.status=el},isConnected:true,disabled:false,readOnly:false,maxLength:100,value:'',dispatchEvent(e){assert.equal(e.type,'input');events++}});
 const input=make(),window={};if(supported)window.SpeechRecognition=function(){rec=this;this.start=()=>starts++;this.abort=()=>this.onerror({error:'aborted'})};
 const document={createElement:make,head:{appendChild(){}}};
 vm.runInNewContext(source,{window,document,MutationObserver:class{observe(){}},Event:class{constructor(type){this.type=type}}});
 const btn=window.GLDVozBusqueda.mount(input,{confirm:()=>confirms++});
 return {input,btn,get rec(){return rec},get events(){return events},get confirms(){return confirms},get starts(){return starts}};
}
test('voz: acción explícita, resultado único, mismo buscador, cancelación y permiso',()=>{
 const a=fixture();assert.equal(a.starts,0);a.btn.click();assert.equal(a.starts,1);
 const event={results:[Object.assign([{transcript:' Panadería '}],{isFinal:true})]};a.rec.onresult(event);a.rec.onresult(event);
 assert.equal(a.input.value,'Panadería');assert.equal(a.events,1);assert.equal(a.confirms,1);a.rec.onend();assert.equal(a.btn.attrs['aria-pressed'],'false');
 a.btn.click();a.rec.onerror({error:'not-allowed'});assert.match(a.input.wrap.status.textContent,/no autorizado/);a.btn.click();a.btn.click();assert.equal(a.events,1);assert.equal(a.btn.attrs['aria-pressed'],'false');
});
test('voz: navegador incompatible y sin transporte propio',()=>{assert.equal(fixture(false).btn,null);assert.doesNotMatch(source,/\b(fetch|XMLHttpRequest|WebSocket|sendBeacon)\s*\(/)});
test('voz: conexiones a las seis pantallas',()=>{for(const [file,id] of [['inicio.html','buscarCiudad'],['anunciantes.html','buscadorGlobal'],['eventos.html','search'],['actividades.html','search'],['empleo.html','f-q'],['promos.html','search']]){const s=fs.readFileSync('plataforma/'+file,'utf8');assert.ok(s.includes('/plataforma/busqueda-voz.js'));assert.ok(s.includes("GLDVozBusqueda?.mount(document.getElementById('"+id+"')"));}});
test('prestaciones: alta idempotente por catálogo existente',async()=>{const s=fs.readFileSync('plataforma/administracion.html','utf8');const part=s.slice(s.indexOf('let GH_PRESTACION_CREANDO=false;'),s.indexOf('async function ghNuevaPrestacion_()'));let calls=0;const cache={prestaciones:[{prestacion_id:'otro',nombre:'Rampa de acceso'}]};const ctx={GH_CATALOG_CACHE:cache,confirm:()=>true,alert:()=>{},ghGuardarCatalogo:async(tipo,id,row)=>{assert.equal(tipo,'prestaciones');calls++;cache.prestaciones.push(row)}};vm.createContext(ctx);vm.runInContext(part,ctx);await vm.runInContext('ghAgregarAccesibilidad_()',ctx);assert.equal(calls,7);await vm.runInContext('ghAgregarAccesibilidad_()',ctx);assert.equal(calls,7);});
