import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join,dirname,basename} from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {territoryPublicationParts} from './publicacion-core.mjs';

// Only explicitly authorized software paths; published data never enter staging.
export function authorizedPaths(input){
 const paths=input.split(',');
 assert(paths.length&&new Set(paths).size===paths.length,'Alcance vacío o duplicado');
 for(const p of paths){
  assert(/^\/plataforma\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+\.(?:js|html|css|png|jpg|webp|svg|txt)$/.test(p),'Ruta inválida: '+p);
  assert(!p.includes('/paquetes-ciudad/')&&!p.endsWith('-territorio-cache.js'),'Datos publicados protegidos: '+p);
 }
 return paths;
}
export function validateTerritory(source){
 assert(!/\/plataforma\/assets\/app\/[^"'\s]+-territorio-cache\.js/.test(source),'Referencia territorial inmovilizada');
}
export async function prepareSelective({source,stage,paths,read=fetch}){
 const allowed=authorizedPaths(paths.join(','));
 const candidates=new Map();
 const authorized=new Set(allowed);
 for(const p of allowed){
  let bytes=await readFile(join(source,p));
  if(p==='/plataforma/territorio-cache.js'){
   const response=await read('https://anunciantes-guialocal.web.app'+p,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(30000)});
   assert(response.ok,'Catálogo territorial instalado inaccesible');
   const parts=territoryPublicationParts(await response.text());
   let candidate=bytes.toString();
   const replaceUnique=(pattern,value)=>{
    assert.equal([...candidate.matchAll(pattern)].length,1,'Marcador territorial de candidato inválido');
    candidate=candidate.replace(pattern,()=>value);
   };
   // The existing staged versioner may already have inserted a snapshot.
   candidate=candidate.replace(/^\/\/ GLD_TERRITORY_REVISION [a-f0-9]{64}\n/gm,'');
   replaceUnique(/^const published = (?:\/\* GLD_TERRITORY_SNAPSHOT \*\/ null|\{.+\});$/gm,parts.snapshot);
   replaceUnique(/^const paquetes = \/\* GLD_CITY_BOOKS \*\/ (?:\{\}|JSON\.parse\(.+\));$/gm,parts.books);
   candidate=parts.revision+'\n'+candidate;
   assert.deepEqual(territoryPublicationParts(candidate),parts);
   bytes=Buffer.from(candidate);
  }
  if(p.endsWith('.html'))validateTerritory(bytes.toString());
  candidates.set(p,bytes);
 }
 // Stage exactly the authorized bytes; versioning is performed by the existing
 // resource versioner before this function runs, not by a second implementation.
 for(const [p,bytes] of candidates){
  if(p.startsWith('/plataforma/assets/app/')){
   const hash=createHash('sha256').update(bytes).digest('hex').slice(0,20);
   assert(basename(p).startsWith(hash+'-'),'Huella de recurso inválida: '+p);
  }
  if(p.endsWith('.html')||p.startsWith('/plataforma/assets/app/')){
   for(const match of bytes.toString().matchAll(/(\/plataforma\/assets\/app\/[a-f0-9]{20}-[a-zA-Z0-9_.-]+)/g)){
    const asset=await readFile(join(source,match[1]));
    const hash=createHash('sha256').update(asset).digest('hex').slice(0,20);
    assert(basename(match[1]).startsWith(hash+'-'),'Referencia sin huella válida: '+match[1]);
    if(!authorized.has(match[1])){
     const response=await read('https://anunciantes-guialocal.web.app'+match[1],{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(30000)});
     assert(response.ok,'Dependencia versionada no instalada ni autorizada: '+match[1]);
     assert(Buffer.from(await response.arrayBuffer()).equals(asset),'Dependencia instalada no coincide: '+match[1]);
    }
   }
  }
  const target=join(stage,p);await mkdir(dirname(target),{recursive:true});await writeFile(target,bytes,{flag:'wx'});
 }
 return allowed;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const [source,stage,input]=process.argv.slice(2);
 console.log(JSON.stringify(await prepareSelective({source,stage,paths:authorizedPaths(input||'')})));
}
