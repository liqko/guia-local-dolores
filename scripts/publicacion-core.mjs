// Núcleo único de publicación. Los adaptadores Node y Web aportan E/S, compresión y hash.
// No depende de disco, credenciales, GitHub, Buffer ni APIs específicas de un runtime.
// La edición se identifica por la versión autenticada de Firebase y la huella de cada archivo: SHA-256 del gzip
// de los bytes comprimidos exactos, vinculados al inventario autenticado. Si el runtime no reproduce la compresión,
// se utiliza una prueba comprimida original o una asociación de contenido previamente demostrada. ETag no interviene.
const HOSTING_FILE_HASH229=/^[0-9a-f]{64}$/;

/**
 * @preserve
 * @typedef {Record<string,unknown>} GLDCutRow231
 * @typedef {Record<string,GLDCutRow231 & {field:string,id:string,metadata:string[],family?:string}>} GLDCutSchema231
 * @typedef {{city:string,revision:number,modules:Record<string,GLDCutRow231>,schema?:GLDCutSchema231}} GLDCutBook231
 * @typedef {{upsert:GLDCutRow231[],remove:string[],metadata:GLDCutRow231}} GLDCutChange231
 * @typedef {{city:string,from:number,revision:number,changes:Record<string,GLDCutChange231>,schema?:GLDCutSchema231}} GLDCutDelta231
 * @typedef {Record<string,{key:string,revision:number,deltas:number[]}>} GLDCutManifest231
 * @typedef {{cutoff:number,manifest:GLDCutManifest231,schema?:GLDCutSchema231,recoveredAt?:number}} GLDCutIndex231
 * @typedef {{city:string,from?:number,changes?:Record<string,GLDCutChange231>,replacements?:Record<string,GLDCutRow231>}} GLDCutCityChange231
 * @typedef {{after:number,cutoff:number,complete:boolean,cities:GLDCutCityChange231[],initial?:GLDCutBook231[],retired?:string[],urgent?:boolean,urgentDay?:number,urgentGuards?:{city:string,module:string,id:string}[],schema?:GLDCutSchema231,recoveredAt?:number,gh_summary?:{revisions?:Record<string,number>}}} GLDCutSource231
 * @typedef {{readFile:(path:string,encoding:'utf8')=>Promise<string>,writeFile:(path:string,contents:string,options?:{mode:number})=>Promise<void>,mkdir:(path:string,options:{recursive:boolean})=>Promise<unknown>}} GLDCutIo231
 * @typedef {{validPublicationIndex:(index:unknown)=>boolean,applyDelta:(book:GLDCutBook231,delta:GLDCutDelta231)=>GLDCutBook231,idOf:(row:GLDCutRow231,key:string)=>string,schemaOf:(book:{schema?:GLDCutSchema231})=>GLDCutSchema231,validBook:(book:unknown,city:string)=>book is GLDCutBook231}} GLDCutBookTools231
 * @param {{io:GLDCutIo231,join:(...parts:string[])=>string,isDeepStrictEqual:(a:unknown,b:unknown)=>boolean,encodeCity:(city:string)=>string,bookTools:GLDCutBookTools231}} ports
 */
export function createCutCore({io,join,isDeepStrictEqual,encodeCity,bookTools}){
const {readFile,writeFile,mkdir}=io;
const { applyDelta, idOf, schemaOf, validBook, validPublicationIndex } = bookTools;
const marker = '/* GLD_CITY_BOOKS */ {}';
const publicPath = 'plataforma/paquetes-ciudad';
const dayMs = 86400000;
const offsetMs = 4 * 3600000;
const historyLimit = 14;

function ultimoCorte(now = Date.now()) {
  return Math.floor((now - offsetMs) / (dayMs/2)) * (dayMs/2) + offsetMs;
}

/**
 * @preserve
 * @param {number} cut
 */
function requireCut(cut) {
  if (!Number.isSafeInteger(cut) || cut<1000000000000 || cut>8640000000000000) throw Error('Corte de publicación inválido');
}

/**
 * @preserve
 * @param {GLDCutManifest231} manifest
 */
function validateManifest(manifest) {
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) throw Error('Manifiesto inválido');
  for (const [city, entry] of Object.entries(manifest)) {
    if (!city.trim() || entry?.key !== encodeCity(city) ||
        !Number.isSafeInteger(entry.revision) || entry.revision < 1 || !Array.isArray(entry.deltas) ||
        entry.deltas.some(revision => !Number.isSafeInteger(revision) || revision < 1 || revision >= entry.revision) ||
        new Set(entry.deltas).size !== entry.deltas.length) throw Error('Versión publicada inválida');
  }
}

/**
 * @preserve
 * @param {GLDCutIndex231} index
 */
function requirePublicationIndex(index) {
  if (!validPublicationIndex(index)) throw Error('Índice de publicaciones inválido');
  requireCut(index.cutoff);
  validateManifest(index.manifest);
  return index;
}

/**
 * @preserve
 * @param {unknown} payload
 * @returns {GLDCutRow231[]}
 */
function publicationRows(payload){
  if(!Array.isArray(payload))throw Error('Módulo público inválido');
  return payload;
}

/**
 * @preserve
 * @param {GLDCutBook231} before
 * @param {GLDCutBook231} after
 * @param {string} name
 * @returns {GLDCutChange231|undefined}
 */
function moduleChange(before, after, name) {
  const {field,id:idField}=schemaOf(after)[name];
  const { [field]: previousPayload, ...oldMetadata } = (before.modules[name]??{success:true,[field]:[]});
  const { [field]: nextPayload, ...metadata } = after.modules[name];
  const oldRows=publicationRows(previousPayload),newRows=publicationRows(nextPayload);
  const oldIds = new Map(oldRows.map(row => [idOf(row, idField), row]));
  const newIds = new Set(newRows.map(row => idOf(row, idField)));
  if (oldIds.has('') || oldIds.size !== oldRows.length || newIds.has('') || newIds.size !== newRows.length) {
    throw Error('Identificadores inválidos en paquete público');
  }
  const upsert = newRows.filter(row => !isDeepStrictEqual(oldIds.get(idOf(row,idField)),row));
  const remove = [...oldIds.keys()].filter(id => !newIds.has(id));
  if (upsert.length || remove.length || !isDeepStrictEqual(oldMetadata,metadata)) {
    return {upsert,remove,metadata};
  }
}

/**
 * @preserve
 * @param {GLDCutBook231} before
 * @param {GLDCutDelta231} batch
 */
function publicChanges(before, batch) {
  for (const [name, change] of Object.entries(batch.changes ?? {})) {
    if (!Object.hasOwn(schemaOf(batch.schema?{schema:batch.schema}:before),name)) throw Error('Módulo de publicación inválido');
    const allowedMetadata = schemaOf(batch.schema?{schema:batch.schema}:before)[name].metadata;
    if (Object.keys(change?.metadata ?? {}).some(key => !allowedMetadata.includes(key))) {
      throw Error('Metadatos ajenos a la Guía pública');
    }
    if (change?.metadata?.ciudad_id !== undefined && change.metadata.ciudad_id !== before.city) {
      throw Error('Los metadatos corresponden a otra ciudad');
    }
  }
  const next = applyDelta(before,batch);
  /** @preserve @type {Record<string,GLDCutChange231>} */
  const changes=Object.fromEntries(Object.keys(batch.changes).flatMap(name=>{
    const change=moduleChange(before,next,name);
    return change?[[name,change]]:[];
  }));
  return {next,changes};
}

/**
 * @preserve
 * @param {Record<string,GLDCutChange231>} earlier
 * @param {Record<string,GLDCutChange231>} latest
 * @param {GLDCutSchema231} schema
 */
function combineChanges(earlier, latest, schema) {
  const result = {...earlier};
  for (const [name, change] of Object.entries(latest)) {
    const idField = schema[name].id;
    const prior = earlier[name];
    if (!prior) {
      result[name] = change;
      continue;
    }
    const upsert = new Map(prior.upsert.map(row => [idOf(row,idField),row]));
    const remove = new Set(prior.remove);
    for (const id of change.remove) {
      upsert.delete(id);
      remove.add(id);
    }
    for (const row of change.upsert) {
      const id = idOf(row,idField);
      upsert.set(id,row);
      // Keep a prior deletion so the browser reinserts the row at its new position.
    }
    result[name] = {upsert:[...upsert.values()],remove:[...remove],metadata:change.metadata};
  }
  return result;
}

// source is produced by the public projection export. A missing or partial cut
// must fail instead of treating an unavailable city as a day with no changes.
/**
 * @preserve
 * @param {GLDCutBook231} book
 */
