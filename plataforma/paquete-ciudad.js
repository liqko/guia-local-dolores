/* Copia de la publicación pública de una ciudad. */
(function (root) {
  'use strict';

  /**
   * @preserve
   * @typedef {Record<string,unknown>} GLDCityRow231
   * @typedef {{from?:string,until?:string}} GLDCityWindow231
   * @typedef {{field:string,id:string,metadata:string[],family?:string,context?:string,window?:GLDCityWindow231}} GLDCityModuleSpec231
   * @typedef {Record<string,GLDCityModuleSpec231>} GLDCitySchema231
   * @typedef {GLDCityRow231 & {success?:boolean}} GLDCityModule231
   * @typedef {{city:string,revision:number,modules:Record<string,GLDCityModule231>,schema?:GLDCitySchema231,stale?:boolean}} GLDCityBook231
   * @typedef {{upsert:GLDCityRow231[],remove:(string|number)[],metadata?:GLDCityModule231}} GLDCityChange231
   * @typedef {{city:string,from:number,revision:number,changes:Record<string,GLDCityChange231>,schema?:GLDCitySchema231}} GLDCityDelta231
   * @typedef {{key:string,revision:number,deltas?:number[]}} GLDCityManifestEntry231
   * @typedef {{manifest:(city:string)=>GLDCityManifestEntry231|null|undefined,storage:{get:(city:string)=>unknown,put:(book:GLDCityBook231)=>unknown},fetchJson:(path:string)=>Promise<unknown>}} GLDCityClientOptions231
   */

  // Compatibilidad de lectura con libros anteriores al contrato extensible.
  const lists = {
    guide: ['results', 'anunciante_id'], events: ['events', 'evento_id'],
    promos: ['promos', 'promo_id'], activities: ['actividades', 'actividad_id'],
    ads: ['publicidades', 'publicidad_id'], pharmacy: ['ciclos', 'ciclo_id'],
  };
  /**
   * @preserve
   * @param {unknown} value
   * @returns {value is string}
   */
  const safeKey = value => typeof value === 'string' && /^[a-zA-Z][a-zA-Z0-9_]{0,63}$/.test(value) &&
    !['__proto__','prototype','constructor'].includes(value);
  /**
   * @preserve
   * @returns {GLDCitySchema231}
   */
  const legacySchema = () => Object.fromEntries(Object.entries(lists).map(([name,[field,id]]) =>
    [name,{field,id,metadata:name==='pharmacy'?['version','updated_at','ciudad_id']:[],
      ...(name==='ads'?{family:'ads',context:'GUIA'}:{})}]));
  /**
   * @preserve
   * @param {{schema?:GLDCitySchema231}|null|undefined} book
   * @returns {GLDCitySchema231}
   */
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
  /**
   * @preserve
   * @param {GLDCityRow231|null|undefined} row
   * @param {string} idField
   */
  const idOf = (row, idField) => String(row?.[idField] ?? row?.id ?? '');
  /**
   * @preserve
   * @param {unknown} value
   * @returns {value is number}
   */
  const validRevision = value => typeof value==='number' && Number.isSafeInteger(value) && value > 0;
  /**
   * @preserve
   * @typedef {{cutoff:number,manifest:Record<string,GLDCityManifestEntry231>}} GLDCityPublishedIndex231
   * @param {unknown} value
   * @returns {value is GLDCityPublishedIndex231}
   */
  function validPublicationIndex(value) {
    if (!value || typeof value !== 'object') return false;
    /** @preserve @type {Partial<GLDCityPublishedIndex231>} */
    const index = value;
    return typeof index.cutoff === 'number' && Number.isSafeInteger(index.cutoff) && index.cutoff >= 0 &&
      Boolean(index.manifest && typeof index.manifest === 'object' && !Array.isArray(index.manifest) &&
        Object.entries(index.manifest).every(([city, entry]) =>
          city.trim() === city && city.length > 0 && typeof entry?.key === 'string' &&
          /^[\w-]+$/.test(entry.key) && validRevision(entry.revision) &&
          Array.isArray(entry.deltas) && entry.deltas.every(from => validRevision(from) && from < entry.revision) &&
          new Set(entry.deltas).size === entry.deltas.length));
  }

  /**
   * @preserve
   * @param {unknown} input
   * @param {string} city
   * @returns {input is GLDCityBook231}
   */
  function validBook(input,city){
    if(!input||typeof input!=='object'||Array.isArray(input))return false;
    try{
      /** @preserve @type {Partial<GLDCityBook231>} */
      const book=input;
      const schema=schemaOf(book),modules=book.modules;
      if(!modules)return false;
      return book.city===city&&validRevision(book.revision)&&
        Object.keys(modules).every(name=>Object.hasOwn(schema,name))&&
        Object.entries(schema).every(([name,{field,metadata}])=>modules[name]?.success===true&&
          Array.isArray(modules[name][field])&&(!book.schema||Object.keys(modules[name]).every(key=>['success',field,...metadata].includes(key))));
    }catch{return false;}
  }

  /**
   * @preserve
   * @param {GLDCityRow231} row
   * @param {GLDCityWindow231|null|undefined} window
   */
  function visibleAt(row,window,now=Date.now()){
    if(!window)return true;
    /**
     * @preserve
     * @param {unknown} value
     * @param {boolean} end
     */
    const parse=(value,end)=>{
      if(value===null||value===undefined||value==='')return null;
      if(typeof value==='number')return Number.isFinite(value)?value:NaN;
      const date=String(value);
      return Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(date)?date+(end?'T23:59:59.999-03:00':'T00:00:00-03:00'):date);
    };
    const from=parse(window.from?row[window.from]:null,false),until=parse(window.until?row[window.until]:null,true);
    return (from===null||Number.isFinite(from)&&now>=from)&&(until===null||Number.isFinite(until)&&now<=until);
  }

  /**
   * @preserve
   * @param {GLDCityBook231} book
   * @param {unknown} input
   */
  function applyDelta(book, input) {
    if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Actualización de ciudad inválida');
    /** @preserve @type {Partial<GLDCityDelta231>} */
    const delta=input;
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
      const previous=modules[name][field];
      if(!Array.isArray(previous))throw Error('Módulo público inválido');
      /** @preserve @type {GLDCityRow231[]} */
      const entries=previous;
      const rows = new Map(entries.map(row => [idOf(row, idField), row]));
      if (rows.has('') || rows.size !== previous.length) throw Error('Identificador inválido');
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

  /**
   * Consume una respuesta autorizada del distribuidor sin reconstruir datos.
   * El delta sólo es aplicable sobre una copia completa sin vetos de origen.
   * @preserve
   * @param {string} city
   * @param {any} payload
   * @param {any} [previous]
   */
  function acceptConfirmed(city,payload,previous=null){
    const token=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
    const validMeta=value=>value?.city===city&&validRevision(value.revision)&&
      Number.isSafeInteger(value.confirmedCutoff)&&value.confirmedCutoff>=0&&token(value.validator)&&
      typeof value.hasVetoes==='boolean'&&value.stale===false;
    const base=validMeta(previous)&&validBook(previous,city)?previous:null;
    if(!validMeta(payload))throw Error('Edición confirmada inválida o no vigente');
    if(base&&(payload.revision<base.revision||payload.confirmedCutoff<base.confirmedCutoff))throw Error('Retroceso de edición');
    if(payload.unchanged===true){
      if(payload.delta||payload.modules||!base||payload.validator!==base.validator||
        payload.revision!==base.revision||payload.confirmedCutoff!==base.confirmedCutoff||
        payload.hasVetoes!==base.hasVetoes)throw Error('Confirmación no corresponde a la copia local');
      return base;
    }
    let book;
    if(payload.delta!==undefined){
      if(payload.modules||!base||base.hasVetoes||payload.delta.revision!==payload.revision)throw Error('Base diferencial no autorizada');
      book=applyDelta(base,payload.delta);
    }else{
      book={city,revision:payload.revision,modules:payload.modules,...(payload.schema?{schema:payload.schema}:{})};
    }
    if(!validBook(book,city)||book.revision!==payload.revision)throw Error('Edición confirmada inválida');
    return {...book,confirmedCutoff:payload.confirmedCutoff,validator:payload.validator,hasVetoes:payload.hasVetoes,stale:false};
  }

  /**
   * @preserve
   * @param {GLDCityBook231|null|undefined} book
   * @returns {GLDCityBook231|null}
   */
  function withoutStalePublications(book) {
    if(!book?.modules)return null;
    const schema=schemaOf(book);
    const independent=[];
    for(const [name,payload] of Object.entries(book.modules)){
      const spec=schema[name],family=spec.family||name,rows=payload?.[spec.field];
      if(!['guide','events','promos','activities','ads'].includes(family)){
        independent.push([name,payload]);
      }else if(['events','promos','activities'].includes(family)&&payload?.success===true&&
        Array.isArray(rows)&&rows.length===0&&spec.metadata.length===0){
        // An empty previous list has no rows for a visibility check to retain.
        independent.push([name,{success:true,[spec.field]:[]}]);
      }
    }
    return {...book,stale:true,modules:Object.fromEntries(independent)};
  }

  /** @preserve @param {GLDCityBook231|null} previous */
  function staleEdition(previous) {
    const safe=withoutStalePublications(previous);
    return safe&&previous?{...safe,needsVerification:previous}:safe;
  }

  /**
   * @preserve
   * @param {GLDCityClientOptions231} options
   */
  function client({ manifest, storage, fetchJson }) {
    /** @preserve @type {Map<string,{revision:number,key:string,request:Promise<GLDCityBook231|null>}>} */
    const pending = new Map();
    /**
     * @preserve
     * @param {string} city
     * @param {GLDCityManifestEntry231} info
     */
    const stillCurrent = (city, info) => {
      const current = manifest(city);
      return current?.revision === info.revision && current?.key === info.key;
    };
    /**
     * @preserve
     * @param {string} city
     * @param {GLDCityManifestEntry231} info
     * @returns {Promise<GLDCityBook231|null>}
     */
    async function load(city, info) {
      let cached;
      try { cached = await storage.get(city); } catch (_) {}
      const previous=validBook(cached,city)?cached:null;
      if (!stillCurrent(city, info)) return api.get(city);
      if (previous?.revision===info.revision) return previous;
      if (previous && previous.revision>info.revision) return staleEdition(previous);

      try {
        const isDelta = previous && info.deltas?.includes(previous.revision);
        const file = isDelta
          ? 'cambios-' + previous.revision + '-' + info.revision
          : 'completo-' + info.revision;
        const prefix = '/plataforma/paquetes-ciudad/' + info.key + '/';
        let book;
        try {
          const payload = await fetchJson(prefix + file + '.json');
          book = isDelta && previous ? applyDelta(previous, payload) : payload;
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
        if(!stillCurrent(city,info))return api.get(city);
        return staleEdition(previous);
      }
    }

    const api = {
    /**
     * @preserve
     * @param {unknown} cityId
     * @returns {Promise<GLDCityBook231|null>}
     */
    get(cityId) {
      const city = String(cityId ?? '').trim();
      const info = manifest(city);
      if (!info || !validRevision(info.revision) || !/^[\w-]+$/.test(info.key)) return Promise.resolve(null);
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
    },
    /**
     * @preserve
     * @param {unknown} cityId
     * @param {string} family
     * @param {string} [context]
     */
    async module(cityId,family,context){
      return moduleFrom(await api.get(cityId),family,context);
    }};
    return api;
  }

  /**
   * @preserve
   * @param {GLDCityBook231|null|undefined} book
   * @param {string} family
   * @param {string} [context]
   */
  function moduleFrom(book,family,context) {
    if(!book?.modules)return null;
    const schema=schemaOf(book);
    const name=Object.keys(schema).find(name=>context===undefined?name===family:
      (schema[name].family||name)===family&&schema[name].context===context);
    if(name===undefined)return null;
    const spec=schema[name],payload=book.modules[name];
    if(!payload)return null;
    if(!spec.window)return payload;
    const rows=payload[spec.field];
    if(!Array.isArray(rows))throw Error('Módulo público inválido');
    /** @preserve @type {GLDCityRow231[]} */
    const entries=rows;
    return {...payload,[spec.field]:entries.filter(row=>visibleAt(row,spec.window))};
  }

  /**
   * @preserve
   * @param {{needsVerification?:GLDCityBook231}|null|undefined} book
   * @param {string} family
   * @param {GLDCityModule231|null|undefined} current
   * @param {string} [context]
   */
  function replaceWithVerifiedRows(book,family,current,context) {
    if(!book?.needsVerification)return current;
    // Una comprobación de autoridad permite retirar filas; el corte sigue
    // siendo el único que puede incorporar contenido nuevo a la edición.
    const previous=moduleFrom(book.needsVerification,family,context);
    const entry=Object.entries(lists).find(([name])=>name===family);
    if(!entry)throw Error('Familia pública inválida');
    const [field,id]=entry[1];
    const currentRows=current?.[field];
    if(current?.success!==true||!Array.isArray(currentRows))throw Error('Publicaciones vigentes no disponibles');
    const candidateRows=previous?.[field]||[];
    if(!Array.isArray(candidateRows))throw Error('Módulo público inválido');
    /** @preserve @type {GLDCityRow231[]} */
    const rows=candidateRows;
    if(!rows.length)return {...current,[field]:[]};
    /**
     * @preserve
     * @param {unknown} value
     * @returns {boolean}
     */
    const restricted=value=>Boolean(value&&typeof value==='object'&&
      (('bloqueado18' in value&&value.bloqueado18===true)||Object.values(value).some(restricted)));
    const candidateIds=new Set(rows.map(row=>idOf(row,id)).filter(Boolean));
    const visible=new Set();
    const hidden=new Set();
    for(const row of currentRows){
      const key=idOf(row,id);
      if(!candidateIds.has(key))continue;
      if(restricted(row))hidden.add(key);
      else visible.add(key);
    }
    return {...current,[field]:rows.filter(row=>{const key=idOf(row,id);return visible.has(key)&&!hidden.has(key);})};
  }

  /**
   * @preserve
   * @param {(GLDCityBook231 & {needsVerification?:GLDCityBook231})|null|undefined} book
   * @param {string} family
   * @param {string|undefined} context
   * @param {(book:GLDCityBook231)=>Promise<GLDCityModule231>} [visibility]
   */
  async function readEdition(book,family,context,visibility){
    const edition=moduleFrom(book,family,context);
    if(edition)return edition;
    const previous=moduleFrom(book?.needsVerification,family,context);
    if(!book||!previous)return null;
    const entry=Object.entries(lists).find(([name])=>name===family);
    if(!entry)return null;
    const [field]=entry[1];
    const rows=previous[field];
    if(Array.isArray(rows)&&rows.length===0)return previous;
    if(!visibility)return null;
    const verified=replaceWithVerifiedRows(book,family,await visibility(book),context);
    return verified?{...previous,[field]:verified[field]}:null;
  }

  /**
   * @preserve
   * @typedef {{result:Partial<GLDCityBook231>|undefined,error:unknown,onsuccess:((event:Event)=>void)|null,onerror:((event:Event)=>void)|null}} GLDCityDbRead231
   * @typedef {{get:(city:string)=>GLDCityDbRead231,put:(book:GLDCityBook231)=>unknown}} GLDCityObjectStore231
   * @typedef {{error:unknown,objectStore:(name:string)=>GLDCityObjectStore231,oncomplete:((event:Event)=>void)|null,onabort:((event:Event)=>void)|null}} GLDCityTransaction231
   * @typedef {{transaction:(store:string,mode?:'readwrite')=>GLDCityTransaction231}} GLDCityDatabase231
   */
  function localBooks() {
    /** @preserve @type {Promise<GLDCityDatabase231>|undefined} */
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
      /**
       * @preserve
       * @param {string} city
       * @returns {Promise<Partial<GLDCityBook231>|undefined>}
       */
      async get(city) {
        const db = await database();
        return new Promise((resolve, reject) => {
          const request = db.transaction('ciudades').objectStore('ciudades').get(city);
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
      },
      /**
       * @preserve
       * @param {GLDCityBook231} book
       * @returns {Promise<Event>}
       */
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
    module.exports = { validPublicationIndex, applyDelta, acceptConfirmed, client, idOf, lists, validBook, schemaOf, legacySchema, visibleAt, replaceWithVerifiedRows, readEdition };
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
  /**
   * @preserve
   * @param {string} path
   * @param {RequestInit} [options]
   */
  async function fetchJson(path, options={}){
    if(offline())throw Object.assign(Error('Sin conexión'),{transportUnavailable:true});
    let response;
    try{response=await root.fetch(path,{...options,signal:AbortSignal.timeout(6500)});}
    catch(cause){throw Object.assign(Error('No se pudo conectar con Hosting',{cause}),{transportUnavailable:true});}
    if(!response.ok)throw Error('HTTP '+response.status);
    return response.json();
  }
  /** @preserve @type {GLDCityPublishedIndex231|undefined} */
  let published;
  const checks=new Map();
  /** @preserve @param {string} city */
  function publishedCity(city){
    const manifest=published?.manifest;
    return manifest&&Object.hasOwn(manifest,city)?manifest[city]:null;
  }
  const books=client({manifest:publishedCity,storage,fetchJson});
  const retryDelay=15000;
  /** @preserve @type {Promise<void>|null|undefined} */
  let verification;
  let verified=false, retryAfter=0;
  function verify(){
    if(verified||verification)return verification;
    if(offline()||Date.now()<retryAfter)return;
    verification=fetchJson('/plataforma/paquetes-ciudad/publicacion.json',{cache:verifySince?'no-store':'no-cache'}).then(data=>{
      if(!validPublicationIndex(data))throw Error('Índice de publicaciones inválido');
      // The cut, urgent amendments and cut markers share this single index.
      // The territorial catalog is never sufficient to authorize a download.
      published=data;
      verified=true;
      checks.clear();
    }).catch(()=>{retryAfter=Date.now()+retryDelay;}).finally(()=>{verification=null;});
    return verification;
  }
  /**
   * @preserve
   * @param {string} city
   * @param {{retryAfter:number}} entry
   */
  async function getVerified(city,entry){
    const active=publishedCity(city);
    // An installed index can explicitly retire a city. Never recover it locally.
    if(published&&!active)return {city,stale:true,modules:{},needsVerification:{}};

    /** @preserve @type {GLDCityBook231|null} */
    let previous=null;
    if(active){
      const book=await books.get(city);
      if(book&&!book.stale&&(published?.cutoff??0)>=verifySince)return book;
      const candidate=book?.stale&&'needsVerification' in book?book.needsVerification:book;
      if(validBook(candidate,city))previous=candidate;
      if(!book||book.stale)entry.retryAfter=Date.now()+retryDelay;
    }
    if(!previous){
      try {
        const cached=await storage.get(city);
        if(validBook(cached,city))previous=cached;
      }catch(_){}
    }
    // On reconnect or failure, retain only independently usable modules and
    // expose the local edition as candidates for the existing removal mask.
    const independent=withoutStalePublications(previous)??{city,stale:true,modules:{}};
    return {...independent,needsVerification:previous??{}};
  }

  Object.assign(root,{GLD_PAQUETE_CIUDAD:{
    /**
     * @preserve
     * @param {unknown} cityId
     */
    async get(cityId){
      await verify();
      const city=String(cityId??'').trim();
      let entry=checks.get(city);
      if(!entry||(entry.retryAfter&&Date.now()>=entry.retryAfter&&!offline())){
        entry={retryAfter:0};
        entry.request=getVerified(city,entry);
        checks.set(city,entry);
      }
      return entry.request;
    },
    /**
     * @preserve
     * @param {unknown} cityId
     * @param {string} family
     * @param {string} [context]
     */
    async module(cityId,family,context){
      return moduleFrom(await this.get(cityId),family,context);
    },
    /**
     * @preserve
     * @param {unknown} cityId
     * @param {string} family
     * @param {string|undefined} context
     * @param {(book:GLDCityBook231)=>Promise<GLDCityModule231>} [visibility]
     */
    async readEdition(cityId,family,context,visibility){
      return readEdition(await this.get(cityId),family,context,offline()?undefined:visibility);
    },
    replaceWithVerifiedRows,
  }});
})(globalThis);
