// Paso 4: puerta de control del inventario único. No crea otro catálogo.
const fs=require('node:fs');
const assert=require('node:assert/strict');
const path=require('node:path');
const root=path.join(__dirname,'..');
const inv=JSON.parse(fs.readFileSync(path.join(__dirname,'PASO4_INTERVENCIONES.json'),'utf8'));
const master=fs.readFileSync(path.join(__dirname,'ESTADO_ACTUAL.md'),'utf8');
const states=['pendiente_diagnostico','diagnosticada','en_correccion','corregida_probada_local','publicada_verificada','bloqueada'];
const rows=inv.intervenciones;
assert(Array.isArray(rows)&&rows.length>0,'Inventario P4 vacío');
assert.equal(new Set(rows.map(r=>r.id)).size,rows.length,'ID P4 duplicado');
const required=['id','funcionalidad','problema','sintomas','evidencia','aud','prioridad','causa','estado','correccion','pruebas','consumos','commits','publicacion','siguiente'];
const counts=Object.fromEntries(states.map(s=>[s,0]));
for(let i=0;i<rows.length;i++){
 const r=rows[i];
 for(const field of required)assert(Object.hasOwn(r,field),r.id+': falta '+field);
 assert.equal(r.id,'P4-'+String(i+1).padStart(4,'0'),'IDs P4 deben preservarse estables en orden');
 assert(states.includes(r.estado),r.id+': estado inválido');
 assert(['critica','alta','posterior'].includes(r.prioridad),r.id+': prioridad inválida');
 assert(Array.isArray(r.evidencia)&&r.evidencia.length,r.id+': sin evidencia');
 assert(Array.isArray(r.aud),r.id+': AUD debe ser array');
 assert(Array.isArray(r.objetivos)&&r.objetivos.length>0&&r.objetivos.every(n=>Number.isInteger(n)&&n>=1&&n<=4),r.id+': objetivos obligatorios inválidos');

 assert(Array.isArray(r.pruebas)&&Array.isArray(r.commits),r.id+': pruebas/commits inválidos');
 assert(r.consumos&&Object.hasOwn(r.consumos,'antes')&&Object.hasOwn(r.consumos,'despues'),r.id+': comparativa incompleta');
 counts[r.estado]++;
}
const measured=rows.filter(r=>r.consumos.antes!==null&&r.consumos.despues!==null).length;
// El maestro es la autoridad. El historial no participa del control operativo.
const begin='<!-- CONTROL-OPERATIVO:INICIO -->',end='<!-- CONTROL-OPERATIVO:FIN -->';
function readBoard(md){
 const a=md.indexOf(begin),b=md.indexOf(end);
 assert(a>=0&&b>a&&md.indexOf(begin,a+begin.length)<0&&md.indexOf(end,b+end.length)<0,'Tablero maestro ausente o duplicado');
 const lines=md.slice(a+begin.length,b).trim().split('\n');
 assert.equal(lines[0],'| Identificador | Prioridad | Funcionalidad | Pendiente | Estado | Dependencias | Siguiente acción | Referencias |','Encabezado operativo inválido');
 assert.equal(lines[1],'| --- | --- | --- | --- | --- | --- | --- | --- |','Separador operativo inválido');
 const list=lines.slice(2).map(l=>{assert(/^\| (P4-\d{4}-T\d{2}|GL-[A-Z0-9-]+) \|.*\|$/.test(l),'Fila o ID operativo inválido: '+l.slice(0,100));return l.split('|').slice(1,-1).map(x=>x.trim());});
 assert(list.length>0,'Tablero vacío');
 assert.equal(new Set(list.map(x=>x[0])).size,list.length,'Identificador operativo duplicado');
 for(const row of list){assert.equal(row.length,8,'Fila mal formada: '+row[0]);assert(row.every(Boolean),'Campo operativo vacío: '+row[0]);assert(["Crítica","Alta","Media","Baja"].includes(row[1]),'Prioridad inválida: '+row[0]);assert(["Pendiente de implementación","En ejecución","Implementado, sin verificar","Probado","Pendiente de integración o publicación","Publicado, sin comprobación funcional","Bloqueado","Terminado y verificado en producción","No verificado","Cancelado con justificación"].includes(row[4]),'Estado inválido: '+row[0]);if(row[4]==="Cancelado con justificación")assert(/autoriz/i.test(row[5]+' '+row[6]+' '+row[7]),'Cancelación sin autorización: '+row[0]);}
 return new Map(list.map(x=>[x[0],x]));
}
const operative=readBoard(master);
const compatibility={"Pendiente de implementación":"pendiente","En ejecución":"preparada","Implementado, sin verificar":"preparada","Probado":"probada_aislada","Pendiente de integración o publicación":"probada_aislada","Publicado, sin comprobación funcional":"probada_aislada","Bloqueado":"bloqueada","Terminado y verificado en producción":"terminada_verificada","No verificado":"pendiente","Cancelado con justificación":"pendiente"};
const terminal=["Terminado y verificado en producción","Cancelado con justificación"];
const openRows=[...operative.values()].filter(x=>!terminal.includes(x[4]));
const summary=master.slice(0,master.indexOf(begin));
assert(summary.includes('Pendientes: **'+openRows.length+'**'),'Recuento de pendientes incorrecto');
assert(summary.includes('terminados y verificados: **'+[...operative.values()].filter(x=>x[4]==="Terminado y verificado en producción").length+'**'),'Recuento de cierres incorrecto');
const priorityCounts=['Crítica','Alta','Media','Baja'].map(p=>p+' '+openRows.filter(x=>x[1]===p).length).join('; ');
assert(summary.includes('Por prioridad: '+priorityCounts+'.'),'Recuento de prioridades incorrecto');
const stateCounts=Object.keys(compatibility).filter(s=>!terminal.includes(s)).map(s=>s+' '+openRows.filter(x=>x[4]===s).length).join('; ');
assert(summary.includes('Por estado abierto: '+stateCounts+'.'),'Recuento de estados incorrecto');
const cp=require('node:child_process');
if(process.env.GLD_AUDIT_BASE){
 const previous=cp.execFileSync('git',['show',process.env.GLD_AUDIT_BASE+':auditorias/ESTADO_ACTUAL.md'],{encoding:'utf8',cwd:root});
 if(previous.includes(begin))for(const id of readBoard(previous).keys())assert(operative.has(id),'Pendiente eliminado del registro: '+id);
}
const refsFor=x=>[...x[7].matchAll(/https:\/\/github\.com\/liqko\/guia-local-dolores\/(issues|pull)\/(\d+)/g)].map(m=>[m[1],Number(m[2])]);
const referencePairs=[...operative.values()].flatMap(refsFor);
const references=new Set(referencePairs.map(x=>x[1]));
const activeReferences=new Set(openRows.flatMap(refsFor).map(x=>x[1]));
assert(references.has(167),'Falta #167');
async function checkRemote(){
 if(!process.env.GITHUB_ACTIONS)return;
 assert(process.env.GLD_GITHUB_TOKEN&&process.env.GITHUB_REPOSITORY,'No hay credenciales de lectura para contrastar Issues/PR');
 const seen=new Map();
 for(let page=1;;page++){
  const resp=await fetch('https://api.github.com/repos/'+process.env.GITHUB_REPOSITORY+'/issues?state=all&per_page=100&page='+page,{headers:{Authorization:'Bearer '+process.env.GLD_GITHUB_TOKEN,Accept:'application/vnd.github+json'}});
  assert(resp.ok,'No se pudo contrastar GitHub: '+resp.status);
  const items=await resp.json(); for(const i of items)seen.set(i.number,i);if(items.length<100)break;
 }
 for(const [type,n] of referencePairs){assert(seen.has(n),'Referencia GitHub inexistente: #'+n);assert.equal(type,seen.get(n).pull_request?'pull':'issues','Tipo de referencia GitHub incorrecto: #'+n);}
 for(const i of seen.values())if(i.state==='open')assert(activeReferences.has(i.number),'Issue/PR vigente no registrado como pendiente: #'+i.number);
 console.log('CONTROL_OPERATIVO_GITHUB_PASS '+seen.size);
}

