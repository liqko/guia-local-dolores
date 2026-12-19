import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {preparePublicTerritory} from '../scripts/prepare-public-territory.mjs';

const template=await readFile(new URL('../plataforma/territorio-cache.js',import.meta.url),'utf8');
const packet={success:true,version:1,paises:[{pais_id:'ARG'}],provincias:[{provincia_id:'BUE'}],ciudades:[{ciudad_id:'DOL',ciudad_visible:'Dolores'}]};
function browser(script,box){
 let requests=0,writes=0;
 const window={};
 runInNewContext(script,{window,AbortController,setTimeout,clearTimeout,
  fetch:async()=>{requests++;return Response.json(packet);},
  localStorage:{getItem:()=>box,setItem:(_,value)=>{writes++;box=value;}}
 });
 return {load:window.GLD_CATALOGO_TERRITORIAL.load,stats:()=>({box,writes,requests})};
}

test('usa una lista anterior válida aunque lleve años guardada',async()=>{
 const b=browser(template,JSON.stringify({ts:1,data:packet}));
 assert.equal((await b.load()).ciudades[0].ciudad_visible,'Dolores');
 assert.equal(b.stats().requests,0);
});

test('el catálogo publicado actualiza solo cuando cambia la revisión',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'gld-territory-'));
 try{
  const file=join(dir,'territorio-cache.js');
  await writeFile(file,template);
  const first=await preparePublicTerritory({file,read:async()=>Response.json(packet)});
  const initial=await readFile(file,'utf8');
  const a=browser(initial);
  await a.load();
  await a.load();
  assert.deepEqual({requests:a.stats().requests,writes:a.stats().writes},{requests:0,writes:1});
  const warm=browser(initial,a.stats().box);
  await warm.load();
  assert.deepEqual({requests:warm.stats().requests,writes:warm.stats().writes},{requests:0,writes:0});

  await writeFile(file,template);
  const same=await preparePublicTerritory({file,scheduled:true,read:async url=>
   url.endsWith('.js')?new Response(initial):Response.json({...packet,updated_at:'nuevo-sello'})});
  assert.deepEqual(same,{changed:false,revision:first.revision});
  assert.equal(await readFile(file,'utf8'),template);

  const changed={...packet,ciudades:[...packet.ciudades,{ciudad_id:'TAN',ciudad_visible:'Tandil'}]};
  await preparePublicTerritory({file,scheduled:true,read:async url=>
   url.endsWith('.js')?new Response(initial):Response.json(changed)});
  const next=browser(await readFile(file,'utf8'),a.stats().box);
  assert.equal((await next.load()).ciudades[1].ciudad_visible,'Tandil');
  assert.deepEqual({requests:next.stats().requests,writes:next.stats().writes},{requests:0,writes:1});
 }finally{await rm(dir,{recursive:true,force:true});}
});

test('P4-0006: push sin cambio territorial prepara copia pero no exige despliegue',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'gld-territory-push-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const file=join(dir,'territorio-cache.js');await writeFile(file,template);
 const first=await preparePublicTerritory({file,read:async()=>Response.json(packet)});
 const published=await readFile(file,'utf8');await writeFile(file,template);
 const calls=[];
 const result=await preparePublicTerritory({file,read:async url=>{calls.push(url);return url.endsWith('.js')?new Response(published):Response.json(packet);}});
 assert.equal(result.changed,false);assert.equal(result.revision,first.revision);
 assert.equal(await readFile(file,'utf8'),published);assert.equal(calls.length,2);
 await writeFile(file,template);calls.length=0;
 const fallback=await preparePublicTerritory({file,read:async url=>{calls.push(url);return url.endsWith('.js')?new Response(published):new Response('',{status:503});}});
 assert.equal(fallback.changed,false);assert.equal(calls.length,2);
 assert.equal(await readFile(file,'utf8'),published);
});

test('la publicación urgente conserva el catálogo instalado con una lectura de Hosting',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'gld-territory-urgent-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const file=join(dir,'territorio-cache.js');await writeFile(file,template);
 const {revision}=await preparePublicTerritory({file,read:async()=>Response.json(packet)});
 const installed=await readFile(file,'utf8');
 await writeFile(file,template);
 const calls=[];
 const result=await preparePublicTerritory({file,preserve:true,read:async url=>{calls.push(url);return new Response(installed);}});
 assert.equal(calls.length,1);
 assert.equal(new URL(calls[0]).hostname,'anunciantes-guialocal.web.app');
 assert.deepEqual(result,{changed:false,revision});
 assert.equal(await readFile(file,'utf8'),installed);
});

