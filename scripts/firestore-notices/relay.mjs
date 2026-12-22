import {createHmac,pbkdf2,randomBytes} from 'node:crypto';
import {promisify} from 'node:util';
const derive=promisify(pbkdf2);

// Firestore entrega updateTime con precisión de nanosegundos.
// En una baja, la revisión eliminada identifica exactamente la generación retirada.
function instant(t){
 return new Date(t.seconds*1000).toISOString().slice(0,19)+'.'+String(t.nanoseconds).padStart(9,'0')+'Z';
}
function documentData(snapshot){
 if(!snapshot.exists)return null;
 return JSON.parse(JSON.stringify(snapshot.data(),(_,v)=>
  v&&typeof v.toMillis==='function'&&Number.isInteger(v.nanoseconds)?instant(v):v));
}
export async function relay(event,endpoint,secret,send=fetch){
 const {before,after}=event.data;
 const url=new URL(endpoint);
 if(url.protocol!=='https:'||url.pathname!=='/internal/firestore-notice'||!secret||secret.length<32)throw Error('Configuración del receptor inválida');
 const [collection,id,...more]=event.document.split('/');
 if(more.length||!id||event.database!=='(default)')throw Error('Ruta Firestore inválida');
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
 const body=JSON.stringify({sent:Date.now(),project:event.project,database:event.database,collection,id,
  version:instant((after.exists?after:before).updateTime),before:old,row,verifier,...(credentialChanged?{credentialChanged}:{})});
 const headers={'Content-Type':'application/json','X-GLD-Signature':createHmac('sha256',secret).update(body).digest('hex')};
 const response=await send(url,{method:'POST',redirect:'error',headers,body,signal:AbortSignal.timeout(30000)});
 if(!response.ok||typeof (await response.json()).applied!=='boolean')throw Error('Aviso sin confirmar '+response.status);
}