const cases=inv.hallazgos_historicos||[];
assert(cases.length>0&&new Set(cases.map(x=>x.hallazgo)).size===cases.length,'Hallazgos históricos duplicados o vacíos');
for(const h of cases){
 assert(['incorporado','agrupado','ya_corregido','historicamente_reemplazado','pendiente_confirmar'].includes(h.resolucion),'Resolución histórica no reconocida: '+h.hallazgo);
 assert(h.fuente&&h.nota,'Falta evidencia documental: '+h.hallazgo);
 if(h.intervencion)assert(rows.some(r=>r.id===h.intervencion),'Referencia histórica a P4 inexistente: '+h.hallazgo);
}
assert.equal(inv.estadisticas_cobertura.hallazgos_documentales_trazados,cases.length,'Contador histórico desactualizado');
assert.equal(inv.estadisticas_cobertura.intervenciones_unicas,rows.length,'Contador de causas desactualizado');
assert(!inv.cobertura_documental.completo,'No declarar cierre con anexos pendientes');
assert.equal(inv.cobertura_documental.fuentes_pendientes_de_cotejo.length,inv.estadisticas_cobertura.fuentes_pendientes,'Fuentes pendientes inconsistentes');
const grouped=Object.values(inv.grupos_funcionales||{}).flat();
assert.equal(grouped.length,rows.length,'Grupos funcionales no cubren todo el inventario');
assert.equal(new Set(grouped).size,rows.length,'Intervención repetida en grupos funcionales');
for(const id of grouped)assert(rows.some(r=>r.id===id),'Grupo con ID inexistente: '+id);

