import assert from 'node:assert/strict';
import worker from './worker-instrumentado.mjs';
import {env,rows,seed,ok,original,prepare,setOwner,allOperations} from './fixture-guardado270.mjs';

try{
 const start='2026-01-01',end='2029-01-01',month=new Date(Date.now()-10800000).toISOString().slice(0,7);
 const grant={habilitada:true,reglas_version:147,modalidad:'CAMPANIA',posiciones:0,activas_max:10,permite_imagen:true,permite_carrusel:true,permite_short:true,ciudades_sin_limite:true,cobertura_tipo:'TODAS',ciudades_ids:[],ubicaciones_ids:['U'],vigente_desde:start,vigente_hasta:end,excepcion_motivo:'Interés público'};
 seed('anunciantes_administracion','A',{nivel:6,aprobado:true,funcionalidades:'PUBLICIDAD',funcionalidades_config:{PUBLICIDAD:{reglas_version:147,modalidad:'TRIMESTRAL',formatos_publicidad:{publicidad_short:10,publicidad_imagen:10,publicidad_carrusel:10},ciudades_sin_limite:true,tipo_historico:'COMERCIAL',tipos_publicidad:{COMERCIAL:{habilitada:true},INTERES_PUBLICO:grant}}}});
 const media=[{publicidad_id:'P',media_id:'P:0',url:'https://youtu.be/12345678901',poster:'',tipo_media:'SHORT',orden:1,activo:true}],segmentacion=[{publicidad_id:'P',segmentacion_id:'P:D:U:GENERAL',ciudad_id:'D',ubicacion_id:'U',categoria_id:'GENERAL',categoria_key:'U:GENERAL',activo:true}];
 seed('publicidades','P',{anunciante_id:'A',publicidad_id:'P',nombre_interno:'Campaña',titulo:'Campaña',estado:'ACTIVA',estado_moderacion:'PUBLICADO',revision_adulto:'NO_APLICA',contenido_adulto:false,aprobado:true,formato:'SHORT',nivel:6,relaciones_version:2,legacy_children:false,contrato_version147:147,creado:'2026-10-12T12:00:00.000Z',actualizado:'2026-10-12T12:00:00.000Z',vigente_desde:start,vigente_hasta:end,tipo_publicidad:'COMERCIAL',media,segmentacion,tags:[],cta_texto:'',cta_tipo:'',cta_destino:'',contenido_id:''});
 const ids=['P','Q','R','S','T'];
 for(const id of ids.slice(1)){
  const base=structuredClone(rows.get('publicidades/P'));
  seed('publicidades',id,{...base,id,publicidad_id:id,media:media.map(m=>({...m,publicidad_id:id,media_id:id+':0'})),segmentacion:segmentacion.map(s=>({...s,publicidad_id:id,segmentacion_id:id+':D:U:GENERAL'}))});
 }
 const d={ciudad_id:'D',pais_id:'AR',provincia_id:'BA',ciudad_visible:'DOLORES',activo:true};
 const e={...d,ciudad_id:'E',ciudad_visible:'OTRA'};
 seed('ciudades','D',d);seed('ciudades','E',e);seed('ciudades','X',{...d,ciudad_id:'X',activa:false,eliminada:true,eliminacion_en_curso:true});
 for(const scope of ['admin','public']){
  const packet=JSON.parse(await env.GLD_CACHE_KV.get('territorio:'+scope+':v1'));
  packet.ciudades=[d,e];await env.GLD_CACHE_KV.put('territorio:'+scope+':v1',JSON.stringify(packet));
 }
 const initial={anunciante_id:'A',mes:month,guardadas:ids,activas:ids,iniciales_usadas:ids.length,renovadas:[],ediciones:{},reactivaciones:[]};
 seed('publicidad_estado','A',initial);
 await env.GLD_CACHE_KV.put('publicity:usage:v101:A',JSON.stringify(initial));
 await prepare();
 const token=(await ok('owner','/suscriptores',{action:'login',mail:'persona@test.invalid',clave:'test-password'})).j.token;
 setOwner(token);
 const terms=(await ok('owner','/advertiser/terms')).j;
 const version=terms.actual?.version||terms.terms?.version||'2026-10-11';
 await ok('owner','/advertiser/terms',{aceptada:true,version,hash:terms.actual?.hash||terms.terms?.hash});
 // Simula la autoridad territorial histórica sin metadatos de revisión, sin
 // cambiar el catálogo público ni el contenido de la pieza.
 const territory='territory-actions-v138',sql=env.GLD_PUBLIC_CACHE.get(territory).state.storage.sql;
 const snap=JSON.parse(sql.exec('SELECT value FROM shared_action138 WHERE slot=1')[0].value);
 snap.packets.admin.ciudades=[d,e];snap.packets.public.ciudades=[d,e];
 delete snap.packets.admin.catalog_complete267;delete snap.packets.admin.catalog_source_versions267;
 sql.exec('UPDATE shared_action138 SET value=? WHERE slot=1',JSON.stringify(snap));env.GLD_PUBLIC_CACHE.evict(territory);
 const mockFetch=globalThis.fetch,commits=[];let territorial=0,preparations=0,fail=false;
 globalThis.fetch=async(url,options={})=>{
  if(String(url).endsWith(':beginTransaction'))territorial++;
  if(/\/documents\/ciudades\?/.test(String(url))&&(options.method||'GET')==='GET')preparations++;
  if(String(url).endsWith(':commit')&&options.body){
   const body=JSON.parse(options.body);
   if(body.writes.some(w=>w.update?.name.includes('/publicidades/'))){
    commits.push(structuredClone(body));
    if(fail)return Response.json({error:{status:'UNAVAILABLE'}},{status:503});
   }
  }
  return mockFetch(url,options);
 };
 const send=async(key,payload)=>{
  const res=await worker.fetch(new Request('https://test.invalid/publicidad',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({action:'guardar',advertiserId:'A',operation_id:key,payload,declaracion_publicacion:{aceptada:true,version}})}),env);
  return {status:res.status,body:await res.json()};
 };
 const payload={publicidad_id:'P',tipo_publicidad:'INTERES_PUBLICO',nombre_interno:'Campaña',titulo:'Campaña',formato:'SHORT',media,ciudades:['D'],ubicaciones:['U'],contenido_adulto:false,tags:[],cta_texto:'',cta_tipo:'',cta_destino:'',contenido_id:''};
 const before=structuredClone(rows.get('publicidades/P')),beforeUsage=structuredClone(rows.get('publicidad_estado/A'));
 const badKey='00000000-0000-4000-8000-000000000271',key='00000000-0000-4000-8000-000000000272';
 fail=true;
 let result=await send(badKey,payload);
 assert.equal(result.status,503,JSON.stringify(result.body));assert.equal(commits.length,1,'Debe recuperar la autoridad y alcanzar el commit cercado');
 assert.equal(preparations,1,'La autoridad histórica se prepara una sola vez');
 const recovered=JSON.parse(sql.exec('SELECT value FROM shared_action138 WHERE slot=1')[0].value);
 assert.deepEqual(recovered.packets.admin.catalog_complete267,['ciudades']);
 assert(recovered.packets.admin.catalog_source_versions267['ciudades/D']);assert(recovered.packets.admin.catalog_source_versions267['ciudades/E']);assert(recovered.packets.admin.catalog_source_versions267['ciudades/X'],'Se conserva la lápida');
 assert.deepEqual(recovered.packets.public,snap.packets.public,'No se modifica la edición territorial pública');
 assert.deepEqual(rows.get('publicidades/P'),before);assert.deepEqual(rows.get('publicidad_estado/A'),beforeUsage);
 fail=false;
 await env.GLD_PUBLIC_CACHE.runAlarms();
 assert.deepEqual(rows.get('publicidades/P'),before);assert.deepEqual(rows.get('publicidad_estado/A'),beforeUsage);assert.equal(commits.length,1);
 result=await send(key,payload);assert.equal(result.status,200,JSON.stringify(result.body));assert.equal(result.body.success,true);
 assert.equal(result.body.publicidad.tipo_publicidad,'INTERES_PUBLICO');
 assert.equal(commits.length,2);assert.equal(territorial,2,'Ambos intentos atraviesan el cerco');
 const writes=commits.at(-1).writes;assert.equal(writes.length,2);
 assert(writes.every(w=>w.currentDocument?.updateTime),'Los dos registros conservan CAS');
 const piece=writes.find(w=>w.update.name.endsWith('/publicidades/P'));assert(piece.updateMask.fieldPaths.includes('segmentacion'));assert(piece.updateMask.fieldPaths.includes('media'));assert(commits.at(-1).transaction);
 const saved=rows.get('publicidades/P'),usage=rows.get('publicidad_estado/A');
 assert.equal(saved.tipo_publicidad,'INTERES_PUBLICO');assert.equal(saved.estado,before.estado);assert.equal(saved.vigente_desde,start);assert.equal(saved.vigente_hasta,end);
 assert.deepEqual(saved.media,media);assert.deepEqual(saved.segmentacion,segmentacion);
 assert.deepEqual(usage.activas,ids);assert.deepEqual(usage.guardadas,ids);assert.deepEqual(usage.renovadas,[]);assert.equal(usage.iniciales_usadas,ids.length-1);assert.equal(usage.iniciales_por_tipo.INTERES_PUBLICO,1);
 result=await send(key,payload);assert.equal(result.status,200,JSON.stringify(result.body));assert.equal(result.body.operation_recovered,true);assert.equal(commits.length,2);
 const make=(id,n)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
 const payloadFor=(id,patch={})=>({publicidad_id:id,tipo_publicidad:'COMERCIAL',...patch});
 const image=[{url:'https://example.test/imagen.jpg'}];
 for(const [id,patch,n] of [
  ['Q',{ciudades:['D','E']},273],
  ['R',{formato:'IMAGEN',media:image},274],
  ['S',{titulo:'Contenido editado'},275],
  ['T',{tipo_publicidad:'INTERES_PUBLICO',ciudades:['D','E'],formato:'IMAGEN',media:image,titulo:'Nueva campaña'},276]
 ]){
  result=await send(make(id,n),payloadFor(id,patch));
  assert.equal(result.status,200,id+': '+JSON.stringify(result.body));
  const row=rows.get('publicidades/'+id);
  assert.equal(row.vigente_desde,start);assert.equal(row.vigente_hasta,end);assert.equal(row.estado,'ACTIVA');
  if(patch.ciudades)assert.deepEqual(row.segmentacion.map(s=>s.ciudad_id).sort(),patch.ciudades);
  if(patch.formato)assert.equal(row.formato,patch.formato);
  if(patch.titulo)assert.equal(row.titulo,patch.titulo);
  assert.equal(row.tipo_publicidad,patch.tipo_publicidad||'COMERCIAL');
  assert(commits.at(-1).transaction,'Todo guardado con cobertura atraviesa el cerco');
 }
 assert.equal(preparations,1,'Ningún guardado ordinario posterior reconsulta el catálogo de origen');
 assert.equal(commits.length,6);assert.equal(territorial,6);
 const pending=JSON.parse(sql.exec('SELECT value FROM shared_action138 WHERE slot=1')[0].value);
 pending.packets.admin.ciudades=pending.packets.admin.ciudades.map(c=>c.ciudad_id==='E'?{...c,eliminacion_en_curso:true}:c);
 sql.exec('UPDATE shared_action138 SET value=? WHERE slot=1',JSON.stringify(pending));env.GLD_PUBLIC_CACHE.evict(territory);
 const prior=structuredClone(rows.get('publicidades/Q'));
 result=await send(make('Q',277),payloadFor('Q',{titulo:'No permitido durante baja'}));assert.equal(result.status,409,JSON.stringify(result.body));assert.deepEqual(rows.get('publicidades/Q'),prior);assert.equal(commits.length,6);
 const panel=(await ok('owner','/publicidad?action=getpaneldata&advertiserId=A')).j;
 assert.equal(panel.publicidades.find(p=>p.publicidad_id==='P').tipo_publicidad,'INTERES_PUBLICO');assert.equal(panel.cupos_por_tipo.COMERCIAL.guardadas,3);assert.equal(panel.cupos_por_tipo.INTERES_PUBLICO.guardadas,2);
 console.log('PASS HTTP guardar: autoridad histórica reparada una vez; tipo, cobertura, formato, contenido y combinación; cerco, CAS, cupos, recuperación e idempotencia comprobados.');
}finally{globalThis.fetch=original;delete globalThis.__circuitCapture;}
