import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {HostingCoordinator223} from '../scripts/publicacion-coordinador.mjs';
import {executeDaily223} from '../scripts/publicacion-programada.mjs';
const cutoff=Date.UTC(2026,10,28,4), base='sites/anunciantes-guialocal/versions/old',version='sites/anunciantes-guialocal/versions/new';
function fixture(){
 const db=new DatabaseSync(':memory:');let now=cutoff,live=base,posts=0,failAfter=false,failStatus=0,inspectFail=false,inspections=0;
 const storage={sql:{exec(s,...args){const p=db.prepare(s);if(p.columns().length){const rows=p.all(...args);return Object.assign(rows,{rowsRead:rows.length,rowsWritten:0});}const a=p.run(...args);return Object.assign([],{rowsRead:0,rowsWritten:a.changes});}},transactionSync(fn){db.exec('BEGIN');try{const r=fn();db.exec('COMMIT');return r;}catch(e){db.exec('ROLLBACK');throw e;}}};
 const releaseVersion=async({expected,version,beforeSubmit})=>{if(live===version)return {version};if(live!==expected)throw Object.assign(Error('base'),{code:'HOSTING_STALE_BASE'});await beforeSubmit();posts++;if(failStatus)throw Object.assign(Error('reject'),{status:failStatus,releaseRejected:true});live=version;if(failAfter)throw Error('transport');return {version};};
 let n=0;const make=()=>new HostingCoordinator223(storage,{now:()=>now,uuid:()=>String(++n),releaseVersion,inspectVersion:async()=>{inspections++;if(inspectFail)throw Error('provider unavailable');return live;}});let actor=make();
 let privateCalls=0,prepareCalls=0,confirmCalls=0,deployCalls=0;
 const files=[['/summary.json','{}'],['/plan.json','{}']];
 const opts={cutoff,coord:x=>actor.dispatch(x),now:()=>now,privateCut:async()=>{privateCalls++;},prepare:async()=>{prepareCalls++;return {files,mode:'data',verify:true};},deploy:async({resume,checkpoint,release})=>{deployCalls++;if(!resume)await checkpoint({base,version,phase:'draft'});await checkpoint({base,version,phase:'finalized'});await release({expected:base,version});return {version};},confirm:async()=>{confirmCalls++;}};
 return {opts,run:()=>executeDaily223(opts),status:async()=> (await opts.coord({action:'status',cutoff})).state,counts:()=>({posts,privateCalls,prepareCalls,confirmCalls,deployCalls}),advance:(ms=60001)=>{now+=ms;},restart:()=>{actor=make();},failAfter:v=>{failAfter=v;},failStatus:v=>{failStatus=v;},inspectFail:v=>{inspectFail=v;},inspections:()=>inspections,setLive:value=>{live=value;},close:()=>db.close()};
}
test('corte normal y repetición: confirma una vez ambas ramas',async()=>{const f=fixture();try{assert.deepEqual(await f.run(),{cutoff,private:'done',public:'done'});await f.run();assert.deepEqual(f.counts(),{posts:1,privateCalls:1,prepareCalls:1,confirmCalls:1,deployCalls:1});}finally{f.close();}});
test('sin cambios confirma sin activar Hosting',async()=>{const f=fixture();try{f.opts.prepare=async()=>({files:[['/summary.json','{}'],['/plan.json','{}']],mode:'none'});assert.equal((await f.run()).public,'done');assert.equal(f.counts().posts,0);assert.equal(f.counts().deployCalls,0);}finally{f.close();}});
test('falla privada no bloquea confirmación pública',async()=>{const f=fixture();try{f.opts.privateCut=async()=>{throw Error('private');};await f.run();let s=await f.status();assert.equal(s.public.phase,'done');assert.equal(s.private.attempts,1);f.opts.privateCut=async()=>{};f.advance();await f.run();s=await f.status();assert.equal(s.private.phase,'done');assert.equal(f.counts().posts,1);}finally{f.close();}});
test('interrupción después de preparar: reanuda borrador persistente',async()=>{const f=fixture();try{const orig=f.opts.deploy;f.opts.deploy=async({checkpoint})=>{await checkpoint({base,version,phase:'draft'});throw Error('interrupción');};await f.run();assert.equal((await f.status()).public.phase,'draft');f.restart();f.advance();f.opts.deploy=orig;await f.run();assert.equal((await f.status()).public.phase,'done');assert.equal(f.counts().prepareCalls,1);assert.equal(f.counts().posts,1);}finally{f.close();}});
test('falla al confirmar: no repite preparación ni activación',async()=>{const f=fixture();try{const orig=f.opts.confirm;f.opts.confirm=async()=>{throw Error('confirm');};await f.run();assert.equal((await f.status()).public.phase,'released');f.restart();f.advance();f.opts.confirm=orig;await f.run();assert.equal((await f.status()).public.phase,'done');assert.equal(f.counts().prepareCalls,1);assert.equal(f.counts().deployCalls,1);assert.equal(f.counts().posts,1);}finally{f.close();}});
test('dos ejecutores concurrentes no duplican activación ni corte privado',async()=>{const f=fixture();try{await Promise.all([f.run(),f.run()]);assert.equal(f.counts().posts,1);assert.equal(f.counts().privateCalls,1);assert.equal(f.counts().prepareCalls,1);}finally{f.close();}});
test('respuesta perdida de Hosting: reconciliación sin otro POST y exclusión de código',async()=>{const f=fixture();try{f.failAfter(true);await f.run();assert.equal(f.counts().posts,1);assert.equal((await f.status()).public.phase,'finalized');assert.equal((await f.opts.coord({action:'acquire',owner:'gh:1:code'})).busy,true);f.restart();f.advance(21*60000);f.failAfter(false);await f.run();assert.equal((await f.status()).public.phase,'done');assert.equal(f.counts().posts,1);assert.equal(f.counts().prepareCalls,1);}finally{f.close();}});
test('rechazo explícito libera exclusión y permite recuperación',async()=>{const f=fixture();try{f.failStatus(403);await f.run();const a=await f.opts.coord({action:'acquire',owner:'gh:1:code'});assert.ok(a.token);await f.opts.coord({action:'release',token:a.token});f.advance();f.failStatus(0);await f.run();assert.equal((await f.status()).public.phase,'finalized','un rechazo 4xx no se reintenta automáticamente');assert.equal((await f.status()).public.stopped,true);await f.opts.coord({action:'manual-open',cutoff,by:'principal'});await f.run();assert.equal((await f.status()).public.phase,'done');}finally{f.close();}});
test('rebase cuando edición activa cambió: no confirma sobre la anterior',async()=>{const f=fixture();try{const orig=f.opts.deploy;f.opts.deploy=async()=>{throw Object.assign(Error('base'),{code:'HOSTING_STALE_BASE'});};await f.run();assert.equal((await f.status()).public.phase,'pending');assert.equal(f.counts().confirmCalls,0);f.advance();f.opts.deploy=orig;await f.run();assert.equal(f.counts().prepareCalls,2);assert.equal((await f.status()).public.phase,'done');}finally{f.close();}});
test('exclusión compartida: corte espera una publicación de código activa',async()=>{const f=fixture();try{const a=await f.opts.coord({action:'acquire',owner:'gh:1:code'});await f.run();assert.equal((await f.status()).private.phase,'done');assert.equal((await f.status()).public.phase,'pending');await f.opts.coord({action:'release',token:a.token});await f.run();assert.equal((await f.status()).public.phase,'done');}finally{f.close();}});

