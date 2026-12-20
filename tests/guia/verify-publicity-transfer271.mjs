import assert from 'node:assert/strict';
import worker from './worker-instrumentado.mjs';
import {env,rows,seed,ok,original,prepare,setOwner,allOperations} from './fixture-guardado270.mjs';

try{
 const start='2026-01-01',end='2029-01-01',month=new Date(Date.now()-10800000).toISOString().slice(0,7);
 const grant={habilitada:true,reglas_version:147,modalidad:'CAMPANIA',posiciones:0,activas_max:4,permite_imagen:true,permite_carrusel:true,permite_short:true,ciudades_sin_limite:true,cobertura_tipo:'TODAS',ciudades_ids:[],ubicaciones_ids:['U'],vigente_desde:start,vigente_hasta:end,excepcion_motivo:'Interés público'};
 seed('anunciantes_administracion','A',{nivel:6,aprobado:true,funcionalidades:'PUBLICIDAD',funcionalidades_config:{PUBLICIDAD:{reglas_version:147,modalidad:'TRIMESTRAL',formatos_publicidad:{publicidad_short:2},ciudades_sin_limite:true,tipo_historico:'COMERCIAL',tipos_publicidad:{COMERCIAL:{habilitada:true},INTERES_PUBLICO:grant}}}});
 const media=[{publicidad_id:'P',media_id:'P:0',url:'https://youtu.be/12345678901',poster:'',tipo_media:'SHORT',orden:1,activo:true}],segmentacion=[{publicidad_id:'P',segmentacion_id:'P:D:U:GENERAL',ciudad_id:'D',ubicacion_id:'U',categoria_id:'GENERAL',categoria_key:'U:GENERAL',activo:true}];
 seed('publicidades','P',{anunciante_id:'A',publicidad_id:'P',nombre_interno:'Campaña',titulo:'Campaña',estado:'ACTIVA',estado_moderacion:'PUBLICADO',revision_adulto:'NO_APLICA',contenido_adulto:false,aprobado:true,formato:'SHORT',nivel:6,relaciones_version:2,legacy_children:false,contrato_version147:147,creado:'2026-10-12T12:00:00.000Z',actualizado:'2026-10-12T12:00:00.000Z',vigente_desde:start,vigente_hasta:end,tipo_publicidad:'COMERCIAL',media,segmentacion,tags:[],cta_texto:'',cta_tipo:'',cta_destino:'',contenido_id:''});
 const initial={anunciante_id:'A',mes:month,guardadas:['P'],activas:['P'],iniciales_usadas:1,renovadas:[],ediciones:{},reactivaciones:[]};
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
 delete snap.packets.admin.catalog_complete267;delete snap.packets.admin.catalog_source_versions267;
 sql.exec('UPDATE shared_action138 SET value=? WHERE slot=1',JSON.stringify(snap));env.GLD_PUBLIC_CACHE.evict(territory);
 const mockFetch=globalThis.fetch,commits=[];let territorial=0,fail=false;
 globalThis.fetch=async(url,options={})=>{
  if(String(url).endsWith(':beginTransaction'))territorial++;
  if(String(url).endsWith(':commit')&&options.body){
   const body=JSON.parse(options.body);
   if(body.writes.some(w=>w.update?.name.endsWith('/publicidades/P'))){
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
 assert.equal(result.status,503,JSON.stringify(result.body));assert.equal(commits.length,1,'Debe alcanzar el commit ordinario, no quedarse en el cerco');
 assert.deepEqual(rows.get('publicidades/P'),before);assert.deepEqual(rows.get('publicidad_estado/A'),beforeUsage);
 fail=false;
 await env.GLD_PUBLIC_CACHE.runAlarms();
 assert.deepEqual(rows.get('publicidades/P'),before);assert.deepEqual(rows.get('publicidad_estado/A'),beforeUsage);assert.equal(commits.length,1);
 result=await send(key,payload);assert.equal(result.status,200,JSON.stringify(result.body));assert.equal(result.body.success,true);
 assert.equal(result.body.publicidad.tipo_publicidad,'INTERES_PUBLICO');
 assert.equal(commits.length,2);assert.equal(territorial,0,'La transferencia no agrega una referencia territorial');
 const writes=commits.at(-1).writes;assert.equal(writes.length,2);
 assert(writes.every(w=>w.currentDocument?.updateTime),'Los dos registros conservan CAS');
 const piece=writes.find(w=>w.update.name.endsWith('/publicidades/P'));assert(!piece.updateMask.fieldPaths.includes('segmentacion'));assert(!piece.updateMask.fieldPaths.includes('media'));
 const saved=rows.get('publicidades/P'),usage=rows.get('publicidad_estado/A');
 assert.equal(saved.tipo_publicidad,'INTERES_PUBLICO');assert.equal(saved.estado,before.estado);assert.equal(saved.vigente_desde,start);assert.equal(saved.vigente_hasta,end);
 assert.deepEqual(saved.media,media);assert.deepEqual(saved.segmentacion,segmentacion);
 assert.deepEqual(usage.activas,['P']);assert.deepEqual(usage.guardadas,['P']);assert.deepEqual(usage.renovadas,[]);assert.equal(usage.iniciales_usadas,0);assert.equal(usage.iniciales_por_tipo.INTERES_PUBLICO,1);
 result=await send(key,payload);assert.equal(result.status,200,JSON.stringify(result.body));assert.equal(result.body.operation_recovered,true);assert.equal(commits.length,2);
 const panel=(await ok('owner','/publicidad?action=getpaneldata&advertiserId=A')).j;
 assert.equal(panel.publicidades.find(p=>p.publicidad_id==='P').tipo_publicidad,'INTERES_PUBLICO');assert.equal(panel.cupos_por_tipo.COMERCIAL.guardadas,0);assert.equal(panel.cupos_por_tipo.INTERES_PUBLICO.guardadas,1);
 console.log('PASS HTTP guardar: 503 sin commit, recuperación sin repetición, transferencia confirmada, cobertura intacta, cupos consistentes, reintento idempotente.');
}finally{globalThis.fetch=original;delete globalThis.__circuitCapture;}
