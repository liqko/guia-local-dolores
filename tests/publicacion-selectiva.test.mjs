import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {spawnSync} from 'node:child_process';
import {prepareSelective,authorizedPaths} from '../scripts/preparar-publicacion-selectiva.mjs';
import {territoryPublicationParts} from '../scripts/publicacion-core.mjs';
import {deployHosting} from '../scripts/publicacion-runtime-node.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const path='/plataforma/territorio-cache.js',root='/plataforma/paquetes-ciudad/';
const data={ciudades:[{ciudad_id:'DOL'}],paises:[],provincias:[],success:true,version:1};
const revision=hash(JSON.stringify(data));
const manifest={DOL:{key:'RE9M',revision:4,deltas:[]}};
const installed='// GLD_TERRITORY_REVISION '+revision+'\nconst published = '+JSON.stringify({revision,data})+';\nconst paquetes = /* GLD_CITY_BOOKS */ JSON.parse('+JSON.stringify(JSON.stringify(manifest))+');\nconst oldCode=1;\n';
test('selectivo permite modificar código territorial y preserva exactamente los datos',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'selectivo-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const source=join(dir,'source'),stage=join(dir,'stage');await mkdir(join(source,'plataforma'),{recursive:true});
 const raw='const published = /* GLD_TERRITORY_SNAPSHOT */ null;\nconst paquetes = /* GLD_CITY_BOOKS */ {};\nconst newCode=2;\n';
 await writeFile(join(source,path),raw);
 await prepareSelective({source,stage,paths:[path],read:async()=>new Response(installed)});
 const candidate=await readFile(join(stage,path),'utf8');
 assert.deepEqual(territoryPublicationParts(candidate),territoryPublicationParts(installed));
 assert.match(candidate,/newCode=2/);assert.doesNotMatch(candidate,/oldCode/);
 assert.throws(()=>authorizedPaths(root+'publicacion.json'));
 assert.throws(()=>authorizedPaths('/plataforma/../a.js'));
 assert.throws(()=>authorizedPaths(path+','+path));
 const base='sites/anunciantes-guialocal/versions/base',next='sites/anunciantes-guialocal/versions/next';
 const old={[path]:hash(gzipSync(installed)),[root+'publicacion.json']:'a'.repeat(64),[root+'RE9M/completo-4.json']:'b'.repeat(64),'/plataforma/carcasa.html':'c'.repeat(64)};
 let active=base,mutations=0,published;
 const read=async(url,options)=>{
  if(url.hostname==='anunciantes-guialocal.web.app')return new Response(installed);
  if(options.method==='GET'&&url.pathname.endsWith('/releases'))return Response.json({releases:[{version:{name:active}}]});
  if(options.method==='GET'&&url.pathname.endsWith('/files'))return Response.json({files:Object.entries(old).map(([path,hash])=>({path,hash}))});
  if(options.method==='GET'&&url.pathname.endsWith('/base'))return Response.json({config:{cleanUrls:true}});
  mutations++;
  if(url.pathname.endsWith('/versions'))return Response.json({name:next});
  if(url.pathname.endsWith(':populateFiles')){published=JSON.parse(options.body).files;return Response.json({uploadRequiredHashes:[]});}
  if(options.method==='PATCH')return Response.json({});
  if(url.pathname.endsWith('/releases')){active=next;return Response.json({});}
  assert.fail(url.href);
 };
 const args={stage,mode:'overlay',expected:base,overlayPaths:[path],read,token:'fixture'};
 await writeFile(join(stage,path),candidate.replace('"DOL"','"OTRA"'));
 await assert.rejects(deployHosting(args),/alteraría|inválidos/);assert.equal(mutations,0);
 await writeFile(join(stage,path),candidate);
 await assert.rejects(deployHosting({...args,read:async(u,o)=>u.hostname==='anunciantes-guialocal.web.app'?new Response(installed+'// diferente'):read(u,o)}),/Cambió el catálogo/);
 assert.equal(mutations,0);
 assert.equal((await deployHosting(args)).version,next);
 assert.deepEqual(published,{...old,[path]:hash(gzipSync(candidate))});
});
test('alcance selectivo por entrada comprobada, con seguridad y cierre integral ante incertidumbre',async t=>{
 const git=spawnSync('git',['rev-parse','HEAD'],{encoding:'utf8'});assert.equal(git.status,0,git.stderr);
 const base=git.stdout.trim(),dir=await mkdtemp(join(tmpdir(),'control-alcance-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const versioned=join(dir,'versioned.json'),derivative='/plataforma/assets/app/'+'a'.repeat(20)+'-publicidad-reglas147.js';
 await writeFile(versioned,JSON.stringify({files:{'/plataforma/publicidad-reglas147.js':derivative}}));
 const env={...process.env,GLD_CONTROL_BASE:base,GLD_CONTROL_HOSTING_BASE:'active',GLD_CONTROL_PREVIOUS_HOSTING_FILES:'',GLD_CONTROL_VERSIONED:versioned};
 const plan=(files,overrides={})=>{
  const p=spawnSync(process.execPath,['scripts/control-integral.cjs','--plan'],{encoding:'utf8',env:{...env,GLD_CONTROL_HOSTING_FILES:files,...overrides}});
  assert.equal(p.status,0,p.stderr);
  return Object.values(JSON.parse(p.stdout)).flat();
 };
 const required=(items,suffix)=>{const item=items.find(x=>x.test.some(p=>p.endsWith(suffix)));assert(item,suffix);return item.required;};
 const usuario='/plataforma/apariencia.js,/plataforma/carcasa.html,/plataforma/inicio.html,/plataforma/nosotros.html,/plataforma/suscriptores.html';
 const isolated=['gh-detalle-sin-ttl.test.cjs','gh-mutaciones-invalida.test.cjs','comercial255.test.mjs','territorio-altas.cjs'];
 const selected=plan(usuario);
 for(const name of isolated)assert.equal(required(selected,name),false,name);
 for(const name of ['publication-integrity.mjs','acceso-unificado201.test.mjs','interceptores-sesion-combinados.test.cjs','publicacion-selectiva.test.mjs','reclamo-directo.cjs'])assert.equal(required(selected,name),true,name);
 for(const files of ['', '/plataforma/desconocido.js', '/plataforma/../worker.txt', '/plataforma/apariencia.js,/plataforma/apariencia.js'])assert(plan(files).every(x=>x.required));
 assert(plan(usuario,{GLD_CONTROL_BASE:'base-inexistente'}).every(x=>x.required));
 assert(plan(usuario,{GLD_CONTROL_HOSTING_BASE:''}).every(x=>x.required));
 assert.equal(required(plan('/plataforma/administracion.html'),'comercial255.test.mjs'),true);
 for(const file of ['administracion.html','ciudad-etiqueta.js'])assert.equal(required(plan('/plataforma/'+file),'territorio-altas.cjs'),true,file);
 assert(plan(derivative,{GLD_CONTROL_VERSIONED:''}).every(x=>x.required));
 const added=plan(usuario+','+derivative,{GLD_CONTROL_PREVIOUS_HOSTING_FILES:usuario});
 assert.equal(required(added,'comercial255.test.mjs'),true);
 assert.equal(required(added,'publication-integrity.mjs'),false);
 assert.equal(required(added,'gh-detalle-sin-ttl.test.cjs'),false);
 assert(plan(usuario,{GLD_CONTROL_PREVIOUS_HOSTING_FILES:usuario}).every(x=>!x.required));
});

test('dependencias inmutables: sólo se aceptan las autorizadas o instaladas con bytes idénticos',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'selectivo-deps-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const source=join(dir,'source');await mkdir(join(source,'plataforma/assets/app'),{recursive:true});
 const bytes='const fixture=1;';const resource='/plataforma/assets/app/'+hash(bytes).slice(0,20)+'-fixture.js';
 const page='/plataforma/carcasa.html';
 await writeFile(join(source,resource),bytes);
 await writeFile(join(source,page),'<script src="'+resource+'"></script>');
 await assert.rejects(prepareSelective({source,stage:join(dir,'missing'),paths:[page],read:async()=>new Response('',{status:404})}),/no instalada ni autorizada/);
 await assert.rejects(prepareSelective({source,stage:join(dir,'wrong'),paths:[page],read:async()=>new Response('incorrecto')}),/no coincide/);
 await prepareSelective({source,stage:join(dir,'installed'),paths:[page],read:async()=>new Response(bytes)});
 await prepareSelective({source,stage:join(dir,'authorized'),paths:[page,resource],read:async()=>{assert.fail('Dependencia autorizada no requiere lectura remota');}});
 assert.equal(await readFile(join(dir,'authorized',resource),'utf8'),bytes);
});

test('el derivado inmutable de una fuente autorizada se agrega sin incorporar recursos ajenos',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'selectivo-versionado-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const source=join(dir,'source'),stage=join(dir,'stage');
 await mkdir(join(source,'plataforma/assets/app'),{recursive:true});
 const raw='/plataforma/fixture.js',bytes='const fixture=1;',resource='/plataforma/assets/app/'+hash(bytes).slice(0,20)+'-fixture.js';
 await writeFile(join(source,raw),bytes);await writeFile(join(source,resource),bytes);
 const paths=await prepareSelective({source,stage,paths:[raw],versioned:{[raw]:resource,'/plataforma/other.js':'/plataforma/assets/app/other.js'},read:async()=>{assert.fail('No requiere lectura remota');}});
 assert.deepEqual(paths,[raw,resource]);assert.equal(await readFile(join(stage,resource),'utf8'),bytes);
});

