import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdir,readFile} from 'node:fs/promises';
import {officialWorkerURL} from './observabilidad/worker-source.mjs';
test('la fuente oficial permanece única y su versión se obtiene del propio archivo',async()=>{
 const files=await readdir(new URL('../worker/',import.meta.url));
 assert.deepEqual(files,['worker.txt']);
 const text=await readFile(officialWorkerURL,'utf8');
 const header=text.match(/WORKER (\d+)/);
 const internal=text.match(/WORKER_VERSION\s*=\s*['"](\d+)['"]/);
 assert.ok(header&&internal,'Versión interna declarada');
 assert.equal(header[1],internal[1],'La cabecera y versión interna coinciden');
});

test('los controles ordinarios no dependen de un nombre anterior de Worker',async()=>{
 const {execFileSync}=await import('node:child_process');
 const root=new URL('../',import.meta.url);
 // Derivar los consumidores de las puertas vigentes, no mantener un inventario de pruebas fijo.
 const entrypoints=['scripts/control-integral.cjs','.github/workflows/guard-publicacion.yml','.github/workflows/guia-paquete-ciudad.yml','.github/workflows/auditoria-integral.yml','.github/workflows/worker-diagnosticos.yml'];
 const tracked=execFileSync('git',['ls-files','-z','--','tests','scripts','auditorias','.github/workflows'],{cwd:root,encoding:'utf8'}).split('\0').filter(Boolean);
 const queue=[...entrypoints],seen=new Set(),errors=[];
 for(let i=0;i<queue.length;i++){
  const file=queue[i];if(seen.has(file))continue;seen.add(file);
  const source=await readFile(new URL(file,root),'utf8');
  for(const [lineIndex,line] of source.split('\n').entries()){
   // Las comparaciones por commit de Git son historia inmutable, no el archivo de trabajo.
   if(/(?:[a-f0-9]{7,40}:|baseline\/)worker\/worker\d[^\s'"]*\.txt/.test(line))continue;
   if(/worker\/worker\d[^\s'"\x60]*\.txt/.test(line))errors.push(file+':'+(lineIndex+1));
  }
  for(const match of source.matchAll(/(?:tests|scripts|auditorias)\/[\w./-]+\.(?:[cm]?js|py)(?![\w.])/g)){
   if(tracked.includes(match[0])&&!seen.has(match[0]))queue.push(match[0]);
  }
 }
 assert.deepEqual(errors,[],'Referencias operativas a versiones retiradas');
});
