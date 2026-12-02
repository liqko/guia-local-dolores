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
 // Estos archivos forman la identidad de la carcasa. El contenido no se altera.
 for(const asset of ['/plataforma/assets/marca/logo-guia-local.png','/plataforma/assets/marca/fondo-ciudad.jpg'])await publish(asset);
 const brand='/plataforma/assets/marca/';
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
 const pages=[];
 for(const name of await readdir(join(stage,'plataforma'))){
  if(!name.endsWith('.html'))continue;
  const html=await readFile(join(stage,'plataforma',name),'utf8');
  if(['pie.html','administracion.html','login.html'].includes(name)||/\/plataforma\/(?:assets\/app\/[a-f0-9]+-)?paquete-ciudad\.js/.test(html))pages.push(name);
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
   const brandAttrs=source==='/plataforma/marca-global.js'&&!tag.includes('data-gld-marca-css')?attrs:'';
   html=html.replace(tag,tag.replace(/\bsrc=(["'])[^"']+\1/,'src="'+files.get(source)+'"'+brandAttrs));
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
 // Fail closed: no HTML may retain a versioned territorial snapshot.
 for(const page of await readdir(join(stage,'plataforma'))){
  if(!page.endsWith('.html'))continue;
  const html=await readFile(join(stage,'plataforma',page),'utf8');
  if(/\bsrc=["']\/plataforma\/assets\/app\/[a-f0-9]+-territorio-cache\.js/i.test(html))throw Error('Catálogo territorial inmovilizado: '+page);
 }
 return {pages,resources:files.size,files:Object.fromEntries(files)};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 console.log(JSON.stringify(await versionarRecursos(process.argv[2]||'hosting-public')));
}