function ghCityMembership219(book){
 const sets={eventos_vip:new Set(),eventos_free:new Set(),actividades:new Set(),publicidad:new Set()};
 for(const [name,spec] of Object.entries(schemaOf(book))){
  if(name!=='events'&&name!=='activities'&&name!=='ads'&&spec.family!=='ads'&&!name.startsWith('ads_'))continue;
  for(const row of publicationRows(book.modules[name]?.[spec.field]||[])){
   const id=idOf(row,spec.id);if(!id)throw Error('Identidad de publicación inválida');
   sets[name==='events'?(String(row.nivel||'').toUpperCase()==='FREE'?'eventos_free':'eventos_vip'):name==='activities'?'actividades':'publicidad'].add(id);
  }
 }
 return {revision:book.revision,eventos_vip:[...sets.eventos_vip].sort(),eventos_free:[...sets.eventos_free].sort(),actividades:[...sets.actividades].sort(),publicidad:[...sets.publicidad].sort()};
}
/**
 * @preserve
 * @param {{previous:GLDCutIndex231,source:GLDCutSource231,readPublished:(path:string)=>Promise<Partial<GLDCutBook231 & GLDCutDelta231>|null>,stage:string,forceStage?:boolean,reusePublished?:boolean,ghSummaryPath?:string,urgentScope?:{city:string,module:string,ids:string[]}[]}} options
 */
async function aplicarCorte({ previous, source, readPublished, stage, forceStage = false, reusePublished = false, ghSummaryPath, urgentScope }) {
  requireCut(previous.cutoff);
  requireCut(source.cutoff);
  validateManifest(previous.manifest);
  if(source.recoveredAt!==undefined)throw Error('Recuperación desde datos actuales no autorizada');
  if (source.complete !== true || source.after !== previous.cutoff ||
      source.cutoff < source.after || !Array.isArray(source.cities)) throw Error('Corte incompleto o fuera de secuencia');

  const manifest = structuredClone(previous.manifest);
  const seen = new Set();
  const files = new Map();
  const unchangedBooks = new Map();
  const initial = source.initial ?? [], retired = source.retired ?? [];
  const urgent = source.urgent === true;
  const urgentDay=source.urgentDay??source.cutoff;
  if(urgent&&(!Number.isSafeInteger(urgentDay)||urgentDay<source.cutoff||urgentDay>8640000000000000))throw Error('Fecha urgente inválida');
  // Los IDs autorizados para una urgencia se conservan sólo en el coordinador privado.
  // El corte histórico no puede revertirlos antes de que su diario los incorpore.
  const protection=new Map(),guards=source.urgentGuards??[];
  if(!Array.isArray(guards)||guards.length>10000)throw Error('Protección urgente inválida');
  for(const e of guards){if(typeof e?.city!=='string'||typeof e.module!=='string'||typeof e.id!=='string'||!e.id)throw Error('Protección urgente inválida');const key=JSON.stringify([e.city,e.module]),ids=protection.get(key)??new Set();ids.add(e.id);protection.set(key,ids);}
  /**
   * @preserve
   * @param {string} city
   * @param {string} name
   */
  const protectedIds=(city,name)=>protection.get(JSON.stringify([city,name]))??new Set();
  if (urgent && (source.cutoff !== source.after || initial.length || retired.length || source.schema)) {
    throw Error('Una publicación urgente sólo aplica diferencias de registros a la edición vigente');
  }
  if (!Array.isArray(initial)||!Array.isArray(retired)||(source.cutoff===source.after&&(initial.length||retired.length))) {
    throw Error('Altas o bajas de ciudades inválidas');
  }
  for (const city of retired) {
    if (typeof city!=='string'||!Object.hasOwn(manifest,city)||seen.has(city)) throw Error('Baja de ciudad inválida');
    seen.add(city);
    delete manifest[city];
  }
  for (const book of initial) {
    const city=book?.city;
    if (typeof city!=='string'||!city.trim()||Object.hasOwn(manifest,city)||seen.has(city)||!validBook(book,city)) {
      throw Error('Paquete inicial de ciudad inválido');
    }
    seen.add(city);
    const key=encodeCity(city);
    Object.defineProperty(manifest,city,{value:{key,revision:book.revision,deltas:[]},enumerable:true,writable:true,configurable:true});
    files.set(publicPath+'/'+key+'/completo-'+book.revision+'.json',book);
  }
  for (const input of source.cities) {
    const city = input?.city;
    if (typeof city !== 'string' || !Object.hasOwn(manifest,city) || seen.has(city) || (!urgent && source.cutoff === source.after)) {
      throw Error('Ciudad o secuencia inválida en el corte');
    }
    seen.add(city);
    const old = manifest[city];
    if (urgent && (input.from !== old.revision || Object.keys(input.replacements ?? {}).length)) {
      throw Error('La diferencia urgente no corresponde a la revisión publicada');
    }
    const prefix = publicPath + '/' + old.key + '/';
    const completePath = prefix + 'completo-' + old.revision + '.json';
    const book = await readPublished(completePath);
    if (!validBook(book,city) || book.revision !== old.revision) throw Error('Paquete publicado inválido');
    const revision = old.revision + 1;
    const targetSchema=source.schema??book.schema;
    const descriptors=schemaOf(targetSchema?{schema:targetSchema}:book);
    const changesInput={...input.changes};
    if(urgent&&urgentScope){
      for(const [name,change] of Object.entries(changesInput)){
        const approved=urgentScope.find(entry=>entry.city===city&&entry.module===name),spec=descriptors[name];
        if(!approved||!spec||!Array.isArray(change.upsert)||!Array.isArray(change.remove)||change.upsert.some(row=>!approved.ids.includes(idOf(row,spec.id)))||change.remove.some(id=>!approved.ids.includes(String(id)))||Object.keys(change.metadata??{}).length)throw Error('La diferencia excede el alcance urgente autorizado.');
      }
    }
    for (let [name,replacement] of Object.entries(input.replacements??{})) {
      if (!Object.hasOwn(descriptors,name)||Object.hasOwn(changesInput,name)) throw Error('Módulo público duplicado o inválido');
      if(!urgent){const protectedRows=protectedIds(city,name);if(protectedRows.size){const {field,id}=descriptors[name];const original=publicationRows(book.modules[name]?.[field]??[]);replacement={...replacement,[field]:[...publicationRows(replacement[field]).filter(row=>!protectedRows.has(idOf(row,id))),...original.filter(row=>protectedRows.has(idOf(row,id)))]};}}
      const modules={...book.modules};
      for(const [key,{field}] of Object.entries(descriptors))if(!modules[key])modules[key]={success:true,[field]:[]};
      const replaced={...book,...(targetSchema?{schema:targetSchema}:{}),modules:{...modules,[name]:replacement}};
      if (!validBook(replaced,city)) throw Error('Reemplazo público inválido');
      const delta=moduleChange(book,replaced,name);
      if (delta) {
        delete delta.metadata.success;
        changesInput[name]=delta;
      }
    }
    if(!urgent)for(const [name,change] of Object.entries(changesInput)){const ids=protectedIds(city,name);if(ids.size){const spec=descriptors[name];changesInput[name]={...change,upsert:change.upsert.filter(row=>!ids.has(idOf(row,spec.id))),remove:change.remove.filter(id=>!ids.has(id))};}}
    const {next,changes} = publicChanges(book,{city,from:old.revision,revision,changes:changesInput,...(targetSchema?{schema:targetSchema}:{})});
    const schemaChanged=!isDeepStrictEqual(book.schema,next.schema);
    if (!Object.keys(changes).length&&!schemaChanged) {
      unchangedBooks.set(completePath,book);
      continue;
    }

    const keep = [...old.deltas,old.revision].sort((a,b)=>a-b).slice(-historyLimit);
    files.set(prefix + 'completo-' + revision + '.json',next);
    for (const from of keep) {
      let combined = changes;
      if (from !== old.revision) {
        const delta = await readPublished(prefix + 'cambios-' + from + '-' + old.revision + '.json');
        if (delta?.city !== city || delta.from !== from || delta.revision !== old.revision || !delta.changes) {
          throw Error('Diferencia publicada inválida');
        }
        combined = combineChanges(delta.changes,changes,descriptors);
      }
      files.set(prefix + 'cambios-' + from + '-' + revision + '.json',{city,from,revision,changes:combined,...(next.schema?{schema:next.schema}:{})});
    }
    old.revision = revision;
    old.deltas = keep;
  }

  const changed = files.size > 0 || retired.length > 0;
  if (changed || forceStage) {
    const catalogPath = join(stage,'plataforma','territorio-cache.js');
    if (!urgent || !reusePublished) {
      const catalog = await readFile(catalogPath,'utf8');
      if (catalog.split(marker).length !== 2) throw Error('Marcador de paquetes inválido');
      const expression = 'JSON.parse(' + JSON.stringify(JSON.stringify(manifest)) + ')';
      await writeFile(catalogPath,catalog.replace(marker,()=> '/* GLD_CITY_BOOKS */ ' + expression));
    }
    for (const {key,revision,deltas} of Object.values(manifest)) {
      const prefix = publicPath + '/' + key + '/';
      await mkdir(join(stage,prefix),{recursive:true});
      for (const name of ['completo-' + revision,...deltas.map(from=>'cambios-' + from + '-' + revision)]) {
        const file = prefix + name + '.json';
        if (reusePublished && !files.has(file)) continue;
        const content = files.get(file) ?? unchangedBooks.get(file) ?? await readPublished(file);
        await writeFile(join(stage,file),JSON.stringify(content));
      }
    }
    await mkdir(join(stage,publicPath),{recursive:true});
    await writeFile(join(stage,publicPath,'publicacion.json'),JSON.stringify({cutoff:source.cutoff,manifest,...((source.schema??previous.schema)?{schema:source.schema??previous.schema}:{}),...(source.cutoff===source.after&&previous.recoveredAt!==undefined?{recoveredAt:previous.recoveredAt}:{})}));
  }
  if(ghSummaryPath){
    const cities=Object.create(null),revisions=Object.create(null),prior=source.gh_summary?.revisions??{};
    for(const [city,{key,revision}] of Object.entries(manifest)){
      const path=publicPath+'/'+key+'/completo-'+revision+'.json';
      const book=files.get(path)??unchangedBooks.get(path);
      revisions[city]=revision;
      if(Object.hasOwn(prior,city)&&prior[city]===revision)continue;
      const installed=book??await readPublished(path);
      if(!validBook(installed,city)||installed.revision!==revision)throw Error('Paquete del resumen publicado inválido');
      cities[city]=ghCityMembership219(installed);
    }
    await writeFile(ghSummaryPath,JSON.stringify({cutoff:source.cutoff,revisions,cities}),{mode:0o600});
  }
  return {changed,cutoff:source.cutoff,manifest};
}
return {aplicarCorte,ultimoCorte,ghCityMembership219,requirePublicationIndex};
}
/**
 * @preserve
 * @typedef {(url:string|URL,options:RequestInit)=>Promise<Response>} GLDPublicationRead231
 * @typedef {(step:Record<string,unknown>)=>void} GLDPublicationObserver231
 */
