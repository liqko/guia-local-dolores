// Adaptador GitHub del mismo publicador; Gran Hermano invoca el adaptador Web del Worker. La exclusión y verificación de archivos son comunes.
import {mkdtemp,readFile,rm,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createRequire} from 'node:module';
import {publicarPaquetes,deployHosting,githubIdentity} from './publicacion-runtime-node.mjs';
if(process.env.GLD_HOSTING_COORDINATION!=='1')throw Error('La publicación urgente requiere el coordinador activo.');
const urgentScope=JSON.parse(process.env.GLD_URGENT_SCOPE??'null');
if(!Array.isArray(urgentScope)||!urgentScope.length)throw Error('Falta alcance urgente autorizado.');
const credentials=JSON.parse(process.env.GLD_HOSTING_CREDENTIALS??'null');
if(credentials?.type!=='service_account')throw Error('Faltan credenciales de Hosting.');
const {GoogleAuth}=createRequire(import.meta.url)('google-auth-library');
const auth=new GoogleAuth({credentials,scopes:['https://www.googleapis.com/auth/firebase.hosting']});
const operations=[];
const coord=async input=>{
 const response=await fetch('https://login.liqkoargentina.workers.dev/internal/hosting-coordination',{method:'POST',headers:{Authorization:'Bearer '+await githubIdentity(),'Content-Type':'application/json'},body:JSON.stringify({mode:'urgent',...input}),signal:AbortSignal.timeout(120000)});
 const result=await response.json();if(!response.ok)throw Error(result.error||result.message||'Coordinador no disponible');operations.push({action:input.action,metrics:result.metrics??null});return result;
};
const lease=await coord({action:'acquire'});if(!lease.token)throw Error('Otra publicación mantiene la exclusión. Reintentar la urgencia autorizada sin reconstruir sobre una base antigua.');
const dir=await mkdtemp(join(tmpdir(),'gld-urgent-')),stage=join(dir,'stage'),planPath=join(dir,'plan.json'),ghSummaryPath=join(dir,'summary.json');
try{
 await mkdir(stage,{recursive:true});
 const result=await publicarPaquetes({mode:'urgent',stage,urgentScope,reusePublished:true,planPath,ghSummaryPath,coordinationToken:lease.token,observe:o=>operations.push(o)});
 if(result.changed){
  const urgentSummary=JSON.parse(await readFile(ghSummaryPath,'utf8'));
  await coord({action:'renew',token:lease.token});
  await deployHosting({stage,mode:'urgent',token:await auth.getAccessToken(),baseIndex:JSON.parse(await readFile(planPath,'utf8')),observe:o=>operations.push(o),release:async args=>{if(!args.files?.length)throw Error('Faltan archivos urgentes verificados');await coord({action:'renew',token:lease.token});await coord({action:'activate',token:lease.token,...args,urgentSummary});}});
 }
 // Sin diferencias no hay una edición que activar; no llamar al commit-urgent
 // directo, que el Worker >=232 rechaza (la confirmación es del coordinador).
 console.log(JSON.stringify({cutoff:result.cutoff,changed:result.changed,operations}));
}finally{try{await coord({action:'release',token:lease.token});}finally{await rm(dir,{recursive:true,force:true});}}
