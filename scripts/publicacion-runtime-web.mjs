// Adaptador Web: sin Node.js ni filesystem del entorno. El mismo núcleo se usa en CI.
import bookTools from '../plataforma/paquete-ciudad.js';
import {createCutCore,createTerritoryCore,createPublisherCore,createHostingCore} from './publicacion-core.mjs';
const enc=new TextEncoder(),dec=new TextDecoder();
/**
 * @preserve
 * @param {string|Uint8Array<ArrayBuffer>} value
 */
function bytes(value){return typeof value==='string'?enc.encode(value):value;}
/**
 * @preserve
 * @param {Uint8Array<ArrayBufferLike>} value
 * @returns {value is Uint8Array<ArrayBuffer>}
 */
function hasArrayBuffer(value){return value.buffer instanceof ArrayBuffer;}
/**
 * @preserve
 * @param {string[]} parts
 */
function pathOf(...parts){const path=parts.join('/').split('/').filter(Boolean);if(path.some(p=>p==='.'||p==='..'))throw Error('Ruta inválida');return '/'+path.join('/');}
/**
 * @preserve
 * @param {unknown} a
 * @param {unknown} b
 * @returns {boolean}
 */
function equal(a,b){
 if(Object.is(a,b))return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object')return false;
 if(Array.isArray(a))return Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>equal(v,b[i]));
 if(Array.isArray(b))return false;
 const keys=Object.keys(a);
 return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&equal(Reflect.get(a,k),Reflect.get(b,k)));
}
/**
 * @preserve
 * @param {string} city
 */
function encodeCity(city){return btoa(String.fromCharCode(...enc.encode(city))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');}
/**
 * @preserve
 * @param {string|Uint8Array<ArrayBuffer>} value
 */
async function sha256(value){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes(value)))].map(v=>v.toString(16).padStart(2,'0')).join('');}
/**
 * @preserve
 * @param {string|Uint8Array<ArrayBuffer>} value
 */
async function gzip(value){return new Uint8Array(await new Response(new Blob([bytes(value)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());}
/**
 * @preserve
 * @param {string|Uint8Array<ArrayBuffer>} value
 */
function byteLength(value){return bytes(value).byteLength;}
/**
 * @preserve
 * @param {[options?:{initial?:Iterable<readonly [string,string|Uint8Array<ArrayBuffer>]>,limit?:number,identity?:()=>Promise<string>}|null]} args
 */
export function createWebPublisher(...args){
 const {initial=[],limit=24*1024*1024,identity=async()=>{throw Error('Identidad no suministrada')}}=args[0]??{};
 /** @preserve @type {Map<string,Uint8Array<ArrayBuffer>>} */
 const data=new Map();
 const dirs=new Set(['/']);let size=0;
 /**
  * @preserve
  * @param {string} path
  */
 function addDirs(path){let p=path;while(p!=='/'){p=p.slice(0,p.lastIndexOf('/'))||'/';dirs.add(p);}}
 /**
  * @preserve
  * @param {string} path
  * @param {string|Uint8Array<ArrayBuffer>} value
  */
 function put(path,value){path=pathOf(path);const encoded=bytes(value),previous=data.get(path);if(size-(previous?.byteLength||0)+encoded.byteLength>limit)throw Error('Límite de preparación en memoria');const b=hasArrayBuffer(encoded)?encoded:new Uint8Array(encoded);size+=b.byteLength-(previous?.byteLength||0);data.set(path,b);addDirs(path);}
 for(const [path,value] of initial)put(path,value);
 const io={
  /**
   * @preserve
   * @overload
   * @param {string} path
   * @param {'utf8'} encoding
   * @returns {Promise<string>}
   */
  /**
   * @preserve
   * @overload
   * @param {string} path
   * @param {string} [encoding]
   * @returns {Promise<string|Uint8Array<ArrayBuffer>>}
   */
  /**
   * @preserve
   * @param {string} path
   * @param {string} [encoding]
   */
  async readFile(path,encoding){const v=data.get(pathOf(path));if(v===undefined)throw Error('Archivo no preparado: '+path);return encoding?dec.decode(v):v;},
  /**
   * @preserve
   * @param {string} path
   * @param {string|Uint8Array<ArrayBuffer>} value
   */
  async writeFile(path,value){put(path,value);},
  /**
   * @preserve
   * @param {string} path
   */
  async mkdir(path){path=pathOf(path);dirs.add(path);addDirs(path);},
  /**
   * @preserve
   * @param {string} path
   */
  async readdir(path){const prefix=pathOf(path).replace(/\/$/,'')+'/',found=new Map();for(const key of [...dirs,...data.keys()])if(key.startsWith(prefix)&&key!==prefix){const suffix=key.slice(prefix.length),name=suffix.split('/')[0];if(!name)continue;const directory=suffix.includes('/')||dirs.has(key)&&!data.has(key);found.set(name,{name,isDirectory:()=>directory,isFile:()=>!directory});}return [...found.values()];}
 };
 const deps={io,join:pathOf,isDeepStrictEqual:equal,encodeCity,bookTools,sha256,gzip,byteLength};
 const cut=createCutCore(deps);
 return {...cut,...createTerritoryCore(deps),...createPublisherCore({...deps,...cut,defaultIdentity:identity}),...createHostingCore(deps),
  /**
   * @preserve
   * @returns {[string,string][]}
   */
  files(){return [...data].map(([path,value])=>[path,dec.decode(value)]);},
  size:()=>size,io};
}