// Consume only a response from the explicitly selected origin and record failed attempts too.
/**
 * @preserve
 * @param {GLDPublicationRead231} read
 * @param {string|URL} url
 * @param {RequestInit} options
 * @param {(response: Response|undefined, raw: string|undefined, complete: boolean) => void} observe
 */
export async function readPublicationResponse(read,url,options,observe){
 let response,raw,complete=false;
 try{
  response=await read(url,{...options,redirect:'manual'});
  if(response.status===0||response.status>=300&&response.status<400)throw Error('Redirección HTTP rechazada ('+response.status+').');
  raw=await response.text();
  complete=true;
  return {response,raw};
 }finally{observe(response,raw,complete);}
}
/**
 * @preserve
 * @typedef {string|Uint8Array<ArrayBuffer>} GLDPublicationBytes231
 * @param {{io:Pick<GLDCutIo231,'readFile'|'writeFile'>,sha256:(input:GLDPublicationBytes231)=>Promise<string>,gzip:(input:string)=>Promise<GLDPublicationBytes231>}} ports
 */
export function createTerritoryCore({io,sha256,...deps}){
const {gzip}=deps;
const {readFile,writeFile}=io;
const WORKER='https://login.liqkoargentina.workers.dev/territory/public';
const LIVE='https://anunciantes-guialocal.web.app/plataforma/territorio-cache.js';
const MARKER='/* GLD_TERRITORY_SNAPSHOT */ null;';
const revisionLine=/^\/\/ GLD_TERRITORY_REVISION ([a-f0-9]{64})$/m;

/**
 * @preserve
 * @param {unknown} value
 * @returns {unknown}
 */
function canonical(value){
 if(Array.isArray(value))return value.map(canonical);
 if(value===null||typeof value!=='object')return value;
 return Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(Reflect.get(value,key))]));
}

/**
 * @preserve
 * @param {{success?:unknown,version?:unknown,paises?:unknown,provincias?:unknown,ciudades?:unknown}|null|undefined} received
 */
async function snapshot(received){
 const {paises,provincias,ciudades}=received??{};
 if(received?.success!==true||![paises,provincias,ciudades].every(Array.isArray)){
  throw Error('Catálogo público inválido.');
 }
 // El sello del servidor puede cambiar al reconstruir la misma lista.
 const data=canonical({success:true,version:received.version??1,paises,provincias,ciudades});
 return {data,revision:await sha256(JSON.stringify(data))};
}

/**
 * @preserve
 * @param {GLDPublicationRead231} read
 * @param {string} url
 * @param {(step: Record<string, unknown>) => void} observe
 */
const readTerritory=(read,url,observe)=>readPublicationResponse(read,url,{cache:'no-store',signal:AbortSignal.timeout(20000)},(response,raw,complete)=>observe({service:'territorio',method:'GET',path:new URL(url).pathname,status:response?.status??null,requestBodyBytes:0,responseBodyBytes:raw===undefined?null:new TextEncoder().encode(raw).byteLength,complete}));
/**
 * @preserve
 * @param {GLDPublicationRead231} read
 * @param {(step: Record<string, unknown>) => void} observe
 */
async function readPublished(read,observe){
 const {response,raw:source}=await readTerritory(read,LIVE,observe);
 if(!response.ok)throw Error('No se pudo comprobar el catálogo instalado (HTTP '+response.status+').');
 return {source,hash:await sha256(await gzip(source)),rawHash:await sha256(source)};
}
/**
 * @preserve
 * @param {string|undefined} source
 */
async function publishedSnapshot(source){
 if(typeof source!=='string')throw Error('Falta el catálogo territorial instalado.');
 const stored=source.match(/^const published = (\{.+\});$/m)?.[1];
 if(!stored)throw Error('Falta el catálogo territorial instalado.');
 const prepared=await snapshot(JSON.parse(stored).data);
 if(prepared.revision!==revisionLine.exec(source)?.[1])throw Error('Catálogo territorial instalado inválido.');
 return prepared;
}

/**
 * @preserve
 * @param {{file:string,read?:GLDPublicationRead231,scheduled?:boolean,stageUnchanged?:boolean,preserve?:boolean,dataOnly?:boolean,observe?:GLDPublicationObserver231}} options
 */
