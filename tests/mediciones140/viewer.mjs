import assert from 'node:assert/strict';import {readFileSync}from'node:fs';import vm from'node:vm';
class Element{constructor(tag){this.tag=tag;this.children=[];this.style={};this.events={};this.attrs={};}appendChild(x){this.children.push(x);return x;}set textContent(x){this.text=x;this.children=[];}get textContent(){return [this.text||'',...this.children.map(x=>x.textContent)].join(' ');}setAttribute(k,v){this.attrs[k]=v;}hasAttribute(k){return k in this.attrs;}getAttribute(k){return this.attrs[k];}addEventListener(k,v){this.events[k]=v;}closest(){return this;}click(){}remove(){}get all(){return [this,...this.children.flatMap(x=>x.all)];}}
const now=Date.parse('2026-10-26T13:00:00Z');class Clock extends Date{constructor(...a){super(...(a.length?a:[now]));}static now(){return now;}}
const old={fecha:'2026-10-25T06:14:27Z',hora:'03:14:27',ruta:'/superadmin/cities/create',escrituras:1},undated={hora:'07:24:00',ruta:'/legacy',documentos:14};const store=new Map([['gld_consumo_admin_v87',JSON.stringify([old,undated])],['gld_diagnostic_capability_v87','test-capability']]);const body=new Element('body'),app=body.appendChild(new Element('div'));app.id='app';const script=new Element('script');script.setAttribute('data-gld-consumo-panel','');script.setAttribute('data-gld-consumo-container','#app');let calls=0,responseId=null;
const raw={firestore:{billed_reads:null,billed_writes:1,billed_deletes:0},cloudflare:{auth_store:{calls:1,rows_read:2,rows_written:0},commerce_store:{calls:3,rows_read:4,rows_written:5},gh_detail_store:{calls:1,rows_read:6,rows_written:0,cache_misses:1},worker_requests:1,kv:{get_calls:2,put_calls:0,delete_calls:0,list_calls:0},public_store:{calls:0,rows_read:0,rows_written:0},admin_store:{calls:0,rows_read:0,rows_written:0},action_store:{calls:1,rows_read:4,rows_written:5,alarm_set_calls:1,alarm_cancel_calls:1},cpu_ms:null},coverage:{status:'INCOMPLETO',missing:['worker-cpu']}};
let exported,resourceCallback;const documentEvents={},selectedNodes=new Map();const selectedNode=(selector,attribute,value)=>{const el=new Element('button');el.setAttribute(attribute,value);selectedNodes.set(selector,el);return el};class TestURL extends URL{static createObjectURL(blob){exported=blob;return 'blob:local-test';}static revokeObjectURL(){}}
const ctx=vm.createContext({URL:TestURL,Blob,performance:{timeOrigin:now},PerformanceObserver:class{constructor(cb){resourceCallback=cb}observe(){}},setTimeout:fn=>fn(),Response,Date:Clock,Intl,Number,JSON,Array,Set,Map,atob,document:{body,currentScript:script,createElement:t=>new Element(t),getElementById:id=>body.all.find(x=>x.id===id),querySelector:s=>s==='#app'?app:selectedNodes.get(s)||null,addEventListener(k,v){documentEvents[k]=v}},localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},location:{pathname:'/plataforma/administracion.html',href:'https://test.invalid/plataforma/administracion.html',origin:'https://test.invalid'},addEventListener(){},fetch:async url=>{calls++;if(String(url).endsWith('/diagnostics/session'))return Response.json({success:true,expires_at:now+3600000});return Response.json({success:true},{headers:{'X-GLD-Worker-Version':'139',...(responseId?{'X-GLD-Request-Id':responseId}:{}),'X-GLD-Read-Calls':'0','X-GLD-Documents-Returned':'0','X-GLD-Write-Calls':'1','X-GLD-Delete-Calls':'0','X-GLD-Consumption':encodeURIComponent(JSON.stringify(raw))}});}});ctx.window=ctx;ctx.parent=ctx;
vm.runInContext(readFileSync('plataforma/consumo-v44.js','utf8'),ctx);await new Promise(r=>setTimeout(r,0));assert.equal(calls,1);assert.match(app.textContent,/Sin medición iniciada/);assert.doesNotMatch(app.textContent,/25\/10\/2026/);
const button=text=>app.all.find(x=>x.tag==='button'&&x.textContent===text);button('Empezar medición desde ahora').onclick();const first=JSON.parse(store.get('gld_medicion_actual_v141'));assert.equal(calls,1,'Starting only changes browser data');assert.match(app.textContent,/0 pedidos conservados/);
await ctx.fetch('https://login.liqkoargentina.workers.dev/superadmin/cities/create',{method:'POST',body:JSON.stringify({action:'crear'})});assert.equal(calls,2);assert.match(app.textContent,/1 pedidos conservados/);assert.match(app.textContent,/26\/10\/2026/);assert.ok(app.all.some(x=>x.tag==='th'&&x.style.cssText.includes('position:sticky')));let rows=JSON.parse(store.get('gld_consumo_admin_v87'));assert.equal(rows[2].medicion_id,first.id);assert.equal(rows[2].cf_action_write,5);assert.equal(rows[2].cf_cpu,null);assert.equal(rows[2].fs_billed_reads,null);assert.equal(rows[2].fs_billed_writes,1);assert.equal(rows[2].fs_billed_deletes,0);assert.equal(rows[2].cf_auth_read,2);assert.equal(rows[2].cf_auth_write,0);assert.equal(rows[2].cf_commerce_write,5);assert.equal(rows[2].cf_gh_detail_read,6);assert.equal(rows[2].cf_gh_detail_misses,1);assert.equal(rows[2].cf_favorites_calls,null);assert.match(app.textContent,/Detalle Gran Hermano: filas leídas/);assert.equal(rows.length,3,'Previous rows retained');
button('Terminar medición').onclick();await ctx.fetch('https://login.liqkoargentina.workers.dev/test');assert.equal(JSON.parse(store.get('gld_consumo_admin_v87')).length,3,'Stopped session does not record');
button('Empezar una nueva medición desde ahora').onclick();assert.match(app.textContent,/0 pedidos conservados/);const second=JSON.parse(store.get('gld_medicion_actual_v141'));assert.notEqual(second.id,first.id);await ctx.fetch('https://login.liqkoargentina.workers.dev/farmacias?action=ciclo');rows=JSON.parse(store.get('gld_consumo_admin_v87'));assert.equal(rows[3].medicion_id,second.id);assert.equal(rows.length,4);assert.match(app.textContent,/1 pedidos conservados/);const tbody=app.all.find(x=>x.tag==='tbody');assert.equal(tbody.children.length,1,'No mixing previous session rows');
assert.equal(readFileSync('plataforma/granhermano.html','utf8').includes('id="ghObservabilidad"'),false);
for(const [,script]of readFileSync('plataforma/granhermano.html','utf8').matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))if(script.trim())new vm.Script(script);
console.log('PASS session start/stop/restart, empty new session, old history retained but hidden, current-only counters, zero extra start/stop requests, headers sticky, GH scripts parse');
const beforeExport=calls;button('Descargar esta medición · CSV para Sheets').onclick();let csv=await exported.text();assert.ok(csv.includes(second.id));assert.ok(!csv.includes(first.id));assert.ok(csv.includes('"cf_action_write"'));assert.ok(csv.includes('"fs_billed_reads"'));assert.ok(csv.includes('"cf_gh_detail_read"'));assert.ok(csv.includes('"cf_favorites_calls"'));assert.equal(calls,beforeExport,'CSV export has no provider calls');button('Descargar registros anteriores · CSV').onclick();csv=await exported.text();assert.ok(csv.includes(first.id));assert.ok(!csv.includes(second.id));assert.ok(csv.includes('/legacy'));assert.equal(calls,beforeExport);console.log('PASS separate current/history CSV exports, measured counters, no export network calls');