test('el push conserva el catálogo instalado y el corte incorpora País y Provincia',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'gld-territory-cut-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const file=join(dir,'territorio-cache.js');
 const changed={...packet,paises:[...packet.paises,{pais_id:'UY'}],
  provincias:[...packet.provincias,{provincia_id:'MO',pais_id:'UY'}]};
 await writeFile(file,template);
 await preparePublicTerritory({file,read:async()=>Response.json(packet)});
 const installed=await readFile(file,'utf8');
 await writeFile(file,template);
 const calls=[];
 const read=async url=>{calls.push(url);return url.endsWith('.js')?new Response(installed):Response.json(changed);};
 const workflow=await readFile(new URL('../.github/workflows/firebase-hosting-merge.yml',import.meta.url),'utf8');
 assert.doesNotMatch(workflow,/^\s*cron:/m, "Hosting no debe reactivar el corte programado retirado");
 assert.match(workflow,/workflow_dispatch:/);
 const {ultimoCorte}=await import('../scripts/aplicar-corte-paquetes-ciudad.mjs');
 assert.equal(ultimoCorte(Date.parse('2026-11-27T04:21:00Z')),Date.parse('2026-11-27T04:00:00Z'));
 assert.equal(ultimoCorte(Date.parse('2026-11-27T03:59:59Z')),Date.parse('2026-11-26T16:00:00Z'));
 assert.equal(ultimoCorte(Date.parse('2026-11-27T15:59:59Z')),Date.parse('2026-11-27T04:00:00Z'));
 assert.equal(ultimoCorte(Date.parse('2026-11-27T16:00:00Z')),Date.parse('2026-11-27T16:00:00Z'));
 assert.match(workflow,/territorio-cache\.js --scheduled --stage-unchanged --data-only[\s\S]*?else\s+node scripts\/prepare-public-territory\.mjs hosting-public\/plataforma\/territorio-cache\.js --preserve/);
 assert.equal((await preparePublicTerritory({file,read,preserve:true})).changed,false);
 assert.equal(await readFile(file,'utf8'),installed);
 assert.equal(calls.length,1);
 await writeFile(file,template);
 calls.length=0;
 assert.equal((await preparePublicTerritory({file,read,scheduled:true})).changed,true);
 assert.equal(calls.length,2);
 const user=browser(await readFile(file,'utf8'));
 const data=await user.load();
 assert.equal(data.paises.at(-1).pais_id,'UY');
 assert.equal(data.provincias.at(-1).pais_id,'UY');
 assert.equal(user.stats().requests,0);
});

test('corte de datos conserva el código del catálogo activo y cambia sólo las instantáneas',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'gld-territory-data-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const file=join(dir,'territorio-cache.js');await writeFile(file,template);
 await preparePublicTerritory({file,read:async()=>Response.json(packet)});
 const active=(await readFile(file,'utf8')).replace('/* GLD_CITY_BOOKS */ {}','/* GLD_CITY_BOOKS */ JSON.parse("{}")')+'\n// código instalado distinto de main\n';
 const changed={...packet,ciudades:[...packet.ciudades,{ciudad_id:'TAN',ciudad_visible:'Tandil'}]};
 const requests=[];
 const result=await preparePublicTerritory({file,scheduled:true,stageUnchanged:true,dataOnly:true,read:async url=>{requests.push(url);return url.endsWith('.js')?new Response(active,{headers:{etag:'W/"'+'c'.repeat(64)+'-br"'}}):Response.json(changed);}});
 assert.equal(result.changed,true);assert.equal(result.territoryHash,createHash('sha256').update(gzipSync(active)).digest('hex'),'huella calculada del contenido, no del ETag');assert.equal(requests.length,2);
 const text=await readFile(file,'utf8');assert(text.includes('// código instalado distinto de main'));assert(text.includes('/* GLD_CITY_BOOKS */ {}'));
 assert.equal((await browser(text).load()).ciudades.length,2);
});

