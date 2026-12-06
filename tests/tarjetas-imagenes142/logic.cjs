const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const code=fs.readFileSync('plataforma/tarjetas-imagenes.js','utf8');
function env(withObserver=true){
 const network=[],listeners=new Map(),storage=new Map();let observer;
 const ctx={console:{warn(){}},localStorage:{setItem:(k,v)=>storage.set(k,v)},document:{querySelectorAll:()=>[]}};ctx.window=ctx;
 if(withObserver)ctx.IntersectionObserver=class{constructor(callback,options){this.callback=callback;this.options=options;this.observed=new Set();observer=this}observe(x){this.observed.add(x)}unobserve(x){this.observed.delete(x)}disconnect(){this.observed.clear()}takeRecords(){return []}};
 vm.runInNewContext(code,ctx);
 function image(url){let src='';const img={isConnected:true,dataset:{gldImageSrc:url},addEventListener:(name,fn)=>{let m=listeners.get(img);if(!m)listeners.set(img,m={});m[name]=fn},get src(){return src},set src(v){src=v;network.push(v)}};return img}
 return {api:ctx.GLD_CARD_IMAGES,image,network,listeners,storage,get observer(){return observer}};
}
(async()=>{
 const e=env(),a=e.image('https://drive.example/A'),b=e.image('https://drive.example/B');
 e.api.refresh({querySelectorAll:()=>[a,b]});assert.equal(e.network.length,0);assert.equal(e.observer.observed.size,2);
 e.observer.callback([{target:a,isIntersecting:false}]);assert.equal(e.network.length,0);
 e.observer.callback([{target:a,isIntersecting:true}]);assert.deepEqual(e.network,['https://drive.example/A']);assert.equal(b.src,'');assert(!e.observer.observed.has(a));
 e.api.refresh({querySelectorAll:()=>[a,b]});assert.equal(e.network.length,1);e.observer.callback([{target:b,isIntersecting:true}]);assert.equal(e.network.length,2);
 console.log('PASS original image URLs requested only after visibility signal; repeated scan does not duplicate request');
 e.listeners.get(a).error();assert.equal(e.api.snapshot().failed,1);assert.equal(JSON.parse(e.storage.get('gld_card_image_errors_v142')).length,1);assert.equal(e.network.length,2);console.log('PASS failure persisted locally without telemetry fetch or retry');
 e.api.reset();assert.equal(e.observer.observed.size,0);const c=e.image('https://drive.example/C');e.api.refresh({querySelectorAll:()=>[c]});assert.equal(e.observer.observed.size,1);console.log('PASS rerender disconnects old observers and registers new cards');
 const outgoing=e.image('https://drive.example/outgoing'),reused=e.image('https://drive.example/reused');
 e.api.refresh({querySelectorAll:()=>[outgoing,reused]});e.api.reset();outgoing.isConnected=false;
 e.observer.callback([{target:outgoing,isIntersecting:true}]);assert.equal(outgoing.src,'');
 e.api.refresh({querySelectorAll:()=>[reused]});e.observer.callback([{target:reused,isIntersecting:true}]);
 assert.equal(reused.src,'https://drive.example/reused');assert.equal(e.api.snapshot().deferred,0);
 console.log('PASS stale intersections do not download detached cards and retained images can be observed again');
 let calls=0,finish;const wait=new Promise(r=>finish=r);const x=e.api.resolve('post',async()=>{calls++;await wait;return 'photo'}),y=e.api.resolve('post',()=>{calls++;return 'wrong'});await Promise.resolve();finish();assert.deepEqual(await Promise.all([x,y]),['photo','photo']);assert.equal(await e.api.resolve('post',()=>{calls++;return 'wrong'}),'photo');assert.equal(calls,1);
 let failures=0;await assert.rejects(e.api.resolve('bad',()=>{failures++;throw Error('network')}));assert.equal(await e.api.resolve('bad',()=>{failures++;return 'retry'}),'retry');assert.equal(failures,2);console.log('PASS concurrent/successful Instagram lookups shared; rejected lookup permits retry');
 const fallback=env(false),f=fallback.image('https://drive.example/fallback');fallback.api.refresh({querySelectorAll:()=>[f]});assert.deepEqual(fallback.network,['https://drive.example/fallback']);assert(e.api.attributes('https://example/"<>').includes('&quot;&lt;&gt;'));console.log('PASS absent observer loads images; URL attribute escaped');
 const post={isConnected:true,dataset:{}},obsolete={isConnected:false,dataset:{}};
 let proxy=0;
 e.api.defer(post,()=>proxy++);e.api.defer(obsolete,()=>proxy++);
 e.observer.callback([{target:post,isIntersecting:false}]);assert.equal(proxy,0);
 e.observer.callback([{target:post,isIntersecting:true},{target:obsolete,isIntersecting:true}]);assert.equal(proxy,1);
 e.observer.callback([{target:post,isIntersecting:true}]);assert.equal(proxy,1);
 console.log('PASS Instagram sólo resuelve tarjetas próximas a la vista y todavía montadas');
 const html=fs.readFileSync('plataforma/anunciantes.html','utf8');
 const gallery=html.slice(html.indexOf('function renderGaleria('),html.indexOf('function limitePublicacionNivel_'));
 assert(gallery.includes('gldCardImageAttrs(url)'));assert(gallery.includes('GLD_CARD_IMAGES.defer(el,loadPost)'));
 for(const container of ['contenedor','destacadasBar'])assert(html.includes('GLD_CARD_IMAGES?.refresh('+container+')'));
 assert.equal(html.match(/gldCardImageAttrs\(item.logo\)/g).length,2);
 console.log('PASS ambas rutas de logos y la galería usan el cargador compartido');
})().catch(e=>{console.error(e);process.exitCode=1});