const activeTab=selectedNode('#ghTabs .gh-main.active','data-gh-group','configuracion');
const activeScreen=selectedNode('#ghTabs [data-view].active','data-view','configuracion');
const activeSub=selectedNode('#cfgTabs [data-cfg].active','data-cfg','funcionalidades');
const saveControl=new Element('button');saveControl.setAttribute('id','ghGuardarReglas');saveControl.textContent='Texto privado que no debe copiarse';
documentEvents.click({target:saveControl});
const action=ctx.gldConsumoContexto();
assert.ok(action.accion_id);
await ctx.fetch('https://login.liqkoargentina.workers.dev/superadmin/catalogs/funcionalidades',{method:'POST'});
let newest=()=>JSON.parse(store.get('gld_consumo_admin_v87')).at(-1);
assert.equal(newest().interfaz,'Administración general');
assert.equal(newest().pestana,'configuracion');
assert.equal(newest().pantalla,'configuracion/funcionalidades');
assert.equal(newest().accion_ui,'ghGuardarReglas');
assert.equal(newest().accion_id,action.accion_id);
assert.equal(newest().atribucion,'control-directo');
assert.ok(JSON.parse(store.get('gld_consumo_admin_v87')).some(r=>r.tipo_registro==='accion'&&r.accion_id===action.accion_id),'action is recorded independently without implying zero consumption');
assert.ok(!JSON.stringify(newest()).includes('Texto privado'));
activeTab.setAttribute('data-gh-group','administracion');
activeScreen.setAttribute('data-view','anunciantes');
await ctx.fetch('https://login.liqkoargentina.workers.dev/superadmin/catalogs/funcionalidades',{gldConsumoContexto:action});
assert.equal(newest().pantalla,'configuracion/funcionalidades','deferred operation keeps originating screen');
assert.equal(newest().accion_id,action.accion_id);
assert.equal(newest().atribucion,'contexto-explicito');
await ctx.fetch('https://login.liqkoargentina.workers.dev/superadmin/advertisers/search');
assert.equal(newest().pantalla,'anunciantes');
assert.equal(newest().accion_id,null,'unrelated operation never inherits previous click');
assert.equal(newest().atribucion,'sin-causa-ui-acreditada');
const beforeResources=calls;
resourceCallback({getEntries:()=>[
 {name:'https://test.invalid/plataforma/assets/logo.png?secreto=123',startTime:0,duration:5,initiatorType:'img',transferSize:800,encodedBodySize:500},
 {name:'https://third.invalid/path?credential=secret',startTime:0,duration:10,initiatorType:'script',transferSize:0,encodedBodySize:0},
 {name:'https://login.liqkoargentina.workers.dev/superadmin/advertisers/search',startTime:0,duration:20,initiatorType:'fetch',transferSize:500,encodedBodySize:200}
]});
await new Promise(r=>setTimeout(r,0));
const resources=JSON.parse(store.get('gld_consumo_admin_v87')).filter(row=>row.tipo_registro==='recurso');
assert.equal(resources.length,2,'Hosting and external resources separated from Worker');
const workerTransfers=JSON.parse(store.get('gld_consumo_admin_v87')).filter(row=>row.tipo_registro==='transferencia_worker');
assert.equal(workerTransfers.length,1);assert.equal(workerTransfers[0].cf_worker,undefined,'transfer not counted as another Worker invocation');
assert.equal(workerTransfers[0].bytes_transferidos,500);
assert.equal(resources[0].bytes_transferidos,800);
assert.equal(resources[0].ruta,'/plataforma/assets/logo.png');
assert.equal(resources[1].bytes_transferidos,null);
assert.equal(resources[1].ruta,null);
assert.equal(calls,beforeResources,'recording resources does not query providers');
assert.ok(!JSON.stringify(resources).includes('secreto'));
button('Descargar esta medición · CSV para Sheets').onclick();
csv=await exported.text();
assert.ok(csv.includes('"accion_id"'));
assert.ok(csv.includes('"bytes_transferidos"'));
assert.ok(csv.includes(action.accion_id));
responseId='same-worker-response';
await ctx.fetch('https://login.liqkoargentina.workers.dev/catalogs/public/guide');
assert.equal(newest().cf_worker,1);
await ctx.fetch('https://login.liqkoargentina.workers.dev/catalogs/public/guide');
assert.equal(newest().tipo_registro,'respuesta_reutilizada');assert.equal(newest().cf_worker,0);assert.equal(newest().cf_kv_get,null);assert.equal(newest().consumo_cloudflare,null);
console.log('PASS direct/explicit/unattributed context; local action; resource timing, privacy, deduplication, no extra requests');

