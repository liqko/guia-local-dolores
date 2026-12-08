/* Guía Local: caché del documento público de /descubrir.
   Sólo comprueba la versión cuando el usuario navega, nunca por temporizador.
   No guarda cuentas, respuestas de API, tokens ni páginas privadas. */
const CACHE='gld-public-document-v1';
const PAGE='/descubrir';
// Mismo almacén de recursos versionados que /plataforma/sw.js; no almacenar API ni documentos privados.
const SHELL_CACHE='gld-shell-v2';
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys())if(key.startsWith('gld-public-document-')&&key!==CACHE)await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  const url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==self.location.origin)return;
  if(request.mode!=='navigate'&&!url.search&&!request.headers.has('Authorization')&&
     /^\/plataforma\/assets\/app\/[a-f0-9]{20}-[^/]+\.(?:js|css|woff2?|svg|png|jpe?g|webp)$/i.test(url.pathname)){
    event.respondWith((async()=>{
      const cache=await caches.open(SHELL_CACHE);
      const saved=await cache.match(request);
      if(saved)return saved;
      // Una recarga del documento no invalida una URL identificada por contenido.
      const response=await fetch(request,{cache:'force-cache'});
      if(response.ok&&response.type!=='opaque'&&!response.redirected&&
         /\bimmutable\b/i.test(response.headers.get('Cache-Control')||'')&&
         !/\b(?:private|no-store)\b/i.test(response.headers.get('Cache-Control')||''))
        await cache.put(request,response.clone()).catch(()=>{});
      return response;
    })());
    return;
  }
  if(request.mode!=='navigate')return;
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
