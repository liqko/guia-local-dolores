import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const worker=await import('../entregas/worker223.mjs');
test('Worker integrado: versión y Cron inactivo por defecto, sin bindings ni publicaciones',async()=>{
 const env=new Proxy({}, {get(_,key){if(key==='GLD_CUT_EXECUTOR')return undefined;throw Error('No debe acceder a '+String(key));}});
 assert.equal(await worker.default.scheduled({scheduledTime:Date.now()},env),undefined);
 const s=await readFile('entregas/worker223.mjs','utf8');
 assert.match(s,/WORKER_VERSION = '223'/);assert.match(s,/HostingCoordinator223/);assert.match(s,/runCloudflareCut223/);
});
test('Cron no arranca con configuración incompleta',async()=>{
 await assert.rejects(worker.default.scheduled({scheduledTime:Date.now()},{GLD_CUT_EXECUTOR:'cloudflare'}),/Activación incompleta/);
});
