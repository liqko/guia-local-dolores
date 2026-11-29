/* Guía Local: caché del documento público de /descubrir.
   Sólo comprueba la versión cuando el usuario navega, nunca por temporizador.
   No guarda cuentas, respuestas de API, tokens ni páginas privadas. */
const CACHE='gld-public-document-v1';
const PAGE='/descubrir';
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys())if(key.startsWith('gld-public-document-')&&key!==CACHE)await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||request.mode!=='navigate')return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin||url.pathname!==PAGE)return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    const previous=await cache.match(PAGE,{ignoreVary:true});
    if(previous){
      try{
        // HEAD solicita sólo las cabeceras: comprueba actualizaciones sin bajar el HTML.
        const status=await fetch(PAGE,{method:'HEAD',cache:'no-store',credentials:'omit'});
        const oldTag=previous.headers.get('ETag');
        const newTag=status.headers.get('ETag');
        if(status.ok&&oldTag&&newTag&&oldTag===newTag)return previous;
      }catch(_){
        // Una página pública ya visitada puede mostrarse sin conexión.
        return previous;
      }
    }
    try{
      // La carcasa es un recurso estático común: no asociar la copia a query, sesión ni cookies.
      const fresh=await fetch(PAGE,{cache:'no-store',credentials:'omit',redirect:'error'});
      // La ruta /descubrir sirve exclusivamente el documento público estático.
      // Jamás guardar respuestas redirigidas hacia una pantalla de acceso.
      if(fresh.ok&&fresh.status===200&&!fresh.redirected&&
         /^text\/html(?:;|$)/i.test(fresh.headers.get('Content-Type')||'')&&
         !/\b(?:private|no-store)\b/i.test(fresh.headers.get('Cache-Control')||'')&&
         new URL(fresh.url).origin===self.location.origin&&
         new URL(fresh.url).pathname===PAGE){
        await cache.put(PAGE,fresh.clone());
      }
      return fresh;
    }catch(error){
      if(previous)return previous;
      throw error;
    }
  })());
});
