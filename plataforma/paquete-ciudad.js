/* Copia de la publicación pública de una ciudad. */
(function (root) {
  'use strict';

  // Compatibilidad de lectura con libros anteriores al contrato extensible.
  const lists = {
    guide: ['results', 'anunciante_id'], events: ['events', 'evento_id'],
    promos: ['promos', 'promo_id'], activities: ['actividades', 'actividad_id'],
    ads: ['publicidades', 'publicidad_id'], pharmacy: ['ciclos', 'ciclo_id'],
  };
  const safeKey = value => typeof value === 'string' && /^[a-zA-Z][a-zA-Z0-9_]{0,63}$/.test(value) &&
    !['__proto__','prototype','constructor'].includes(value);
  const legacySchema = () => Object.fromEntries(Object.entries(lists).map(([name,[field,id]]) =>
    [name,{field,id,metadata:name==='pharmacy'?['version','updated_at','ciudad_id']:[],
      ...(name==='ads'?{family:'ads',context:'GUIA'}:{})}]));
  function schemaOf(book) {
    if(book?.schema === undefined)return legacySchema();
    const schema=book.schema;
    if(!schema || typeof schema!=='object' || Array.isArray(schema) || !Object.keys(schema).length || Object.keys(schema).length>256)throw Error('Contrato público inválido');
    for(const [name,spec] of Object.entries(schema)){
      if(!safeKey(name)||!safeKey(spec?.field)||!safeKey(spec?.id)||!Array.isArray(spec.metadata)||
        spec.metadata.some(key=>!safeKey(key)||['success',spec.field].includes(key))||
        new Set(spec.metadata).size!==spec.metadata.length||
        spec.window!==undefined&&(!spec.window||typeof spec.window!=='object'||Array.isArray(spec.window)||!Object.keys(spec.window).length||Object.entries(spec.window).some(([key,value])=>!['from','until'].includes(key)||!safeKey(value)))||
        Object.keys(spec).some(key=>!['field','id','metadata','family','context','window'].includes(key))||
        spec.family!==undefined&&!safeKey(spec.family)||spec.context!==undefined&&
        (typeof spec.context!=='string'||!spec.context.trim()||spec.context.length>100))throw Error('Contrato público inválido');
    }
    return schema;
  }
  const idOf = (row, idField) => String(row?.[idField] ?? row?.id ?? '');
  const validRevision = value => Number.isSafeInteger(value) && value > 0;
  function validBook(book,city){
    try{
      const schema=schemaOf(book);
      return book?.city===city&&validRevision(book.revision)&&!!book.modules&&
        Object.keys(book.modules).every(name=>Object.hasOwn(schema,name))&&
        Object.entries(schema).every(([name,{field,metadata}])=>book.modules[name]?.success===true&&
          Array.isArray(book.modules[name][field])&&(!book.schema||Object.keys(book.modules[name]).every(key=>['success',field,...metadata].includes(key))));
    }catch{return false;}
  }

  function visibleAt(row,window,now=Date.now()){
    if(!window)return true;
    const parse=(value,end)=>{
      if(value===null||value===undefined||value==='')return null;
      if(typeof value==='number')return Number.isFinite(value)?value:NaN;
      return Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(value)?value+(end?'T23:59:59.999-03:00':'T00:00:00-03:00'):value);
    };
    const from=parse(window.from?row[window.from]:null,false),until=parse(window.until?row[window.until]:null,true);
    return (from===null||Number.isFinite(from)&&now>=from)&&(until===null||Number.isFinite(until)&&now<=until);
  }

  function applyDelta(book, delta) {
    if (delta?.city !== book.city || delta.from !== book.revision ||
        !validRevision(delta.revision) || delta.revision <= book.revision ||
        !delta.changes || typeof delta.changes !== 'object' || Array.isArray(delta.changes)) {
      throw Error('Actualización de ciudad inválida');
    }
    const schema = schemaOf(delta.schema ? {schema:delta.schema} : book);
    const previousSchema=schemaOf(book);
    for(const [name,spec] of Object.entries(previousSchema)){
      if(!schema[name]||schema[name].field!==spec.field||schema[name].id!==spec.id)throw Error('Cambio incompatible de contrato público');
    }
    const modules = { ...book.modules };
    for(const [name,{field}] of Object.entries(schema))if(!modules[name])modules[name]={success:true,[field]:[]};
    for (const [name, change] of Object.entries(delta.changes)) {
      if (!Object.hasOwn(schema, name) || !Array.isArray(change?.upsert) ||
          !Array.isArray(change.remove)) throw Error('Cambios de ciudad inválidos');
      const {field,id:idField,metadata}=schema[name];
      if(Object.keys(change.metadata??{}).some(key=>key!=='success'&&!metadata.includes(key)))throw Error('Metadatos ajenos a la Guía pública');
      if(change.metadata?.success!==undefined&&change.metadata.success!==true)throw Error('Módulo público inválido');
      const rows = new Map(modules[name][field].map(row => [idOf(row, idField), row]));
      if (rows.has('') || rows.size !== modules[name][field].length) throw Error('Identificador inválido');
      for (const id of change.remove) rows.delete(String(id));
      for (const row of change.upsert) {
        const id = idOf(row, idField);
        if (!id) throw Error('Identificador inválido');
        rows.set(id, row);
      }
      const attributes={...modules[name],...change.metadata};
      modules[name] = {success:true,...Object.fromEntries(metadata.filter(key=>attributes[key]!==undefined).map(key=>[key,attributes[key]])),[field]:[...rows.values()]};
    }
    const updated = { city: book.city, revision: delta.revision, modules, ...((book.schema||delta.schema)?{schema}:{}) };
    if (!validBook(updated, book.city)) throw Error('Paquete de ciudad inválido');
    return updated;
  }

  function withoutStalePublications(book) {
    if(!book?.modules)return null;
    const schema=schemaOf(book);
    const independent=[];
    for(const [name,payload] of Object.entries(book.modules)){
      const spec=schema[name],family=spec.family||name;
      if(!['guide','events','promos','activities','ads'].includes(family)){
        independent.push([name,payload]);
      }else if(['events','promos','activities'].includes(family)&&payload?.success===true&&
        Array.isArray(payload[spec.field])&&payload[spec.field].length===0&&spec.metadata.length===0){
        // An empty previous list has no rows for a visibility check to retain.
        independent.push([name,{success:true,[spec.field]:[]}]);
      }
    }
    return {...book,stale:true,modules:Object.fromEntries(independent)};
  }

  function client({ manifest, storage, fetchJson }) {
    const pending = new Map();
    const stillCurrent = (city, info) => {
      const current = manifest(city);
      return current?.revision === info.revision && current?.key === info.key;
    };
    async function load(city, info) {
      let previous;
      try { previous = await storage.get(city); } catch (_) {}
      if (!validBook(previous, city)) previous = null;
      if (!stillCurrent(city, info)) return api.get(city);
      if (previous?.revision===info.revision) return previous;
      if (previous && previous.revision>info.revision) return withoutStalePublications(previous);

      try {
        const isDelta = previous && info.deltas?.includes(previous.revision);
        const file = isDelta
          ? 'cambios-' + previous.revision + '-' + info.revision
          : 'completo-' + info.revision;
        const prefix = '/plataforma/paquetes-ciudad/' + info.key + '/';
        let book;
        try {
          const payload = await fetchJson(prefix + file + '.json');
          book = isDelta ? applyDelta(previous, payload) : payload;
          if (!validBook(book, city) || book.revision !== info.revision) throw Error('Versión inválida');
        } catch (error) {
          if (!stillCurrent(city, info)) return api.get(city);
          if (!isDelta || error!==null&&(typeof error==='object'||typeof error==='function')&&'transportUnavailable' in error&&error.transportUnavailable) throw error;
          // Recuperar desde la misma publicación estática, sin volver al Worker.
          book = await fetchJson(prefix + 'completo-' + info.revision + '.json');
          if (!validBook(book, city) || book.revision !== info.revision) throw Error('Versión inválida');
        }
        // Una respuesta antigua no debe volver a mostrarse si el índice público
        // cambió mientras se descargaba. Reutilizar la solicitud más reciente.
        if (!stillCurrent(city, info)) return api.get(city);
        try { await storage.put(book); } catch (_) {}
        return stillCurrent(city, info) ? book : api.get(city);
      } catch (_) {
        return stillCurrent(city, info) ? withoutStalePublications(previous) : api.get(city);
      }
    }

    const api = { get(cityId) {
      const city = String(cityId ?? '').trim();
      const info = manifest(city);
      if (!validRevision(info?.revision) || !/^[\w-]+$/.test(info.key)) return Promise.resolve(null);
      let entry = pending.get(city);
      if (!entry || entry.revision !== info.revision || entry.key !== info.key) {
        const request = load(city, info);
        entry = { revision: info.revision, key: info.key, request };
        pending.set(city, entry);
        const current = entry;
        request.then(book => {
          if ((!book || book.stale || book.revision < info.revision) && pending.get(city) === current) pending.delete(city);
        });
      }
      return entry.request;
    },async module(cityId,family,context){
      return moduleFrom(await api.get(cityId),family,context);
    }};
    return api;
  }

  function moduleFrom(book,family,context) {
    if(!book)return null;
    const schema=schemaOf(book);
    const name=Object.keys(schema).find(name=>context===undefined?name===family:
      (schema[name].family||name)===family&&schema[name].context===context);
    if(name===undefined)return null;
    const spec=schema[name],payload=book.modules[name];
    if(!payload)return null;
    return spec.window?{...payload,[spec.field]:payload[spec.field].filter(row=>visibleAt(row,spec.window))}:payload;
  }

  function replaceWithVerifiedRows(book,family,current,context) {
    if(!book?.needsVerification)return current;
    // Una comprobación de autoridad permite retirar filas; el corte sigue
    // siendo el único que puede incorporar contenido nuevo a la edición.
    const previous=moduleFrom(book.needsVerification,family,context);
    const entry=Object.entries(lists).find(([name])=>name===family);
    if(!entry)throw Error('Familia pública inválida');
    const [field,id]=entry[1];
    if(current?.success!==true||!Array.isArray(current[field]))throw Error('Publicaciones vigentes no disponibles');
    const rows=previous?.[field]||[];
    if(!rows.length)return {...current,[field]:[]};
    const restricted=value=>Boolean(value&&typeof value==='object'&&
      (value.bloqueado18===true||Object.values(value).some(restricted)));
    const candidateIds=new Set(rows.map(row=>idOf(row,id)).filter(Boolean));
    const visible=new Set();
    const hidden=new Set();
    for(const row of current[field]){
      const key=idOf(row,id);
      if(!candidateIds.has(key))continue;
      if(restricted(row))hidden.add(key);
      else visible.add(key);
    }
    return {...current,[field]:rows.filter(row=>{const key=idOf(row,id);return visible.has(key)&&!hidden.has(key);})};
  }

  function localBooks() {
    let opened;
    function database() {
      if (!opened) opened = new Promise((resolve, reject) => {
        const request = root.indexedDB.open('gld-paquetes-ciudad', 1);
        request.onupgradeneeded = () => request.result.createObjectStore('ciudades', { keyPath: 'city' });
        request.onsuccess = () => resolve(request.result);
        request.onerror = request.onblocked = () => reject(request.error);
      });
      return opened;
    }
    return {
      async get(city) {
        const db = await database();
        return new Promise((resolve, reject) => {
          const request = db.transaction('ciudades').objectStore('ciudades').get(city);
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
      },
      async put(book) {
        const db = await database();
        return new Promise((resolve, reject) => {
          const transaction = db.transaction('ciudades', 'readwrite');
          const store = transaction.objectStore('ciudades');
          const read = store.get(book.city);
          read.onsuccess = () => {
            if ((read.result?.revision ?? 0) < book.revision) store.put(book);
          };
          transaction.oncomplete = resolve;
          transaction.onabort = () => reject(transaction.error);
        });
      },
    };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { applyDelta, client, idOf, lists, validBook, schemaOf, legacySchema, visibleAt, replaceWithVerifiedRows };
    return;
  }
  try {
    const parent=Reflect.get(root,'parent');
    const inherited=parent&&Reflect.get(parent,'GLD_PAQUETE_CIUDAD');
    if (parent && !Object.is(parent,root) && inherited) {
      Object.assign(root,{GLD_PAQUETE_CIUDAD:inherited});
      return;
    }
  } catch (_) {}
  const verificationKey='gld-publicaciones-revalidar-desde';
  let verifySince=0;
  function session(){
    const store='sessionStorage' in root?root.sessionStorage:undefined;
    if(!store||typeof store!=='object')throw Error('Almacenamiento de sesión no disponible');
    return store;
  }
  try {
    const store=session();
    if(!('getItem' in store)||typeof store.getItem!=='function')throw Error('Lectura de sesión no disponible');
    verifySince=Number(store.getItem(verificationKey))||0;
  } catch (_) {}
  // Acceso indirecto: el editor de Cloudflare compila este archivo con tipos de Worker, sin DOM.
  const offline=()=>Reflect.get(root,'navigator')?.onLine===false;
  /**
   * @preserve
   * @param {string} type
   * @param {(event:Event)=>void} fn
   */
  const listen=(type,fn)=>Reflect.apply(Reflect.get(root,'addEventListener'),root,[type,fn]);
  function recheck(){
    if(offline())return;
    const store=session();
    if(!('setItem' in store)||typeof store.setItem!=='function')throw Error('Escritura de sesión no disponible');
    store.setItem(verificationKey,String(Date.now()));
    const location=root.location;
    if(!location||!('reload' in location)||typeof location.reload!=='function')throw Error('Recarga de página no disponible');
    location.reload();
  }
  listen('online',recheck);
  listen('pageshow',event=>{if(Reflect.get(event,'persisted'))recheck();});
  const storage=localBooks();
  const embedded=city=>{
    const catalog='GLD_CATALOGO_TERRITORIAL' in root?root.GLD_CATALOGO_TERRITORIAL:undefined;
    if(!catalog||typeof catalog!=='object'||!('paqueteCiudad' in catalog)||catalog.paqueteCiudad==null)return undefined;
    if(typeof catalog.paqueteCiudad!=='function')throw Error('Catálogo territorial inválido');
    return catalog.paqueteCiudad(city);
  };
  async function fetchJson(path, options={}){
    if(offline())throw Object.assign(Error('Sin conexión'),{transportUnavailable:true});
    let response;
    try{response=await root.fetch(path,{...options,signal:AbortSignal.timeout(6500)});}
    catch(cause){throw Object.assign(Error('No se pudo conectar con Hosting',{cause}),{transportUnavailable:true});}
    if(!response.ok)throw Error('HTTP '+response.status);
    return response.json();
  }
  let published, observed;
  function newerEdition(city) {
    if (!observed || !Object.hasOwn(observed.manifest,city)) return null;
    const current=observed.manifest[city],previous=embedded(city);
    return validRevision(current?.revision)&&current.revision>(previous?.revision??0)?current:null;
  }
  const checks=new Map();
  const books=client({
    manifest:city=>published
      ? (Object.hasOwn(published.manifest,city)?published.manifest[city]:null)
      : newerEdition(city)??embedded(city),
    storage,
    fetchJson,
  });
  const retryDelay=15000;
  let verification, verified=false, retryAfter=0;
  function verify(){
    if(verified||verification)return verification;
    if(offline()||Date.now()<retryAfter)return;
    verification=fetchJson('/plataforma/paquetes-ciudad/publicacion.json',{cache:verifySince?'no-store':'no-cache'}).then(data=>{
      if(!Number.isSafeInteger(data?.cutoff)||!data.manifest||typeof data.manifest!=='object'||Array.isArray(data.manifest)){
        throw Error('Índice de publicaciones inválido');
      }
      observed=data;
      if(data.cutoff>=verifySince)published=data;
      verified=true;
      checks.clear();
    }).catch(()=>{retryAfter=Date.now()+retryDelay;}).finally(()=>{verification=null;});
    return verification;
  }
  async function getVerified(city,entry){
    await verify();
    const advanced=newerEdition(city);
    let previous;
    if(published||advanced){
      const book=await books.get(city);
      if((!book||book.stale)&&(advanced||Object.hasOwn(published?.manifest??{},city))){
        entry.retryAfter=Date.now()+retryDelay;
      }
      if(book&&!book.stale){
        if(published)return book;
        // A newer revision within the same cutoff carries edits and additions,
        // but the live authority check still governs visibility on reconnect.
        previous=book;
      }
    }
    if(!previous){
      try { previous=await storage.get(city); } catch (_) {}
    }
    if(!previous&&!published&&!advanced){
      if(!embedded(city))return null;
      previous=await books.get(city);
    }
    if(!validBook(previous,city))previous=null;
    const independent=withoutStalePublications(previous)??{city,stale:true,modules:{}};
    return {...independent,needsVerification:published&&!Object.hasOwn(published.manifest,city)?{}:previous??{}};
  }
  Object.assign(root,{GLD_PAQUETE_CIUDAD:{
    async get(cityId){
      await verify();
      if(!verifySince)return books.get(cityId);
      const city=String(cityId??'').trim();
      let entry=checks.get(city);
      if(!entry||(entry.retryAfter&&Date.now()>=entry.retryAfter&&!offline())){
        entry={retryAfter:0};
        entry.request=getVerified(city,entry);
        checks.set(city,entry);
      }
      return entry.request;
    },
    async module(cityId,family,context){
      return moduleFrom(await this.get(cityId),family,context);
    },
    replaceWithVerifiedRows,
  }});
})(globalThis);
