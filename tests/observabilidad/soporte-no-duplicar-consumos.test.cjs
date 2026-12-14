'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const login=fs.readFileSync('plataforma/login.html','utf8');
const helper=fs.readFileSync('plataforma/soporte-cuenta.js','utf8');
test('el contacto oficial codifica el mensaje sin solicitudes del Worker',()=>{
 const ctx={window:{},fetch(){throw Error('No debe consultar red');}};
 vm.createContext(ctx);vm.runInContext(helper,ctx);
 const api=ctx.window.GLD_CONTACTO;
 assert.equal(api.number,'5491150972086');
 const message='Guía Local — Reclamo & revisión +18\nReferencia: 123';
 const url=new URL(api.url(message));
 assert.equal(url.origin,'https://wa.me');assert.equal(url.pathname,'/5491150972086');assert.equal(url.searchParams.get('text'),message);
 assert(!login.includes("WORKER_ORIGIN+'/support/requests'"),'No registrar solicitudes nuevas en el panel');
 assert(!fs.readFileSync('plataforma/suscriptores.html','utf8').includes('5492245459957'));
});
test('el módulo real consulta notificaciones únicamente al abrirlo luego de invalidar',async()=>{
 const source=fs.readFileSync('plataforma/notificaciones.js','utf8');
 const ids=new Map(),requests=[];
 const element=id=>{if(!ids.has(id))ids.set(id,{textContent:'',dataset:{},replaceChildren(){},append(){}});return ids.get(id);};
 const ctx={window:{},sesion:{id:'A1',nombre:'Negocio'},
 sesionSuscriptor:{suscriptor_id:'S1'},document:{
  getElementById:element,createElement:()=>({textContent:'',type:'',className:'',append(){},appendChild(){},replaceChildren(){},classList:{add(){},remove(){}}}),querySelectorAll:()=>[],addEventListener(){}},
 localStorage:{getItem:()=>null,setItem(){}},
 mostrarPanel:()=>{},soporteFetchV74_:async path=>{
  requests.push(path);return{success:true,results:[],revisiones:[]};
 }};
 vm.createContext(ctx);vm.runInContext(source,ctx);
 ctx.window.GLD_NOTIFICATIONS102.reset();
 assert.equal(requests.length,0,'Invalidar no debe generar ninguna consulta');
 ctx.window.GLD_NOTIFICATIONS102.open();
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(requests.length,2,'Primera apertura hace las dos consultas necesarias');
 ctx.window.GLD_NOTIFICATIONS102.open();
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(requests.length,2,'Reapertura reutiliza resultados');
 ctx.window.GLD_NOTIFICATIONS102.reset();
 ctx.window.GLD_NOTIFICATIONS102.open();
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(requests.length,4,'Después de una nueva solicitud, vuelve a consultar al abrir');
});
