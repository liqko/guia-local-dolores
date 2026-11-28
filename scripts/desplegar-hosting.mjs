import {appendFile,readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import {deployHosting,servingConfig} from './publicacion-runtime-node.mjs';
export {deployHosting,servingConfig};

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const {GoogleAuth}=createRequire(import.meta.url)('google-auth-library');
  const credentials=JSON.parse(process.env.GLD_HOSTING_CREDENTIALS??'null');
  if(credentials?.type!=='service_account')throw Error('Faltan las credenciales del publicador.');
  const auth=new GoogleAuth({credentials,scopes:['https://www.googleapis.com/auth/firebase.hosting']});
  const [stage,mode,target,expected]=process.argv.slice(2);
  const steps=[];
  const baseIndex=process.env.GLD_HOSTING_PLAN?JSON.parse(await readFile(process.env.GLD_HOSTING_PLAN,'utf8')):undefined;
  const overlayPaths=mode==='overlay'?(process.env.GLD_HOSTING_FILES??'').split(','):undefined;
  const result=await deployHosting({stage,mode,target,expected,baseIndex,overlayPaths,token:await auth.getAccessToken(),observe:step=>steps.push(step)});
  result.steps=steps;
  console.log(JSON.stringify(result));
  if(process.env.GITHUB_OUTPUT)await appendFile(process.env.GITHUB_OUTPUT,'version='+result.version+'\nprevious='+(result.previous??'')+'\n');
}
