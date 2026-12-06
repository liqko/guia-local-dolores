import {readdir,readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const directory=new URL('../../worker/',import.meta.url);
const files=(await readdir(directory)).sort();
assert.deepEqual(files,['worker.txt'],'La única fuente oficial debe ser worker/worker.txt');
export const officialWorkerURL=new URL('worker.txt',directory);
// Una comparación explícita puede usar un artefacto de prueba identificado; el control ordinario siempre usa la fuente oficial.
export const workerURL=process.env.GLD_WORKER_SOURCE?pathToFileURL(resolve(process.env.GLD_WORKER_SOURCE)):process.env.GLD_WORKER?new URL(process.env.GLD_WORKER,import.meta.url):officialWorkerURL;
export const source=await readFile(workerURL,'utf8');
