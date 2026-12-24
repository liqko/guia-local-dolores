// Instrumentación del receptor local. No registra documentos, credenciales ni cuerpos.
export async function measureNotice(worker,request,env){
 const input=await request.clone().arrayBuffer();
 const collection=JSON.parse(new TextDecoder().decode(input)).collection;
 const prior={...env.GLD_PUBLIC_CACHE.counts},cpu=process.cpuUsage(),start=performance.now();
 const response=await worker.fetch(request,env);
 const result=await response.clone().arrayBuffer();
 const wall=performance.now()-start,usage=process.cpuUsage(cpu);
 const after=env.GLD_PUBLIC_CACHE.counts;
 console.log(JSON.stringify({event:'notice_local',request_id:response.headers.get('X-GLD-Request-Id'),
  collection,bytes_in:input.byteLength,bytes_out:result.byteLength,elapsed_ms:+wall.toFixed(3),
  node_cpu_us:usage.user+usage.system,actor_calls:after.calls-prior.calls,
  sql_returned:after.read-prior.read,sql_changed:after.written-prior.written}));
 return response;
}
