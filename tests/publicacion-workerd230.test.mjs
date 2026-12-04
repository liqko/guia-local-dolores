import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { Miniflare } from 'miniflare';
import { readPublicationResponse } from '../scripts/publicacion-core.mjs';

test('workerd ejecuta el coordinador compilado y el corte, incluidos fallos de transporte y redirecciones', async () => {
  const artifact = await readFile(process.env.GLD_CUT_WORKER || 'entregas/worker230.mjs', 'utf8');
  const script = artifact + `
export class Publication230Fixture {
 constructor(state,env){this.state=state;this.env=env;}
 async fetch(){
  const cutoff=Date.UTC(2026,10,30,4), now=()=>cutoff+10000;
  const web=GLD_PUBLICADOR223.createWebPublisher(), steps=[];
  const observe=step=>steps.push(step);
  const sql=[];
  let failure='network', releases=0, confirmed=0;
  let nativeRedirect;
  try{await GLD_PUBLICADOR223.readPublicationResponse(fetch,'https://fixture.test/redirect',{},response=>{nativeRedirect=response?.status;});}
  catch(error){if(!String(error).includes('Redirección HTTP rechazada'))throw error;}

  const site='sites/anunciantes-guialocal';
  const base=site+'/versions/base',candidate=site+'/versions/candidate';
  let active=base, index=JSON.stringify({cutoff:cutoff-86400000,manifest:{}}), draft, territory;
  const original=new TextDecoder().decode(Uint8Array.from(atob(this.env.TEMPLATE),c=>c.charCodeAt(0)));
  const catalog={success:true,version:1,paises:[],provincias:[],ciudades:[]};
  const seed=GLD_PUBLICADOR223.createWebPublisher({initial:[['/territory',original]]});
  await seed.preparePublicTerritory({file:'/territory',read:async()=>Response.json(catalog)});
  territory=(await seed.io.readFile('/territory','utf8')).replace('/* GLD_CITY_BOOKS */ {}','/* GLD_CITY_BOOKS */ JSON.parse("{}")');
  const gzip=async text=>new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
  const hash=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),b=>b.toString(16).padStart(2,'0')).join('');
  const idx='/plataforma/paquetes-ciudad/publicacion.json',terr='/plataforma/territorio-cache.js';
  const prior={[idx]:await hash(await gzip(index)),[terr]:await hash(await gzip(territory))};
  const read=async(url,options)=>{
   const req=new Request(url,options), target=new URL(req.url), path=target.pathname;
   if(req.redirect!=='manual')throw Error('Modo de redirección inesperado: '+req.redirect);
   if(target.hostname==='anunciantes-guialocal.web.app'){
    if(failure==='redirect'&&path===idx)return Response.redirect('https://redirect.example/',302);
    return new Response(path===idx?index:territory);
   }
   if(path==='/territory/public')return Response.json(catalog);
   if(path==='/internal/city-books'){
    const data=await req.json();
    if(data.op==='commit-public'){confirmed++;return Response.json({success:true,cutoff});}
    return Response.json({after:cutoff-86400000,cutoff,complete:true,cities:[]});
   }
   if(target.hostname==='upload-firebasehosting.googleapis.com'){
    draft=await new Response(req.body.pipeThrough(new DecompressionStream('gzip'))).text();
    return new Response('');
   }
   if(req.headers.get('Authorization')!=='Bearer fixture')throw Error('Identidad ausente');
   if(path.endsWith('/channels/live/releases')){
    if(failure==='body')return new Response(new ReadableStream({start(controller){controller.error(new Error('Cuerpo interrumpido'));}}),{status:200});
    if(failure==='network')throw Error('Transporte sin respuesta');
    if(req.method==='POST'){releases++;active=target.searchParams.get('versionName');index=draft;}
    return Response.json({releases:[{version:{name:active}}]});
   }
   if(path.endsWith('/files'))return Response.json({files:Object.entries(prior).map(([path,hash])=>({path,hash}))});
   if(path.endsWith(':populateFiles')){
    const {files}=await req.json();return Response.json({uploadRequiredHashes:[files[idx]],uploadUrl:'https://upload-firebasehosting.googleapis.com/upload'});
   }
   if(path.endsWith('/versions'))return Response.json({name:candidate});
   return Response.json({config:{cleanUrls:true},status:'FINALIZED'});
  };
  const hostingToken=async()=> 'fixture';
  const coordinator=new GLD_PUBLICADOR223.HostingCoordinator223(this.state.storage,{
   now,observe:(input,metrics,ok)=>sql.push({action:input.action,metrics,ok}),releaseVersion:options=>web.releaseHostingVersion({...options,token:'fixture',read,observe}),
   inspectVersion:()=>web.inspectHostingVersion({token:'fixture',read,observe}),
  });
  const coord=input=>coordinator.dispatch(input);
  const run=()=>GLD_PUBLICADOR223.runCloudflareCut223({cutoff,now,coord,privateCut:async()=>{},read,hostingToken,observe});
  await run();
  const noResponse=steps.find(step=>step.status===null&&!step.complete);
  await coord({action:'manual-open',cutoff});
  failure='body';
  await run();
  const brokenBody=steps.find(step=>step.status===200&&!step.complete);
  await coord({action:'manual-open',cutoff});
  failure='redirect';
  await run();
  const redirect=steps.find(step=>step.status===302&&!step.complete);
  await coord({action:'manual-open',cutoff});
  failure='';
  const result=await run();
  for(let day=1;day<=16;day++){
   const future=cutoff+day*86400000;
   this.state.storage.sql.exec('INSERT INTO hosting_cut223(cutoff,value) VALUES(?,?)',future,JSON.stringify({cutoff:future,public:{phase:'pending'}}));
  }
  const status=await coord({action:'manual-status',cutoff:cutoff+16*86400000});
  await coord({action:'acquire',owner:'gh:1:overlay'});
  try{await coord({action:'renew',token:'invalid'});}catch{}
  const failedSql=sql.find(step=>step.action==='renew'&&!step.ok);
  return Response.json({noResponse,brokenBody,failedSql,redirect,nativeRedirect,releases,confirmed,result,lastConfirmed:status.lastConfirmed});
 }
}
`;
  const nativeRequests = [];
  const runtime = new Miniflare({
    workers: [
      {
        name: 'endpoint',
        compatibilityDate: '2026-07-30',
        modules: true,
        script: `export default {fetch(request,env){return env.CUT.get(env.CUT.idFromName('fixture')).fetch(request);}}`,
        durableObjects: { CUT: { className: 'Publication230Fixture', scriptName: 'candidate', useSQLite: true } },
      },
      {
        name: 'candidate',
        compatibilityDate: '2026-07-30',
        modules: true,
        script,
        outboundService: async request => {
          nativeRequests.push(new URL(request.url).pathname);
          return new Response(null, { status: 302, headers: { Location: 'https://fixture.test/forbidden' } });
        },
        durableObjects: { INTERNAL: { className: 'Publication230Fixture', useSQLite: true } },
        bindings: { TEMPLATE: (await readFile('plataforma/territorio-cache.js')).toString('base64') },
      },
    ],
  });
  try {
    const response = await runtime.dispatchFetch('http://localhost/');
    const raw = await response.text();
    assert.equal(response.status, 200, raw);
    const result = JSON.parse(raw);
    assert.equal(result.noResponse?.service, 'firebase-hosting');
    assert.equal(result.brokenBody?.service, 'firebase-hosting');
    assert.equal(result.brokenBody?.responseBodyBytes, null);
    assert.ok(result.failedSql?.metrics.rows_read > 0);
    assert.equal(result.redirect?.service, 'hosting');
    assert.equal(result.nativeRedirect, 302);
    assert.deepEqual(nativeRequests, ['/redirect']);
    assert.equal(result.releases, 1);
    assert.equal(result.confirmed, 1);
    assert.equal(result.result.public, 'done');
    assert.equal(result.result.private, 'done');
    assert.deepEqual(result.lastConfirmed, { cutoff: Date.UTC(2026,10,30,4), confirmedAt: Date.UTC(2026,10,30,4)+10000 });
  } finally {
    await runtime.dispose();
  }
});

