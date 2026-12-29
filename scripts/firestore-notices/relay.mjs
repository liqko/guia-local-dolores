import {createHmac,pbkdf2,randomBytes} from 'node:crypto';
import {promisify} from 'node:util';
const derive=promisify(pbkdf2);

// Firestore entrega updateTime con precisión de nanosegundos.
// En una baja, la revisión eliminada identifica exactamente la generación retirada.
function instant(t){
 if(!t||!Number.isSafeInteger(t.seconds)||!Number.isInteger(t.nanoseconds)||t.nanoseconds<0||t.nanoseconds>=1e9)throw Error('Revisión de origen inválida');
 return new Date(t.seconds*1000).toISOString().slice(0,19)+'.'+String(t.nanoseconds).padStart(9,'0')+'Z';
}
// Igual que fromFs del Worker: timestamp RFC3339, arrays y mapas recursivos.
// No llamar a toJSON de tipos nativos antes de reconocerlos.
function sourceValue(v){
 if(v==null)return null;
 if(typeof v==='number')return Number.isFinite(v)?v:null;
 if(typeof v==='bigint')return Number(v);
 if(typeof v==='string'||typeof v==='boolean')return v;
 if(Array.isArray(v))return v.map(sourceValue);
 if(typeof v==='object'){
  if(typeof v.toMillis==='function'&&Number.isInteger(v.seconds)&&Number.isInteger(v.nanoseconds)){
   return instant(v).replace(/(?:\.0{9}|(\.\d{3})0{6}|(\.\d{6})0{3})Z$/,'$1$2Z');
  }
  // Referencias, GeoPoint y bytes no son representados por fromFs.
  const prototype=Object.getPrototypeOf(v);
  if(prototype===Object.prototype||prototype===null)return Object.fromEntries(Object.entries(v).map(([k,value])=>[k,sourceValue(value)]));
 }
 return null;
}
function documentData(snapshot){
 return snapshot.exists?sourceValue(snapshot.data()):null;
}
export async function relay(event,endpoint,secret,send=fetch){
 const {before,after}=event.data??{};
 const url=new URL(endpoint);
 if(url.protocol!=='https:'||url.pathname!=='/internal/firestore-notice'||url.username||url.password||url.search||url.hash||typeof secret!=='string'||secret.length<32)throw Error('Configuración del receptor inválida');
 const [collection,id,...more]=String(event.document||'').split('/');
 if(more.length||!collection||!id||event.database!=='(default)'||typeof event.project!=='string'||!event.project||!before||!after||!before.exists&&!after.exists)throw Error('Ruta Firestore inválida');
 const old=documentData(before),row=documentData(after);
 // Mismo formato de paquete v58 que verifica el Worker. Nunca registrar el cuerpo.
 const credentialChanged=collection==='suscriptores'&&old?.clave!==row?.clave;
 const password=collection==='suscriptores'?String(row?.clave??'').trim():'';
 let verifier;
 if(password){
  const salt=randomBytes(16);
  const digest=await derive(password,salt,100000,32,'sha256');
  verifier={salt:salt.toString('hex'),digest:digest.toString('hex')};
 }
 for(const data of [old,row])if(data)delete data.clave;
 const snapshot=after.exists?after:before;
 const body=JSON.stringify({sent:Date.now(),project:event.project,database:event.database,collection,id,
  version:instant(snapshot.updateTime),...(snapshot.createTime?{created:instant(snapshot.createTime)}:{}),before:old,row,verifier,...(credentialChanged?{credentialChanged}:{})});
 const size=Buffer.byteLength(body);
 if(size>2097152)throw Error('Aviso supera capacidad del receptor; no confirmado');
 const headers={'Content-Type':'application/json','Content-Length':String(size),'X-GLD-Signature':createHmac('sha256',secret).update(body).digest('hex')};
 let response;
 try{
  response=await send(url,{method:'POST',redirect:'error',headers,body,signal:AbortSignal.timeout(30000)});
  if(!response.ok||typeof (await response.json()).applied!=='boolean')throw Error('Aviso sin confirmar '+response.status);
  return {bytes_sent:size,status:response.status,receiver_request_id:response.headers?.get('X-GLD-Request-Id')||null};
 }catch(error){
  // Adjuntar sólo contadores técnicos. No registrar el cuerpo ni la URL.
  if(error&&typeof error==='object')Object.assign(error,{noticeMetrics276:{bytes_sent:size,status:response?.status??null,receiver_request_id:response?.headers?.get('X-GLD-Request-Id')||null}});
  throw error;
 }
}