test('clausura general incorpora sólo derivados generados y referenciados que aún no existen',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'selectivo-closure-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const source=join(dir,'source');await mkdir(join(source,'plataforma/assets/app'),{recursive:true});
 const nestedBytes='const nested=1;',nested='/plataforma/assets/app/'+hash(nestedBytes).slice(0,20)+'-nested.js';
 const bytes='const url="'+nested+'";',resource='/plataforma/assets/app/'+hash(bytes).slice(0,20)+'-fixture.js';
 const page='/plataforma/carcasa.html';
 await writeFile(join(source,page),'<script src="'+resource+'"></script>');
 await writeFile(join(source,resource),bytes);await writeFile(join(source,nested),nestedBytes);
 const versioned={'/plataforma/fixture.js':resource,'/plataforma/nested.js':nested,'/plataforma/other.js':'/plataforma/assets/app/other.js'};
 const read=async()=>new Response('',{status:404});
 const stage=join(dir,'stage');
 assert.deepEqual(await prepareSelective({source,stage,paths:[page],versioned,read}),[page,resource,nested]);
 assert.equal(await readFile(join(stage,nested),'utf8'),nestedBytes);
 await assert.rejects(prepareSelective({source,stage:join(dir,'denied'),paths:[page],versioned,read:async()=>new Response('',{status:403})}),/no instalada ni autorizada/);
 await assert.rejects(prepareSelective({source,stage:join(dir,'mismatch'),paths:[page],versioned,read:async()=>new Response('diferente')}),/no coincide/);
});

