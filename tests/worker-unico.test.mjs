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