test('etiqueta única: edición compartida, homónimos, datos antiguos y origen administrativo sin red',async()=>{
 const formatter=await readFile(new URL('../plataforma/ciudad-etiqueta.js',import.meta.url),'utf8');
 const catalog={success:true,ciudades:[
  {ciudad_id:'DOL',ciudad_visible:'Dolores',provincia_id:'BUE',pais_id:'ARG'},
  {ciudad_id:'DOL-U',ciudad_visible:'Dolores',provincia_id:'MON',pais_id:'URY'}
 ],provincias:[
  {provincia_id:'BUE',nombre:'Buenos Aires',pais_id:'ARG'},
  {provincia_id:'MON',nombre:'Montevideo',pais_id:'URY'}
 ],paises:[{pais_id:'ARG',nombre:'Argentina'},{pais_id:'URY',nombre:'Uruguay'}]};
 let reads=0,requests=0,writes=0;
 const window={};
 runInNewContext(template,{window,localStorage:{getItem(){reads++;return JSON.stringify({data:catalog});},setItem(){writes++;}},fetch(){requests++;throw Error('No corresponde consultar la red');}});
 runInNewContext(formatter,{window});
 const label=window.GLD_CIUDAD_ETIQUETA.label;
 assert.equal(label('DOL'),'DOLORES - BUENOS AIRES - ARGENTINA');
 assert.equal(label({ciudad_id:'DOL',ciudad:'Otra',provincia:'Incorrecta',pais:'Otro'}),'DOLORES - BUENOS AIRES - ARGENTINA');
 assert.equal(label('DOL-U'),'DOLORES - MONTEVIDEO - URUGUAY');
 assert.equal(label({ciudad:'Fuera',provincia:'Salta',pais:'Argentina'}),'FUERA - SALTA - ARGENTINA');
 assert.equal(label('DESCONOCIDA'),'CIUDAD SIN INFORMAR - PROVINCIA SIN INFORMAR - PAÍS SIN INFORMAR');
 assert.equal(label({ciudad_id:'X',ciudad:'X'}),'CIUDAD SIN INFORMAR - PROVINCIA SIN INFORMAR - PAÍS SIN INFORMAR');
 assert.equal(window.GLD_CIUDAD_ETIQUETA.provinceLabel({ciudad_id:'X',nombre:'Ciudad'}),'PROVINCIA SIN INFORMAR - PAÍS SIN INFORMAR');
 assert.equal(window.GLD_CIUDAD_ETIQUETA.provinceLabel('BUE'),'BUENOS AIRES - ARGENTINA');
 assert.equal(window.GLD_CIUDAD_ETIQUETA.provinceLabel({provincia_id:'INTERNA',nombre:'INTERNA'}),'PROVINCIA SIN INFORMAR - PAÍS SIN INFORMAR');
 assert.equal(window.GLD_CIUDAD_ETIQUETA.initialLabel('DOL'),'DOLORES - BUENOS AIRES');
 assert.equal(window.GLD_CIUDAD_ETIQUETA.initialLabel('DOL-U'),'DOLORES - MONTEVIDEO');
 const inicio=await readFile(new URL('../plataforma/inicio.html',import.meta.url),'utf8');
 assert.match(inicio,/GLD_CIUDAD_ETIQUETA\.initialLabel\(c\)/);
 assert.match(inicio,/banderaSrc\(c\)/);
 assert.equal(label('VIRTUAL'),'VIRTUAL · SIN CIUDAD FÍSICA');
 assert.equal(label('DOL',{...catalog,ciudades:[{...catalog.ciudades[0],ciudad_visible:'Nombre administrativo'}]}),'NOMBRE ADMINISTRATIVO - BUENOS AIRES - ARGENTINA');
 assert.equal(requests,0);
 assert.equal(writes,0);
 assert.equal(reads,1);
 const large={...catalog,ciudades:Array.from({length:5000},(_,i)=>({ciudad_id:'ID-'+i,ciudad_visible:'Ciudad '+i,provincia_id:'BUE',pais_id:'ARG'}))};
 for(let i=0;i<5000;i++)assert.equal(label('ID-'+i,large),`CIUDAD ${i} - BUENOS AIRES - ARGENTINA`);
 assert.equal(requests,0);assert.equal(writes,0);assert.equal(reads,1);
 assert.equal(label({nombre:'Ciudad sin provincia'}),'CIUDAD SIN PROVINCIA - PROVINCIA SIN INFORMAR - PAÍS SIN INFORMAR');
 assert.equal(label({ciudad_id:'IGUAL',ciudad_visible:'IGUAL'}),'IGUAL - PROVINCIA SIN INFORMAR - PAÍS SIN INFORMAR');
});


