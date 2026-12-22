import {onDocumentWritten} from 'firebase-functions/v2/firestore';
import {defineSecret,defineString} from 'firebase-functions/params';
import {relay} from './relay.mjs';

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
export const changes=Object.fromEntries([...collections.map(c=>c+'/{id}'),'configuracion/roles_permisos_v155','planes_precios/CATALOGO','configuracion_plataforma/FUNCIONALIDADES','configuracion_plataforma/COEFICIENTES_COMERCIALES','configuracion_plataforma/PUBLICIDAD_COMPROMISOS'].map(path=>[path.replace(/[^a-zA-Z0-9]/g,''),
 onDocumentWritten({document:path,database:'(default)',region,serviceAccount,retry:true,secrets:[secret],minInstances:0,timeoutSeconds:60},event=>relay(event,destination.value(),secret.value()))]));
