import {appendFile,readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import {deployHosting,servingConfig,githubIdentity} from './publicacion-runtime-node.mjs';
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
  const token=await auth.getAccessToken();
  let lease,result;
  const coordinated=process.env.GLD_HOSTING_COORDINATION==='1'&&!['inspect','rollback-check'].includes(mode);
  const coord=async input=>{
    const response=await fetch('https://login.liqkoargentina.workers.dev/internal/hosting-coordination',{method:'POST',headers:{Authorization:'Bearer '+await githubIdentity(),'Content-Type':'application/json'},body:JSON.stringify({mode,...input}),signal:AbortSignal.timeout(120000)});
    const data=await response.json();if(!response.ok)throw Error(data.error||data.message||'Coordinador Hosting no disponible');
    steps.push({service:'coordinador-hosting',action:input.action,metrics:data.metrics??null});return data;
  };
  try{
    if(coordinated){lease=await coord({action:'acquire'});if(!lease.token)throw Error('Hosting ocupado: reintentar sin publicar una base antigua.');}
    const release=lease?async args=>{await coord({action:'renew',token:lease.token});await coord({action:'activate',token:lease.token,...args});}:undefined;
    if(lease?.resume){await release({expected:lease.resume.expected,version:lease.resume.version});result={previous:lease.resume.expected,version:lease.resume.version,recovered:true};}
    else {
      const current=mode==='overlay'&&expected==='active'?(await deployHosting({stage,mode:'inspect',token})).version:expected;
      // La edición activa autenticada se registra antes de preparar la activación.
      if(mode==='overlay')console.log(JSON.stringify({authorizedOverlay:overlayPaths,expectedVersion:current}));
      result=await deployHosting({stage,mode,target,expected:current,baseIndex,overlayPaths,token,release,verifyBase:coordinated?async(path,hash,rawHash)=>(await coord({action:'verify-base',path,hash,rawHash})).ok===true:undefined,observe:step=>steps.push(step)});
    }
  }finally{if(lease?.token)await coord({action:'release',token:lease.token});}
  result.steps=steps;
  console.log(JSON.stringify(result));
  if(process.env.GITHUB_OUTPUT)await appendFile(process.env.GITHUB_OUTPUT,'version='+result.version+'\nprevious='+(result.previous??'')+'\n');
}
