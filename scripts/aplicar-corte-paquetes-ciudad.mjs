import {appendFile,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {aplicarCorte,ultimoCorte,ghCityMembership219} from './publicacion-runtime-node.mjs';
export {aplicarCorte,ultimoCorte,ghCityMembership219};

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const [stage, baselinePath, sourcePath, previousBase] = process.argv.slice(2);
  if (!stage || !baselinePath || !sourcePath || !previousBase) throw Error('Faltan entradas de publicación');
  const [previous,source] = await Promise.all([baselinePath,sourcePath].map(async file => JSON.parse(await readFile(file,'utf8'))));
  const readPublished = async file => {
    const response = await fetch(new URL(file,previousBase),{signal:AbortSignal.timeout(15000)});
    if (!response.ok) throw Error('Paquete publicado no disponible');
    return response.json();
  };
  const result = await aplicarCorte({previous,source,readPublished,stage,forceStage:process.env.GLD_STAGE_UNCHANGED==='1'});
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT,'changed=' + result.changed + '\n');
  console.log(result.changed ? 'Corte preparado' : 'El corte no cambia los paquetes públicos');
}
