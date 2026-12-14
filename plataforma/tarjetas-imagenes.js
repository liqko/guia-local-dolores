(function(global){
  'use strict';
  const watched=new WeakSet(), pending=new Map(), resolved=new Map(), unavailablePreviews=new Map();
  // Retener hasta 2.048 resultados pequeños en memoria de la página: cubre 2.000
  // imágenes sin reconsultas al recorrerlas de nuevo; no guarda cuerpos ni persiste datos.
  const MAX_URL_CACHE=2048;
  function remember(cache,key,value){
    cache.delete(key);cache.set(key,value);
    if(cache.size>MAX_URL_CACHE)cache.delete(cache.keys().next().value);
  }
  function recall(cache,key){
    if(!cache.has(key))return undefined;
    const value=cache.get(key);remember(cache,key,value);return value;
  }
  let deferred=new WeakMap(), queuedImages=new WeakSet();
  const stats={requested:0,loaded:0,failed:0,deferred:0};
  const failures=new Map();
  const escape=value=>String(value||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function noteFailure(img){
    const url=img.currentSrc||img.src||img.dataset.gldImageSrc||'';
    stats.failed++;
    if(failures.has(url))return;
    if(failures.size>=50)failures.delete(failures.keys().next().value);
    failures.set(url,{url,time:new Date().toISOString()});
    console.warn('gld_card_image_error',{url});
    try{localStorage.setItem('gld_card_image_errors_v142',JSON.stringify([...failures.values()]));}catch(_){}
  }
  function load(img){
    let url=img.dataset.gldImageSrc;
    if(!url)return;
    const original=img.dataset.gldImageOriginal;
    if(original&&recall(unavailablePreviews,url)){
      url=original;delete img.dataset.gldImageOriginal;
    }
    delete img.dataset.gldImageSrc;
    stats.requested++;stats.deferred=Math.max(0,stats.deferred-1);
    // IntersectionObserver decides when to start; do not apply a second lazy gate.
    img.loading='eager';img.src=url;
  }
  const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting){
      const target=entry.target, job=deferred.get(target);
      observer.unobserve(target);
      if(job){deferred.delete(target);if(target.isConnected)job();}
      else if(queuedImages.delete(target)){
        if(target.isConnected)load(target);
        else stats.deferred=Math.max(0,stats.deferred-1);
      }
    }
  },{rootMargin:'160px',threshold:0}):null;
  function defer(target,job){
    if(deferred.has(target))return;
    if(!observer){if(target.isConnected)job();return;}
    deferred.set(target,job);
    observer.observe(target);
  }
  function refresh(root=document){
    for(const img of root.querySelectorAll('img[data-gld-image-src]')){
      if(!img.isConnected||queuedImages.has(img))continue;
      if(!watched.has(img)){
        watched.add(img);
        let finished=false;
        img.addEventListener('load',()=>{
          if(finished)return;finished=true;
          delete img.dataset.gldImageOriginal;stats.loaded++;
        },{once:true});
        img.addEventListener('error',()=>{
          if(finished)return;
          const original=img.dataset.gldImageOriginal;
          delete img.dataset.gldImageOriginal;
          if(original&&img.isConnected&&original!==img.src){
            remember(unavailablePreviews,img.src,true);
            stats.requested++;img.src=original;return;
          }
          const fallback=img.dataset.gldImageFallback;
          delete img.dataset.gldImageFallback;
          if(fallback&&img.isConnected&&fallback!==img.src){
            stats.requested++;img.src=fallback;return;
          }
          finished=true;noteFailure(img);
          if(img.dataset.gldImageFailure==='hide')img.style.display='none';
          else if(img.dataset.gldImageFailure==='next'){
            img.hidden=true;if(img.nextElementSibling)img.nextElementSibling.hidden=false;
          }
        });
      }
      stats.deferred++;
      if(observer){queuedImages.add(img);observer.observe(img);}
      else load(img);
    }
  }
  async function resolve(url,loader){
    const hit=recall(resolved,url);
    if(hit!==undefined)return hit;
    if(pending.has(url))return pending.get(url);
    const promise=Promise.resolve().then(loader).then(value=>{
      if(value)remember(resolved,url,value);
      return value;
    });
    pending.set(url,promise);
    try{return await promise;}finally{if(pending.get(url)===promise)pending.delete(url);}
  }
  function sources(value,kind){
    const original=global.GLD_MEDIA.imageUrl(value);
    return {original,preview:global.GLD_MEDIA.previewUrl(original,kind)};
  }
  function attributes(url,original){
    return 'decoding="async" data-gld-image-src="'+escape(url)+'"'+(original&&original!==url?' data-gld-image-original="'+escape(original)+'"':'');
  }
  function attributesFor(value,kind){
    const {original,preview}=sources(value,kind);
    return attributes(preview,original);
  }
  function prepare(img,value,kind,fallback){
    const {original,preview}=sources(value,kind);
    img.decoding='async';
    img.dataset.gldImageSrc=preview;
    if(preview!==original)img.dataset.gldImageOriginal=original;
    if(fallback)img.dataset.gldImageFallback=global.GLD_MEDIA.imageUrl(fallback);
  }
  global.GLD_CARD_IMAGES={
    attributes,attributesFor,prepare,
    refresh,resolve,defer,
    snapshot:()=>({...stats,errors:[...failures.values()]}),
    // A re-render must not retain detached images through the observer.
    reset:()=>{
      observer?.disconnect();
      observer?.takeRecords();
      deferred=new WeakMap();
      queuedImages=new WeakSet();
      stats.deferred=0;
    }
  };
})(window);
