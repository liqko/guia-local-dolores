// Adaptador Web: sin Node.js ni filesystem del entorno. El mismo núcleo se usa en CI.
import bookTools from '../plataforma/paquete-ciudad.js';
import {createCutCore,createTerritoryCore,createPublisherCore,createHostingCore} from './publicacion-core.mjs';
const enc=new TextEncoder(),dec=new TextDecoder();
function bytes(value){return typeof value==='string'?enc.encode(value):value;}
function pathOf(...parts){const path=parts.join('/').split('/').filter(Boolean);if(path.some(p=>p==='.'||p==='..'))throw Error('Ruta inválida');return '/'+path.join('/');}
function equal(a,b){
 if(Object.is(a,b))return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
 if(Array.isArray(a))return a.length===b.length&&a.every((v,i)=>equal(v,b[i]));
 const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));
}
function encodeCity(city){return btoa(String.fromCharCode(...enc.encode(city))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');}
async function sha256(value){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes(value)))].map(v=>v.toString(16).padStart(2,'0')).join('');}
async function gzip(value){return new Uint8Array(await new Response(new Blob([bytes(value)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());}
export function createWebPublisher(...args){
 const {initial=[],limit=24*1024*1024,identity=async()=>{throw Error('Identidad no suministrada')}}=args[0]??{};
 const data=new Map(),dirs=new Set(['/']);let size=0;
 function addDirs(path){let p=path;while(p!=='/'){p=p.slice(0,p.lastIndexOf('/'))||'/';dirs.add(p);}}
 function put(path,value){path=pathOf(path);const b=bytes(value),previous=data.get(path);if(size-(previous?.byteLength||0)+b.byteLength>limit)throw Error('Límite de preparación en memoria');size+=b.byteLength-(previous?.byteLength||0);data.set(path,b);addDirs(path);}
 for(const [path,value] of initial)put(path,value);
 const io={
  async readFile(path,encoding){const v=data.get(pathOf(path));if(v===undefined)throw Error('Archivo no preparado: '+path);return encoding?dec.decode(v):v;},
  async writeFile(path,value){put(path,value);},
  async mkdir(path){path=pathOf(path);dirs.add(path);addDirs(path);},
  async readdir(path){const prefix=pathOf(path).replace(/\/$/,'')+'/',found=new Map();for(const key of [...dirs,...data.keys()])if(key.startsWith(prefix)&&key!==prefix){const suffix=key.slice(prefix.length),name=suffix.split('/')[0];if(!name)continue;const directory=suffix.includes('/')||dirs.has(key)&&!data.has(key);found.set(name,{name,isDirectory:()=>directory,isFile:()=>!directory});}return [...found.values()];}
 };
 const deps={io,join:pathOf,isDeepStrictEqual:equal,encodeCity,bookTools,sha256,gzip,byteLength:value=>bytes(value).byteLength};
 const cut=createCutCore(deps);
 return {...cut,...createTerritoryCore(deps),...createPublisherCore({...deps,...cut,defaultIdentity:identity}),...createHostingCore(deps),
  files:()=>[...data].map(([path,value])=>[path,dec.decode(value)]),size:()=>size,io};
}