test('aplicabilidad de caché: cambios visuales no intervienen el fixture; fuentes, scripts y base desconocida sí',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'cache-impact-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 await mkdir(join(dir,'plataforma'),{recursive:true});
 const script=join(process.cwd(),'scripts/control-integral.cjs');
 const git=(...args)=>{const p=spawnSync('git',args,{cwd:dir,encoding:'utf8'});assert.equal(p.status,0,p.stderr);return p.stdout.trim();};
 git('init','-q');git('config','user.email','control@example.invalid');git('config','user.name','Control');
 const commit=async (name,content)=>{await writeFile(join(dir,'plataforma',name),content);git('add','.');git('commit','-qm','ensayo');};
 await commit('pagina.html','<style>button{color:red}</style><button>Guardar</button>');
 const base=git('rev-parse','HEAD');
 const required=(ref=base)=>{const p=spawnSync(process.execPath,[script,'--cache-required',ref],{cwd:dir,encoding:'utf8'});assert.equal(p.status,0,p.stderr);return p.stdout.trim();};
 await commit('pagina.html','<style>button{color:blue}</style><button>Guardar</button>');
 assert.equal(required(),'false');assert.equal(required(''),'true');
 await commit('pagina.html','<style>button{color:blue}</style><button onclick="fetch(\'/datos\')">Guardar</button>');
 assert.equal(required(),'true');
 await commit('pagina.html','<style>button{color:blue}</style><button>Guardar</button>');
 await commit('descubrir-sw.js','// cambio de caché');assert.equal(required(),'true');
});
