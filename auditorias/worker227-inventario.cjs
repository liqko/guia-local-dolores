// Inventario reproducible: no modifica el Worker, ni tipos, ni suprime diagnósticos.
const ts=require('typescript'), fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const file=path.resolve(process.argv[2]||'entregas/worker228.mjs');
const text=fs.readFileSync(file,'utf8');
const options={allowJs:true,checkJs:true,noEmit:true,target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,skipLibCheck:true,lib:['lib.es2022.d.ts','lib.webworker.d.ts']};
const key=d=>[d.file?.fileName,d.start,d.length,d.code].join(':');
const normal=new Set(ts.getPreEmitDiagnostics(ts.createProgram([file],options)).map(key));
const program=ts.createProgram([file],{...options,strict:true}), source=program.getSourceFile(file);
if(!source)throw Error('No se encontró el Worker compilado');
const groups={T1:[7006,7031,7023,7024,7034,7005,7019,7022,7008],T2:[7053,7017,2538],T3:[2339,2551,2353],T4:[18047,2532,2531,18048],T5:[18046],T6:[2322,2769,2700,2698,2345,2349]};
const map=new Map(Object.entries(groups).flatMap(([g,codes])=>codes.map(c=>[c,g])));
function scope(position){
 let n=source;
 for(;;){const child=n.getChildren(source).find(c=>c.getFullStart()<=position&&position<c.end);if(!child)break;n=child;}
 const found=[];
 for(let a=n;a;a=a.parent){
  if(ts.isFunctionLike(a)||ts.isClassLike(a)){
   const name=a.name?.getText(source)|| (ts.isVariableDeclaration(a.parent)?a.parent.name.getText(source):ts.isPropertyAssignment(a.parent)?a.parent.name.getText(source):'');
   if(name)found.unshift(name);
  }
 }
 return found.join('.')||'<global/anónimo>';
}
const lines=text.split(/\r?\n/),counts={},rows=[];
for(const d of ts.getPreEmitDiagnostics(program)){
 const g=normal.has(key(d))?'FP1':map.get(d.code)||'NUEVO';
 const p=d.file&&d.start!==undefined?d.file.getLineAndCharacterOfPosition(d.start):null;
 const row={group:g,code:d.code,line:p?p.line+1:0,column:p?p.character+1:0,scope:p&&d.file===source?scope(d.start):'<externo>',message:ts.flattenDiagnosticMessageText(d.messageText,' '),source:p&&d.file===source?lines[p.line].trim().slice(0,300):'',state:'pendiente de revisión'};
 // FP1 es una coincidencia con el perfil WebWorker, no una exención automática.
 rows.push(row);counts[g]=(counts[g]||0)+1;
}
rows.sort((a,b)=>a.group.localeCompare(b.group)||a.code-b.code||a.line-b.line||a.column-b.column);
console.log('INVENTARIO_META '+JSON.stringify({sha256:crypto.createHash('sha256').update(text).digest('hex'),typescript:ts.version,total:rows.length,counts}));
for(const row of rows)console.log('INVENTARIO '+JSON.stringify(row));
if(counts.NUEVO)throw Error('Hay códigos nuevos sin grupo; revisar el inventario.');
