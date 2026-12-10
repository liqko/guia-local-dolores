import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {isDeepStrictEqual} from 'node:util';
import {join} from 'node:path';
import {readFile,mkdtemp,mkdir,writeFile,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {createHostingCore} from '../scripts/publicacion-core.mjs';

const hash=b=>createHash('sha256').update(b).digest('hex');
const zip=b=>gzipSync(b,{level:6});
const other=b=>gzipSync(b,{level:1});
const proof=b=>zip(b).toString('base64');
const path='/plataforma/territorio-cache.js',index='/plataforma/paquetes-ciudad/publicacion.json';
const base='sites/anunciantes-guialocal/versions/base',next='sites/anunciantes-guialocal/versions/next';
const catalog={ciudades:[{ciudad_id:'DOL'}],paises:[],provincias:[],success:true,version:1};
const revision=hash(JSON.stringify(catalog)),manifest={DOL:{key:'RE9M',revision:4,deltas:[]}};
const installed='// GLD_TERRITORY_REVISION '+revision+'\nconst published = '+JSON.stringify({revision,data:catalog})+';\nconst paquetes = /* GLD_CITY_BOOKS */ JSON.parse('+JSON.stringify(JSON.stringify(manifest))+');\nconst oldCode=1;\n';
const candidate=installed.replace('oldCode=1','newCode=2');
const oldIndex=JSON.stringify({cutoff:1796788800000,manifest}),newIndex=JSON.stringify({cutoff:1796875200000,manifest});
const make=gzip=>createHostingCore({io:{readFile,readdir},join,isDeepStrictEqual,sha256:hash,gzip,byteLength:b=>Buffer.byteLength(b)});
const core=make(other);
const inventory=(territory,book)=>({[path]:hash(zip(territory)),[index]:hash(zip(book))});
const baseFiles=inventory(installed,oldIndex);
function readApi(newFiles,served=installed){
 return async(url,options)=>{
  assert.equal(options.method??'GET','GET');
  const p=new URL(url);
  if(p.hostname==='anunciantes-guialocal.web.app')return new Response(p.pathname===path?served:oldIndex);
  if(p.pathname.endsWith('/releases'))return Response.json({releases:[{version:{name:base}}]});
  if(p.pathname.endsWith('/base/files')||p.pathname.endsWith('/next/files'))return Response.json({files:Object.entries(p.pathname.endsWith('/base/files')?baseFiles:newFiles).map(([path,hash])=>({path,hash}))});
  if(p.pathname.endsWith('/next'))return Response.json({status:'FINALIZED'});
  assert.fail(p.href);
 };
}
function options(territory=candidate){
 return {expected:base,version:next,token:'fixture',files:[],allowRemovals:false,territoryCode:territory,read:readApi(inventory(territory,oldIndex)),baseProofs:[[path,proof(installed)],[index,proof(oldIndex)]],candidateProofs:[[path,proof(territory)]]};
}

test('prueba exacta de bytes resuelve discrepancia entre compresores y conserva los datos',async()=>{
 assert.notEqual(hash(other(candidate)),hash(zip(candidate)));
 let records;
 const result=await core.verifyReleaseData({...options(),rememberProofs:async rows=>{records=rows}});
 assert.equal(result.get(path),candidate);
 assert.ok(records.some(([p,h,r])=>p===path&&h===hash(zip(candidate))&&r===hash(candidate)));
 assert.ok(records.some(([p,h,r])=>p===index&&h===baseFiles[index]&&r===hash(oldIndex)));
 await assert.rejects(core.verifyReleaseData({...options(),baseProofs:undefined,candidateProofs:undefined}),/bytes del código territorial/);
});
test('no permite prueba adulterada, cuerpo distinto, catálogo alterado, urgencia ni datos no autorizados',async()=>{
 await assert.rejects(core.verifyReleaseData({...options(),candidateProofs:[[path,proof(installed)]]}),/prueba comprimida no coincide/);
 await assert.rejects(core.verifyReleaseData({...options(),territoryCode:candidate+'// alterado'}),/bytes del código territorial/);
 const wrong=candidate.replace('"DOL"','"OTRA"');
 await assert.rejects(core.verifyReleaseData(options(wrong)),/alteraría|inválido/);
 await assert.rejects(core.verifyReleaseData({...options(),allowRemovals:true,baseProofs:undefined}),/edición de datos/);
 await assert.rejects(core.verifyReleaseData({...options(),urgent:true,baseProofs:undefined}),/urgencia/);
 await assert.rejects(core.verifyReleaseData({...options(),read:readApi(inventory(candidate,oldIndex),installed+'// otro')}),/inventario activo/);
 await assert.rejects(core.verifyReleaseData({...options(),read:readApi(inventory(candidate,newIndex))}),/datos sin aprobación/);
});
test('la base diaria sólo se recupera mediante una asociación exacta previamente comprobada',async()=>{
 const check=async(p,h,r)=>p===index&&h===baseFiles[index]&&r===hash(oldIndex)||p===path&&h===baseFiles[path]&&r===hash(installed);
 const opts={stage:'.',mode:'inspect',token:'fixture',read:readApi(baseFiles),baseIndex:{version:base,status:200,hash:hash(other(oldIndex)),rawHash:hash(oldIndex)}};
 await assert.rejects(core.deployHosting(opts),/Cambió el índice/);
 assert.equal((await core.deployHosting({...opts,verifyBase:check})).version,base);
 await assert.rejects(core.deployHosting({...opts,verifyBase:check,baseIndex:{...opts.baseIndex,rawHash:hash('alterado')}}),/Cambió el índice/);
 const verified=await core.verifyReleaseData({expected:base,version:next,token:'fixture',files:[[index,newIndex],[path,installed]],allowRemovals:true,read:readApi(inventory(installed,newIndex)),candidateProofs:[[index,proof(newIndex)]],verifyBase:check});
 assert.equal(verified.get(index),newIndex);assert.equal(verified.get(path),installed);
});
test('el Worker oficial incorpora exactamente el núcleo de Hosting compartido',async()=>{
 const source=await readFile('scripts/publicacion-core.mjs','utf8'),worker=await readFile('worker/worker.txt','utf8');
 const start=source.indexOf('export function createHostingCore('),a=worker.indexOf('function createHostingCore('),b=worker.indexOf('// scripts/publicacion-runtime-web.mjs',a);
 assert.ok(start>=0&&a>=0&&b>a);
 assert.equal(worker.slice(a,b).trim(),source.slice(start).replace(/^export /,'').trim());
 assert.match(worker,/const WORKER_VERSION = '238'/);
});
