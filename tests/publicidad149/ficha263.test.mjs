import assert from 'node:assert/strict';
import {test} from 'node:test';
import {source} from '../observabilidad/worker-source.mjs';
const {ghAdvertisingDetail263:project,AD_INSTITUTIONAL_OWNER261:owner}=await import('data:text/javascript;base64,'+Buffer.from(source+'\nexport {ghAdvertisingDetail263,AD_INSTITUTIONAL_OWNER261};').toString('base64'));
test('Ficha preparada anterior conserva derechos y recupera indicadores por tipo desde la copia privada',async()=>{
 const raw={administracion:{nivel:6},uso_funcionalidades:{EVENTOS:{activas:2}}};
 const before=structuredClone(raw);
 const out=await project(raw,owner,{cachedPanelRows:async(...args)=>{
  assert.deepEqual(args,['publicidades','anunciante_id',owner]);
  return ['INTERES_PUBLICO','COMERCIAL'].map(tipo_publicidad=>({tipo_publicidad,estado:'ACTIVA'}));
 }});
 assert.equal(out.publicidad_tipos_version,1);
 assert.equal(out.publicidad_institucional_autorizable,true);
 assert.deepEqual(raw,before);
 assert.equal(out.uso_funcionalidades.EVENTOS.activas,2);
 const types=out.uso_funcionalidades.PUBLICIDAD.por_tipo;
 assert.equal(types.COMERCIAL.activas,1);
 assert.equal(types.INTERES_PUBLICO.activas,1);
 assert.equal(types.INSTITUCIONAL_GUIA_LOCAL.activas,0);
});
test('Sin copia no inventa indicadores ni delega la autorización institucional',async()=>{
 const out=await project({publicidad_institucional_autorizable:true},'otro',{});
 assert.equal(out.publicidad_institucional_autorizable,false);
 assert.equal(out.uso_funcionalidades.PUBLICIDAD.por_tipo.COMERCIAL.disponible,false);
});
test('Una ficha actual con desglose no vuelve a consultar el panel',async()=>{
 const out=await project({publicidad_tipos_version:1,uso_funcionalidades:{PUBLICIDAD:{por_tipo:{}}}},'otro',{cachedPanelRows:assert.fail});
 assert.equal(out.uso_funcionalidades,undefined);
});
