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
test('selección de controles conserva comunes y vuelve a integral ante dependencia incierta',()=>{
 const select=paths=>{const p=spawnSync(process.execPath,['scripts/control-integral.cjs','--groups',paths],{encoding:'utf8'});assert.equal(p.status,0,p.stderr);return p.stdout.trim().split(' ');};
 const selected=select('/plataforma/carcasa.html,/plataforma/popups.js,/plataforma/analytics-ga4.js');
 for(const group of ['usuario','compartido','navegador'])assert.ok(selected.includes(group));
 for(const paths of ['', '/plataforma/desconocido.js','/plataforma/popups.js,/plataforma/desconocido.js'])assert.equal(select(paths).length,5);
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

test('el control distingue el diff cromático de un cambio funcional sin confiar en la descripción del commit',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'scope-real-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 await mkdir(join(dir,'plataforma'));
 const script=join(process.cwd(),'scripts/control-integral.cjs');
 const git=(...args)=>{const p=spawnSync('git',args,{cwd:dir,encoding:'utf8'});assert.equal(p.status,0,p.stderr);return p.stdout.trim();};
 git('init','-q');git('config','user.email','control@example.invalid');git('config','user.name','Control');
 await mkdir(join(dir,'tests/browser'),{recursive:true});
 await writeFile(join(dir,'tests/browser/territorio-altas.cjs'),'// fixture: plataforma/pagina.html');
 const file=join(dir,'plataforma/pagina.html');
 const commit=async html=>{await writeFile(file,html);git('add','.');git('commit','-qm','solo color');};
 await commit('<style>button {color: #fff;}</style><button id="accion">Guardar</button>');
 const base=git('rev-parse','HEAD');
 const scope=()=>{const p=spawnSync(process.execPath,[script,'--scope',base],{cwd:dir,encoding:'utf8'});assert.equal(p.status,0,p.stderr);return JSON.parse(p.stdout);};
 await commit('<style>button {color: #000;}</style><button id="accion">Guardar</button>');
 assert.equal(scope().presentation,true);
 await commit('<style>button {color: #000;}</style><button id="accion" onclick="fetch(\'/datos\')">Guardar</button>');
 assert.equal(scope().presentation,false);
 await commit('<style>button {color: #fff;display:none;}</style><button id="accion">Guardar</button>');
 assert.equal(scope().presentation,false);
 await commit('<style>button {color: #fff;}</style><script>const html="<style>button {color: #000;}</style>";</script><button id="accion">Guardar</button>');
 assert.equal(scope().presentation,false);
});

test('presentación: reordenar controles y tipografía mantiene el alcance; cambiar acciones, permisos o visibilidad no',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'scope-layout-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 await mkdir(join(dir,'plataforma'));await mkdir(join(dir,'tests/browser'),{recursive:true});
 await writeFile(join(dir,'tests/browser/territorio-altas.cjs'),'// fixture: plataforma/pagina.html');
 const script=join(process.cwd(),'scripts/control-integral.cjs');
 const git=(...args)=>{const p=spawnSync('git',args,{cwd:dir,encoding:'utf8'});assert.equal(p.status,0,p.stderr);return p.stdout.trim();};
 git('init','-q');git('config','user.email','control@example.invalid');git('config','user.name','Control');
 const file=join(dir,'plataforma/pagina.html');
 const a='<button id="guardar" type="submit">Guardar</button>',b='<input id="nombre" name="nombre" required>';
 const html=(style,fields,form='')=>'<style>button{'+style+'}</style><form '+form+'>'+fields+'</form>';
 await writeFile(file,html('color:#fff;font-size:14px',a+b));git('add','.');git('commit','-qm','base');const base=git('rev-parse','HEAD');
 const scope=async candidate=>{await writeFile(file,candidate);git('add','.');git('commit','-qm','presentación');const p=spawnSync(process.execPath,[script,'--scope',base],{cwd:dir,encoding:'utf8'});assert.equal(p.status,0,p.stderr);return JSON.parse(p.stdout);};
 const layout=await scope(html('color:#000;font-size:16px;gap:8px',b+a));
 assert.equal(layout.presentation,true);assert.equal(layout.kind,'layout');assert.deepEqual(layout.pages,['plataforma/pagina.html']);assert.deepEqual(layout.checks,['Controles territoriales de Gran Hermano']);
 for(const candidate of [html('color:#000;display:none',a+b),html('color:#000;pointer-events:none',a+b),html('color:#000',a+b.replace(' required','')),html('color:#000',a+b,'action="/otra"'),html('color:#000',a.replace('type="submit"','type="button"')+b),html('color:#000',a.replace('>Guardar',' onclick="fetch(\'/datos\')">Guardar')+b)]){
  const s=await scope(candidate);assert.equal(s.presentation,false,candidate);
 }
});