test('un módulo embebido reutiliza la copia territorial de Carcasa sin volver a cargarla',async()=>{
 const formatter=await readFile(new URL('../plataforma/ciudad-etiqueta.js',import.meta.url),'utf8');
 const parent={GLD_CATALOGO_TERRITORIAL:{snapshot:()=>({ciudades:[{ciudad_id:'A',ciudad_visible:'Dolores',provincia_id:'P',pais_id:'N'}],provincias:[{provincia_id:'P',nombre:'Buenos Aires',pais_id:'N'}],paises:[{pais_id:'N',nombre:'Argentina'}]})}};
 const window={parent,GLD_CATALOGO_TERRITORIAL:{snapshot(){throw Error('No corresponde otra lectura de catálogo')}}};
 runInNewContext(formatter,{window});
 assert.equal(window.GLD_CIUDAD_ETIQUETA.label('A'),'DOLORES - BUENOS AIRES - ARGENTINA');
});


test('selector inicial: recursos locales para 249 códigos ISO y Kosovo, sin consultas ni pérdida de identidad',async()=>{
 const inicio=await readFile(new URL('../plataforma/inicio.html',import.meta.url),'utf8');
 const formatter=await readFile(new URL('../plataforma/ciudad-etiqueta.js',import.meta.url),'utf8');
 const source=inicio.slice(inicio.indexOf('const BANDERAS_ISO='),inicio.indexOf('function mostrarBanderaSeleccionada'));
 const window={};let requests=0;
 const ctx={window,fetch(){requests++;throw Error('No corresponde una consulta de banderas');}};
 runInNewContext(formatter,ctx);
 const flags=runInNewContext('let paisesPorId=new Map();'+source+';({paisCodigo,banderaSrc,banderaAlt,etiqueta,CODIGOS_BANDERA,set:p=>{paisesPorId=new Map(p.map(x=>[x.pais_id,x]));}})',ctx);
 const codes=[...new Set(flags.CODIGOS_BANDERA.values())];
 assert.equal(codes.length,250);
 for(const code of codes){
  const path=flags.banderaSrc({pais_id:code});
  assert.equal(path,'/plataforma/assets/app/bandera-v1-'+code.toLowerCase()+'.svg');
  const svg=await readFile(new URL('..'+path,import.meta.url),'utf8');
  assert.match(svg,/<svg\b/);assert.doesNotMatch(svg,/<script|<foreignObject|(?:href|xlink:href)=["']https?:/i);
 }
 for(const [id,code] of [['ARG','AR'],['BRA','BR'],['URY','UY'],['CHL','CL'],['PRY','PY'],['BOL','BO'],['MEX','MX'],['ESP','ES']])assert.equal(flags.paisCodigo({pais_id:id}),code);
 flags.set([{pais_id:'PAIS_uuid_1',nombre:'Uruguay'},{pais_id:'PAIS_uuid_2',nombre:'Chile'},{pais_id:'PAIS_uuid_3',nombre:'Estados Unidos de América'}]);
 assert.equal(flags.paisCodigo({pais_id:'PAIS_uuid_1',pais_visible:'Argentina'}),'UY');
 assert.equal(flags.paisCodigo({pais_id:'PAIS_uuid_2'}),'CL');
 assert.equal(flags.paisCodigo({pais_id:'PAIS_uuid_3'}),'US');
 assert.equal(flags.paisCodigo({pais_id:'otro',pais:'Brasil'}),'BR');
 assert.equal(flags.banderaSrc({pais_id:'desconocido'}),'/plataforma/assets/app/bandera-v1-xx.svg');
 assert.match(await readFile(new URL('../plataforma/assets/app/bandera-v1-xx.svg',import.meta.url),'utf8'),/<svg\b/);
 const cat={ciudades:[{ciudad_id:'DOL',ciudad_visible:'Dolores',provincia_id:'BA',pais_id:'ARG'},{ciudad_id:'DOL-UY',ciudad_visible:'Dolores',provincia_id:'MON',pais_id:'PAIS_uuid_1'}],provincias:[{provincia_id:'BA',nombre:'Buenos Aires',pais_id:'ARG'},{provincia_id:'MON',nombre:'Montevideo',pais_id:'PAIS_uuid_1'}],paises:[{pais_id:'ARG',nombre:'Argentina'},{pais_id:'PAIS_uuid_1',nombre:'Uruguay'}]};
 window.GLD_CIUDAD_ETIQUETA.set(cat);
 assert.equal(flags.etiqueta(cat.ciudades[0]),'DOLORES - BUENOS AIRES');
 assert.equal(flags.etiqueta(cat.ciudades[1]),'DOLORES - MONTEVIDEO');
 assert.equal(flags.banderaSrc(cat.ciudades[0]).endsWith('-ar.svg'),true);
 assert.equal(flags.banderaSrc(cat.ciudades[1]).endsWith('-uy.svg'),true);
 assert.equal(window.GLD_CIUDAD_ETIQUETA.label('DOL-UY'),'DOLORES - MONTEVIDEO - URUGUAY');
 assert.equal(requests,0);
});

test('GH sincroniza la etiqueta de sesión sólo con altas, cambios y bajas confirmados',async()=>{
 const html=await readFile(new URL('../plataforma/administracion.html',import.meta.url),'utf8');
 const formatter=await readFile(new URL('../plataforma/ciudad-etiqueta.js',import.meta.url),'utf8');
 const extract=(from,to)=>{const start=html.indexOf(from),end=html.indexOf(to,start);assert(start>=0&&end>start);return html.slice(start,end);};
 let requests=0,reply,ok=true,selected='DOL',typed='Dolores nueva';
 const controls={value:'',disabled:false,textContent:'',matches:()=>false,replaceChildren(){}};
 const city={get value(){return selected;},set value(v){selected=v;}};
 const window={};
 const context={window,console,esc:String,TOKEN:'fixture',TERRITORY_API_ORIGIN:'https://fixture.invalid',CSS:{escape:String},
  document:{getElementById:id=>id==='ciuSelect'?city:id==='ghTerrPais'?{...controls,value:'AR'}:id==='ghTerrProv'?{...controls,value:'BA'}:id==='evCiudad'||id==='anuCiudad'?null:{...controls},querySelector:s=>s.includes('nombre')?{...controls,value:typed}:null,querySelectorAll:()=>[]},
  fetch:async()=>{requests++;return {ok,json:async()=>reply};},confirm:()=>true,prompt:()=>typed,alert:()=>{}};
 runInNewContext(formatter,context);
 const api=runInNewContext(`
 let GH_CITIES=[],GH_COUNTRIES=[],GH_PROVINCES=[],GH_TERRITORY_PENDING195=null;
 const GH_CITY_EDIT_PENDING=new Set(),GH_TERRITORY_PENDING=new Set(),GH_ADMIN_ACCESS={rol:'SUPERADMIN_PRINCIPAL'};
 const ghInvalidarCatalogoPublicoCiudades=()=>{},ghRenderCiudades=()=>{},ghRenderCiudadEdicion=()=>{},ghTerrFormulario=()=>{};
 let GH_TERR_DETAIL_ID='DOL';
 ${extract('function ghTerritoryApply195(','let GH_TERRITORY_PENDING195=')}
 ${extract('function ghTerrIdOf(','function ghTerrOptions(')}
 ${extract('function ghTerrPaisId(','function ghRenderBusquedaCiudades(')}
 ${extract('function ghTerrCiudadDetalle(','function ghRenderCiudadEdicion(')}
 ${extract('async function ghCambiarEstadoCiudad(','function ghRenderTodo(')}
 ${extract('async function ghGuardarTerritorio(','async function buscarSus(')}
 ;({apply:ghTerritoryApply195,save:ghGuardarTerritorio,toggle:ghCambiarEstadoCiudad,remove:ghEliminarCiudad146})
 `,context);
 const country={pais_id:'AR',nombre:'Argentina'},province={provincia_id:'BA',pais_id:'AR',nombre:'Buenos Aires'},old={ciudad_id:'DOL',nombre:'Dolores',pais_id:'AR',provincia_id:'BA',activa:true};
 api.apply({ciudades:[old],paises:[country],provincias:[province]});
 const label=window.GLD_CIUDAD_ETIQUETA.label;
 assert.equal(label('DOL'),'DOLORES - BUENOS AIRES - ARGENTINA');
 reply={success:true,ciudad:{...old,nombre:typed}};
 await api.save('ciudad','edit',old);
 assert.equal(label(old),'DOLORES NUEVA - BUENOS AIRES - ARGENTINA');
 typed='Provincia nueva';reply={success:true,provincia:{...province,nombre:typed}};
 await api.save('provincia','edit',province);
 assert.equal(label('DOL'),'DOLORES NUEVA - PROVINCIA NUEVA - ARGENTINA');
 typed='País nuevo';reply={success:true,pais:{...country,nombre:typed}};
 await api.save('pais','edit',country);
 assert.equal(label('DOL'),'DOLORES NUEVA - PROVINCIA NUEVA - PAÍS NUEVO');
 typed='Ciudad alta';reply={success:true,ciudad:{...old,ciudad_id:'NEW',nombre:typed}};
 await api.save('ciudad','NEW');
 assert.equal(label('NEW'),'CIUDAD ALTA - PROVINCIA NUEVA - PAÍS NUEVO');
 typed='Nombre rechazado';reply={success:false};ok=false;
 await api.save('ciudad','edit',reply.ciudad||old);
 assert.equal(label('DOL'),'DOLORES NUEVA - PROVINCIA NUEVA - PAÍS NUEVO');
 ok=true;reply={success:true,ciudad:{...old,nombre:'Dolores nueva',activa:false}};
 await api.toggle();
 assert.equal(label('DOL'),'DOLORES NUEVA - PROVINCIA NUEVA - PAÍS NUEVO');
 reply={success:true,eliminada:true};
 await api.remove();
 assert.equal(label('DOL'),'CIUDAD SIN INFORMAR - PROVINCIA SIN INFORMAR - PAÍS SIN INFORMAR');
 assert.equal(label('NEW'),'CIUDAD ALTA - PROVINCIA NUEVA - PAÍS NUEVO');
 assert.equal(requests,7,'Sólo las siete solicitudes de mutación/inventario existentes; ninguna de sincronización');
});


test('cambios confirmados de etiquetas entre ventanas del mismo origen, sin red',async()=>{
 const code=await readFile(new URL('../plataforma/ciudad-etiqueta.js',import.meta.url),'utf8');
 // Dos recorridos: catálogo legado sin sello y cambios confirmados con los
 // sellos que devuelve el Worker. El reloj del ensayo no depende del runner.
 for(const stamped of [false,true]){
  const peers=[];let requests=0,messages=0,now=Date.parse('2026-12-08T01:00:00Z');
  const baseline=now;
  class Channel{constructor(name){this.name=name;peers.push(this);}postMessage(data){messages++;for(const peer of peers)if(peer!==this&&peer.name===this.name)peer.onmessage?.({data:structuredClone(data)});}}
  const open=()=>{const window={BroadcastChannel:Channel};runInNewContext(code,{window,Date:{now:()=>now,parse:Date.parse},fetch(){requests++;throw Error('red no permitida');}});return window.GLD_CIUDAD_ETIQUETA;};
  const confirmed=row=>stamped?{...row,actualizado_en:new Date(now).toISOString()}:row;
  const a=open(),b=open();const city={ciudad_id:'DOL',nombre:'Dolores',provincia_id:'BA',pais_id:'AR'};
  const catalog={ciudades:[city],provincias:[{provincia_id:'BA',nombre:'Buenos Aires',pais_id:'AR'}],paises:[{pais_id:'AR',nombre:'Argentina'}],...(stamped?{updated_at:new Date(baseline).toISOString()}:{})};
  a.set(catalog);now++;b.set(catalog);
  // En el caso sellado, el primer cambio coincide con la marca local del
  // receptor: la fecha de servidor posterior a la edición debe prevalecer.
  if(!stamped)now++;
  a.publish('ciudad','DOL',confirmed({...city,nombre:'Dolores nueva'}));assert.equal(b.label(city),'DOLORES NUEVA - BUENOS AIRES - ARGENTINA');
  peers[1].onmessage({data:{kind:'ciudad',id:'DOL',row:{...city,nombre:'Nombre antiguo'},at:baseline,serverAt:stamped?baseline:0}});
  assert.equal(b.label(city),'DOLORES NUEVA - BUENOS AIRES - ARGENTINA','Un mensaje anterior no puede revertir un cambio confirmado');
  now++;a.publish('provincia','BA',confirmed({provincia_id:'BA',nombre:'Provincia nueva',pais_id:'AR'}));assert.equal(b.label(city),'DOLORES NUEVA - PROVINCIA NUEVA - ARGENTINA');
  now++;b.publish('pais','AR',confirmed({pais_id:'AR',nombre:'País nuevo'}));assert.equal(a.label(city),'DOLORES NUEVA - PROVINCIA NUEVA - PAÍS NUEVO');
  now++;a.publish('ciudad','DOL',null);assert.equal(b.label(city),'CIUDAD SIN INFORMAR - PROVINCIA SIN INFORMAR - PAÍS SIN INFORMAR');
  assert.equal(messages,4,'Una notificación local por cambio, sin reemisiones');
  assert.equal(requests,0);
 }
});


test('etiquetas ya renderizadas y catálogo autorizado posterior',async()=>{
 const code=await readFile(new URL('../plataforma/ciudad-etiqueta.js',import.meta.url),'utf8');
 const peers=[];let requests=0,now=100;
 class Channel{constructor(name){this.name=name;peers.push(this);}postMessage(data){for(const peer of peers)if(peer!==this&&peer.name===this.name)peer.onmessage?.({data:structuredClone(data)});}}
 const open=()=>{const nodes=[];const window={BroadcastChannel:Channel,document:{querySelectorAll:()=>nodes}};runInNewContext(code,{window,Date:{now:()=>now,parse:Date.parse},fetch(){requests++;throw Error('red no permitida');}});return {api:window.GLD_CIUDAD_ETIQUETA,node(){const n={textContent:'',setAttribute(k,v){this[k]=v},getAttribute(k){return this[k]}};nodes.push(n);return n;}};};
 const a=open(),b=open(),city={ciudad_id:'DOL',nombre:'Dolores',provincia_id:'BA',pais_id:'AR'};
 const catalog={ciudades:[city],provincias:[{provincia_id:'BA',nombre:'Buenos Aires',pais_id:'AR'}],paises:[{pais_id:'AR',nombre:'Argentina'}]};
 a.api.set(catalog);b.api.set(catalog);const n=b.node();b.api.bind(n,city);assert.equal(n.textContent,'DOLORES - BUENOS AIRES - ARGENTINA');
 now=101;a.api.publish('ciudad','DOL',{...city,nombre:'Dolores nueva'});assert.equal(n.textContent,'DOLORES NUEVA - BUENOS AIRES - ARGENTINA');
 now=102;b.api.set({...catalog,ciudades:[{...city,nombre:'Dolores oficial'}]});assert.equal(n.textContent,'DOLORES OFICIAL - BUENOS AIRES - ARGENTINA');
 peers[1].onmessage({data:{kind:'ciudad',id:'DOL',row:{...city,nombre:'Nombre antiguo'},at:101}});assert.equal(n.textContent,'DOLORES OFICIAL - BUENOS AIRES - ARGENTINA');
 now=103;a.api.publish('provincia','BA',{provincia_id:'BA',nombre:'Provincia nueva',pais_id:'AR'});assert.equal(n.textContent,'DOLORES OFICIAL - PROVINCIA NUEVA - ARGENTINA');assert.equal(requests,0);
});


test('catálogos con sello del servidor no retroceden y una edición confirmada posterior conserva precedencia',async()=>{
 const code=await readFile(new URL('../plataforma/ciudad-etiqueta.js',import.meta.url),'utf8');const window={};
 runInNewContext(code,{window});const a=window.GLD_CIUDAD_ETIQUETA;
 const city={ciudad_id:'DOL',nombre:'Dolores',provincia_id:'BA',pais_id:'AR'},catalog={ciudades:[city],provincias:[{provincia_id:'BA',nombre:'Buenos Aires',pais_id:'AR'}],paises:[{pais_id:'AR',nombre:'Argentina'}]};
 const base={...catalog,updated_at:'2026-12-08T01:00:00Z'};a.set(base);
 a.publish('ciudad','DOL',{...city,nombre:'Confirmado',actualizado_en:'2026-12-08T02:00:00Z'});
 a.set({...base,updated_at:'2026-12-08T01:30:00Z'});assert.equal(a.label(city),'CONFIRMADO - BUENOS AIRES - ARGENTINA');
 a.set({...catalog,updated_at:'2026-12-08T03:00:00Z',ciudades:[{...city,nombre:'Autorizado'}]});assert.equal(a.label(city),'AUTORIZADO - BUENOS AIRES - ARGENTINA');
 a.set(base);assert.equal(a.label(city),'AUTORIZADO - BUENOS AIRES - ARGENTINA');
});


test('opciones de sedes y lugares mantienen su identidad no territorial',async()=>{
 const html=await readFile(new URL('../plataforma/login.html',import.meta.url),'utf8');const start=html.indexOf('function actividadesLugarOptions_('),end=html.indexOf('function actividadesCrearHorarioCard_',start);assert(start>=0&&end>start);
 const options=runInNewContext(html.slice(start,end)+';actividadesLugarOptions_', {actividadesState:{sedes:[{sede_id:'S1',ciudad_id:'DOL'}],lugares:[{lugar_id:'L1',ciudad_id:'DOL',nombre:'Lugar real'}]},actividadesSedeLabel_:()=> 'Sede real',actividadesOptionEscape_:String});
 assert.match(options('SEDE','DOL','S1'),/<option value="S1" selected>Sede real<\/option>/);
 assert.match(options('LUGAR','DOL','L1'),/<option value="L1" selected>Lugar real<\/option>/);
});


test('cabecera pública: ciudad principal y provincia-país vinculados a la misma autoridad',async()=>{
 const formatter=await readFile(new URL('../plataforma/ciudad-etiqueta.js',import.meta.url),'utf8');
 const html=await readFile(new URL('../plataforma/carcasa.html',import.meta.url),'utf8');
 const nodes=[];
 function node(){const attrs=new Map();const n={textContent:'',setAttribute:(k,v)=>attrs.set(k,v),getAttribute:k=>attrs.get(k),removeAttribute:k=>attrs.delete(k)};nodes.push(n);return n;}
 const window={document:{querySelectorAll:()=>nodes.filter(n=>n.getAttribute('data-gld-territory'))}};
 runInNewContext(formatter,{window});const api=window.GLD_CIUDAD_ETIQUETA;
 const c={ciudad_id:'DOL',ciudad_visible:'Dolores',provincia_id:'BA',pais_id:'AR'};
 const catalog={ciudades:[c],provincias:[{provincia_id:'BA',nombre:'Buenos Aires',pais_id:'AR'}],paises:[{pais_id:'AR',nombre:'Argentina'}]};
 api.set(catalog);const title=node(),sub=node();
 api.bind(title,c,'cityOnly');api.bind(sub,c,'cityContext');
 assert.equal(title.textContent,'DOLORES');assert.equal(sub.textContent,'BUENOS AIRES - ARGENTINA');
 api.set({...catalog,ciudades:[{...c,ciudad_visible:'Dolores nueva'}],provincias:[{...catalog.provincias[0],nombre:'Provincia nueva'}]});
 assert.equal(title.textContent,'DOLORES NUEVA');assert.equal(sub.textContent,'PROVINCIA NUEVA - ARGENTINA');
 assert.equal(api.label(c),'DOLORES NUEVA - PROVINCIA NUEVA - ARGENTINA');
 api.bind(title,'VIRTUAL','cityOnly');api.bind(sub,'VIRTUAL','cityContext');
 assert.equal(title.textContent,'VIRTUAL · SIN CIUDAD FÍSICA');assert.equal(sub.textContent,'');
 assert.ok(html.includes("bind(titulo,territorioCabecera,'cityOnly')"));assert.ok(html.includes("bind(sub,territorioCabecera,'cityContext')"));
});