const adminSource=readFileSync('plataforma/administracion.html','utf8');
for(const [,script]of adminSource.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))if(script.trim())new vm.Script(script);
const transport=adminSource.slice(adminSource.indexOf('async function ghAdminRequest_('),adminSource.indexOf('const ghCanalPermisos155='));
const sent=[];let currentContext=action;
const transportCtx=vm.createContext({API:'https://test.invalid/superadmin',TOKEN:'retained',URL,location:{href:'https://test.invalid'},encodeURIComponent,window:{gldConsumoContexto:()=>currentContext,GLD_PUBLICATION_REQUEST143:{eligible:()=>true,run:async(url,data,execute)=>{currentContext=null;await Promise.resolve();return execute(data)}}},fetch:async(url,options)=>{sent.push({url,options});return {ok:true,status:200,json:async()=>({success:true})}},ghCanalPermisos155:null});
vm.runInContext(transport+';globalThis.run=ghAdminRequest_;',transportCtx);
await transportCtx.run('/catalogs/funcionalidades',{tipo:'funcionalidades'},'POST');
assert.equal(sent.length,1);
assert.equal(sent[0].options.gldConsumoContexto.accion_id,action.accion_id,'transport preserves context across deferred callback');
assert.equal(sent[0].options.headers.Authorization,'Bearer retained');
assert.equal(sent[0].options.body,'{"tipo":"funcionalidades"}');
console.log('PASS administrative shared transport preserves context across the existing deferred publication callback');
