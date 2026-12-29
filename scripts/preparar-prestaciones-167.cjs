// Preparación puntual #167. No consulta ni escribe servicios; no es un catálogo de ejecución.
'use strict';
const fs=require('node:fs');
const known=['tarjetas','efectivo','transferencia','delivery','retiro','reservas','turnos','estacionamiento','wifi','acceso_silla_ruedas','ascensor_accesible','lengua_senas','bano_adaptado','carta_braille','estacionamiento_reservado','rampa_acceso'];
const groups={
 'Generales':[
 ['tarjetas_debito','Tarjetas de débito','credit-card','Tarjeta de débito|Débito'],
 ['tarjetas_credito','Tarjetas de crédito','credit-card','Tarjeta de crédito|Crédito'],
 ['pago_qr','Pago QR','qrcode','Pagos QR|Pago con QR'],
 ['billeteras_virtuales','Billeteras virtuales','wallet','Billetera virtual'],
 ['cuotas','Cuotas','credit-card','Pago en cuotas'],
 ['estacionamiento_cubierto','Estacionamiento cubierto','square-parking','Parking cubierto'],
 ['aire_acondicionado','Aire acondicionado','snowflake'],
 ['calefaccion','Calefacción','temperature-high'],
 ['atencion_whatsapp','Atención por WhatsApp','comments','WhatsApp'],
 ['banos_clientes','Baños para clientes','restroom','Baño para clientes'],
 ['cambiador_bebes','Cambiador para bebés','baby','Cambiador de bebés']],
 'Accesibilidad':[
 ['acceso_sin_escalones','Acceso sin escalones','wheelchair','Entrada sin escalones'],
 ['puertas_pasos_accesibles','Puertas y pasos accesibles','door-open','Puertas accesibles|Pasos accesibles'],
 ['circulacion_accesible','Circulación interior accesible','wheelchair','Circulación accesible'],
 ['menu_lectura_facil','Menú de lectura fácil','book-open','Carta de lectura fácil'],
 ['bucle_magnetico','Bucle magnético','ear-listen','Aro magnético']],
 'Gastronomía':[
 ['consumo_local','Consumo en el local','utensils','Consumo en local'],
 ['mesas_aire_libre','Mesas al aire libre','umbrella','Mesas exteriores'],
 ['menu_infantil','Menú infantil','utensils'],
 ['silla_bebes','Silla para bebés','baby','Silla alta para bebés'],
 ['menu_vegetariano','Menú vegetariano','leaf','Opciones vegetarianas'],
 ['menu_vegano','Menú vegano','seedling','Opciones veganas'],
 ['opciones_sin_gluten','Opciones sin gluten','utensils','Menú sin gluten'],
 ['opciones_sin_lactosa','Opciones sin lactosa','utensils','Menú sin lactosa'],
 ['desayuno','Desayuno','mug-hot'],
 ['almuerzo','Almuerzo','utensils'],
 ['merienda','Merienda','mug-hot'],
 ['cena','Cena','utensils'],
 ['menu_ejecutivo','Menú ejecutivo','utensils'],
 ['menu_digital','Menú digital','mobile-screen','Carta digital'],
 ['catering','Servicio de catering','utensils','Catering']],
 'Alojamiento turístico':[
 ['recepcion_24h','Recepción 24 h','clock','Recepción 24 horas'],
 ['desayuno_incluido','Desayuno incluido','mug-hot'],
 ['media_pension','Media pensión','utensils'],
 ['pension_completa','Pensión completa','utensils'],
 ['bano_privado','Baño privado','bath'],
 ['cocina_equipada','Cocina equipada','kitchen-set'],
 ['kitchenette','Kitchenette','kitchen-set'],
 ['ropa_cama_toallas','Ropa de cama y toallas','bed','Ropa de cama/toallas'],
 ['limpieza_habitaciones','Limpieza de habitaciones','broom'],
 ['lavanderia','Lavandería','shirt'],
 ['guarda_equipaje','Guarda equipaje','suitcase','Guardaequipaje|Consigna de equipaje'],
 ['piscina','Piscina','water-ladder','Pileta'],
 ['piscina_climatizada','Piscina climatizada','water-ladder','Pileta climatizada'],
 ['gimnasio','Gimnasio','dumbbell'],
 ['spa','Spa','spa'],
 ['parrilla','Parrilla','fire'],
 ['cunas','Cunas','baby','Cuna'],
 ['traslado','Traslado','van-shuttle','Servicio de traslado'],
 ['habitaciones_familiares','Habitaciones familiares','bed'],
 ['caja_fuerte','Caja fuerte','lock'],
 ['tv','TV','tv','Televisión'],
 ['minibar','Minibar','wine-glass']]
};
const norm=v=>String(v??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const idOf=r=>String(r.prestacion_id||r.id||'');
const active=r=>!r.eliminado&&(r.activo===undefined&&r.activa===undefined||[true,1,'true','1','si','sí','x','activo','activa'].includes(typeof (r.activo??r.activa)==='string'?(r.activo??r.activa).toLowerCase().trim():r.activo??r.activa));
function prepare(snapshot){
 if(snapshot?.success!==true||snapshot.source!=='private-current'||!Array.isArray(snapshot.catalogos?.prestaciones))throw Error('Se requiere la copia privada confirmada de GH, no el catálogo público.');
 const rows=snapshot.catalogos.prestaciones,ids=rows.map(idOf),blockers=[],items=[],reused=[],matched=new Set(known);
 if(ids.some(id=>!id)||new Set(ids).size!==ids.length)throw Error('Identificadores ausentes o duplicados en la copia.');
 for(const id of known)if(!ids.includes(id))blockers.push('Falta comprobar la prestación histórica '+id);
 for(const [grupo,entries] of Object.entries(groups))for(const [prestacion_id,nombre,icono,aliases=''] of entries){
  const keys=new Set([nombre,prestacion_id,...aliases.split('|')].filter(Boolean).map(norm));
  const found=rows.filter(r=>idOf(r)===prestacion_id||keys.has(norm(r.nombre)));
  for(const r of found)matched.add(idOf(r));
  if(found.length>1){blockers.push('Coincidencia ambigua: '+nombre+' ('+found.map(idOf).join(', ')+')');continue;}
  if(found.length){const r=found[0];if(!active(r)||norm(r.nombre)!==norm(nombre)&&idOf(r)===prestacion_id&&!keys.has(norm(r.nombre))){blockers.push('Revisar coincidencia retirada, inactiva o incompatible: '+idOf(r));continue;}
   if(matched.has(idOf(r))&&reused.some(x=>x.id===idOf(r))){blockers.push('Una identidad coincide con dos propuestas: '+idOf(r));continue;}
   reused.push({id:idOf(r),nombre,grupo});continue;}
  items.push({prestacion_id,nombre,icono,activo:true,grupo,esperado:null});
 }
 // Una coincidencia semántica desconocida nunca se descarta sin cotejo.
 for(const r of rows)if(!matched.has(idOf(r))&&idOf(r)!=='perros_asistencia')blockers.push('Cotejar registro no contemplado: '+idOf(r)+' — '+r.nombre);
 return {ready:!blockers.length,blockers,reused,propuestas:items.length,items:blockers.length?[]:items};
}
module.exports={prepare,known,groups};
if(require.main===module){
 const result=prepare(JSON.parse(fs.readFileSync(process.argv[2],'utf8')));
 console.log(JSON.stringify(result,null,2));if(!result.ready)process.exitCode=1;
}
