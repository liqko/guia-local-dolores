import {appendFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {publicarPaquetes} from './publicacion-runtime-node.mjs';
export {publicarPaquetes};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [mode,stage,cutoff] = process.argv.slice(2);
  const operations=[];
  const result = await publicarPaquetes({mode,stage,
    observe:operation=>operations.push(operation),
    planPath:process.env.GLD_HOSTING_PLAN,ghSummaryPath:process.env.GLD_GH_PUBLIC_SUMMARY,territoryHash:process.env.GLD_TERRITORY_HASH,territoryRawHash:process.env.GLD_TERRITORY_RAW_HASH,
    ...(cutoff?{cutoff:Number(cutoff)}:{}),forceStage:process.env.GLD_STAGE_UNCHANGED==='1',reusePublished:process.env.GLD_REUSE_PUBLISHED==='1',
    privateSeparate:process.env.GLD_PRIVATE_DAILY_SEPARATE==='1',verifyPublished:process.env.GLD_VERIFY_PUBLISHED==='1',recoverCurrent:process.env.GLD_RECOVER_CURRENT==='1',
    ...(mode==='urgent'?{urgentScope:JSON.parse(process.env.GLD_URGENT_SCOPE??'null')}:{}),
  });
  console.log(JSON.stringify({mode,operations}));
  if (process.env.GITHUB_OUTPUT && !['commit','commit-urgent'].includes(mode)) {
    await appendFile(process.env.GITHUB_OUTPUT,'changed='+result.changed+'\nwatermark='+(result.watermark===true)+'\ncutoff='+(result.cutoff??'')+'\n');
  }
  console.log(['commit','commit-urgent'].includes(mode)?'Corte confirmado.':result.changed?'Paquetes listos para publicar.':'Paquetes sin cambios.');
}