async function preparePublicTerritory({file,read=fetch,scheduled=false,stageUnchanged=false,preserve=false,dataOnly=false,observe=()=>{}}){
 let installedPacket=dataOnly?await readPublished(read,observe):null;
 if(dataOnly&&(!scheduled||preserve||!installedPacket?.hash))throw Error('Falta huella del catálogo instalado para el corte.');
 let source=installedPacket?installedPacket.source:await readFile(file,'utf8');
 if(dataOnly){
  await publishedSnapshot(source);
  const publishedLine=/^const published = \{.+\};$/m,booksLine=/^const paquetes = \/\* GLD_CITY_BOOKS \*\/ JSON\.parse\(.+\);$/m;
  if(!publishedLine.test(source)||!booksLine.test(source))throw Error('El catálogo activo no tiene los marcadores verificables.');
  source=source.replace(revisionLine,'').replace(/^\n/,'').replace(publishedLine,'const published = '+MARKER).replace(booksLine,'const paquetes = /* GLD_CITY_BOOKS */ {};');
 }
 if(source.split(MARKER).length!==2)throw Error('Marcador de catálogo público ausente o duplicado.');
 let prepared,existing;
 if(preserve){
  existing=(await readPublished(read,observe)).source;
  prepared=await publishedSnapshot(existing);
 }else{
  try{
   const {response,raw}=await readTerritory(read,WORKER,observe);
   if(!response.ok)throw Error('Catálogo público no disponible (HTTP '+response.status+').');
   prepared=await snapshot(JSON.parse(raw));
  }catch(error){
   if(scheduled)throw error;
   // En un push se puede conservar el catálogo instalado si falla el origen.
   existing=(await readPublished(read,observe).catch(()=>null))?.source;
   try{prepared=await publishedSnapshot(existing);}catch{throw error;}
   console.warn('Catálogo de origen temporalmente inaccesible. Se conserva el publicado.');
  }
 }
 const {data,revision}=prepared;
 // En push se prepara la copia aunque no cambie; el indicador debe reflejar el cambio real.
 // Si no se puede leer Hosting durante un push, conservar el comportamiento de arranque.
 const installed=installedPacket?.source??existing??(await readPublished(read,observe).catch(error=>{if(scheduled)throw error;return null;}))?.source;
 const changed=revisionLine.exec(installed??'')?.[1]!==revision;
 if(!changed&&scheduled&&!stageUnchanged)return {changed:false,revision,...(installedPacket?{territoryHash:installedPacket.hash,territoryRawHash:installedPacket.rawHash}:{})};
 const payload=JSON.stringify({revision,data}).replaceAll('<','\\u003c');
 await writeFile(file,'// GLD_TERRITORY_REVISION '+revision+'\n'+source.replace(MARKER,()=>payload+';'));
 return {changed,revision,...(dataOnly?{snapshot:prepared}:{}),...(installedPacket?{territoryHash:installedPacket.hash,territoryRawHash:installedPacket.rawHash}:{})};
}
return {preparePublicTerritory,publishedSnapshot};
}
/**
 * @preserve
 * @typedef {{join:(...parts:string[])=>string,isDeepStrictEqual:(a:unknown,b:unknown)=>boolean,sha256:(value:GLDPublicationBytes231)=>Promise<string>,byteLength:(value:GLDPublicationBytes231)=>number}} GLDPublicationUtilities231
 * @param {GLDPublicationUtilities231 & {io:GLDCutIo231,aplicarCorte:ReturnType<typeof createCutCore>['aplicarCorte'],ultimoCorte:ReturnType<typeof createCutCore>['ultimoCorte'],requirePublicationIndex:ReturnType<typeof createCutCore>['requirePublicationIndex'],defaultIdentity:(read:GLDPublicationRead231,observe?:GLDPublicationObserver231)=>Promise<string>,gzip:(value:string)=>Promise<GLDPublicationBytes231>}} ports
 */
export function createPublisherCore({io,join,isDeepStrictEqual,sha256,byteLength,aplicarCorte,ultimoCorte,requirePublicationIndex,defaultIdentity,...deps}){
const {gzip}=deps;
const {readFile,writeFile,mkdir}=io;
const worker = 'https://login.liqkoargentina.workers.dev/internal/city-books';
const hosting = 'https://anunciantes-guialocal.web.app/';


/**
 * @preserve
 * @param {GLDPublicationRead231} read
 * @param {string|URL} url
 * @param {Omit<RequestInit,'body'> & {body?:string,allowMissing?:boolean,observe?:GLDPublicationObserver231,capture?:(value:{response:Response,raw:string})=>void}} [settings]
 */
async function readJson(read, url, settings) {
  /** @preserve @type {GLDPublicationObserver231} */
  const ignoreObservation=()=>{};
  /** @preserve @type {(value:{response:Response,raw:string})=>void} */
  const ignoreCapture=()=>{};
  const {allowMissing=false,observe=ignoreObservation,capture=ignoreCapture,...options}=settings??{};
  const target=new URL(url);
  const {response,raw}=await readPublicationResponse(read,url,{...options,signal:AbortSignal.timeout(90000)},(response,raw,complete)=>{
    let consumption=null;
    if(target.href===worker){
      const header=response?.headers.get('X-GLD-Consumption');
      if(header)try{consumption=JSON.parse(decodeURIComponent(header));}catch{}
    }
    observe({service:target.origin===new URL(hosting).origin?'hosting':target.href===worker?'worker':'identidad',
      method:options.method??'GET',status:response?.status??null,requestBodyBytes:byteLength(options.body??''),
      responseBodyBytes:raw===undefined?null:byteLength(raw),complete,...(target.href===worker?{consumption}:{})});
  });
  capture({response,raw});
  if (response.status === 404 && allowMissing) return null;
  if (!response.ok) {
    let detail='';
    try { const parsed=JSON.parse(raw); if(typeof parsed?.message==='string') detail=parsed.message.replace(/[\r\n]/g,' ').slice(0,300); } catch {}
    throw Error('No se pudo completar la publicación ('+response.status+') en '+target.pathname+(detail?': '+detail:''));
  }
  return JSON.parse(raw);
}

/**
 * @preserve
 * @returns {Promise<{cutoff?:number,changed?:boolean,watermark?:boolean,manifest?:GLDCutManifest231}>}
 * @param {{mode:string,stage?:string,forceStage?:boolean,cutoff?:number,read?:GLDPublicationRead231,urgentScope?:{city:string,module:string,ids:string[]}[],reusePublished?:boolean,privateSeparate?:boolean,verifyPublished?:boolean,identity?:(read:GLDPublicationRead231,observe?:GLDPublicationObserver231)=>Promise<string>,observe?:GLDPublicationObserver231,planPath?:string,recoverCurrent?:boolean,ghSummaryPath?:string,territoryHash?:string,territoryRawHash?:string,baseVersion?:string,coordinationToken?:string}} settings
 */
async function publicarPaquetes(settings) {
  const {mode,stage,forceStage=false,cutoff=ultimoCorte(),read=fetch,urgentScope,reusePublished=false,privateSeparate=false,verifyPublished=false,
  identity=defaultIdentity,observe,planPath,recoverCurrent=false,ghSummaryPath,territoryHash,territoryRawHash,baseVersion,coordinationToken}=settings;
  /**
   * @preserve
   * @param {Record<string,unknown>} body
   */
  const call = async (body,allowMissing=false) => readJson(read,worker,{
    method:'POST',allowMissing,observe,
    headers:{Authorization:'Bearer '+await identity(read,observe),'Content-Type':'application/json',...(coordinationToken?{'X-GLD-Hosting-Lease':coordinationToken}:{})},
    body:JSON.stringify(body),
  });
  if(mode==='private'){
    const result=await call({op:recoverCurrent?'private-recovery':'private',cutoff});
    if(result?.success!==true||result.cutoff!==cutoff)throw Error('El corte privado no quedó confirmado');
    return {cutoff};
  }
  const indexPath='plataforma/paquetes-ciudad/publicacion.json';
  if (mode === 'commit' || mode === 'commit-urgent') {
    let installed;
    if(mode==='commit-urgent'&&!ghSummaryPath)throw Error('Falta resumen de publicación urgente');
    if(verifyPublished||ghSummaryPath){
      installed=requirePublicationIndex(await readJson(read,new URL(indexPath,hosting),{cache:'no-store',observe}));
      if(installed.cutoff!==cutoff)throw Error('Hosting todavía no confirma el índice del corte');
      if(verifyPublished){if(stage===undefined)throw Error('Falta la etapa para comprobar el índice del corte');const expected=JSON.parse(await readFile(join(stage,indexPath),'utf8'));if(!isDeepStrictEqual(expected,installed))throw Error('Hosting todavía no confirma el índice del corte');}
    }
    /** @preserve @type {{cutoff:number,revisions:Record<string,number>,recoveredAt?:number,manifest?:GLDCutManifest231}|undefined} */
    let gh_summary;
    if(ghSummaryPath){
      /** @preserve @type {{cutoff:number,revisions:Record<string,number>,recoveredAt?:number}} */
      const summary=JSON.parse(await readFile(ghSummaryPath,'utf8'));
      if(summary.cutoff!==cutoff||!isDeepStrictEqual(Object.keys(summary.revisions).sort(),Object.keys(installed.manifest).sort())||Object.entries(installed.manifest).some(([city,entry])=>entry.revision!==summary.revisions[city]))throw Error('Resumen no corresponde a la edición instalada');
      gh_summary=summary;
    }
    if(gh_summary&&installed){
      gh_summary={...gh_summary,manifest:installed.manifest,...(installed.recoveredAt===undefined?{}:{recoveredAt:installed.recoveredAt})};
    }
    const result = await call({op:mode==='commit-urgent'?'commit-urgent':privateSeparate?'commit-public':'commit',cutoff,...(gh_summary?{gh_summary}:{})});
    if (result?.success !== true) throw Error('El último corte no quedó confirmado');
    if((privateSeparate||mode==='commit-urgent')&&result.cutoff!==cutoff)throw Error('El Worker no confirmó el corte público esperado');
    if (result.private_daily?.status === 'pending') throw Error('El corte público quedó confirmado, pero falta preparar Gran Hermano. Reintentá el mismo publicador; no hace falta volver a publicar desde el panel.');
    return {cutoff};
  }
  if (!['cut','preserve','urgent'].includes(mode) || !stage) throw Error('Modo de publicación inválido');
  /** @preserve @type {{status:number,hash:string|null}} */
  let base={status:0,hash:null};
  let indexSource='';
  const previous = await readJson(read,new URL(indexPath,hosting),{
    allowMissing:true,observe,headers:{'Accept-Encoding':'identity'},
    capture:captured=>{base={status:captured.response.status,hash:null};indexSource=captured.raw;},
  });
  if(previous!==null)requirePublicationIndex(previous);
  if(planPath){
    if(base.status!==200&&base.status!==404)throw Error('Falta estado del índice publicado.');
    if(base.status===200)base.hash=await sha256(await gzip(indexSource));
    const contentHash=previous&&await sha256(JSON.stringify({manifest:previous.manifest,schema:previous.schema}));
    await writeFile(planPath,JSON.stringify({...base,rawHash:previous?await sha256(indexSource):null,cutoff:previous?.cutoff,contentHash,...(territoryHash?{territoryHash,territoryRawHash}:{}),...(baseVersion?{version:baseVersion}:{})}),{mode:0o600});
  }
  if (mode === 'preserve' && !previous) return {changed:false};
  const manifest = previous?.manifest ?? {};
  /**
   * @preserve
   * @param {string} path
   */
  const readPublished = path => readJson(read,new URL(path,hosting),{observe});
  if (mode === 'preserve') {
    return aplicarCorte({previous,
      source:{after:previous.cutoff,cutoff:previous.cutoff,complete:true,cities:[]},
      readPublished,stage,forceStage:true,reusePublished});
  }
  if (mode === 'urgent') {
    if (!previous || !Array.isArray(urgentScope) || !urgentScope.length) throw Error('Falta la edición o el alcance urgente');
    const scope = urgentScope.map(entry=>{
      const city = entry?.city;
      if (!Object.hasOwn(manifest,city)) throw Error('La ciudad urgente no tiene una edición publicada');
      return {city,module:entry.module,ids:entry.ids,from:manifest[city].revision};
    });
    const baseCut=previous.cutoff;
    const source = await call({op:'urgent',cutoff:baseCut,scope});
    if (source.urgent !== true || source.cutoff !== baseCut || source.after !== baseCut) throw Error('Respuesta urgente inválida');
    return aplicarCorte({previous,source,readPublished,stage,reusePublished,ghSummaryPath,urgentScope});
  }

  if(recoverCurrent)throw Error('La recuperación pública no puede utilizar datos posteriores al corte autorizado');
  const source = await call({op:privateSeparate?'read-public':'read',cutoff,publishedCutoff:previous?.cutoff??null,known:Object.keys(manifest),...(previous?.schema?{schema:previous.schema}:{})},!previous);
  if (!source) return {changed:false};
  if (source.cutoff !== cutoff || !Number.isSafeInteger(source.after) ||
      (previous && source.after < previous.cutoff)) throw Error('El Worker devolvió otro corte');
  if(source.recoveredAt!==undefined)throw Error('Recuperación desde datos actuales no autorizada');
  const result=await aplicarCorte({previous:{cutoff:source.after,manifest,schema:previous?.schema,recoveredAt:previous?.recoveredAt},source,readPublished,stage,forceStage,reusePublished,ghSummaryPath});
  if(privateSeparate&&previous&&previous.cutoff<cutoff&&!result.changed&&!forceStage){
    await mkdir(join(stage,'plataforma/paquetes-ciudad'),{recursive:true});
    const {recoveredAt:oldRecovery,...prior}=previous;
    await writeFile(join(stage,indexPath),JSON.stringify({...prior,cutoff}));
    return {...result,watermark:true};
  }
  return result;
}
return {publicarPaquetes,readJson};
}
// Contrato del overlay de código: los tres fragmentos publicados son inmutables.
/**
 * @preserve
 * @param {string} source
 */
