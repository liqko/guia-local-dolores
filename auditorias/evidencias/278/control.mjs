// Desde la raíz, con Node 24 y los dos commits disponibles localmente.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
const candidate='254dbdb12168a13a960f4ee0bdbed0ea73a6b149';
const base='118c5341dd065a2358208c9317f6a4e5173d3212';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:6e6});
assert.equal(git('rev-parse',candidate+'^2').trim(),base);
assert.equal(git('diff',candidate,'--','worker','plataforma','tests','scripts'),'');
const results=readFileSync(new URL('pruebas.txt',import.meta.url),'utf8');
assert.equal(results.match(/^✔/gm).length,156);
assert.match(results,/ℹ pass 156\nℹ fail 0/);
console.log=console.warn=console.error=()=>{}; // Suprimir telemetría sintética y errores esperados.
globalThis.fetch=()=>assert.fail('Red prohibida');
const cutoff=Date.UTC(2026,11,29,4);
const output={};
for(const [version,ref] of [[277,base],[278,candidate]]){
 const source=git('show',ref+':worker/worker.txt');
 assert(source.includes("WORKER_VERSION = '"+version+"'"));
 const module=await import('data:text/javascript;base64,'+Buffer.from(source+'\nexport {GLD_PUBLICADOR223,systemCopies276};').toString('base64'));
 const {HostingCoordinator223}=module.GLD_PUBLICADOR223;
 const db=new DatabaseSync(':memory:');
 const storage={transactionSync:fn=>fn(),sql:{exec(sql,...args){
  const stmt=db.prepare(sql);
  if(stmt.columns().length)return stmt.all(...args);
  return Object.assign([],{rowsWritten:stmt.run(...args).changes});
 }}};
 const actor=new HostingCoordinator223(storage,{notices:true,delivery:false,now:()=>cutoff+1000});
 const send=(action,data={})=>actor.dispatch({action,cutoff,...data});
 const status=async()=>module.systemCopies276({state:{storage}},await send('manual-status'));
 const initial=await status();
 const cost=output[version]={emptyRows:initial.metrics};
 const owner='daily:'+cutoff;
 const {token}=await send('acquire',{owner});
 assert((await send('acquire',{owner})).busy);
 db.prepare('INSERT INTO hosting_cut223 VALUES(?,?)').run(cutoff,JSON.stringify({cutoff,public:{phase:'released',attempts:3}}));
 await send('public-fail',{token,error:'índice pendiente'});
 assert.equal((await send('wake-plan')).nextAt,null);
 const opened=await send('manual-open');
 assert.equal(opened.state.public.attempts,0);
 assert.equal(opened.state.public.phase,'released');
 await send('public-done',{token});
 assert.equal((await send('manual-open')).done,true);
 const final=await status();
 cost.afterRecoveryRows=final.metrics;
 cost.historyRows=db.prepare('SELECT count(*) n FROM hosting_notice232').get().n;
 cost.pending=db.prepare('SELECT count(*) n FROM hosting_notice232 WHERE delivered=0').get().n;
 assert.equal(cost.pending,version===277?2:0);
 assert.equal(final.metrics.rows_written,0);
 if(version===278){
  assert.equal(final.notices.incidents[0].cause,'índice pendiente');
  const roles=new module.PrivateRoles192({storage},{},()=>assert.fail('origen'));
  for(const key of ['ready:relations192','ready:status267','ready:anunciantes'])
   db.prepare('INSERT INTO gh_roles192_meta VALUES(?,?)').run(key,'1');
  cost.roleRows=(await (await roles.fetch({kind:'system-status278'})).json()).metrics;
  assert.equal(cost.roleRows.rows_written,0);
  // Reinicio con intención persistida y sin llamadas al proveedor.
  const prior='sites/anunciantes-guialocal/versions/old', next=prior.replace('old','new');
  let now=cutoff+2000,active=prior,posts=0,armed=0,confirmed=0;
  const restart=()=>new HostingCoordinator223(storage,{now:()=>now,inspectVersion:async()=>active,
   arm:async at=>{armed=at;},confirmIntent:async()=>{confirmed++;},
   releaseVersion:async({beforeSubmit})=>{await beforeSubmit();posts++;active=next;}});
  const hold=(owner,extra={})=>db.prepare('INSERT OR REPLACE INTO hosting_lease223 VALUES(1,?)').run(
   JSON.stringify({owner,token,expires:now,intent:{version:next,expected:prior,lastSubmittedAt:now,...extra}}));
  const manual=()=>restart().dispatch({action:'manual-open',cutoff:cutoff+1});
  const reconcile=()=>restart().dispatch({action:'reconcile'});
  hold('gh:900:code',{reconcileFailures:3,exhaustedAt:now});
  await manual();
  assert.equal((await reconcile()).resolved,false);
  assert.equal(posts,0);
  hold('daily:'+(cutoff+1),{reconcileFailures:3,exhaustedAt:now});
  await manual();
  assert.equal((await reconcile()).resolved,false);
  assert(armed>now);
  assert.equal(posts,0);
  now=armed+1;
  assert.equal((await reconcile()).resolved,true);
  assert.equal(posts,1);
  hold('gh:901:urgent',{urgentSummary:{cutoff}});
  assert.equal((await reconcile()).resolved,true);
  assert.equal(confirmed,1);
  assert.equal(posts,1);
  const pub=module.GLD_PUBLICADOR223.createWebPublisher({identity:async()=>'simulado',
   initial:[['/stage/plataforma/paquetes-ciudad/publicacion.json',JSON.stringify({cutoff})]]});
  const methods=[];
  await pub.publicarPaquetes({mode:'commit',stage:'/stage',cutoff,privateSeparate:true,verifyPublished:true,
   read:async(_,opts)=>{methods.push(opts.method||'GET');return Response.json(opts.method==='POST'?{success:true,cutoff}:{cutoff},{headers:{ETag:'W/"ajeno"'}});}});
  assert.deepEqual(methods,['GET','POST']);
  const worker=module.default;
  await worker.scheduled({},{});
  await assert.rejects(worker.scheduled({},{GLD_CUT_EXECUTOR:'cloudflare'}),/Activación incompleta/);
  const env={GLD_CACHE_KV:{},GLD_HOSTING_COORDINATION:'1',GLD_CUT_EXECUTOR:'cloudflare',GLD_CITY_BOOK_CAPTURE:'1',GLD_PUBLIC_CACHE:{get:()=>assert.fail('actor')}};
  for(const path of ['/internal/hosting-coordination','/internal/city-books','/superadmin/publication/daily-recovery']){
   const res=await worker.fetch(new Request('https://fixture.invalid'+path,{method:'POST',body:JSON.stringify({action:'wake',op:'urgent',cutoff})}),env);
   assert.equal(res.status,401,path);
  }
  assert.match(source,/if\(auth\.rol!=='SUPERADMIN_PRINCIPAL'\)return json\(\{success:false,message:'Exclusivo del administrador principal'/);
 }
 db.close();
}
process.stdout.write(JSON.stringify(output,null,2)+'\n');
