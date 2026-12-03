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


test('la confirmación de edad espera una sola respuesta y descarta sesión cambiada o concesión ausente',async()=>{
 const status={textContent:'',append(){}};
 const button={disabled:false,click(){return this.onclick();}};
 const banner={querySelector:selector=>selector==='button'?button:status};
 const saved=new Map(),requests=[];
 let subscriber=encode({typ:'GLD_SUBSCRIBER',sid:'A',persistent:true});
 let complete,reloads=0;
 const window={fetch:(url,options)=>{
  requests.push({url,options});
  return new Promise(resolve=>{complete=resolve;});
 }};
 vm.runInNewContext(source,{
  window,atob,URL,Headers,Request,confirm:()=>true,
  location:{href:'https://www.guialocal.ar/',reload:()=>{reloads++;}},
  document:{querySelector:()=>null,querySelectorAll:()=>[],createElement:tag=>tag==='aside'?banner:{},head:{appendChild(){}},body:{append(){}}},
  MutationObserver:class{observe(){}},
  sessionStorage:{getItem:key=>saved.get(key),setItem:(key,value)=>saved.set(key,value),removeItem:key=>saved.delete(key)},
  localStorage:{getItem:()=>subscriber}
 });
 window.GLD_ADULT.open();
 const duplicate=button.click();
 assert.equal(requests.length,1);
 assert.equal(requests[0].options.method,'POST');
 complete({ok:true,json:async()=>({success:true})});
 await duplicate;
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(saved.size,0);
 assert.equal(reloads,0);
 assert.equal(button.disabled,false);

 const oldAccount=button.click();
 subscriber=encode({typ:'GLD_SUBSCRIBER',sid:'B',persistent:true});
 complete({ok:true,json:async()=>({success:true,token:encode({typ:'GLD_ADULT_ACCESS',sid:'A',exp:Date.now()+60000})})});
 await oldAccount;
 assert.equal(saved.size,0);
 assert.match(status.textContent,/sesión cambió/);

 const retry=button.click();
 const grant=encode({typ:'GLD_ADULT_ACCESS',sid:'B',exp:Date.now()+60000});
 complete({ok:true,json:async()=>({success:true,token:grant})});
 await retry;
 assert.equal(saved.get('gld_adult_access_v67'),grant);
 assert.equal(reloads,1);
});