test('Gran Hermano distingue la hora argentina del corte y su confirmación', async () => {
  const html = await readFile('plataforma/administracion.html', 'utf8');
  const from = html.indexOf('const GH_RECUPERACION229_FASES=');
  const to = html.indexOf('async function ghRecuperacion229(', from);
  const lines = [];
  const output = { textContent: '', appendChild: node => lines.push(node.textContent) };
  const button = {};
  const document = {
    getElementById: id => id === 'ghRecuperacion229Estado' ? output : button,
    createElement: () => ({}),
  };
  const cutoff = Date.UTC(2026, 10, 30, 4);
  const context = {
    document, data: {
      state: { cutoff, public: { phase: 'done' }, private: { phase: 'done' } },
      lastConfirmed: { cutoff, confirmedAt: cutoff + 600000 },
    },
  };
  runInNewContext(html.slice(from, to) + 'ghRecuperacion229Mostrar(data)', context);
  assert.match(lines[0], /01:00:00 \(ART\)/);
  assert.match(lines[1], /01:00:00 \(ART\).*01:10:00 \(ART\)/);
  assert.equal(button.disabled, true);
});

test('el transporte rechaza una respuesta opaca antes de leer su cuerpo', async () => {
  const observations = [];
  const read = async (url, options) => {
    assert.equal(options.redirect, 'manual');
    return Response.error();
  };
  await assert.rejects(
    readPublicationResponse(read, 'https://fixture.test/', {}, (response, raw, complete) => {
      observations.push({ status: response.status, raw, complete });
    }),
    /Redirección HTTP rechazada/,
  );
  assert.deepEqual(observations, [{ status: 0, raw: undefined, complete: false }]);
});

