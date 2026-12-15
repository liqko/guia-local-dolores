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
   * @typedef {{city:string,revision:number,modules:Record<string,GLDCityModule231>,schema?:GLDCitySchema231,stale?:boolean,confirmedCutoff?:number,validator?:string,hasVetoes?:boolean}} GLDCityBook231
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
    const validMeta=value=>value?.city===city&&validRevision(value.revision)&&
      Number.isSafeInteger(value.confirmedCutoff)&&value.confirmedCutoff>=0&&typeof value.validator==='string'&&/^[a-f0-9]{64}$/.test(value.validator)&&
      typeof value.hasVetoes==='boolean'&&value.stale===false;
    const base=validMeta(previous)&&validBook(previous,city)?previous:null;
    if(!validMeta(payload))throw Error('Edición confirmada inválida o no vigente');
    if(base&&(payload.revision<base.revision||payload.confirmedCutoff<base.confirmedCutoff))throw Error('Retroceso de edición');
    if(payload.unchanged===true){
      if(payload.delta||payload.modules||!base||payload.validator!==base.validator||
        payload.revision!==base.revision||
        payload.hasVetoes!==base.hasVetoes)throw Error('Confirmación no corresponde a la copia local');
      return payload.confirmedCutoff===base.confirmedCutoff?base:{...base,confirmedCutoff:payload.confirmedCutoff};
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

  /** Huella de la guía ya autorizada; no certifica su vigencia futura.
   * @preserve @param {any} value @returns {any}
   */
  function canonicalHistory(value){
    return Array.isArray(value)?value.map(canonicalHistory):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonicalHistory(value[k])])):value;
  }
  /** @preserve @param {any} book */
  async function historicalGuideDigest(book){
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(canonicalHistory({city:book.city,revision:book.revision,guide:book.modules?.guide}))))),b=>b.toString(16).padStart(2,'0')).join('');
  }
  /** @preserve @param {any} book */
  async function historicalModuleDigests(book){
    const schema=schemaOf(book);
    const permitted=(/** @type {string} */ name)=>['guide','events','activities','promos','employment','pharmacy','ephemerides','ads'].includes(name)||name.startsWith('ads_')&&schema[name]?.family==='ads';
    return Object.fromEntries(await Promise.all(Object.entries(book.modules??{}).filter(([name])=>permitted(name)).map(async ([name,module])=>[name,Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(canonicalHistory({city:book.city,revision:book.revision,name,spec:schema[name],module}))))),b=>b.toString(16).padStart(2,'0')).join('')])));
  }
  /** @preserve @param {any} value @param {any} proof */
  function matchesHistoricalProof(value,proof){
    return Boolean(value&&proof&&value.historical===true&&value.revision===proof.revision&&value.validator===proof.validator&&value.confirmedCutoff===proof.confirmedCutoff&&value.hasVetoes===proof.hasVetoes&&value.guideDigest===proof.guideDigest&&JSON.stringify(canonicalHistory(value.moduleDigests??null))===JSON.stringify(canonicalHistory(proof.moduleDigests??null)));
  }
  /** @preserve @param {string} city @param {any} proof @param {(path:string,options?:RequestInit)=>Promise<any>} fetchJson */
  async function recoverHistoricalGuide(city,proof,fetchJson){
    if(!proof||!Array.isArray(proof.city)||proof.city[0]!=='confirmation'||proof.city[1]!==city||!validRevision(proof.revision)||!Number.isSafeInteger(proof.confirmedCutoff)||proof.confirmedCutoff<=0||typeof proof.validator!=='string'||!/^[a-f0-9]{64}$/.test(proof.validator)||typeof proof.hasVetoes!=='boolean'||!(typeof proof.guideDigest==='string'&&/^[a-f0-9]{64}$/.test(proof.guideDigest)||proof.moduleDigests&&Object.values(proof.moduleDigests).some(value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value))))return null;
    const encoded=btoa(Array.from(new TextEncoder().encode(city),x=>String.fromCharCode(x)).join('')).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/g,'');
    const raw=await fetchJson('/plataforma/paquetes-ciudad/'+encoded+'/completo-'+proof.revision+'.json',{cache:'no-store',credentials:'omit'});
    if(!validBook(raw,city)||raw.revision!==proof.revision)return null;
    /** @type {Record<string,GLDCityModule231>} */
    let modules={};
    if(proof.moduleDigests){
      const digests=await historicalModuleDigests(raw);
      modules=Object.fromEntries(Object.entries(raw.modules).filter(([name])=>Object.hasOwn(proof.moduleDigests,name)&&typeof digests[name]==='string'&&digests[name]===proof.moduleDigests[name]));
    }else if(raw.modules?.guide?.success===true&&await historicalGuideDigest(raw)===proof.guideDigest)modules={guide:raw.modules.guide};
    if(!Object.keys(modules).length)return null;
    // Sólo módulos con prueba individual exacta. Nunca incorporarlos a módulos vivos ni autorizar acciones.
    return {city:['historical',city],revision:proof.revision,validator:proof.validator,confirmedCutoff:proof.confirmedCutoff,guideDigest:proof.guideDigest,moduleDigests:proof.moduleDigests,hasVetoes:proof.hasVetoes,stale:true,historical:true,modules};
  }

  /**
   * Único transporte ordinario de navegador. Hosting autónomo únicamente como histórico
   * si falta la copia local y la huella autorizada anterior coincide exactamente.
   * @preserve
   * @param {{storage:{get:(city:string)=>any,put:(book:GLDCityBook231)=>any,confirm?:(book:GLDCityBook231,upgrade?:boolean)=>any,getProof?:(city:string)=>any,getHistorical?:(city:string)=>any,putHistorical?:(book:any)=>any,getCommercial?:()=>any,putCommercial?:(catalog:any)=>any},fetchJson:(path:string,options?:RequestInit)=>Promise<any>,offline:()=>boolean,clock?:()=>number}} options
   */
  function confirmedClient({storage,fetchJson,offline,clock=()=>Date.now()}){
    /** @type {any} */
    let commercial=null;
    const validCommercial=value=>typeof value?.revision==='string'&&/^[0-9a-f]{64}$/.test(value.revision)&&Number.isSafeInteger(value.cutoff)&&value.data?.success===true&&Array.isArray(value.data.terminos_busqueda);
    /** @param {any} value */
    async function validCommercialDigest(value){
      if(!validCommercial(value))return false;
      const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value.data)))),b=>b.toString(16).padStart(2,'0')).join('');
      return digest===value.revision;
    }
    async function currentCommercial(){
      if(!commercial&&storage.getCommercial){try{const saved=await storage.getCommercial();if(await validCommercialDigest(saved))commercial=saved;}catch(_){}}
      return commercial;
    }
    /** @param {any} payload @param {any} previous */
    async function acceptCommercial(payload,previous){
      const incoming=payload.commercial;
      if(!incoming||incoming.cutoff!==payload.confirmedCutoff||payload.stale!==false)return null;
      if(previous&&incoming.cutoff<previous.cutoff)return null;
      if(incoming.data===undefined)return validCommercial(previous)&&previous.revision===incoming.revision?(previous.cutoff===incoming.cutoff?previous:{...previous,cutoff:incoming.cutoff}):null;
      // Only accept the body with the exact digest confirmed in the city response.
      return await validCommercialDigest(incoming)?incoming:null;
    }
    /** @param {any} payload @param {any} previous */
    async function receiveCommercial(payload,previous){
      const accepted=await acceptCommercial(payload,previous).catch(()=>null);
      if(!accepted||commercial&&accepted.cutoff<commercial.cutoff)return null;
      commercial=accepted;
      if(accepted.revision!==previous?.revision&&storage.putCommercial){try{await storage.putCommercial(accepted);}catch(_){}}
      return accepted.data;
    }
    /** @type {Map<string,{day:number,retryAfter:number,request?:Promise<any>}>} */
    const checks=new Map();
    const unavailable=city=>({city,stale:true,modules:{},needsVerification:{}});
    /** @param {string} city @param {{retryAfter:number}} entry */
    async function load(city,entry){
      if(offline()){entry.retryAfter=clock()+15000;return unavailable(city);}
      let previous=null;
      try{
        const candidate=await storage.get(city);
        if(validBook(candidate,city)&&candidate.stale===false&&typeof candidate.validator==='string'&&/^[a-f0-9]{64}$/.test(candidate.validator)&&Number.isSafeInteger(candidate.confirmedCutoff)&&typeof candidate.hasVetoes==='boolean')previous=candidate;
      }catch(_){}
      const base='https://login.liqkoargentina.workers.dev/publication/confirmed?ciudad_id='+encodeURIComponent(city)+'&known=';
      const useCommercial=typeof storage.getCommercial==='function';
      const localCommercial=useCommercial?await currentCommercial():null;
      const catalogQuery=useCommercial?'&catalog_known='+encodeURIComponent(localCommercial?.revision??''):'';
      const path=base+encodeURIComponent(previous?.validator??'')+(previous&&!previous.hasVetoes?'&from='+previous.revision:'')+catalogQuery;
      try{
        let payload=await fetchJson(path,{cache:'no-store',credentials:'omit'});
        let next;
        try{next=acceptConfirmed(city,payload,previous);}
        catch(error){
          // Sólo un delta inválido requiere recuperar un completo; no repetir una consulta fallida.
          if(!payload?.delta)throw error;
          payload=await fetchJson(base+catalogQuery,{cache:'no-store',credentials:'omit'});
          next=acceptConfirmed(city,payload,previous);
        }
        if(next!==previous||previous?.historicalProofMissing===true){try{
          if(previous&&next.modules===previous.modules&&storage.confirm)await storage.confirm(next,previous.historicalProofMissing===true);
          else await storage.put(next);
        }catch(_){}}
        if(useCommercial)return {...next,commercialCatalog:await receiveCommercial(payload,localCommercial)};
        return next;
      }catch(error){
        entry.retryAfter=clock()+15000;
        if(!previous&&!offline()&&error?.transportUnavailable&&storage.getProof&&storage.putHistorical){
          try{
            const proof=await storage.getProof(city);
            const saved=storage.getHistorical?await storage.getHistorical(city):null;
            if(!matchesHistoricalProof(saved,proof)){
              const historical=await recoverHistoricalGuide(city,proof,fetchJson);
              if(historical)await storage.putHistorical(historical);
            }
          }catch(_){}
        }
        return unavailable(city);
      }
    }
    return {
      async commercialKnown(){return (await currentCommercial())?.revision??'';},
      /** @param {any} payload */
      async commercialFrom(payload){return receiveCommercial(payload,await currentCommercial());},
      /** @param {unknown} cityId */
      get(cityId){
        const city=String(cityId??'').trim();
        if(!city)return Promise.resolve(unavailable(city));
        if(offline())return Promise.resolve(unavailable(city));
        const day=Math.floor((clock()-4*3600000)/86400000);
        let entry=checks.get(city);
        if(!entry||entry.day!==day||(entry.retryAfter&&clock()>=entry.retryAfter)){
          entry={day,retryAfter:0};entry.request=load(city,entry);checks.set(city,entry);
        }
        return entry.request;
      }
    };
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
   * @typedef {{result:any,error:unknown,onsuccess:((event:Event)=>void)|null,onerror:((event:Event)=>void)|null}} GLDCityDbRead231
   * @typedef {{get:(city:string|string[])=>GLDCityDbRead231,put:(book:object)=>unknown}} GLDCityObjectStore231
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
          const store=db.transaction('ciudades').objectStore('ciudades');
          const request=store.get(city),confirmation=store.get(['confirmation',city]);
          request.onerror=()=>reject(request.error);
          confirmation.onerror=()=>reject(confirmation.error);
          confirmation.onsuccess=()=>{
            const book=request.result,meta=confirmation.result;
            if(meta&&(!book||meta.revision!==book.revision||meta.validator!==book.validator)){resolve(undefined);return;}
            if(!book){resolve(book);return;}
            const current=meta&&Number.isSafeInteger(meta.confirmedCutoff)&&meta.confirmedCutoff>(book.confirmedCutoff??0)?{...book,confirmedCutoff:meta.confirmedCutoff}:book;
            // La ampliación de una prueba antigua sólo se guarda tras una confirmación nueva de Cloudflare.
            resolve(meta?.moduleDigests?current:{...current,historicalProofMissing:true});
          };
        });
      },
      /**
       * @preserve
       * @param {GLDCityBook231} book
       * @returns {Promise<Event>}
       */
      async put(book) {
        const [guideDigest,moduleDigests]=await Promise.all([historicalGuideDigest(book).catch(()=>null),historicalModuleDigests(book).catch(()=>null)]);
        const db = await database();
        return new Promise((resolve, reject) => {
          const transaction = db.transaction('ciudades', 'readwrite');
          const store = transaction.objectStore('ciudades');
          const read=store.get(book.city),confirmation=store.get(['confirmation',book.city]);
          confirmation.onsuccess=()=>{
            const old=read.result,meta=confirmation.result;
            const cutoff=Math.max(old?.confirmedCutoff??0,meta?.revision===old?.revision&&meta?.validator===old?.validator?meta?.confirmedCutoff??0:0);
            // También respetar la última prueba si se perdió el cuerpo del paquete.
            if(meta&&(meta.revision>book.revision||meta.confirmedCutoff>(book.confirmedCutoff??0)))return;
            if((old?.revision??0)<book.revision||old?.revision===book.revision&&book.validator&&cutoff<=(book.confirmedCutoff??0)&&old.validator!==book.validator){
              store.put(book);
              store.put({city:['confirmation',book.city],revision:book.revision,validator:book.validator,confirmedCutoff:book.confirmedCutoff,guideDigest,moduleDigests,hasVetoes:book.hasVetoes});
            }
          };
          transaction.oncomplete = resolve;
          transaction.onabort = () => reject(transaction.error);
        });
      },
      /** @param {GLDCityBook231} book @param {boolean} [upgrade] */
      async confirm(book,upgrade=false){
        const moduleDigests=upgrade?await historicalModuleDigests(book).catch(()=>null):null;
        const guideDigest=upgrade?await historicalGuideDigest(book).catch(()=>null):null;
        const db=await database();
        // El cuerpo no se escribe. Si había huella, sólo se actualiza su vigencia.
        return new Promise((resolve,reject)=>{
          const transaction=db.transaction('ciudades','readwrite'),store=transaction.objectStore('ciudades');
          const read=store.get(book.city),prior=store.get(['confirmation',book.city]);
          prior.onsuccess=()=>{
            const old=read.result,meta=prior.result;
            const same=meta?.revision===book.revision&&meta?.validator===book.validator;
            if(old&&old.revision===book.revision&&old.validator===book.validator&&book.validator&&Number.isSafeInteger(book.confirmedCutoff)&&(!meta||same)){
              const cutoff=Math.max(old.confirmedCutoff??0,same?meta.confirmedCutoff??0:0);
              const addProof=upgrade&&moduleDigests&&!meta?.moduleDigests;
              if(book.confirmedCutoff>=cutoff&&(book.confirmedCutoff>cutoff||addProof)){
                store.put({...(same?meta:{}),...(addProof?{guideDigest,moduleDigests}:{}),city:['confirmation',book.city],revision:book.revision,validator:book.validator,confirmedCutoff:book.confirmedCutoff,hasVetoes:book.hasVetoes});
              }
            }
          };
          transaction.oncomplete=resolve;transaction.onabort=()=>reject(transaction.error);
        });
      },
      async getCommercial(){
        const db=await database();
        return new Promise((resolve,reject)=>{
          const request=db.transaction('ciudades').objectStore('ciudades').get(['commercial']);
          request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
        });
      },
      /** @param {any} catalog */
      async putCommercial(catalog){
        const db=await database();
        return new Promise((resolve,reject)=>{
          const tx=db.transaction('ciudades','readwrite'),store=tx.objectStore('ciudades'),request=store.get(['commercial']);
          request.onsuccess=()=>{
            if(!request.result||request.result.cutoff<=catalog.cutoff)store.put({...catalog,city:['commercial']});
          };
          tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
        });
      },
      /** @param {string} city */
      async getProof(city){
        const db=await database();
        return new Promise((resolve,reject)=>{
          const request=db.transaction('ciudades').objectStore('ciudades').get(['confirmation',city]);
          request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
        });
      },
      /** @param {string} city */
      async getHistorical(city){
        const db=await database();
        return new Promise((resolve,reject)=>{
          const request=db.transaction('ciudades').objectStore('ciudades').get(['historical',city]);
          request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
        });
      },
      /** @param {any} book */
      async putHistorical(book){
        const db=await database(),city=book.city[1];
        return new Promise((resolve,reject)=>{
          const tx=db.transaction('ciudades','readwrite'),store=tx.objectStore('ciudades'),request=store.get(['confirmation',city]);
          request.onsuccess=()=>{
            const proof=request.result;
            if(matchesHistoricalProof(book,proof))store.put(book);
          };
          tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
        });
      },
    };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { validPublicationIndex, applyDelta, acceptConfirmed, confirmedClient, historicalGuideDigest, historicalModuleDigests, matchesHistoricalProof, recoverHistoricalGuide, client, idOf, lists, validBook, schemaOf, legacySchema, visibleAt, replaceWithVerifiedRows, readEdition };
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
    catch(cause){throw Object.assign(Error('No se pudo conectar con el distribuidor',{cause}),{transportUnavailable:true});}
    if(!response.ok)throw Object.assign(Error('HTTP '+response.status),{transportUnavailable:response.status>=500});
    return response.json();
  }
  const books=confirmedClient({storage,fetchJson,offline});
  // Sin sondeos: la edición se confirma al acceder, recargar o reconectar.
  // Los marcos comparten el lector; los vetos se aplican al confirmar la edición.
  let activeCity='', lastEdition=/** @type {any} */(null);
  const doc=Reflect.get(root,'document');
  function historicalNotice(){
    if(!doc?.body||!activeCity)return;
    let notice=doc.getElementById('gld-historical-notice');
    let blockedLink=doc.getElementById('gld-historical-block-link');
    if(!offline()&&!lastEdition?.stale){notice?.remove();blockedLink?.remove();return;}
    if(!notice){
      notice=doc.createElement('aside');notice.id='gld-historical-notice';
      notice.setAttribute('role','status');
      notice.style.cssText='padding:12px;background:#fff5de;color:#4d3600;border:1px solid #ba7f00;position:relative;z-index:10000';
      doc.body.prepend(notice);
    }
    notice.textContent='Información no verificada actualmente. No se pueden confirmar bajas ni cambios. ';
    const link=doc.createElement('a');
    link.href='/plataforma/offline.html?ciudad_id='+encodeURIComponent(activeCity);
    link.textContent='Consultar la información histórica guardada y su antigüedad';
    notice.append(link);
    // El bloqueo de carga de Carcasa conserva su función; sólo permite ir a la
    // pantalla histórica, nunca volver interactivo el contenido no verificado.
    const panel=doc.getElementById('gldBloqueoTotal')?.querySelector('.gld-bloqueo-panel');
    if(panel){
      if(!blockedLink){
        blockedLink=doc.createElement('a');blockedLink.id='gld-historical-block-link';
        blockedLink.style.cssText='display:inline-block;color:inherit;text-decoration:underline;overflow-wrap:anywhere';
        panel.append(blockedLink);
      }
      blockedLink.href=link.href;blockedLink.textContent='Consultar información histórica (sin vigencia actual)';
    }
  }
  listen('offline',historicalNotice);
  if(doc)doc.addEventListener('DOMContentLoaded',historicalNotice,{once:true});

  Object.assign(root,{GLD_PAQUETE_CIUDAD:{
    commercialKnown:books.commercialKnown,
    commercialFrom:books.commercialFrom,
    /**
     * @preserve
     * @param {unknown} cityId
     */
    async get(cityId){
      const city=String(cityId??'').trim();
      if(city&&city!==activeCity){activeCity=city;lastEdition=null;}
      const edition=await books.get(cityId);
      if(city===activeCity){lastEdition=edition;historicalNotice();}
      return edition;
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
