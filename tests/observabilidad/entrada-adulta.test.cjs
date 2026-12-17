const assert=require('node:assert/strict');
const {test}=require('node:test');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const source=readFileSync('plataforma/contenido-adulto.js','utf8');
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url')+'.firma';
test('la concesión local vencida o de otra cuenta no activa el camino remoto',async()=>{
 for(const [sid,offset,expected] of [['A',-1000,false],['B',60000,false],['A',60000,true]]){
  const storage=new Map([['gld_adult_access_v67',encode({typ:'GLD_ADULT_ACCESS',sid,exp:Date.now()+offset})]]);
  const calls=[];
  const window={fetch:async(_url,options)=>{calls.push(options.headers);return new Response();}};
  vm.runInNewContext(source,{window,atob,URL,Headers,Request,location:{href:'https://www.guialocal.ar/'},
   document:{querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>({}),head:{appendChild(){}},body:{}},
   MutationObserver:class{observe(){}},sessionStorage:{getItem:k=>storage.get(k),removeItem:k=>storage.delete(k)},
   localStorage:{getItem:()=>encode({typ:'GLD_SUBSCRIBER',sid:'A',persistent:true})}});
  assert.equal(window.GLD_ADULT.hasGrant(),expected);
  await window.fetch('https://login.liqkoargentina.workers.dev/guide');
  assert.equal(calls[0].has('X-GLD-Adult-Token'),expected);
  assert.equal(calls[0].has('Authorization'),expected);
 }
});

test('autorización localizada conserva la barrera y el circuito de consumidores sin actualización localizada',async()=>{
 const subscriber=encode({typ:'GLD_SUBSCRIBER',sid:'A',persistent:true});
 const grant=encode({typ:'GLD_ADULT_ACCESS',sid:'A',exp:Date.now()+60000});
 for(const [name,local,allowed,session,cancel,changed,expected] of [
  ['evento',true,true,subscriber,false,false,[1,0,1,1]],
  ['consumidor anterior',false,true,subscriber,false,false,[1,1,1,0]],
  ['edad rechazada',true,false,subscriber,false,false,[1,0,1,0]],
  ['cancelación',true,true,subscriber,true,false,[0,0,1,0]],
  ['sin sesión',true,true,null,false,false,[0,0,0,0]],
  ['cambio de sesión',true,true,subscriber,false,true,[1,0,1,0]]
 ]){
  let reads=0,reloads=0,consents=0,reveals=0,completion,active=session;
  const storage=new Map(),status={textContent:'',append(){}};
  const button={click(){completion=this.onclick();}};
  const banner={querySelector:s=>s==='button'?button:status,remove(){}};
  const document={querySelector:()=>null,querySelectorAll:()=>[],createElement:tag=>tag==='aside'?banner:{},head:{appendChild(){}},body:{append(){}}};
  const window={fetch:async()=>{reads++;if(changed)active='other';return {json:async()=>allowed?{success:true,token:grant}:{success:false,code:'AGE_UNKNOWN'}};}};
  vm.runInNewContext(source,{window,document,atob,URL,Headers,Request,MutationObserver:class{observe(){}},
   localStorage:{getItem:()=>active},sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
   confirm:()=>{consents++;return !cancel;},location:{href:'https://guialocal.ar/',reload:()=>reloads++}});
  window.GLD_ADULT.onReveal(async(_card,valid)=>{assert(valid());reveals++;});
  window.GLD_ADULT.open({closest:()=>local?{}:null});await completion;
  assert.deepEqual([reads,reloads,consents,reveals],expected,name);
 }
});