const allTasks=rows.flatMap(r=>r.tareas||[]);
const tasksById=new Map();
for(const row of rows){
 assert(Array.isArray(row.tareas)&&row.tareas.length>0,row.id+': faltan tareas');
 for(let i=0;i<row.tareas.length;i++){
  const t=row.tareas[i];
  assert.equal(t.id,row.id+'-T'+String(i+1).padStart(2,'0'),'Tarea fuera de su P4 o con secuencia inválida');
  assert(!tasksById.has(t.id),'Tarea duplicada '+t.id);tasksById.set(t.id,t);
  for(const field of ['problema','evidencia_historica','accion_necesaria','estado','correccion_aplicada','prueba','resultado_prueba','consumos','hallazgos_ids'])
   assert(Object.hasOwn(t,field),t.id+': falta '+field);
  assert(['pendiente','preparada','probada_aislada','terminada_verificada','bloqueada'].includes(t.estado),'Estado de tarea inválido');
  assert(t.problema&&t.accion_necesaria&&t.resultado_prueba,'Tarea sin acción/resultado');
  assert(t.consumos&&Object.hasOwn(t.consumos,'antes')&&Object.hasOwn(t.consumos,'despues'),'Consumo incompleto '+t.id);
 }
}
// Ejecuciones técnicas: orden único, sin duplicar fichas en otro catálogo.
for(const t of allTasks){assert(operative.has(t.id),'Tarea P4 ausente del maestro: '+t.id);assert.equal(t.estado,compatibility[operative.get(t.id)[4]],'Divergencia de estado P4: '+t.id);}
for(const id of operative.keys())if(id.startsWith('P4-'))assert(tasksById.has(id),'Referencia P4 inexistente: '+id);
for(const r of rows){const ts=r.tareas.map(t=>t.estado);const expected=ts.every(x=>x==='terminada_verificada')?'publicada_verificada':ts.every(x=>x==='bloqueada')?'bloqueada':ts.includes('preparada')?'en_correccion':ts.includes('probada_aislada')?'corregida_probada_local':'pendiente_diagnostico';assert.equal(r.estado,expected,'Divergencia de estado de intervención '+r.id);}
const orden=inv.orden_ejecuciones;
assert(Array.isArray(orden)&&orden.length===allTasks.length,'Total de ejecuciones distinto del total de tareas');
assert.equal(new Set(orden).size,orden.length,'Numeración con tarea duplicada');
for(let i=0;i<allTasks.length;i++){
 const t=tasksById.get(orden[i]);
 assert(t,'Índice de ejecución referencia tarea inexistente: '+orden[i]);
 assert.equal(t.numero_ejecucion,i+1,'Número correlativo inválido '+t.id);
}
for(const g of inv.errores_http_5xx?.grupos||[]){
 const tarea=tasksById.get(g.tarea_id);
 assert(tarea,'HTTP sin tarea '+g.ruta);
 assert.equal(tarea.consumos.antes?.ruta,g.ruta,'Métrica de otra ruta en '+tarea.id);
 assert.equal(tarea.consumos.antes?.metodo,g.metodo,'Método no corresponde en '+tarea.id);
 assert.equal(tarea.consumos.antes?.http_5xx,g.cantidad,'Cantidad HTTP5xx incongruente '+tarea.id);
}
console.log('PASO4_EJECUCIONES_PASS '+JSON.stringify({ejecuciones:orden.length,primera:orden[0],ultima:orden.at(-1)}));

