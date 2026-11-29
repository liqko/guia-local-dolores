import {createHash} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const {GoogleAuth}=createRequire(import.meta.url)('google-auth-library');
const site='sites/anunciantes-guialocal', origin='https://anunciantes-guialocal.web.app';
const expected='sites/anunciantes-guialocal/versions/0422e28535c830da';
const sha=b=>createHash('sha256').update(b).digest('hex');
const token=await new GoogleAuth({credentials:JSON.parse(process.env.GLD_HOSTING_CREDENTIALS),scopes:['https://www.googleapis.com/auth/firebase.hosting.readonly']}).getAccessToken();
async function api(path){const r=await fetch('https://firebasehosting.googleapis.com/v1beta1/'+path,{headers:{Authorization:'Bearer '+token},redirect:'error'});if(!r.ok)throw Error('GET '+path+' '+r.status);return r.json();}
async function latest(){return (await api(site+'/channels/live/releases?pageSize=1')).releases[0].version.name;}
async function inventory(version){const out={};let page='';do{const j=await api(version+'/files?pageSize=1000&status=ACTIVE'+(page?'&pageToken='+encodeURIComponent(page):''));for(const {path,hash} of j.files??[]){if(Object.hasOwn(out,path)||!/^[a-f0-9]{64}$/.test(hash))throw Error('Inventario inválido '+path);out[path]=hash;}page=j.nextPageToken;}while(page);return out;}
const active=await latest();
if(active===expected)throw Error('Todavía está activa la edición anterior.');
const [old,published,oldVersion,currentVersion]=await Promise.all([inventory(expected),inventory(active),api(expected),api(active)]);
const {isDeepStrictEqual}=await import('node:util');
if(!isDeepStrictEqual(oldVersion.config,currentVersion.config))throw Error('Cambió la configuración de Hosting.');
const paths={
 '/plataforma/administracion.html':'38bccc9af66ccb10729cd29610db9e384f1a425bbb36a0bffa160893ac00f18b',
 '/plataforma/login.html':'f5a54495546e2605b186625808363692f3a8b57640df3bad479bc8f4924867dd',
 '/plataforma/paquete-ciudad.js':'e2d2b2db873704f47e98cd2eb92a45c1677fbe0a37fd152e7fc4afbed41927bc',
 '/plataforma/assets/app/89891ff6360285970b78-commerce-form.js':'89891ff6360285970b780659fb762efc28faf295b29c3934d9b0f77a76b79988'
};
const changed=[...new Set([...Object.keys(old),...Object.keys(published)])].filter(path=>old[path]!==published[path]).sort();
if(!isDeepStrictEqual(changed,Object.keys(paths).sort()))throw Error('Delta real distinto: '+JSON.stringify(changed));
const delta={};
for(const [path,rawSha256] of Object.entries(paths)){
 const response=await fetch(origin+path+'?revision226='+rawSha256.slice(0,12),{headers:{'Cache-Control':'no-cache','Accept-Encoding':'identity'}});
 const bytes=Buffer.from(await response.arrayBuffer());
 if(!response.ok||new URL(response.url).origin!==origin||sha(bytes)!==rawSha256)throw Error('Huella pública incorrecta: '+path);
 delta[path]={before:old[path]??null,after:published[path],rawSha256};
}
const digest=sha(JSON.stringify(Object.entries(delta).sort(([a],[b])=>a.localeCompare(b))));
if(digest!=='347fcdcaeb94dc455e1eebff22ba891152669d59475b069954f685ec126a00b3')throw Error('La edición no coincide con el manifiesto aprobado.');
const version=await fetch('https://login.liqkoargentina.workers.dev/__version',{cache:'no-store'});
if(!version.ok||version.headers.get('x-gld-worker-revision')!=='57631174860bf377a47c82ae1b3fdd86865779ae11ae36400bddc101566b3078')throw Error('Revisión Worker 226 inesperada.');
const result={base:expected,active,files:Object.keys(published).length,unchanged:Object.keys(old).filter(path=>!changed.includes(path)).length,configurationUnchanged:true,digest,delta,workerRevision:version.headers.get('x-gld-worker-revision')};
console.log(JSON.stringify(result));
await writeFile('resultado-overlay224.json',JSON.stringify(result,null,2));
