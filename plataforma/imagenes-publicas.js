/* Rendering-only image addresses. No requests, storage writes or data mutations. */
(function(root){
 'use strict';
 /** @param {unknown} value @returns {string} */
 function imageUrl(value){
  const raw=String(value??'').trim();if(!raw)return '';
  let parsed;try{parsed=new URL(raw);}catch{return raw;}
  if(!['https:','http:'].includes(parsed.protocol))return raw;
  // Alias constatado en el paquete público: logo-nuevo-ar.png de Guía Local.
  // El publicador sustituye la ruta por la versión institucional inmutable.
  const brandId='1q04mtX9xZEa3Q9o9y1gLLAkdIvSs-XpB';
  const brandLogo=()=>new URL('/plataforma/assets/marca/logo-nuevo-ar.webp',root.location?.origin||'https://guialocal.ar').href;
  if(parsed.hostname==='lh3.googleusercontent.com'&&new RegExp('^/d/'+brandId+'(?:=s[0-9]+)?
  const match=parsed.pathname.match(/^\/file\/(?:u\/\d+\/)?d\/([A-Za-z0-9_-]+)(?:\/|$)/);
  const id=match?.[1]||(['/', '/open','/uc','/thumbnail'].includes(parsed.pathname)?parsed.searchParams.get('id'):'');
  if(!id||!/^[A-Za-z0-9_-]+$/.test(id))return raw;
  if(id===brandId)return brandLogo();
  return 'https://lh3.googleusercontent.com/d/'+id;
 }
 /** @param {unknown} value @returns {string} */
 function imageAttr(value){return imageUrl(value).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/'/g,'&#039;');}
 function isInstagramPost(url) { return typeof url === "string" && /^https?:\/\/(www\.)?instagram\.com\/p\//.test(url); }
 function isDirectImage(url) { url=imageUrl(url); return /\.(png|jpe?g|gif|webp|bmp|svg|tiff?|ico)(\?.*)?$/i.test(url) || (typeof url === 'string' && url.includes('googleusercontent.com/d/')); }
 function isVideoFile(url){ return typeof url === 'string' && /\.(mp4|webm|ogg)(\?.*)?$/i.test(url); }
 function isYouTube(url){ return typeof url === 'string' && /youtu(be\.com|\.be)/i.test(url); }
 // Variantes exclusivamente de vistas reducidas; nunca cambiar el original guardado.
 const previewSizes=Object.freeze({badge:160,insignia:256,logo:384,gallery:320});
 function previewUrl(value,kind){
  const original=String(value??'').trim(),n=previewSizes[kind];
  if(!original||!n||!Object.hasOwn(previewSizes,kind))return original;
  let u;try{u=new URL(original);}catch{return original;}
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash)return original;
  // La versión de tamaño máximo de Drive se usa sólo en miniaturas de carrusel.
  if(kind==='gallery'&&u.hostname==='lh3.googleusercontent.com'&&/^\/d\/[A-Za-z0-9_-]+$/.test(u.pathname))return original+'=s'+n;
  // Sólo PNG versionados del Cloudinary propio. Sin recortar, ampliar ni cambiar de proveedor.
  if(u.hostname==='res.cloudinary.com'&&/^\/dw3oovvb1\/image\/upload\/v\d+\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.png$/i.test(u.pathname)){
   u.pathname=u.pathname.replace('/image/upload/','/image/upload/c_limit,w_'+n+',h_'+n+',f_png/');
   return u.href;
  }
  return original;
 }
 root.GLD_MEDIA={imageUrl,imageAttr,previewUrl,isInstagramPost,isDirectImage,isVideoFile,isYouTube};
})(window);
).test(parsed.pathname))return brandLogo();
  if(!['drive.google.com','docs.google.com'].includes(parsed.hostname.toLowerCase()))return raw;
  const match=parsed.pathname.match(/^\/file\/(?:u\/\d+\/)?d\/([A-Za-z0-9_-]+)(?:\/|$)/);
  const id=match?.[1]||(['/', '/open','/uc','/thumbnail'].includes(parsed.pathname)?parsed.searchParams.get('id'):'');
  if(!id||!/^[A-Za-z0-9_-]+$/.test(id))return raw;
  return 'https://lh3.googleusercontent.com/d/'+id;
 }
 /** @param {unknown} value @returns {string} */
 function imageAttr(value){return imageUrl(value).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/'/g,'&#039;');}
 function isInstagramPost(url) { return typeof url === "string" && /^https?:\/\/(www\.)?instagram\.com\/p\//.test(url); }
 function isDirectImage(url) { url=imageUrl(url); return /\.(png|jpe?g|gif|webp|bmp|svg|tiff?|ico)(\?.*)?$/i.test(url) || (typeof url === 'string' && url.includes('googleusercontent.com/d/')); }
 function isVideoFile(url){ return typeof url === 'string' && /\.(mp4|webm|ogg)(\?.*)?$/i.test(url); }
 function isYouTube(url){ return typeof url === 'string' && /youtu(be\.com|\.be)/i.test(url); }
 // Variantes exclusivamente de vistas reducidas; nunca cambiar el original guardado.
 const previewSizes=Object.freeze({badge:160,insignia:256,logo:384,gallery:320});
 function previewUrl(value,kind){
  const original=String(value??'').trim(),n=previewSizes[kind];
  if(!original||!n||!Object.hasOwn(previewSizes,kind))return original;
  let u;try{u=new URL(original);}catch{return original;}
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash)return original;
  // La versión de tamaño máximo de Drive se usa sólo en miniaturas de carrusel.
  if(kind==='gallery'&&u.hostname==='lh3.googleusercontent.com'&&/^\/d\/[A-Za-z0-9_-]+$/.test(u.pathname))return original+'=s'+n;
  // Sólo PNG versionados del Cloudinary propio. Sin recortar, ampliar ni cambiar de proveedor.
  if(u.hostname==='res.cloudinary.com'&&/^\/dw3oovvb1\/image\/upload\/v\d+\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.png$/i.test(u.pathname)){
   u.pathname=u.pathname.replace('/image/upload/','/image/upload/c_limit,w_'+n+',h_'+n+',f_png/');
   return u.href;
  }
  return original;
 }
 root.GLD_MEDIA={imageUrl,imageAttr,previewUrl,isInstagramPost,isDirectImage,isVideoFile,isYouTube};
})(window);
