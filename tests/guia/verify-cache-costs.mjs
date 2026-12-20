import assert from 'node:assert/strict';
import {env,seed,ok,original,prepare} from './fixture-guardado270.mjs';
try{
 seed('anunciantes_administracion','A',{nivel:4,aprobado:true,gold:true,funcionalidades:'PUBLICIDAD,MODIFICAR',funcionalidades_config:{PUBLICIDAD:{activas_max:3}}});
 await prepare();
 const operations=[];
 for(const method of ['put','delete']){const original=env.GLD_CACHE_KV[method].bind(env.GLD_CACHE_KV);env.GLD_CACHE_KV[method]=async(key,...args)=>{operations.push({method,key});return original(key,...args);};}
 let g=(await ok('admin','/superadmin/advertisers/A')).j;
 operations.length=0;
 await ok('admin','/superadmin/advertisers/A/save',{commercial:{revision_comercial:g.revision_comercial,gold:false}});
 assert(!operations.some(x=>x.key.startsWith('login:record:v45:anunciantes_administracion:A')), 'Gold must not invalidate login data');
 assert(!operations.some(x=>x.key==='publicity:contract:v101:A'), 'Gold must not rewrite an unchanged contract');
 assert(!operations.some(x=>x.key.startsWith('panel:administration:v47:A')));
 g=(await ok('admin','/superadmin/advertisers/A')).j;
 assert.equal(g.administracion.gold,false);
 operations.length=0;
 await ok('admin','/superadmin/advertisers/A/save',{commercial:{revision_comercial:g.revision_comercial,funcionalidades:'MODIFICAR'}});
 assert(!operations.some(x=>x.key.startsWith('login:record:v45:anunciantes_administracion:A')));
 assert(operations.some(x=>x.key==='publicity:contract:v101:A'), 'Contract eligibility must refresh when permissions change');
 g=(await ok('admin','/superadmin/advertisers/A')).j;
 assert(!String(g.administracion.funcionalidades).includes('PUBLICIDAD'));
 operations.length=0;
 await ok('admin','/superadmin/advertisers/A/save',{profile:{revision_perfil:g.revision_perfil,pet:true}});
 assert(!operations.some(x=>x.key.startsWith('login:record:v45:anunciantes:A')), 'Pet flag must not invalidate login name');
 assert(!operations.some(x=>x.key.startsWith('panel:')));
 assert.equal((await ok('admin','/superadmin/advertisers/A')).j.anunciante.pet,true);
 console.log('PASS unnecessary login and contract writes removed; permissions, administration and profile projections remain current.');
}finally{globalThis.fetch=original;delete globalThis.__circuitCapture;}