export function territoryPublicationParts(source){
 /**
  * @preserve
  * @param {RegExp} pattern
  */
 const unique=(pattern)=>{
  const matches=[...source.matchAll(pattern)];
  if(matches.length!==1)throw Error('Marcador territorial ausente o duplicado.');
  return matches[0][0];
 };
 const revision=unique(/^\/\/ GLD_TERRITORY_REVISION [a-f0-9]{64}$/gm);
 const snapshot=unique(/^const published = \{.+\};$/gm);
 const books=unique(/^const paquetes = \/\* GLD_CITY_BOOKS \*\/ JSON\.parse\(.+\);$/gm);
 const packet=JSON.parse(snapshot.slice('const published = '.length,-1));
 const manifest=JSON.parse(JSON.parse(books.slice('const paquetes = /* GLD_CITY_BOOKS */ JSON.parse('.length,-2)));
 if(packet.revision!==revision.slice('// GLD_TERRITORY_REVISION '.length)||packet.data?.success!==true||
 ![packet.data.ciudades,packet.data.provincias,packet.data.paises].every(Array.isArray)||
 !manifest||typeof manifest!=='object'||Array.isArray(manifest))throw Error('Datos territoriales publicados inválidos.');
 return {revision,snapshot,books};
}

/**
 * @preserve
 * @typedef {{name:string,isFile:()=>boolean,isDirectory:()=>boolean}} GLDHostingDirectoryEntry231
 * @typedef {{(path:string,encoding:'utf8'):Promise<string>,(path:string):Promise<GLDPublicationBytes231>}} GLDHostingReadFile231
 * @param {GLDPublicationUtilities231 & {io:{readFile:GLDHostingReadFile231,readdir:(path:string,options:{withFileTypes:true})=>Promise<GLDHostingDirectoryEntry231[]>},gzip:(value:GLDPublicationBytes231)=>Promise<GLDPublicationBytes231>}} ports
 */
export function createHostingCore({io,join,isDeepStrictEqual,sha256,gzip,byteLength}){
const {readFile,readdir}=io;
const site='sites/anunciantes-guialocal';
const api='https://firebasehosting.googleapis.com/v1beta1/';
const packageRoot='/plataforma/paquetes-ciudad/';
const manifestPath=packageRoot+'publicacion.json';

// Las pruebas vinculan bytes comprimidos reales a un inventario autenticado, no a una versión de zlib.
const territoryPath='/plataforma/territorio-cache.js';
/** @param {string} path */
const baseFile=path=>path===manifestPath||path===territoryPath;
/** @param {GLDPublicationBytes231} bytes */
function encodeHostingProof238(bytes){
 if(typeof bytes==='string')throw Error('La prueba de Hosting debe contener bytes comprimidos.');
 let raw='';for(let start=0;start<bytes.length;start+=8192)raw+=String.fromCharCode(...bytes.subarray(start,start+8192));return btoa(raw);
}
/** @param {string} encoded @param {string|undefined} expected */
async function decodeHostingProof238(encoded,expected){
 if(typeof encoded!=='string'||encoded.length>1800000||!expected||!HOSTING_FILE_HASH229.test(expected))throw Error('Prueba comprimida de Hosting inválida.');
 const packed=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
 if(await sha256(packed)!==expected)throw Error('La prueba comprimida no coincide con el inventario de Hosting.');
 const reader=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip')).getReader(),decoder=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
 let raw='',size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>16*1024*1024)throw Error('Prueba comprimida demasiado grande.');raw+=decoder.decode(value,{stream:true});}return raw+decoder.decode();}
 finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
}
/** @typedef {(path:string,hash:string,rawHash:string)=>Promise<boolean>} GLDBaseProofCheck238 */
/** @typedef {[string,string,string]} GLDVerifiedProof238 */
/** @param {string} path @param {string|undefined} hash @param {string|undefined|null} rawHash @param {GLDBaseProofCheck238|undefined} verifyBase */
async function knownBase238(path,hash,rawHash,verifyBase){
 return Boolean(baseFile(path)&&hash&&rawHash&&HOSTING_FILE_HASH229.test(hash)&&HOSTING_FILE_HASH229.test(rawHash)&&verifyBase&&await verifyBase(path,hash,rawHash));
}
/** @param {[string,string][]|undefined} proofs @param {Map<string,string>} inventory */
async function readProofs238(proofs,inventory){
 /** @type {Map<string,string>} */ const decoded=new Map();
 if(proofs===undefined)return decoded;
 if(!Array.isArray(proofs)||proofs.length>2)throw Error('Conjunto de pruebas comprimidas inválido.');
 for(const entry of proofs){
  if(!Array.isArray(entry)||entry.length!==2||!baseFile(entry[0])||decoded.has(entry[0]))throw Error('Archivo de prueba comprimida no autorizado.');
  decoded.set(entry[0],await decodeHostingProof238(entry[1],inventory.get(entry[0])));
 }
 return decoded;
}

