import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
const {GoogleAuth}=createRequire(import.meta.url)('google-auth-library');
const token=await new GoogleAuth({credentials:JSON.parse(process.env.GLD_HOSTING_CREDENTIALS),scopes:['https://www.googleapis.com/auth/firebase.hosting']}).getAccessToken();
const site='sites/anunciantes-guialocal';
async function get(p){const r=await fetch('https://firebasehosting.googleapis.com/v1beta1/'+p,{headers:{Authorization:'Bearer '+token}});assert(r.ok,p+' HTTP '+r.status);return r.json()}
async function inventory(v){let page='',files={};do{const r=await get(site+'/versions/'+v+'/files?pageSize=1000&status=ACTIVE'+(page?'&pageToken='+encodeURIComponent(page):''));for(const f of r.files||[]){assert(!Object.hasOwn(files,f.path));assert.match(f.hash,/^[a-f0-9]{64}$/);files[f.path]=f.hash}page=r.nextPageToken}while(page);return files}
const before='3ef7142e73e5c384',after='4480bd202899256a';
const [a,b,ca,cb,live]=await Promise.all([inventory(before),inventory(after),get(site+'/versions/'+before),get(site+'/versions/'+after),get(site+'/channels/live/releases?pageSize=1')]);
const allowed=new Set(['/plataforma/carcasa.html','/plataforma/anunciantes.html','/plataforma/analytics-ga4.js','/plataforma/popups.js','/plataforma/assets/app/fe160d1cfe9f574e74c8-analytics-ga4.js','/plataforma/assets/app/3704a3b623c10a3d6b30-popups.js','/plataforma/assets/app/357de17e4f992d90b90a-paquete-ciudad.js']);
const changed=Object.keys(b).filter(p=>a[p]!==b[p]),removed=Object.keys(a).filter(p=>!b[p]),unchanged=Object.keys(a).filter(p=>a[p]===b[p]);
assert.deepEqual(removed,[]);assert(changed.every(p=>allowed.has(p)));assert([...allowed].every(p=>b[p]));assert.deepEqual(ca.config,cb.config);
const report={before,after,active:live.releases[0].version.name,changed,removed,unchanged:unchanged.length,protectedData:Object.keys(a).filter(p=>p.includes('/paquetes-ciudad/')||p.endsWith('territorio-cache.js')).length,configIdentical:true};
await mkdir('test-results',{recursive:true});await writeFile('test-results/pr100-integridad.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
