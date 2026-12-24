import {onDocumentWritten} from 'firebase-functions/v2/firestore';
import {defineSecret,defineString} from 'firebase-functions/params';
import {relay} from './relay.mjs';
import {randomUUID,createHash} from 'node:crypto';

const secret=defineSecret('GLD_FIRESTORE_NOTICE_SECRET');
const destination=defineString('GLD_NOTICE_URL');
const region=defineString('GLD_NOTICE_REGION');
const serviceAccount=defineString('GLD_NOTICE_SERVICE_ACCOUNT');
// Un disparador por colección. El adaptador omite claves.
const collections=[
 'publicidad_ubicaciones','publicidad_categorias','segmentos','niveles_anunciante','terminos_busqueda',
 'prestaciones','funcionalidades','categorias','actividades_clave','acciones','nodos','eventos_categorias',
 'actividades_categorias','eventos_moderacion_palabras','publicidad_segmentacion','publicidad_media',
 'evento_programacion','actividad_horarios','anunciantes','anunciantes_sedes','efemerides_bis','publicidades',
 'publicidad_estado','eventos','actividades','promos','empleos','solicitudes_anunciante',
 'farmacias_ciclos','farmacias_ciclo_sedes','farmacias_participantes','anunciantes_administracion',
 'suscriptores','superadmins','suscriptor_anunciante','suscriptor_favoritos','suscriptor_identidades','personal_comercial','terminos_anunciantes','lugares','promos_categorias','publicidad_prioridades','publicidad_espera','solicitudes_soporte','solicitudes_soporte_mensajes','paises','provincias','ciudades'
];
async function deliver276(event,path){
 const started_at=new Date().toISOString(),start=performance.now(),attempt_id=randomUUID();
 const event_key=event.id&&event.source?createHash('sha256').update(JSON.stringify([event.source,event.id])).digest('hex'):null;
 const cpu=process.cpuUsage();
 let measured=null,confirmed=false;
 try{measured=await relay(event,destination.value(),secret.value());confirmed=true;}
 catch(error){measured=error?.noticeMetrics276??null;throw error;}
 finally{
  // Una ejecución del disparador no equivale a un evento facturado.
  // No se registran IDs de documentos, imágenes, URL ni excepciones.
  const elapsed=process.cpuUsage(cpu);
  console.log(JSON.stringify({event:'gld_notice_emitter276',event_key,attempt_id,started_at,operation:path.split('/')[0],confirmed,
   measured:{function_invocations:1,process_cpu_us:elapsed.user+elapsed.system,wall_ms:Math.round((performance.now()-start)*1000)/1000,bytes_sent:measured?.bytes_sent??null,http_status:measured?.status??null},
   receiver_request_id:measured?.receiver_request_id??null,
   billed:{eventarc_events:null,function_cpu_seconds:null,function_gib_seconds:null,network_bytes:null}}));
 }
}
export const changes=Object.fromEntries([...collections.map(c=>c+'/{id}'),'configuracion/roles_permisos_v155','planes_precios/CATALOGO','configuracion_plataforma/FUNCIONALIDADES','configuracion_plataforma/COEFICIENTES_COMERCIALES','configuracion_plataforma/PUBLICIDAD_COMPROMISOS'].map(path=>[path.replace(/[^a-zA-Z0-9]/g,''),
 onDocumentWritten({document:path,database:'(default)',region,serviceAccount,retry:true,secrets:[secret],minInstances:0,timeoutSeconds:60},event=>deliver276(event,path))]));
