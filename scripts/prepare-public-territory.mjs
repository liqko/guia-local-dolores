import {appendFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {preparePublicTerritory} from './publicacion-runtime-node.mjs';
export {preparePublicTerritory};

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const {changed,revision,territoryHash,territoryRawHash}=await preparePublicTerritory({file:process.argv[2],scheduled:process.argv.includes('--scheduled'),
  stageUnchanged:process.argv.includes('--stage-unchanged'),preserve:process.argv.includes('--preserve'),dataOnly:process.argv.includes('--data-only')});
 if(process.env.GITHUB_OUTPUT)await appendFile(process.env.GITHUB_OUTPUT,'changed='+changed+'\n'+(territoryHash?'territory_hash='+territoryHash+'\nterritory_raw_hash='+territoryRawHash+'\n':''));
 console.log(changed?'Catálogo preparado: '+revision:'El catálogo publicado sigue igual.');
}
