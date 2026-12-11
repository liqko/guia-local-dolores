const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const base=path.join(__dirname,'../../plataforma');
const context=vm.createContext({URL});
context.window=context;
for(const file of ['imagenes-publicas.js','descubrir-editor.js'])vm.runInContext(fs.readFileSync(path.join(base,file),'utf8'),context);
const editor=context.GLD_DESCUBRIR;
test('selección territorial y clasificación, sin incluir restringidos',()=>{
 const book={modules:{guide:{success:true,results:[{id:'A1',nombre:'Teatro',categoria_ids:['INT'],sedes:[{sede_id:'S1',ciudad_id:'D'},{sede_id:'S2',ciudad_id:'OTRA'}]},{id:'A2',nombre:'Otro',sedes:[{sede_id:'S3',ciudad_id:'D'}]},{id:'A3',nombre:'Restringido',bloqueado18:true,categoria_ids:['INT'],sedes:[{sede_id:'S4',ciudad_id:'D'}]}]}},commercialCatalog:{categorias:[{categoria_id:'INT',nombre:'Lugares de interés'}]}};
 assert.equal(editor.cityPlaces(book,'D').map(x=>x.sede_id).join(),'S1');
 assert.throws(()=>editor.cityPlaces({},'D'),/confirmada/);
});
test('enlaces y parámetros no inventan proveedores ni cupos',()=>{
 assert.equal(editor.driveUrl('https://drive.google.com/file/d/ABC-123/view'),'https://lh3.googleusercontent.com/d/ABC-123');
 assert.equal(editor.youtubeUrl('https://youtu.be/abcdefghijk'),'https://www.youtube.com/watch?v=abcdefghijk');
 assert.equal(editor.youtubeUrl('https://youtube.com.evil.test/watch?v=abcdefghijk'),'');
 assert.equal(editor.driveUrl('https://drive.google.com.evil.test/file/d/ABC-123/view'),'');
 assert.equal(editor.limit({},'imagenes_max'),0);
 assert.equal(editor.limit({videos_max:3},'videos_max'),3);
});
