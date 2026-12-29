import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac,pbkdf2Sync} from 'node:crypto';
import {relay} from './relay.mjs';
import {readFileSync} from 'node:fs';

const secret='x'.repeat(32),endpoint='https://example.invalid/internal/firestore-notice';
class Timestamp {
 constructor(seconds,nanoseconds){Object.assign(this,{seconds,nanoseconds});}
 toMillis(){return this.seconds*1000+this.nanoseconds/1e6;}
 toJSON(){return {seconds:this.seconds,nanoseconds:this.nanoseconds};}
}
class GeoPoint {constructor(){this.latitude=1;this.longitude=2;}}
class DocumentReference {constructor(){this.path='other/id';}}
const stamp=new Timestamp(1700000000,123456789);
const snapshot=(data,updateTime=stamp)=>({exists:data!==null,data:()=>data,updateTime});
const event=(before,after,document='prestaciones/bucle_magnetico')=>({document,project:'fixture',database:'(default)',data:{before:snapshot(before),after:snapshot(after)}});
const receive=(verify,status=200,response={applied:true})=>async(url,options)=>{
 assert.equal(String(url),endpoint);
 assert.equal(options.headers['X-GLD-Signature'],createHmac('sha256',secret).update(options.body).digest('hex'));
 verify(JSON.parse(options.body));
 return Response.json(response,{status});
};
test('serializa timestamps y tipos nativos según fromFs sin ejecutar toJSON',async()=>{
 const t0=new Timestamp(1700000000,0),t3=new Timestamp(1700000000,123000000),t6=new Timestamp(1700000000,123456000);
 const row={id:'bucle_magnetico',nested:[t0,{date:t3},t6,stamp],geo:new GeoPoint(),ref:new DocumentReference(),bytes:Buffer.from('fixture'),literal:{seconds:1,nanoseconds:2}};
 await relay(event(null,row),endpoint,secret,receive(body=>{
  assert.equal(body.version,'2023-11-14T22:13:20.123456789Z');
  assert.equal(body.before,null);
  assert.deepEqual(body.row,{id:'bucle_magnetico',nested:['2023-11-14T22:13:20Z',{date:'2023-11-14T22:13:20.123Z'},'2023-11-14T22:13:20.123456Z','2023-11-14T22:13:20.123456789Z'],geo:null,ref:null,bytes:null,literal:{seconds:1,nanoseconds:2}});
 }));
});
test('baja conserva revisión de origen y reentrega no altera documento',async()=>{
 const delivered=[];
 const deletion=event({id:'bucle_magnetico'},null);
 for(let i=0;i<2;i++)await relay(deletion,endpoint,secret,receive(({sent,...body})=>delivered.push(body),200,{applied:i===0}));
 assert.deepEqual(delivered[0],delivered[1]);
 assert.equal(delivered[0].version,'2023-11-14T22:13:20.123456789Z');
 assert.equal(delivered[0].row,null);
});
test('clave no sale en ninguna imagen y conserva verificador',async()=>{
 await relay(event({clave:'old'},{clave:'new'},'suscriptores/s1'),endpoint,secret,receive(body=>{
  assert.equal(body.credentialChanged,true);
  assert.equal(Object.hasOwn(body.before,'clave'),false);
  assert.equal(Object.hasOwn(body.row,'clave'),false);
  assert.equal(body.verifier.digest,pbkdf2Sync('new',Buffer.from(body.verifier.salt,'hex'),100000,32,'sha256').toString('hex'));
 }));
});
test('rechazo o respuesta sin confirmación provoca reintento del emisor',async()=>{
 await assert.rejects(relay(event(null,{id:'bucle_magnetico'}),endpoint,secret,receive(()=>{},503,{})),/Aviso sin confirmar 503/);
 await assert.rejects(relay(event(null,{id:'bucle_magnetico'}),endpoint,secret,receive(()=>{},200,{})),/Aviso sin confirmar 200/);
});

test('rechaza tamaños, revisiones, destino y proyecto inválidos sin enviar ni registrar datos',async()=>{
 let requests=0;
 const send=async()=>{requests++;throw Error('No debe enviar');};
 await assert.rejects(relay(event(null,{nombre:'x'.repeat(2097152)}),endpoint,secret,send),/supera capacidad/);
 await assert.rejects(relay(event(null,{}),endpoint+'?secret=x',secret,send),/Configuración/);
 await assert.rejects(relay({...event(null,{}),project:''},endpoint,secret,send),/Ruta Firestore/);
 await assert.rejects(relay(event(null,null),endpoint,secret,send),/Ruta Firestore/);
 const invalid=event(null,{});
 invalid.data.after.updateTime=new Timestamp(1700000000,1000000000);
 await assert.rejects(relay(invalid,endpoint,secret,send),/Revisión/);
 assert.equal(requests,0);
});
test('los 53 disparadores tienen rutas únicas, reintento, base y credenciales explícitas',()=>{
 const source=readFileSync(new URL('./index.mjs',import.meta.url),'utf8');
 const registered=[];
 const defineSecret=name=>({name,value:()=>secret});
 const defineString=name=>({name,value:()=>endpoint});
 const onDocumentWritten=(options,handler)=>{registered.push({options,handler});return {options,handler};};
 const factory=new Function('defineSecret','defineString','onDocumentWritten','relay',source.replace(/^import .*;\s*$/gm,'').replace('export const changes=','const changes=')+'\nreturn changes;');
 const changes=factory(defineSecret,defineString,onDocumentWritten,relay);
 assert.equal(registered.length,53);
 assert.equal(Object.keys(changes).length,53);
 assert.equal(new Set(registered.map(r=>r.options.document)).size,53);
 for(const {options} of registered){
  assert.match(options.document,/^[a-z_]+\/(?:\{id\}|[A-Za-z0-9_]+)$/);
  assert.equal(options.database,'(default)');
  assert.equal(options.retry,true);
  assert.equal(options.region.name,'GLD_NOTICE_REGION');
  assert.equal(options.serviceAccount.name,'GLD_NOTICE_SERVICE_ACCOUNT');
  assert.deepEqual(options.secrets.map(s=>s.name),['GLD_FIRESTORE_NOTICE_SECRET']);
  assert.equal(options.minInstances,0);
  assert.equal(options.timeoutSeconds,60);
 }
});
