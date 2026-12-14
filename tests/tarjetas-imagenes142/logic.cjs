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
 assert(gallery.includes("gldCardImageAttrs(url,'gallery')"));assert(gallery.includes('gldCardImageAttrs(url)'));assert(gallery.includes('GLD_CARD_IMAGES.defer(el,loadPost)'));
 for(const container of ['contenedor','destacadasBar'])assert(html.includes('GLD_CARD_IMAGES?.refresh('+container+')'));
 assert.equal(html.match(/gldCardImageAttrs\(item.logo,'logo'\)/g).length,2);
 console.log('PASS ambas rutas de logos y la galería usan el cargador compartido');
 const v=env(),small=v.image('https://example/preview'),original='https://example/original';
 small.dataset.gldImageOriginal=original;v.api.refresh({querySelectorAll:()=>[small]});
 v.observer.callback([{target:small,isIntersecting:true}]);assert.deepEqual(v.network,['https://example/preview']);
 v.listeners.get(small).error();assert.deepEqual(v.network,['https://example/preview',original]);assert.equal(v.api.snapshot().failed,0);
 v.listeners.get(small).load();assert.equal(v.api.snapshot().loaded,1);
 const again=v.image('https://example/preview');again.dataset.gldImageOriginal=original;v.api.refresh({querySelectorAll:()=>[again]});
 v.observer.callback([{target:again,isIntersecting:true}]);assert.equal(again.src,original);assert.equal(v.network.length,3);
 const broken=v.image('https://example/broken-preview');broken.dataset.gldImageOriginal='https://example/broken-original';
 v.api.refresh({querySelectorAll:()=>[broken]});v.observer.callback([{target:broken,isIntersecting:true}]);v.listeners.get(broken).error();v.listeners.get(broken).error();v.listeners.get(broken).error();assert.equal(v.api.snapshot().failed,1);assert.equal(v.network.length,5);
 const gone=v.image('https://example/gone-preview');gone.dataset.gldImageOriginal=original;v.api.refresh({querySelectorAll:()=>[gone]});v.observer.callback([{target:gone,isIntersecting:true}]);gone.isConnected=false;v.listeners.get(gone).error();assert.equal(v.network.length,6);
 const ok=v.image('https://example/ok-preview');ok.dataset.gldImageOriginal=original;v.api.refresh({querySelectorAll:()=>[ok]});v.observer.callback([{target:ok,isIntersecting:true}]);v.listeners.get(ok).load();assert.equal(v.network.length,7);assert.equal(ok.dataset.gldImageOriginal,undefined);
 const media={URL};media.window=media;vm.runInNewContext(fs.readFileSync('plataforma/imagenes-publicas.js','utf8'),media);
 const preview=media.GLD_MEDIA.previewUrl,cloud='https://res.cloudinary.com/dw3oovvb1/image/upload/v1234/photo.png',drive='https://lh3.googleusercontent.com/d/ABC-123';
 assert.equal(preview(cloud,'badge'),cloud.replace('/image/upload/','/image/upload/c_limit,w_160,h_160,f_png/'));
 assert.equal(preview(cloud,'logo'),cloud.replace('/image/upload/','/image/upload/c_limit,w_384,h_384,f_png/'));
 assert.equal(preview(drive,'gallery'),drive+'=s320');assert.equal(preview(drive,'logo'),drive);
 for(const input of [cloud+'?token=a',cloud.replace('dw3oovvb1','otro'),cloud.replace('photo.png','photo.gif'),cloud.replace('/v1234/','/w_200/v1234/'),drive+'=s128','https://example.com/a.png'])assert.equal(preview(input,'gallery'),input);
 assert.equal(preview(cloud,''),cloud);assert.equal(preview(cloud,'constructor'),cloud);
 assert.equal(preview(preview(cloud,'badge'),'badge'),preview(cloud,'badge'));
 assert.equal(media.GLD_MEDIA.imageUrl('https://drive.google.com/file/d/ABC-123/view'),drive);
 assert(media.GLD_MEDIA.isDirectImage('https://drive.google.com/file/d/ABC-123/view'));
 assert.equal(media.GLD_MEDIA.imageAttr('https://drive.google.com/open?id=ABC-123'),drive);
 // P4-0036-T01: mismas direcciones de visualización en módulos, sin tocar enlaces ni datos guardados.
 const eventSource=fs.readFileSync('plataforma/eventos.html','utf8');
 const activities=fs.readFileSync('plataforma/actividades.html','utf8');
 const promos=fs.readFileSync('plataforma/promos.html','utf8');
 const shell=fs.readFileSync('plataforma/carcasa.html','utf8');
 const pharmacies=fs.readFileSync('plataforma/farma_turnos.html','utf8');
 assert(!eventSource.includes('driveToImgSrc'));
 assert(eventSource.includes("const sharedLogo = safeUrl(GLD_MEDIA.imageUrl(ev && ev.logo_organizador ? ev.logo_organizador : ''))"));
 assert(eventSource.includes("const lo = safeUrl(GLD_MEDIA.imageUrl(ev && ev.logo_organizador ? ev.logo_organizador : ''))"));
 assert(eventSource.includes('safeUrl(GLD_MEDIA.imageUrl(u0))'));
 assert(eventSource.includes('safeUrl(GLD_MEDIA.imageUrl(logo))'));
 assert(eventSource.includes('safeUrl(GLD_MEDIA.imageUrl(s.trim()))'));
 assert(eventSource.includes('img.src = GLD_MEDIA.imageUrl(posterUrl)'));
 assert(activities.includes('safeUrl(GLD_MEDIA.imageUrl(a && a[k]))'));
 assert(activities.includes('safeUrl(GLD_MEDIA.imageUrl(a.logo_anunciante||a.logo_organizador))'));
 assert(activities.includes('safeUrl(GLD_MEDIA.imageUrl(a.logo_categoria))'));
 for(const field of ['logoCat','com.logo_categoria','com.logo1','com.logo','com.img'])assert(promos.includes('safeUrl(GLD_MEDIA.imageUrl('+field+'))'));
 assert(!shell.includes('efemDriveImageUrl'));
 assert(shell.indexOf('imagenes-publicas.js')<shell.indexOf('GLD_MEDIA.imageUrl('));
 assert(shell.includes("GLD_MEDIA.imageUrl(r&&r.imagen||'')"));
 assert(pharmacies.includes('safeUrl(GLD_MEDIA.imageUrl(t.logo))'));
 assert(pharmacies.includes('safeUrl(GLD_MEDIA.imageUrl(banner.poster))'));
 for(const source of ['https://drive.google.com/thumbnail?id=ABC-123','https://drive.google.com/uc?export=view&id=ABC-123','https://docs.google.com/file/d/ABC-123/view'])assert.equal(media.GLD_MEDIA.imageUrl(source),drive);
 for(const source of ['https://example.com/a.png?id=ABC-123','https://example.com/d/ABC-123','https://res.cloudinary.com/dw3oovvb1/image/upload/v1234/photo.png'])assert.equal(media.GLD_MEDIA.imageUrl(source),source);
 const institutionalId='1q04mtX9xZEa3Q9o9y1gLLAkdIvSs-XpB';
 for(const url of ['https://drive.google.com/file/d/'+institutionalId+'/view?usp=sharing','https://lh3.googleusercontent.com/d/'+institutionalId,'https://lh3.googleusercontent.com/d/'+institutionalId+'=s320'])assert.equal(media.GLD_MEDIA.imageUrl(url),'https://guialocal.ar/plataforma/assets/marca/logo-nuevo-ar.webp');
 assert.equal(media.GLD_MEDIA.imageUrl('https://example.com/d/'+institutionalId),'https://example.com/d/'+institutionalId);
 console.log('PASS normalización compartida de referencias públicas y preservación de orígenes ajenos a Drive');

 assert(html.includes('const original=GLD_MEDIA.imageUrl(url)'));
 const form=fs.readFileSync('plataforma/commerce-form.js','utf8');
 assert.equal((form.match(/<img src="\$\{GLD_MEDIA\.imageAttr\(/g)||[]).length,3);
 for(const page of ['login','administracion'])assert(fs.readFileSync('plataforma/'+page+'.html','utf8').indexOf('imagenes-publicas.js')<fs.readFileSync('plataforma/'+page+'.html','utf8').indexOf('commerce-form.js'));
 assert(fs.readFileSync('plataforma/login.html','utf8').includes('GLD_MEDIA.imageAttr(logo)'));
 assert(html.includes("gldCardImageAttrs(u,'insignia')"));assert(html.includes(",'badge')}"));
 console.log('PASS variantes acotadas, original preservado, recuperación única y ausencia de nuevos reintentos tras retirada');
 // Escala de URLs de Instagram: recorrido completo y repetición secuencial.
 const scale=env();let scaleCalls=0;
 const resolvePost=i=>scale.api.resolve('scale-post-'+i,async()=>{scaleCalls++;return 'image-'+i});
 for(let i=0;i<2000;i++)assert.equal(await resolvePost(i),'image-'+i);
 assert.equal(scaleCalls,2000);
 scale.api.reset();
 for(let i=0;i<2000;i++)assert.equal(await resolvePost(i),'image-'+i);
 assert.equal(scaleCalls,2000);
 for(let i=2000;i<2048;i++)await resolvePost(i);
 await resolvePost(0);await resolvePost(2048);
 assert.equal(scaleCalls,2049);
 await resolvePost(0);assert.equal(scaleCalls,2049);
 await resolvePost(1);assert.equal(scaleCalls,2050);
 let burst=0;await Promise.all(Array.from({length:2000},()=>scale.api.resolve('burst',async()=>{burst++;return 'ok'})));assert.equal(burst,1);
 // Una variante rechazada no se vuelve a pedir al volver a montar una de 2.000 fichas.
 const rejected=env();
 for(let i=0;i<2000;i++){
  const img=rejected.image('https://example/p/'+i);img.dataset.gldImageOriginal='https://example/o/'+i;
  rejected.api.refresh({querySelectorAll:()=>[img]});rejected.observer.callback([{target:img,isIntersecting:true}]);
  rejected.listeners.get(img).error();rejected.listeners.get(img).load();
 }
 assert.equal(rejected.network.length,4000);rejected.api.reset();
 for(let i=0;i<2000;i++){
  const img=rejected.image('https://example/p/'+i);img.dataset.gldImageOriginal='https://example/o/'+i;
  rejected.api.refresh({querySelectorAll:()=>[img]});rejected.observer.callback([{target:img,isIntersecting:true}]);
  assert.equal(img.src,'https://example/o/'+i);rejected.listeners.get(img).load();
 }
 assert.equal(rejected.network.length,6000);assert.equal(rejected.api.snapshot().failed,0);
 console.log('PASS 2000 resoluciones y variantes rechazadas reutilizadas; LRU limitada a 2048; ráfaga de 2000 duplicados = 1 consulta');
})().catch(e=>{console.error(e);process.exitCode=1});