/**
 * @preserve
 * @param {string} path
 */
const isPublishedData=path=>path.startsWith(packageRoot)||path==='/plataforma/territorio-cache.js';
/**
 * @preserve
 * @param {string} path
 */
const isSeo=path=>path.startsWith('/seo/')||path==='/sitemap.xml'||path==='/robots.txt';

/**
 * @preserve
 * @param {{cleanUrls?:boolean,headers?:{source:string,headers:{key:string,value:string}[]}[],redirects?:{source:string,destination:string,type:number}[],rewrites?:{source:string,destination:string}[],public?:string,ignore?:string[]}} options
 */
function servingConfig({cleanUrls,headers=[],redirects=[],rewrites=[],...other}){
  if(Object.keys(other).some(key=>!['public','ignore'].includes(key)))throw Error('Configuración Hosting fuera del contrato del publicador.');
  return {
    cleanUrls,
    headers:headers.map(({source,headers})=>({glob:source,headers:Object.fromEntries(headers.map(({key,value})=>[key,value]))})),
    redirects:redirects.map(({source,destination,type})=>({glob:source,location:destination,statusCode:type})),
    rewrites:rewrites.map(({source,destination})=>({glob:source,path:destination})),
  };
}

/**
 * @preserve
 * @param {string} stage
 * @returns {Promise<string[]>}
 */
async function stagePaths(stage,dir=''){
  const files=[];
  for(const entry of await readdir(join(stage,dir),{withFileTypes:true})){
    if(entry.name.startsWith('.')||entry.name==='node_modules')continue;
    const path=dir+'/'+entry.name;
    if(entry.isDirectory())files.push(...await stagePaths(stage,path));
    else if(entry.isFile())files.push(path);
    else throw Error('Archivo no publicable: '+path);
  }
  return files;
}

/**
 * @preserve
 * @param {string} token
 * @param {GLDPublicationRead231} read
 * @param {GLDPublicationObserver231} observe
 */
function hostingApi(token,read,observe){
  if(!token)throw Error('Falta autorización de Hosting.');
  const metrics={requests:0,requestBodyBytes:0,responseBodyBytes:0,uploadBytes:0};
  /**
   * @preserve
   * @param {string} path
   * @param {[options?:{method?:string,body?:object,bytes?:Uint8Array<ArrayBuffer> }|null]} args
   */
  const call=async(path,...args)=>{
    const {method='GET',body,bytes}=args[0]??{};
    const url=new URL(path,api);
    if(!['https://firebasehosting.googleapis.com','https://upload-firebasehosting.googleapis.com'].includes(url.origin)||url.username||url.password)throw Error('Destino Hosting inválido.');
    const payload=bytes??(body?JSON.stringify(body):undefined);
    const sent=payload?byteLength(payload):0;
    const {response,raw}=await readPublicationResponse(read,url,{method,signal:AbortSignal.timeout(90000),
      headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:bytes?{'Content-Type':'application/octet-stream'}:{})},
      ...(payload?{body:payload}:{})},(response,raw,complete)=>{
      const received=raw===undefined?null:byteLength(raw);
      metrics.requests++;
      metrics.requestBodyBytes+=sent;
      metrics.responseBodyBytes+=received??0;
      if(bytes)metrics.uploadBytes+=sent;
      observe({service:'firebase-hosting',method,path:url.pathname,status:response?.status??null,requestBodyBytes:sent,responseBodyBytes:received,upload:Boolean(bytes),complete});
    });
    if(!response.ok)throw Object.assign(Error('Hosting: '+method+' '+url.pathname+' respondió '+response.status),{status:response.status});
    return raw&&!bytes?JSON.parse(raw):null;
  };
  const latest=async()=>{const release=(await call(site+'/channels/live/releases?pageSize=1')).releases?.[0];return release?.version?.name;};
  return {call,latest,metrics};
}
  /**
   * @preserve
   * @param {ReturnType<typeof hostingApi>['call']} call
   * @param {string} version
   */
 async function hostingFileInventory(call,version){
    /** @preserve @type {Map<string,string>} */
    const files=new Map();
    let page='';
    do{
      const listed=await call(version+'/files?pageSize=1000&status=ACTIVE'+(page?'&pageToken='+encodeURIComponent(page):''));
      for(const {path,hash} of listed.files??[]){
        if(typeof path!=='string'||!path.startsWith('/')||!/^[0-9a-f]{64}$/i.test(hash)||files.has(path))throw Error('Metadatos de archivos inválidos.');
        files.set(path,hash);
      }
      page=listed.nextPageToken;
    }while(page);
    if(!files.size)throw Error('Falta el inventario de hashes de la versión.');
    return files;
 }
/**
 * @preserve
 * @param {{expected:string,version:string,token:string,files:[string,string][],allowRemovals:boolean,urgent?:boolean,territoryCode?:string,baseProofs?:[string,string][],candidateProofs?:[string,string][],verifyBase?:GLDBaseProofCheck238,rememberProofs?:(entries:GLDVerifiedProof238[])=>Promise<void>,read?:GLDPublicationRead231,observe?:GLDPublicationObserver231}} options
 */
async function verifyReleaseData({expected,version,token,files,allowRemovals,urgent=false,territoryCode,baseProofs,candidateProofs,verifyBase,rememberProofs,read=fetch,observe=()=>{}}){
 const {call}=hostingApi(token,read,observe);
 if(![expected,version].every(value=>/^sites\/anunciantes-guialocal\/versions\/[A-Za-z0-9_-]+$/.test(value)))throw Error('Versión Hosting inválida.');
 const [meta,base,next]=await Promise.all([call(version),hostingFileInventory(call,expected),hostingFileInventory(call,version)]);
 if(meta.status!=='FINALIZED')throw Error('La versión de Hosting todavía no está finalizada.');
 if(urgent&&base.get('/plataforma/territorio-cache.js')!==next.get('/plataforma/territorio-cache.js'))
  throw Error('Una urgencia no puede modificar el catálogo territorial.');
 if(urgent){
  for(const [path,hash] of base)if(!path.startsWith(packageRoot)&&next.get(path)!==hash)throw Error('Una urgencia no puede modificar software ni archivos ajenos.');
  for(const [path,hash] of next)if(!path.startsWith(packageRoot)&&base.get(path)!==hash)throw Error('Una urgencia no puede incorporar archivos ajenos.');
 }
 if(baseProofs!==undefined&&(allowRemovals||urgent))throw Error('Pruebas externas de base no admitidas en una edición de datos o urgente.');
 if(territoryCode!==undefined&&allowRemovals)throw Error('Código territorial no admitido en una edición de datos.');
 if(territoryCode!==undefined&&urgent)throw Error('Código territorial no admitido en una urgencia.');
 const provenBase=await readProofs238(baseProofs,base),provenNext=await readProofs238(candidateProofs,next);
 /** @type {GLDVerifiedProof238[]} */ const pairs=[];
 /** @param {string} path @param {string|undefined} hash @param {string} body */
 const record=async(path,hash,body)=>{if(baseFile(path)&&hash)pairs.push([path,hash,await sha256(body)]);};
 for(const [path,body] of provenBase)await record(path,base.get(path),body);
 /** @param {string} path @param {string} body */
 const matchesNext=async(path,body)=>provenNext.has(path)?provenNext.get(path)===body:next.get(path)===await sha256(await gzip(body))||(next.get(path)===base.get(path)&&await knownBase238(path,next.get(path),await sha256(body),verifyBase));
 const verified=new Map();
 for(const [path,body] of files){
  if(!isPublishedData(path)||verified.has(path)||typeof body!=='string'||!await matchesNext(path,body))
   throw Error('La huella del archivo preparado no coincide: '+path);
  if(path.startsWith(packageRoot)&&path!==manifestPath&&base.has(path)&&base.get(path)!==next.get(path))
   throw Error('Un paquete inmutable no puede cambiar conservando la misma revisión: '+path);
  verified.set(path,body);await record(path,next.get(path),body);
 }
 if(territoryCode!==undefined){
  if(!await matchesNext(territoryPath,territoryCode))
   throw Error('Los bytes del código territorial no coinciden con el inventario finalizado de Hosting.');
  const {response,raw}=await readPublicationResponse(read,new URL(territoryPath,'https://anunciantes-guialocal.web.app'),
   {cache:'no-store',signal:AbortSignal.timeout(12000)},
   (response,raw,complete)=>observe({service:'hosting',method:'GET',path:territoryPath,status:response?.status??null,responseBodyBytes:raw===undefined?null:byteLength(raw),complete}));
  const baseHash=base.get(territoryPath);
  if(!response.ok||!(provenBase.has(territoryPath)?provenBase.get(territoryPath)===raw:await sha256(await gzip(raw))===baseHash||await knownBase238(territoryPath,baseHash,await sha256(raw),verifyBase)))
   throw Error('El catálogo territorial servido no corresponde al inventario activo de Hosting.');
  if(!isDeepStrictEqual(territoryPublicationParts(raw),territoryPublicationParts(territoryCode)))
   throw Error('El cambio de código alteraría la edición territorial confirmada.');
  await record(territoryPath,baseHash,raw);await record(territoryPath,next.get(territoryPath),territoryCode);
  verified.set(territoryPath,territoryCode);
 }
 for(const path of provenNext.keys())if(!verified.has(path))throw Error('Prueba candidata sin cuerpo autorizado: '+path);
 for(const [path,hash] of next)if(isPublishedData(path)&&base.get(path)!==hash&&!verified.has(path))
  throw Error('Hosting intentó cambiar datos sin aprobación del coordinador: '+path);
 if(!allowRemovals)for(const path of base.keys())if(isPublishedData(path)&&!next.has(path))throw Error('Hosting intentó retirar un archivo confirmado: '+path);
 if(rememberProofs&&pairs.length)await rememberProofs(pairs);
 return verified;
}
/**
 * @preserve
 * @param {{expected:string,version:string,token:string,read?:GLDPublicationRead231,observe?:GLDPublicationObserver231,beforeSubmit?:()=>Promise<void>}} settings
 */
