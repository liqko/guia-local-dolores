import {createHmac} from 'node:crypto';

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
 const body=JSON.stringify({sent:Date.now(),project:event.project,database:event.database,collection,id,
  version:instant((after.exists?after:before).updateTime),before:documentData(before),row:documentData(after)});
 const headers={'Content-Type':'application/json','X-GLD-Signature':createHmac('sha256',secret).update(body).digest('hex')};
 const response=await send(url,{method:'POST',redirect:'error',headers,body,signal:AbortSignal.timeout(30000)});
 if(!response.ok||typeof (await response.json()).applied!=='boolean')throw Error('Aviso sin confirmar '+response.status);
}
