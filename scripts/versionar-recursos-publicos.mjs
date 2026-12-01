// Publicación de recursos inmutables: la revisión viaja en la URL del propio archivo.
import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import {join,basename} from 'node:path';
import {pathToFileURL} from 'node:url';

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
 // Las variantes recuperadas conservan los originales y comparten una URL por contenido.
 const brand='/plataforma/assets/marca/';
 for(const [original,optimized] of [['logo-guia-local.png','logo-guia-local.webp'],['fondo-ciudad.jpg','fondo-ciudad.webp']]){
  const target=await publish(brand+optimized);
  files.delete(brand+optimized);
  files.set(brand+original,target);
 }
 const footerPath='/plataforma/pie.html', brandCss='/plataforma/marca-global.css', footerCss='/plataforma/pie.css';
 const footerHtml=await readFile(join(stage,footerPath),'utf8');
 const footer=footerHtml.match(/<footer\b[\s\S]*?<\/footer>/i)?.[0];
 if(!footer)throw Error('Falta el pie institucional.');
 let component=footer;
 for(const name of await readdir(join(stage,brand))){
  if(name.startsWith('pie-'))component=component.replaceAll(brand+name,await publish(brand+name));
 }
 const institutional={
  'marca-css':await publish(brandCss),
  'pie-css':await publish(footerCss),
  pie:await publish('/plataforma/pie-componente.txt',component),
  logo:files.get(brand+'logo-guia-local.png'),
  fondo:files.get(brand+'fondo-ciudad.jpg')
 };
 const attrs=Object.entries(institutional).map(([key,url])=>` data-gld-${key}="${url}"`).join('');
 const sharedPages=new Set(['inicio.html','login.html','administracion.html','suscriptores.html','empleo.html','pie.html']);
 const pages=[];
 for(const name of await readdir(join(stage,'plataforma'))){
  if(!name.endsWith('.html'))continue;
  const html=await readFile(join(stage,'plataforma',name),'utf8');
  if(sharedPages.has(name)||/\/plataforma\/(?:assets\/app\/[a-f0-9]+-)?(?:paquete-ciudad|marca-global)\.js/.test(html))pages.push(name);
 }
 for(const page of pages){
  const file=join(stage,'plataforma',page);
  let html=await readFile(file,'utf8');
  if(page==='pie.html')html=html.replace(footer,component).replace(footerCss,institutional['pie-css']);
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
   // Las páginas ya pueden contener atributos de una edición anterior.
   // Sustituirlos, no conservar hashes obsoletos ni duplicar atributos.
   const isBrand=source==='/plataforma/marca-global.js';
   const cleanTag=isBrand?tag.replace(/\s+data-gld-(?:marca-css|pie-css|pie|logo|fondo)\s*=\s*(?:"[^"]*"|'[^']*')/gi,''):tag;
   html=html.replace(tag,cleanTag.replace(/\bsrc=(["'])[^"']+\1/,'src="'+files.get(source)+'"'+(isBrand?attrs:'')));
  }
  // Empleo usa una hoja autónoma: no mover CSS con dependencias relativas.
  const stylesheet='/plataforma/empleo.css';
  if(page==='empleo.html'&&html.includes(stylesheet)){
   const css=await readFile(join(stage,stylesheet),'utf8');
   if(/\burl\s*\(|@import\b/i.test(css))throw Error('Revisar dependencias de empleo.css antes de versionarla.');
   const target=await publish(stylesheet,css);
   html=html.replace(/\bhref=(['"])\/plataforma\/empleo\.css(?:\?[^'"]*)?\1/g,'href="'+target+'"');
  }
  await writeFile(file,html);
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
 return {pages,resources:files.size,files:Object.fromEntries(files)};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 console.log(JSON.stringify(await versionarRecursos(process.argv[2]||'hosting-public')));
}