for(const h of cases){
 assert(h.destino?.p4&&h.destino?.tarea_id,'Hallazgo sin destino '+h.hallazgo);
 assert(tasksById.has(h.destino.tarea_id),'Hallazgo con tarea inexistente '+h.hallazgo);
 assert(h.destino.tarea_id.startsWith(h.destino.p4+'-'),'Hallazgo y tarea de distinto P4 '+h.hallazgo);
 assert(['pendiente_individual','historico_sin_revalidacion_total','vinculado_no_cerrado'].includes(h.cotejo),'Cotejo inválido '+h.hallazgo);
 assert(tasksById.get(h.destino.tarea_id).hallazgos_ids.includes(h.hallazgo),'La tarea no enlaza su hallazgo '+h.hallazgo);
}
for(const t of allTasks)for(const id of t.hallazgos_ids)
 assert(cases.some(h=>h.hallazgo===id&&h.destino.tarea_id===t.id),'Tarea con hallazgo no recíproco '+t.id+' '+id);
const p3=inv.excepciones_paso3_individuales;
assert(p3&&Array.isArray(p3.casos),'Faltan excepciones P3 con identidad original');
assert.equal(p3.total,321,'El universo individual P3 tiene un conteo no acreditado');
assert.equal(p3.casos.length,p3.total,'Excepciones P3 incompletas');
assert.equal(new Set(p3.casos.map(x=>x.id_AST_historico)).size,p3.total,'Identidad P3 duplicada');
const p3Groups={};
for(const x of p3.casos){
 assert(x.id_AST_historico&&x.id_AST_actual&&x.grupo,'Excepción sin identidad AST o clasificación');
 assert(tasksById.has(x.tarea_id),'Excepción P3 sin tarea P4 válida: '+x.id_AST_historico);
 assert(x.estado_ejecucion,'Excepción P3 sin estado: '+x.id_AST_historico);
 if(x.estado_ejecucion==='terminada_verificada')assert(x.prueba_reproducible&&x.evidencia_funcional,'No cerrar excepción P3 sin reproducción funcional: '+x.id_AST_historico);
 p3Groups[x.grupo]=(p3Groups[x.grupo]||0)+1;
}
assert.deepEqual(p3Groups,p3.por_grupo,'Clasificación P3 no reconstruible');
assert.equal(p3Groups["P3-166-CADENAS-INTERRUMPIDAS"],166);
assert.equal(p3Groups["P3-17-FUNCIONES-SIN-ENTRADA"],17);
assert.equal(p3Groups["P3-138-SIN-CONSUMIDOR-AST"],138);
console.log('PASO4_P3_IDENTIDADES_PASS '+JSON.stringify({total:p3.casos.length,grupos:p3Groups,pendientes:p3.casos.filter(x=>x.estado_ejecucion==='pendiente_verificacion_individual').length}));

const http=inv.errores_http_5xx;
assert(http&&Array.isArray(http.grupos),'Falta P4-0035 por ruta');
assert.equal(http.grupos.reduce((sum,x)=>sum+x.cantidad,0),http.total_respuestas,'HTTP5xx total no reconstruible');
assert.equal(http.grupos.length,9,'Deben conservarse nueve combinaciones ruta/método');
assert.equal(new Set(http.grupos.map(x=>x.metodo+' '+x.ruta)).size,http.grupos.length,'Grupo HTTP duplicado');
for(const g of http.grupos)assert(g.tarea_id?.startsWith('P4-0035-')&&tasksById.has(g.tarea_id),'HTTP5xx sin tarea P4-0035');
const board={
 intervenciones:rows.length,
 hallazgos_historicos:cases.length,
 hallazgos_con_destino:cases.filter(x=>x.destino?.tarea_id).length,
 hallazgos_pendientes_cotejo:cases.filter(x=>x.cotejo==='pendiente_individual').length,
 tareas:allTasks.length,
 tareas_terminadas_verificadas:allTasks.filter(x=>x.estado==='terminada_verificada').length,
 tareas_pendientes:allTasks.filter(x=>x.estado!=='terminada_verificada').length,
 correcciones_preparadas:allTasks.filter(x=>x.estado==='preparada').length,
 publicadas_verificadas:counts.publicada_verificada
};
assert.deepEqual(inv.tablero_trazabilidad,board,'Tablero de tareas/hallazgos no reconstruible');
assert.equal(inv.estadisticas_cobertura.hallazgos_pendientes_cotejo_individual,board.hallazgos_pendientes_cotejo,'Pendientes documentales inconsistentes');
console.log('PASO4_TRAZABILIDAD_PASS '+JSON.stringify(board));

console.log('PASO4_TABLERO_PASS '+JSON.stringify({total:rows.length,estados:counts,mediciones:measured,prioridades:rows.reduce((o,r)=>(o[r.prioridad]=(o[r.prioridad]||0)+1,o),{})}));

checkRemote().then(()=>console.log('CONTROL_OPERATIVO_PASS '+JSON.stringify({filas:operative.size,pendientes:openRows.length}))).catch(e=>{console.error(e);process.exitCode=1;});
