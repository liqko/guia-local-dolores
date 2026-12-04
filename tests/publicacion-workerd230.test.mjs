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
      noticesConfigured: false,
      notices: { incidents: [{ cutoff, part: 'public', at: cutoff+300000, resolved_at: cutoff+600000 }] },
    },
  };
  runInNewContext(html.slice(from, to) + 'ghRecuperacion229Mostrar(data)', context);
  assert.match(lines[0], /01:00:00 \(ART\)/);
  assert.match(lines[1], /01:00:00 \(ART\).*01:10:00 \(ART\)/);
  assert.match(lines[2],/Fallo de publicación.*01:05:00.*Resuelto el.*01:10:00/);
  assert.equal(button.disabled, true);
  const start=html.indexOf('function ghRecuperacion229Preparar(');
  const end=html.indexOf('function ghMostrarIndicadoresInicio195(',start);
  let checks=0,listeners=0;
  const panel={hidden:true,dataset:{}};
  runInNewContext(html.slice(start,end)+'ghRecuperacion229Preparar({version:232});ghRecuperacion229Preparar({version:232});',{
    GH_ADMIN_ACCESS:{rol:'SUPERADMIN_PRINCIPAL'},
    document:{getElementById:id=>id==='ghRecuperacion229'?panel:{addEventListener:()=>{listeners++;}}},
    ghRecuperacion229:manual=>{assert.equal(manual,false);checks++;}
  });
  assert.equal(panel.hidden,false);
  assert.equal(checks,2,'Cada ingreso consulta avisos, aun con el resumen al día');
  assert.equal(listeners,2,'Los controles se conectan sólo una vez');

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