test('E3/E6: distribución real, edición autorizada, recuperación y cero operaciones de origen', async t => {
  // Importar la entrega sin modificar ni sustituir el despacho del Worker.
  const artifact=await readFile(process.env.GLD_CUT_WORKER,'utf8');
  const {default:worker}=await import('data:text/javascript;base64,'+Buffer.from(artifact).toString('base64'));
  const city='DOL', cutoff=Math.floor((Date.now()-4*3600000)/86400000)*86400000+4*3600000;
  const modules=[
    ['guide','/guide?compact=1','results','anunciante_id','guide:city:v1:','anunciantes'],
    ['events','/events-new?','events','evento_id','events:city:v2:','events'],
    ['promos','/promos?','promos','promo_id','promos:city:v1:','promos'],
    ['activities','/actividades?action=publicas','actividades','actividad_id','activities:city:v2:','actividades'],
    ['ads','/publicidad?action=publicas&modulo=GUIA','publicidades','publicidad_id','publicity:city:v2:','publicidades'],
    ['pharmacy','/farmacias?action=ciclo','ciclos','ciclo_id','farmacias:city:v2:','ciclos'],
    ['ephemerides','/efemerides?action=calendario','efemerides','efemeride_id','efemerides:city:v2:','efemerides'],
    ['employment','/empleo/publicas?','rows','empleo_id','employment:city:v1:','rows']
  ];
  const ordinary='ALTA_NO_AUTORIZADA', after='EDICION_NO_AUTORIZADA', before='EDICION_CONFIRMADA';
  let checkpoint={},book=null,transport='ok';
  const operations=[],live=new Map(),zero={rows_read:0,rows_written:0,legacy_gets:0,legacy_lists:0};
  const kv={async get(key){operations.push(['kv.get',key]);const value=live.get(key);return value?JSON.stringify(value):null;},
    async put(key){operations.push(['kv.put',key]);throw Error('Una consulta pública no escribe KV');},
    async delete(key){operations.push(['kv.delete',key]);throw Error('Una consulta pública no elimina KV');},
    async list(){operations.push(['kv.list']);throw Error('Una consulta pública no lista KV');}};
  const env={SERVER_SECRET:'fixture-control',FIREBASE_PROJECT_ID:'fixture',FIREBASE_CLIENT_EMAIL:'fixture@example.invalid',FIREBASE_PRIVATE_KEY:'fixture',
    GLD_CACHE_KV:kv,GLD_PUBLIC_CACHE:{idFromName:key=>key,get:key=>({async fetch(req){
      const input=await req.json();operations.push(['actor',input.op,input.key||key]);
      if(input.op==='city-book-checkpoint')return Response.json({...checkpoint,metrics:zero});
      if(input.op==='get')return Response.json({value:live.get(input.key)||null,metrics:zero});
      return Response.json({error:'Operación no permitida durante la distribución',metrics:zero},{status:503});
    }})}};
  t.mock.method(globalThis,'fetch',async input=>{
    const url=new URL(typeof input==='string'||input instanceof URL?input:input.url);
    operations.push(['fetch',url.hostname,url.pathname]);
    if(url.hostname==='anunciantes-guialocal.web.app'){
      if(transport==='unavailable')return new Response('',{status:503});
      if(url.pathname.endsWith('/completo-1.json')&&book)return Response.json(book);
      return new Response('',{status:404});
    }
    throw Error('Destino de red no autorizado para distribución: '+url.hostname);
  });
  async function request(path){
    operations.length=0;
    const separator=path.endsWith('?')?'':path.includes('?')?'&':'?';
    const response=await worker.fetch(new Request('https://fixture.invalid'+path+separator+'ciudad_id='+city),env);
    const payload=await response.json();
    const version=artifact.match(/\bWORKER_VERSION\s*=\s*['"](\d+)['"]/)?.[1];
    assert(version,'El artefacto identifica su versión');
    assert.equal(response.headers.get('X-GLD-Worker-Version'),version,'Debe ensayarse el artefacto candidato real');
    for(const header of ['X-GLD-Read-Calls','X-GLD-Write-Calls','X-GLD-Delete-Calls'])assert.equal(response.headers.get(header),'0',header+' '+path);
    assert(!operations.some(([op,key])=>op==='fetch'&&key!=='anunciantes-guialocal.web.app'||['kv.put','kv.delete','kv.list'].includes(op)),'La consulta no puede recomponer datos ni recurrir a bases de origen: '+JSON.stringify(operations));
    assert(!JSON.stringify(payload).includes(ordinary),'Alta posterior al corte: '+path);
    assert(!JSON.stringify(payload).includes(after),'Edición posterior al corte: '+path);
    return {status:response.status,payload,operations:[...operations]};
  }
  for(const [name,path,field,id,prefix,sourceField] of modules)live.set(prefix+city,{[sourceField]:[{[id]:'nuevo',titulo:ordinary,nombre:ordinary,estado:'ACTIVA',estado_moderacion:'PUBLICADO',hasta:'2099-01-01T00:00:00Z'}]});
  const paths=[...modules.map(x=>x[1]),'/guide?','/publicidad?action=publicas&modulo=EVENTOS','/publicidad?action=publicas&modulo=ACTIVIDADES','/farmacias?action=turnos&fecha=2026-12-04','/efemerides?action=publicas&fecha=2026-12-04'];
  for(const path of paths){
    const r=await request(path);
    assert.equal(r.status,503,'Sin edición autorizada no puede responder un listado: '+path);
    assert(!r.operations.some(([op,kind])=>op==='actor'&&kind==='get'),'No consultar proyecciones operativas sin edición: '+path);
  }
  checkpoint={cutoff,gh_summary:{cutoff,revisions:{[city]:1},cities:{[city]:{revision:1}}}};
  book={city,revision:1,modules:Object.fromEntries(modules.map(([name,,field])=>[name,{success:true,[field]:[]}]))};
  book.modules.ads_eventos={success:true,publicidades:[]};
  book.modules.ads_actividades={success:true,publicidades:[]};
  live.clear();
  live.set('promos:city:v1:'+city,{promos:[{promo_id:'existente',titulo:after},{promo_id:'nuevo',titulo:ordinary}]});
  book.modules.promos.promos=[{promo_id:'existente',titulo:before},{promo_id:'retirado',titulo:'RETIRADO'}];
  for(const [name,path,field] of modules){
    const r=await request(path);
    assert.equal(r.status,200,'Edición confirmada accesible: '+path);
    assert.deepEqual(r.payload[field],name==='promos'?[{promo_id:'existente',titulo:before}]:[],'Edición y vetos autorizados: '+path);
  }
  checkpoint={cutoff:cutoff-86400000,gh_summary:{cutoff:cutoff-86400000,revisions:{[city]:1},cities:{[city]:{revision:1}}}};
  const recovered=await request('/promos?');
  assert.equal(recovered.status,200);
  assert.deepEqual(recovered.payload.promos,[{promo_id:'existente',titulo:before}]);
  transport='unavailable';
  const unavailable=await request('/promos?');
  assert.equal(unavailable.status,503);
  assert(!unavailable.payload.success);
});