async function releaseHostingVersion(settings){
  const {expected,version,token,read=fetch,observe=(_step)=>{},beforeSubmit=async()=>{}}=settings;
  const {call,latest,metrics}=hostingApi(token,read,observe);
  if(![expected,version].every(v=>typeof v==='string'&&/^sites\/anunciantes-guialocal\/versions\/[A-Za-z0-9_-]+$/.test(v)))throw Error('Versión Hosting inválida.');
  const active=await latest();
  if(active===version)return {previous:expected,version,metrics};
  if(active!==expected)throw Object.assign(Error('Cambió Hosting antes de activar.'),{code:'HOSTING_STALE_BASE'});
  await beforeSubmit();
  try{await call(site+'/channels/live/releases?versionName='+encodeURIComponent(version),{method:'POST',body:{}});}catch(error){if(error&&typeof error==='object'&&'status' in error&&typeof error.status==='number'&&Number.isInteger(error.status)&&error.status>=400&&error.status<500)Object.assign(error,{releaseRejected:true});throw error;}
  if(await latest()!==version)throw Error('Firebase no confirmó la versión activa esperada.');
  return {previous:expected,version,metrics};
}
/**
 * @preserve
 * @typedef {{version?:string,status?:number,hash?:string|null,rawHash?:string|null,territoryHash?:string|null,territoryRawHash?:string|null,contentHash?:string|null,cutoff?:number}} GLDHostingBaseIndex231
 * @typedef {{base:string,version:string,phase:'draft'|'finalized'}} GLDDeployCheckpoint231
 * @param {{stage:string,mode?:string,token:string,target?:string,expected?:string,baseIndex?:GLDHostingBaseIndex231,overlayPaths?:string[],read?:GLDPublicationRead231,observe?:GLDPublicationObserver231,release?:(request:{expected:string,version:string,territoryCode?:string,baseProofs?:[string,string][],candidateProofs?:[string,string][],files?:[string,string][]})=>Promise<unknown>,verifyBase?:GLDBaseProofCheck238,checkpoint?:(state:GLDDeployCheckpoint231)=>Promise<unknown>,resume?:GLDDeployCheckpoint231}} settings
 */