test('intención de propietario desaparecido al día siguiente: un propietario nuevo adquiere sin repetir activación',async()=>{const f=fixture();try{f.failAfter(true);await f.run();f.restart();f.advance(86400000+1);const next=await f.opts.coord({action:'acquire',owner:'gh:999:urgent'});assert(next.token);assert.equal(f.counts().posts,1);assert.equal((await f.status()).public.phase,'released');await f.opts.coord({action:'release',token:next.token});}finally{f.close();}});

test('primera ejecución reutiliza preparación persistida y omite status redundante; recuperación sí relee',async()=>{const f=fixture();try{const raw=f.opts.coord,actions=[];f.opts.coord=x=>{actions.push(x.action);return raw(x);};const original=f.opts.confirm;f.opts.confirm=async()=>{throw Error('confirm');};await f.run();assert.equal(actions.filter(x=>x==='status').length,1);assert.equal(actions.filter(x=>x==='read-stage').length,0);assert(actions.includes('save-stage'));f.advance();f.opts.confirm=original;await f.run();assert.equal(actions.filter(x=>x==='read-stage').length,1);assert.equal(f.counts().posts,1);}finally{f.close();}});
test('modo none evita renovación previa a despliegue inexistente',async()=>{const f=fixture();try{const raw=f.opts.coord,actions=[];f.opts.coord=x=>{actions.push(x.action);return raw(x);};f.opts.prepare=async()=>({files:[['/summary.json','{}'],['/plan.json','{}']],mode:'none'});await f.run();assert.equal(actions.filter(x=>x==='renew').length,1);assert.equal(actions.filter(x=>x==='read-stage').length,0);}finally{f.close();}});
for(const [active,phase] of [[version,'released'],[base,'superseded'],['sites/anunciantes-guialocal/versions/foreign','superseded']]){
 test('recuperación agotada con versión activa '+active,async()=>{
  const f=fixture(),coord=f.opts.coord;
  try{
   f.failAfter(true);await f.run();f.inspectFail(true);
   for(let i=0;i<3;i++){f.advance(21*60000);await coord({action:'reconcile'});}
   assert.equal(f.inspections(),3);
   assert.equal((await coord({action:'wake-plan',cutoff})).nextAt,null);
   f.advance(86400000);f.restart();
   const nextCut=cutoff+86400000,owner='gh:77:code';
   assert((await coord({action:'wake-plan',cutoff:nextCut})).nextAt);
   assert.equal((await coord({action:'acquire',owner})).busy,true);
   f.inspectFail(false);f.setLive(active);f.restart();
   assert.equal((await coord({action:'acquire',owner})).busy,true);
   assert.equal(f.inspections(),4,'Una consulta incluso después de reiniciar');
   f.advance(86400000);
   const next=await coord({action:'acquire',owner});
   assert(next.token);assert.equal(f.inspections(),5);assert.equal(f.counts().posts,1);
   const old=await f.status();assert.equal(old.private.phase,'done');assert.equal(old.public.phase,phase);
  }finally{f.close();}
 });
}

