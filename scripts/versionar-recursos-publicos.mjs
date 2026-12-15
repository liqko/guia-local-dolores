// Publicación de recursos inmutables: la revisión viaja en la URL del propio archivo.
import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import {join,basename} from 'node:path';
import {pathToFileURL} from 'node:url';

// Un único favicon para todas las entradas, incluido el HTML de error publicado.
export async function prepararFavicons(stage,logo='/plataforma/assets/marca/logo-nuevo-ar.webp'){
 const pages=(await readdir(join(stage,'plataforma'))).filter(p=>p.endsWith('.html')).map(p=>join(stage,'plataforma',p));
 if((await readdir(stage)).includes('404.html'))pages.push(join(stage,'404.html'));
 const tag='<link rel="icon" type="image/webp" href="'+logo+'">';
 for(const file of pages){
  const html=await readFile(file,'utf8');
  const next=html.replace(/<head\b[^>]*>[\s\S]*?<\/head>/i,head=>head.replace(/<link\b[^>]*\brel\s*=\s*["'](?:shortcut )?icon["'][^>]*>/gi,'').replace(/<head\b[^>]*>/i,opening=>opening+tag));
  if(next!==html)await writeFile(file,next);
 }
}
export async function versionarRecursos(stage){
 const prefix='/plataforma/assets/app/';
 const files=new Map();
 await mkdir(join(stage,prefix),{recursive:true});
 async function publish(source,content){
  const bytes=content??await readFile(join(stage,source));
  const hash=createHash('sha256').update(bytes).digest('hex').slice(0,20);
  const target=prefix+hash+'-'+basename(source);
  await writeFile(join(stage,target),bytes);
  files.set(source,target);
  return target;
 }
 // Identidad institucional permanente: un solo componente; imágenes inmutables independientes.
 const brand='/plataforma/assets/marca/';
 const logo=await publish(brand+'logo-nuevo-ar.webp');
 files.set(brand+'logo-guia-local.png',logo);
 files.set(brand+'pie-guia-local.png',logo);
 const fondo=await publish(brand+'fondo-ciudad.webp');
 files.set(brand+'fondo-ciudad.jpg',fondo);
 for(const name of ['pie-acp-media.png','pie-whatsapp.svg','pie-maildotru.svg','pie-facebook.svg','pie-instagram.svg','pie-telegram.svg'])await publish(brand+name);
 // Las dos marcas del ecosistema conservan exactamente los WebP ya embebidos.
 for(const name of ['ecosistema-acp-media.webp','ecosistema-acp-contenidos.webp'])await publish(brand+name);
 const brandScript='/plataforma/marca-global.js';
 let brandSource=await readFile(join(stage,brandScript),'utf8');
 for(const [original,replacement] of files)brandSource=brandSource.replaceAll(original,replacement);
 const brandUrl=await publish(brandScript,brandSource);
 const brandTag=/<script\b[^>]*\bsrc=["']\/plataforma\/(?:assets\/app\/[a-f0-9]+-)?marca-global\.js(?:\?[^"']*)?["'][^>]*>/gi;
 const pages=[];
 for(const name of await readdir(join(stage,'plataforma'))){
  if(!name.endsWith('.html'))continue;
  const html=await readFile(join(stage,'plataforma',name),'utf8');
  if(['pie.html','administracion.html','login.html'].includes(name)||/\/plataforma\/(?:assets\/app\/[a-f0-9]+-)?paquete-ciudad\.js/.test(html))pages.push(name);
 }
 for(const page of pages){
  const file=join(stage,'plataforma',page);
  let html=await readFile(file,'utf8');
  if(page==='carcasa.html')html=html.replace("url:'./empleo.html'","url:'./empleo'");
  const scripts=[...html.matchAll(/<script\b[^>]*\bsrc=["'](\/plataforma\/[^"'?]+\.js)(?:\?[^"']*)?["'][^>]*>/gi)];
  for(const [tag,source] of scripts){
   if(source.startsWith(prefix)||source==='/plataforma/territorio-cache.js')continue;
   if(!files.has(source)){
    let script=await readFile(join(stage,source),'utf8');
    if(source!=='/plataforma/marca-global.js'){
     for(const [original,replacement] of files)if(!original.endsWith('.js'))script=script.replaceAll(original,replacement);
    }
    await publish(source,script);
   }
   html=html.replace(tag,tag.replace(/\bsrc=(["'])[^"']+\1/,'src="'+files.get(source)+'"'));
  }
  await writeFile(file,html);
 }
 // Todas las páginas institucionales apuntan al mismo componente, también las que no leen paquetes.
 for(const page of await readdir(join(stage,'plataforma'))){
  if(!page.endsWith('.html'))continue;
  const file=join(stage,'plataforma',page),html=await readFile(file,'utf8');
  const next=html.replace(brandTag,tag=>tag.replace(/\s+data-gld-(?:marca-css|pie-css|pie|logo|fondo)\s*=\s*(?:"[^"]*"|'[^']*')/gi,'').replace(/\bsrc=(["'])[^"']+\1/,'src="'+brandUrl+'"')).replace(/(\bsrc=["'])((?:\/plataforma\/assets\/marca\/)[^"']+)(["'])/gi,(all,a,source,b)=>files.has(source)?a+files.get(source)+b:all);
  if(next!==html)await writeFile(file,next);
 }
 // El mismo motor visual debe tener una única URL inmutable, también en
 // interfaces privadas y páginas que no usan el paquete público de ciudad.
 // La instantánea territorial es información mutable, nunca un recurso inmutable.
 for(const page of await readdir(join(stage,'plataforma'))){
  if(!page.endsWith('.html'))continue;
  const file=join(stage,'plataforma',page),html=await readFile(file,'utf8');
  const next=html.replace(/(\bsrc=["'])\/plataforma\/(?:assets\/app\/[a-f0-9]+-)?territorio-cache\.js(?:\?[^"']*)?(["'])/gi,'$1/plataforma/territorio-cache.js$2');
  if(next!==html)await writeFile(file,next);
 }
 const appearance='/plataforma/apariencia.js';
 if(!files.has(appearance))await publish(appearance);
 for(const page of await readdir(join(stage,'plataforma'))){
  if(!page.endsWith('.html')||pages.includes(page))continue;
  const file=join(stage,'plataforma',page);
  const html=await readFile(file,'utf8');
  const next=html.replace(/(\bsrc=["'])\/plataforma\/apariencia\.js(?:\?[^"']*)?(["'])/gi,(_,a,b)=>a+files.get(appearance)+b);
  if(next!==html)await writeFile(file,next);
 }
 // Fail closed: no HTML may retain a versioned territorial snapshot.
 for(const page of await readdir(join(stage,'plataforma'))){
  if(!page.endsWith('.html'))continue;
  const html=await readFile(join(stage,'plataforma',page),'utf8');
  if(/\bsrc=["']\/plataforma\/assets\/app\/[a-f0-9]+-territorio-cache\.js/i.test(html))throw Error('Catálogo territorial inmovilizado: '+page);
 }
 await prepararFavicons(stage,logo);
 return {pages,resources:files.size,files:Object.fromEntries(files)};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const stage=process.argv[2]||'hosting-public';
 if(process.argv.includes('--favicon-only'))await prepararFavicons(stage);
 else console.log(JSON.stringify(await versionarRecursos(stage)));
}
