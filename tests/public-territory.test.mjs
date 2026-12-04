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
const cut=Date.UTC(2026,11,4,4);
function browser(script,box,served=packet,cutoff=cut){
 let requests=0,writes=0;
 const window={};
 runInNewContext(script,{window,AbortController,setTimeout,clearTimeout,
  fetch:async()=>{requests++;if(!served)throw Error('corte inaccesible');return Response.json(served,{headers:{'X-GLD-Publication-Cutoff':String(cutoff)}});},
  localStorage:{getItem:()=>box,setItem:(_,value)=>{writes++;box=value;}}
 });
 return {load:window.GLD_CATALOGO_TERRITORIAL.load,stats:()=>({box,writes,requests})};
}

test('usa una lista anterior válida aunque lleve años guardada',async()=>{
 const b=browser(template,JSON.stringify({cutoff:1,data:packet}),null);
 assert.equal((await b.load()).ciudades[0].ciudad_visible,'Dolores');
 assert.equal(b.stats().requests,1);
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
  assert.deepEqual({requests:a.stats().requests,writes:a.stats().writes},{requests:1,writes:1});
  const warm=browser(initial,a.stats().box);
  await warm.load();
  assert.deepEqual({requests:warm.stats().requests,writes:warm.stats().writes},{requests:1,writes:0});

  await writeFile(file,template);
  const same=await preparePublicTerritory({file,scheduled:true,read:async url=>
   url.endsWith('.js')?new Response(initial):Response.json({...packet,updated_at:'nuevo-sello'})});
  assert.deepEqual(same,{changed:false,revision:first.revision});
  assert.equal(await readFile(file,'utf8'),template);

  const changed={...packet,ciudades:[...packet.ciudades,{ciudad_id:'TAN',ciudad_visible:'Tandil'}]};
  await preparePublicTerritory({file,scheduled:true,read:async url=>
   url.endsWith('.js')?new Response(initial):Response.json(changed)});
  const candidate=await readFile(file,'utf8');
  assert.equal((await browser(candidate,undefined,packet).load()).ciudades.length,1,'Hosting anticipó un archivo, el navegador usa el corte antiguo');
  await assert.rejects(browser(candidate,undefined,null).load(),/corte inaccesible/);
  const next=browser(candidate,a.stats().box,changed,cut+86400000);
  assert.equal((await next.load()).ciudades[1].ciudad_visible,'Tandil');
  assert.deepEqual({requests:next.stats().requests,writes:next.stats().writes},{requests:1,writes:1});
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
 assert.equal(ultimoCorte(Date.parse('2026-11-27T03:59:59Z')),Date.parse('2026-11-26T04:00:00Z'));
 assert.match(workflow,/prepare-public-territory\.mjs hosting-public\/plataforma\/territorio-cache\.js --preserve/);
 assert.doesNotMatch(workflow,/--scheduled|publicar-paquetes-ciudad\.mjs (?:cut|commit)\b/);
 const runtime=await readFile(new URL('../scripts/publicacion-worker-runtime.mjs',import.meta.url),'utf8');
 assert.match(runtime,/preparePublicTerritory\(\{[^\n]*scheduled:true[^\n]*dataOnly:true/);
 assert.equal((await preparePublicTerritory({file,read,preserve:true})).changed,false);
 assert.equal(await readFile(file,'utf8'),installed);
 assert.equal(calls.length,1);
 await writeFile(file,template);
 calls.length=0;
 assert.equal((await preparePublicTerritory({file,read,scheduled:true})).changed,true);
 assert.equal(calls.length,2);
 const user=browser(await readFile(file,'utf8'),undefined,changed);
 const data=await user.load();
 assert.equal(data.paises.at(-1).pais_id,'UY');
 assert.equal(data.provincias.at(-1).pais_id,'UY');
 assert.equal(user.stats().requests,1);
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
 assert.equal((await browser(text,undefined,changed).load()).ciudades.length,2);
});

test('el endpoint territorial público sólo lee el último catálogo confirmado por el coordinador',async()=>{
 const bridge=await readFile(new URL('../scripts/publicacion-worker-bridge.txt',import.meta.url),'utf8');
 const start=bridge.indexOf('async function publishedTerritory232(');
 assert(start>=0);
 const data={success:true,ciudades:[{ciudad_id:'DOL'}],paises:[],provincias:[]};
 const cutoff=Date.UTC(2026,11,1,4);
 let edition={cutoff,data};const calls=[];
 const route=Function('hasCityBookActor','cityBookSharedState','EMP_AREAS109','json',
  bridge.slice(start)+';return publishedTerritory232;')(
   env=>env.enabled,async (env,request)=>{calls.push(request);return edition;},['Salud'],
   (body,status,headers)=>Response.json(body,{status,headers}));
 const env={enabled:true};
 const territory=await route('/territory/public',env);
 assert.equal(territory.headers.get('X-GLD-Publication-Cutoff'),String(cutoff));
 assert.deepEqual(await territory.json(),data);
 const employment=await route('/empleo/catalogo',env);
 assert.deepEqual((await employment.json()).ciudades,data.ciudades);
 assert.deepEqual(calls,[{op:'city-book-territory232'},{op:'city-book-territory232'}]);
 edition={};
 assert.equal((await route('/territory/public',env)).status,503);
 assert.equal((await route('/territory/public',{})).status,503);
});
