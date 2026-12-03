import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdir,readFile} from 'node:fs/promises';
test('existe una única entrega Worker y las pruebas activas apuntan a esa ruta',async()=>{
 const name='worker.txt';
 const files=await readdir(new URL('../worker/',import.meta.url));assert.deepEqual(files,[name]);
 for(const path of ['publicacion-generica.test.mjs','observabilidad/corte-ciudad.test.mjs','worker/diagnosticos-editor.cjs','../scripts/compilar-worker.mjs']){
  const source=await readFile(new URL(path,import.meta.url),'utf8');assert(source.includes(name),path+' usa una entrega diferente');
 }
});