test('selección interna: respeta exclusión y sólo revoca su propia autorización',async()=>{const f=fixture();try{
 const coord=f.opts.coord,scope=[{city:'DOL',module:'events',ids:['e1']}],args={action:'exception-issue',selection:true,scope,by:'principal',reason:'selección',until:cutoff+60000};
 const first=(await coord(args)).current,lease=await coord({action:'acquire',owner:'gh-direct:'+first.id+':urgent'});
 await assert.rejects(()=>coord(args),/publicación en curso/);
 await coord({action:'release',owner:'gh-direct:'+first.id+':urgent',token:lease.token});
 const second=(await coord(args)).current;
 await coord({action:'exception-revoke',selection:true,exception:first.id,by:'principal'});
 assert.equal((await coord({action:'exception-status'})).current.id,second.id);
 await coord({action:'exception-revoke',selection:true,exception:second.id,by:'principal'});
 assert.equal((await coord({action:'exception-status'})).current,null);
 }finally{f.close();}});

test('#153: corte manual persiste y se recupera sin retroceder al programado',async()=>{const f=fixture();try{
 const c=f.opts.coord;await f.run();f.advance(3600000);const manual=cutoff+3600000;
 await c({action:'manual-open',cutoff:manual,by:'principal'});
 f.restart();assert.equal((await c({action:'latest-cut',cutoff})).cutoff,manual);
 assert.equal((await executeDaily223({...f.opts,cutoff:manual})).public,'done');
 f.advance(11*3600000);assert.equal((await c({action:'latest-cut',cutoff:cutoff+43200000})).cutoff,cutoff+43200000);
 }finally{f.close();}});