async function deployHosting(settings){
  const {stage,mode,token,read=fetch,target,expected,baseIndex,overlayPaths,observe=(_step)=>{},release,verifyBase,checkpoint=async(_state)=>{},resume}=settings;
  if(typeof mode!=='string'||!['code','seo','urgent','watermark','inspect','rollback','rollback-check','overlay','data'].includes(mode)||!token)throw Error('Falta modo o autorización de Hosting.');
  const rollback=mode==='rollback'||mode==='rollback-check';
  const overlay=mode==='overlay';
  const seo=mode==='seo',data=mode==='data';
  const {call,latest,metrics}=hostingApi(token,read,observe);
  const active=await latest();
  if(resume?.version===active&&resume?.base&&resume.base!==active){if(release)await release({expected:resume.base,version:active});return {previous:resume.base,version:active,metrics};}
  if(resume&&resume.base!==active)throw Object.assign(Error('Cambió Hosting durante la recuperación.'),{code:'HOSTING_STALE_BASE'});
  if(!active?.startsWith(site+'/versions/'))throw Error('No se identificó la versión activa de Hosting.');
  /** @preserve @param {string} version */
  const listFiles=version=>hostingFileInventory(call,version);
  if(overlay&&expected!==active)throw Error('Cambió la versión activa esperada.');
  if(rollback&&(!expected||expected!==active||!target?.startsWith(site+'/versions/')||target===active||
    !/^[A-Za-z0-9_-]+$/.test(target.slice((site+'/versions/').length))))throw Error('Indicá las dos versiones y verificá cuál está activa.');
  // La versión autenticada de Firebase identifica la edición; los archivos leídos al preparar deben tener su huella en ese inventario.
  const staleIndex=()=>Object.assign(Error('Cambió el índice de Hosting. Prepará las diferencias sobre la edición vigente.'),{code:'HOSTING_STALE_BASE'});
  const staleTerritory=()=>Object.assign(Error('Cambió el catálogo territorial durante la preparación de la edición.'),{code:'HOSTING_STALE_BASE'});
  if(baseIndex?.version&&baseIndex.version!==active)throw staleIndex();
  const previous=await listFiles(active);
  if(baseIndex){
    const indexHash=HOSTING_FILE_HASH229.test(String(baseIndex.hash))?baseIndex.hash:null,territoryHash=HOSTING_FILE_HASH229.test(String(baseIndex.territoryHash))?baseIndex.territoryHash:null;
    if(baseIndex.status===404?previous.has(manifestPath):(!indexHash||(previous.get(manifestPath)!==indexHash&&!await knownBase238(manifestPath,previous.get(manifestPath),baseIndex.rawHash,verifyBase))))
      throw staleIndex();
    if((seo||data)&&(!territoryHash||(previous.get(territoryPath)!==territoryHash&&!await knownBase238(territoryPath,previous.get(territoryPath),baseIndex.territoryRawHash,verifyBase))))
      throw staleTerritory();
  }else if(seo||data)throw Error('Falta el plan de la edición vigente.');
  if(mode==='inspect')return {version:active,files:previous.size,packages:[...previous.keys()].filter(path=>path.startsWith(packageRoot)).length,metrics};
  /**
   * @preserve
   * @param {string} version
   */
  const activate=async version=>{
    if(release){
     const software=mode==='overlay'||mode==='code';
     /** @type {[string,string][]} */ const baseProofs=[];
     /** @type {[string,string][]} */ const candidateProofs=[];
     const territoryCode=software&&staged.includes(territoryPath)&&result.get(territoryPath)!==previous.get(territoryPath)?await readFile(join(stage,territoryPath),'utf8'):undefined;
     if(software||mode==='data'||mode==='watermark'||mode==='urgent'){
      for(const path of [manifestPath,territoryPath]){
       if(software&&previous.has(path)){
        const {response,raw}=await readPublicationResponse(read,new URL(path,'https://anunciantes-guialocal.web.app'),{cache:'no-store',signal:AbortSignal.timeout(12000)},(response,body,complete)=>observe({service:'hosting',method:'GET',path,status:response?.status??null,responseBodyBytes:body===undefined?null:byteLength(body),complete,proof:true}));
        if(!response.ok)throw Error('No se pudo comprobar el archivo activo: '+path);
        const packed=await gzip(raw),hash=previous.get(path);
        if(await sha256(packed)===hash)baseProofs.push([path,encodeHostingProof238(packed)]);
        else if(!await knownBase238(path,hash,await sha256(raw),verifyBase))throw Error('No se pudo vincular el archivo activo con su inventario: '+path);
       }
       const hash=result.get(path);
       if(hash&&hash!==previous.get(path)&&changed.has(hash))candidateProofs.push([path,encodeHostingProof238(changed.get(hash))]);
      }
     }
     const urgentFiles=mode==='urgent'?await Promise.all(staged.map(async path=>/** @type {[string,string]} */ (['/stage'+path,await readFile(join(stage,path),'utf8')]))):undefined;
     await release({expected:active,version,...(territoryCode===undefined?{}:{territoryCode}),...(baseProofs.length?{baseProofs}:{}),...(candidateProofs.length?{candidateProofs}:{}),...(urgentFiles?{files:urgentFiles}:{})});
     return {previous:active,version,metrics};
    }
    if(await latest()!==active)throw Error('Cambió Hosting durante la preparación; la edición nueva no se activó.');
    await call(site+'/channels/live/releases?versionName='+encodeURIComponent(version),{method:'POST',body:{}});
    if(await latest()!==version)throw Error('Firebase no confirmó la versión activa esperada.');
    return {previous:active,version,metrics};
  };
  if(rollback&&target){
    const old=await listFiles(target);
    /**
     * @preserve
     * @param {Map<string,string>} fileInventory
     */
    const packageEntries=fileInventory=>new Map([...fileInventory].filter(([path])=>isPublishedData(path)));
    const livePackages=packageEntries(previous),oldPackages=packageEntries(old);
    if(livePackages.size!==oldPackages.size||[...livePackages].some(([path,hash])=>oldPackages.get(path)!==hash)){
      throw Error('La reversión restauraría un índice o paquete distinto. Revertí código conservando la edición pública vigente.');
    }
    if(mode==='rollback-check')return {version:active,target,compatible:true,metrics};
    return activate(target);
  }
  const staged=await stagePaths(stage);
  const changed=new Map(), result=new Map();
  const watermark=mode==='watermark',urgent=mode==='urgent'||watermark;
  const files=staged;
  if(mode==='code'&&files.some(isSeo))throw Error('La publicación de plataforma no incluye archivos SEO.');
  if(seo&&(!baseIndex?.hash||!files.includes('/sitemap.xml')||!files.includes('/robots.txt')||files.some(path=>!isSeo(path))))
    throw Error('El bloque SEO no corresponde al índice publicado o incluye archivos ajenos.');
  if(seo)for(const [path,hash] of previous)if(!isSeo(path))result.set(path,hash);
  if(mode==='code')for(const [path,hash] of previous)
    if(isSeo(path)||path.startsWith('/__/firebase/')||path.startsWith('/plataforma/assets/app/'))result.set(path,hash);
  if(watermark&&(!baseIndex?.hash||files.length!==1||files[0]!==manifestPath))throw Error('La confirmación sin cambios sólo admite el índice vinculado a la edición activa.');
  if(overlay){
    const allowed=new Set(overlayPaths);
    if(!files.length||allowed.size!==files.length||files.some(path=>!allowed.has(path)||path.startsWith(packageRoot)||path.endsWith('-territorio-cache.js'))){
      throw Error('El bloque incluye archivos fuera del alcance autorizado.');
    }
    const territoryPath='/plataforma/territorio-cache.js';
    if(files.includes(territoryPath)){
      const response=await read(new URL(territoryPath,'https://anunciantes-guialocal.web.app'),{
        method:'GET',redirect:'error',signal:AbortSignal.timeout(30000),
        headers:{'Cache-Control':'no-cache','Accept-Encoding':'identity'}
      });
      if(!response.ok)throw Error('No se pudo comprobar el catálogo territorial instalado.');
      const installed=await response.text();
      if(await sha256(await gzip(installed))!==previous.get(territoryPath)&&!await knownBase238(territoryPath,previous.get(territoryPath),await sha256(installed),verifyBase))
        throw Error('Cambió el catálogo territorial durante la preparación de la edición.');
      const candidate=await readFile(join(stage,territoryPath),'utf8');
      if(!isDeepStrictEqual(territoryPublicationParts(installed),territoryPublicationParts(candidate)))
        throw Error('La publicación de código alteraría los datos territoriales o los paquetes.');
    }
    for(const [path,hash] of previous)result.set(path,hash);
  }
  if(urgent&&files.some(path=>!path.startsWith(packageRoot)))throw Error('La publicación urgente incluye archivos ajenos a los paquetes.');
  if (urgent) for(const [path,hash] of previous) if(watermark||!path.startsWith(packageRoot))result.set(path,hash);
  if(data){
    if(!baseIndex?.hash||!baseIndex?.territoryHash||!files.includes(manifestPath)||!files.includes('/plataforma/territorio-cache.js')||files.some(path=>!isPublishedData(path)))throw Error('El corte sólo admite el catálogo y los paquetes preparados sobre la edición activa.');
    for(const [path,hash] of previous)if(!isPublishedData(path))result.set(path,hash);
  }
  if(!overlay&&!seo&&!files.includes(manifestPath)){
    if(urgent)throw Error('Falta la edición urgente preparada.');
    if(previous.has(manifestPath))throw Error('El despliegue perdería el índice de paquetes vigente.');
  }else if(!overlay&&!seo){
    /** @preserve @type {GLDCutIndex231} */
    const book=JSON.parse(await readFile(join(stage,manifestPath),'utf8'));
    if(watermark){
      const contentHash=await sha256(JSON.stringify({manifest:book.manifest,schema:book.schema}));
      if(!baseIndex||contentHash!==baseIndex.contentHash||typeof baseIndex.cutoff!=='number'||!Number.isSafeInteger(baseIndex.cutoff)||!Number.isSafeInteger(book.cutoff)||book.cutoff<=baseIndex.cutoff)
        throw Error('El índice de vigencia cambió el contenido o no avanzó el corte.');
    }
    const expected=new Set([manifestPath]);
    for(const {key,revision,deltas} of Object.values(book.manifest)){
      for(const path of [packageRoot+key+'/completo-'+revision+'.json',...deltas.map(from=>packageRoot+key+'/cambios-'+from+'-'+revision+'.json')]){
        expected.add(path);
        const hash=previous.get(path);
        if(hash)result.set(path,hash);
        else if(!files.includes(path))throw Error('Falta el archivo y su hash publicado: '+path);
      }
    }
    if(files.some(path=>path.startsWith(packageRoot)&&!expected.has(path)))throw Error('Archivo de paquete fuera del índice.');
  }
  for(const path of files){
    const raw=await readFile(join(stage,path));
    const bytes=await gzip(raw);
    const hash=await sha256(bytes),old=previous.get(path);
    if(old&&hash!==old&&baseFile(path)&&await knownBase238(path,old,await sha256(raw),verifyBase)){result.set(path,old);continue;}
    result.set(path,hash);
    changed.set(hash,bytes);
  }
  const filesUnchanged=result.size===previous.size&&[...result].every(([path,hash])=>previous.get(path)===hash);
  if((urgent||seo||data)&&filesUnchanged){
    return {previous:active,version:active,metrics};
  }
  const config=urgent||overlay||seo||data?(await call(active)).config:servingConfig(JSON.parse(await readFile('firebase.json','utf8')).hosting);
  if(!config)throw Error('Falta la configuración de la edición activa.');
  if(mode==='code'&&filesUnchanged&&isDeepStrictEqual(config,(await call(active)).config))
    return {previous:active,version:active,metrics};
  const name=resume?.version??(await call(site+'/versions',{method:'POST',body:{config}})).name;
  if(!name?.startsWith(site+'/versions/'))throw Error('Firebase devolvió una versión inválida.');
  if(!resume)await checkpoint({base:active,version:name,phase:'draft'});
  if(resume){const existing=await call(name);if(existing.status==='FINALIZED'){await checkpoint({base:active,version:name,phase:'finalized'});return activate(name);}if(existing.status!=='CREATED')throw Error('Estado de versión Hosting no recuperable.');}
  const entries=[...result];
  for(let i=0;i<entries.length;i+=1000){
    const {uploadRequiredHashes=[],uploadUrl}=await call(name+':populateFiles',{
      method:'POST',body:{files:Object.fromEntries(entries.slice(i,i+1000))},
    });
    for(const hash of uploadRequiredHashes){
      if(!changed.has(hash))throw Error('Hosting no conserva un hash publicado: '+hash);
      await call(uploadUrl+'/'+hash,{method:'POST',bytes:changed.get(hash)});
    }
  }
  await call(name+'?updateMask=status',{method:'PATCH',body:{status:'FINALIZED'}});
  await checkpoint({base:active,version:name,phase:'finalized'});
  return activate(name);}
/**
 * @preserve
 * @param {{token:string,read?:GLDPublicationRead231,observe?:GLDPublicationObserver231}} options
 */
async function inspectHostingVersion({token,read=fetch,observe=(_step)=>{}}){const {latest}=hostingApi(token,read,observe);const active=await latest();if(typeof active!=='string'||!active.startsWith(site+'/versions/'))throw Error('No se pudo comprobar la versión activa');return active;}
return {deployHosting,servingConfig,releaseHostingVersion,inspectHostingVersion,verifyReleaseData};
}
