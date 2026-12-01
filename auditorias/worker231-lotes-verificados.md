# Worker 231 — lotes T1

## 01/12/2026 — lote 1

Base fuente `59f2f89bcf9b57ba25e1d1241e726d77015f8759`. [CI de evaluación](https://github.com/liqko/guia-local-dolores/actions/runs/46661792989): 352 propuestas, 105 ensayos, 25 cambios aceptados; perfil estricto de candidato: T1 1666→1625, otros 0, FP1 1; perfil ordinario y Cloudflare aprobados, sintaxis ejecutable inalterada. El CI ejecutó regresiones de la base antes del lote; las regresiones del candidato incorporado están pendientes de su propia ejecución. Fuente incorporada mediante coincidencia exacta de las 25 anclas en [80ea7c88](https://github.com/liqko/guia-local-dolores/commit/80ea7c883c96a1a6122244038da929c1457c165a), blob `2ce3902b717d3603418e46139d9e04c73e453e0a`. Sin instalable ni despliegue. La prueba de versión fue corregida en `6aa15634`. El flujo de persistencia `7f19a2da` conserva sólo lotes con reducción T1 y controles completos, limita la escritura a la rama de trabajo y exige push fast-forward. No se considera completado el Worker 231.

Confirmación: [CI 46662703823](https://github.com/liqko/guia-local-dolores/actions/runs/46662703823) SUCCESS sobre `80ea7c88`: 170 pruebas (3+65+13+89) y las integraciones aprobadas; T1=1625, otros=0, FP1=1. El run concurrente 46662480376 validó el mismo candidato pero rechazó el push fast-forward porque el primer lote ya había sido incorporado manualmente. No se reenvían estos cambios. Siguiente lote parte del código confirmado y utiliza inferencia de usos y subdivisión priorizada; se conserva la comprobación sintáctica y diagnóstica y el CI completo. Sin despliegue.

## Lote 2 — 01/12/2026

[CI 46663394650](https://github.com/liqko/guia-local-dolores/actions/runs/46663394650): 98 contratos aceptados, 126 T1 menos (1625→1499), otros 0, FP1 1, sintaxis ejecutable intacta, perfil ordinario y Cloudflare aprobados. Una regresión textual en `delete146.test.mjs` no reconocía el filtro `rows` precedido por JSDoc; 88/89 pruebas funcionales en ese bloque. Se conserva el conteo exacto de dos filtros, los predicados y las demás aserciones; se admite únicamente el comentario de tipo en los parámetros. [3d04b05c](https://github.com/liqko/guia-local-dolores/commit/3d04b05c55215142660f7e0159d45195642ef07e). Verificado que ambos filtros coinciden antes y después. Incorporadas las 98 inserciones con anclas exactas en [125bd9f9](https://github.com/liqko/guia-local-dolores/commit/125bd9f9513978b9982086357099330b21e7e6f9); blob `9416e609f65569371ccd6326b0a3b8e7fb100399`. CI de fuente incorporada pendiente. Sin instalables ni despliegue.

## Lote validado 46668363171

Base: aa389ed00f6c788d031b4401e994f21435b9cb13. Compilación, perfiles de diagnóstico, workerd, regresiones e integraciones aprobados. Sin instalable ni despliegue.

BATCH_META {"sourceLength":1063751,"sha256":"e8029821741f2b871273b4b1e4c8b2ab9ad70f7e62cd2af12c248dd27822a1c9","base":1500,"strict":1464,"t1":1463,"other":0,"accepted":30,"proposals":109,"trials":191,"remainingGroups":0}

BATCH_PATCH {"at":722683,"text":"/** @param {Request} request */\n","before":"return body+\".\"+await hmac(env,body);\n}\n","after":"async function supportActorV74(env,reque","group":"scalar","label":"supportActorV74"}
BATCH_PATCH {"at":751598,"text":"/** @param {Pick<GLDCachePort228,'put'>} cache */\n","before":"o||r.palabra||r.nombre)).join(', ')};\n}\n","after":"function publicationDbV77(base,context,c","group":"ports","label":"publicationDbV77"}
BATCH_PATCH {"at":992102,"text":"/** @param {Pick<GLDSourceDb228,'queryEqual'>} db */\n ","before":"turedClone(command.identity.value);\n }\n ","after":"async function prepareEntries143(entries","group":"ports","label":"prepareEntries143"}
BATCH_PATCH {"at":1015472,"text":"/** @param {Pick<GLDCachePort228,'get'>} cache */\n ","before":"lace.provincia_id);\n  return false;\n }\n ","after":"async function publicRows(rows,city,cach","group":"ports","label":"publicRows"}
BATCH_PATCH {"at":177157,"text":"/** @type {GLDRecord228} */ ","before":"rides: (base2.efemerides || []).filter((","after":"x) => matches(x, date))\n  };\n}\n\n// recon","group":"inferred","label":"inferencia"}
BATCH_PATCH {"at":220697,"text":"/** @type {GLDRecord228} */ ","before":"rides: (base2.efemerides || []).filter((","after":"x) => matches2(x, date))\n  };\n}\n\nvar tex","group":"inferred","label":"inferencia"}
BATCH_PATCH {"at":552824,"text":"/** @param {GLDRecord228} item */\n","before":"\"].includes(text79(v).toLowerCase());\n}\n","after":"function upsert4(rows, idField, item) {\n","group":"records","label":"upsert4"}
BATCH_PATCH {"at":564555,"text":"/** @param {GLDRecord228|null|undefined} packet */\n","before":"AVE162,recovered);\n return recovered;\n}\n","after":"function gldPreciosPublicos162(packet){\n","group":"records","label":"gldPreciosPublicos162"}
BATCH_PATCH {"at":601856,"text":"/** @param {GLDRecord228|null|undefined} row */\n","before":",'personal_comercial','suscriptores']);\n","after":"function roleProjection192(c,row){\n if(!","group":"records","label":"roleProjection192"}
BATCH_PATCH {"at":612894,"text":"/** @param {GLDRecord228} auth */\n","before":"a escritura por registro modificado. */\n","after":"async function gldRolesGuardarConjunto19","group":"records","label":"gldRolesGuardarConjunto191"}
BATCH_PATCH {"at":643654,"text":"/** @param {GLDRecord228} auth @param {GLDRecord228} item */\n","before":"ermiso para esta decisión.\",403);\n  }\n}\n","after":"function adminCanCityV71(auth,item) {\n  ","group":"records","label":"adminCanCityV71"}
BATCH_PATCH {"at":644079,"text":"/** @param {GLDRecord228} auth */\n","before":" y volvé a iniciar sesión.\",403);\n  }\n}\n","after":"function filterAdminPendingV71(result,au","group":"records","label":"filterAdminPendingV71"}
BATCH_PATCH {"at":814727,"text":"/** @param {GLDRecord228|null|undefined} previous */\n","before":"ice(5)+':'+encodeURIComponent(sid):'';}\n","after":"async function syncSubscriberDirectory19","group":"records","label":"syncSubscriberDirectory195"}
BATCH_PATCH {"at":875994,"text":"/** @type {GLDRecord228} */ ","before":"lue TEXT NOT NULL)');}\n efemSnapshot140(","after":"packet){\n  const serialized=JSON.stringi","group":"records","label":"efemSnapshot140"}
BATCH_PATCH {"at":888390,"text":"/** @type {GLDRecord228} */ ","before":"ivateFavoritesProjection=async function(","after":"body){\n /** @type {GLDReport228} */\n con","group":"records","label":"anónimo"}
BATCH_PATCH {"at":895112,"text":"/** @param {GLDRecord228} input */\n","before":"o registrar el cambio público.',503);\n}\n","after":"async function cityBookSharedState(env,i","group":"records","label":"cityBookSharedState"}
BATCH_PATCH {"at":959140,"text":"/** @type {GLDRecord228} */ ","before":"19.prototype.ghDetail204=async function(","after":"body){\n const aid=String(body.aid||'').t","group":"records","label":"anónimo"}
BATCH_PATCH {"at":1010651,"text":"/** @type {GLDRecord228} */ ","before":"totype.businessStatus143=async function(","after":"body){\n const business=await this.busine","group":"records","label":"anónimo"}
BATCH_PATCH {"at":1032304,"text":"/** @param {GLDRecord228|null|undefined} admin */\n","before":"l)==='PROPIETARIO'&&truthy(r.activo));}\n","after":"async function ownershipRevision155(rows","group":"records","label":"ownershipRevision155"}
BATCH_PATCH {"at":1033306,"text":"/** @param {GLDRecord228} row */\n","before":"evisión.',409);\n return {fence,rows};\n}\n","after":"function publicRelation155(row){return {","group":"records","label":"publicRelation155"}
BATCH_PATCH {"at":1035506,"text":"/** @param {GLDRecord228|null|undefined} row */\n","before":"ing'?Date.parse(at):at).toISOString();}\n","after":"function validityLevelKey155(row){return","group":"records","label":"validityLevelKey155"}
BATCH_PATCH {"at":1037008,"text":"/** @param {GLDRecord228|null|undefined} admin */\n","before":"Catalogs(cache))?.niveles_anunciante);}\n","after":"function validityRule155(admin,rules){co","group":"records","label":"validityRule155"}
BATCH_PATCH {"at":1038533,"text":"/** @param {GLDRecord228|null|undefined} admin */\n","before":"encia_hasta||'')>=argentinaDay155(at);}\n","after":"function validityOrigin155(admin){return","group":"records","label":"validityOrigin155"}
BATCH_PATCH {"at":1042917,"text":"/** @param {GLDRecord228} card */\n","before":"expiring?{vigencia_hasta:until}:{})};\n}\n","after":"function guideCardVisible155(card,at=Dat","group":"records","label":"guideCardVisible155"}
BATCH_PATCH {"at":118192,"text":"/** @param {{cache:Pick<GLDCachePort228,'get'>}} options */\n","before":"s: false, message: a.message }, 401);\n}\n","after":"async function territoryPublic({ cache }","group":"context","label":"territoryPublic"}
BATCH_PATCH {"at":160178,"text":"/** @param {{db:Pick<GLDSourceDb228,'listCollection'>,cache:Pick<GLDCachePort228,'get'|'put'>}} options */\n","before":"d_id: city, promos: [], cold: true };\n}\n","after":"async function rebuildPromosAll({ db, ca","group":"context","label":"rebuildPromosAll"}
BATCH_PATCH {"at":166322,"text":"/** @param {{db:Pick<GLDSourceDb228,'queryEqual'>,cache:Pick<GLDCachePort228,'get'|'put'>,current?:Record<string, unknown>|null,next?:Record<string, unknown>|null,previousProgramacion?:Record<string, unknown>[],programacion?:Record<string, unknown>[]|undefined}} options */\n","before":"sta: dates.at(-1) } : {}\n  }, local);\n}\n","after":"async function syncEventV2({ db, cache, ","group":"context","label":"syncEventV2"}
BATCH_PATCH {"at":168780,"text":"/** @param {{db:Pick<GLDSourceDb228,'listCollection'>,cache:Pick<GLDCachePort228,'get'|'put'>}} options */\n","before":"06(row,at))),cold:!packet&&!virtual};\n}\n","after":"async function rebuildEventsAllV2({ db, ","group":"context","label":"rebuildEventsAllV2"}
BATCH_PATCH {"at":534636,"text":"/** @param {{db:Pick<GLDSourceDb228,'queryEqual'>}} options */\n","before":"text75(a && a.estado).toUpperCase());\n}\n","after":"async function pendingAllV2({ db }) {\n  ","group":"context","label":"pendingAllV2"}
BATCH_PATCH {"at":544816,"text":"/** @param {{cache:GLDCachePort228,url:URL}} options */\n","before":"known} */ v) => String(v ?? \"\").trim();\n","after":"async function adminSearchAdvertisersV2(","group":"context","label":"adminSearchAdvertisersV2"}

## Lote validado 46674369574

Base: 77cd10a22ddc9ede6e2360d9c1e8f9bf35055c2d. Compilación, perfiles de diagnóstico, workerd, regresiones e integraciones aprobados. Sin instalable ni despliegue.

BATCH_META {"sourceLength":1066005,"sha256":"463f58844fd6a2c2d4dcc882b97aa121c497d7aa4bf0c592240e32380b3186a8","base":1452,"strict":1409,"t1":1408,"other":0,"accepted":43,"proposals":130,"trials":180,"remainingGroups":0}

BATCH_PATCH {"at":12911,"text":"/** @type {Request} */ ","before":"LDRecord228} body */\n function seed(env,","after":"request,auth,body){\n  let scopes=identit","group":"callsites","label":"seed"}
BATCH_PATCH {"at":571076,"text":"/** @type {string} */ ","before":"sult;\n}\nfunction gldFuncRules166(packet,","after":"id){\n const defaults=Object.hasOwn(GLD_F","group":"callsites","label":"gldFuncRules166"}
BATCH_PATCH {"at":94723,"text":"/** @type {string} */ ","before":"w Map();\n  function rememberPublication(","after":"collection,id,doc) {\n    if (PUBLICATION","group":"callsites","label":"rememberPublication"}
BATCH_PATCH {"at":94734,"text":"/** @type {string} */ ","before":"function rememberPublication(collection,","after":"id,doc) {\n    if (PUBLICATION_COLLECTION","group":"callsites","label":"rememberPublication"}
BATCH_PATCH {"at":547214,"text":"/** @type {string} */ ","before":"ilActor204(env,/** @type {string} */ id,","after":"op,outerReport=null){\n const aid=String(","group":"callsites","label":"ghDetailActor204"}
BATCH_PATCH {"at":937225,"text":"/** @type {string} */ ","before":"']);\nasync function pendingActor126(env,","after":"op){\n const actor=env.GLD_PUBLIC_CACHE.g","group":"callsites","label":"pendingActor126"}
BATCH_PATCH {"at":113278,"text":"/** @type {string} */ ","before":"known}} env */\nasync function hmac(env, ","after":"value) {\n  const secret = text2(env.SERV","group":"callsites","label":"hmac"}
BATCH_PATCH {"at":176537,"text":"/** @type {Date} */ ","before":"Record228} row */\nfunction matches(row, ","after":"date) {\n  const type = text11(row.tipo_f","group":"callsites","label":"matches"}
BATCH_PATCH {"at":220127,"text":"/** @type {Date} */ ","before":"ecord228} row */\nfunction matches2(row, ","after":"date) {\n  const type = text22(row.tipo_f","group":"callsites","label":"matches2"}
BATCH_PATCH {"at":243767,"text":"/** @type {string} */ ","before":"nown}} env */\nasync function hmac2(env, ","after":"value) {\n  const secret = text27(env.SER","group":"callsites","label":"hmac2"}
BATCH_PATCH {"at":262901,"text":"/** @type {string} */ ","before":" null;\n}\nfunction cityExists(territory, ","after":"cityId) {\n  return (territory.ciudades |","group":"callsites","label":"cityExists"}
BATCH_PATCH {"at":273643,"text":"/** @type {string} */ ","before":"ID();\n}\nfunction cityExists2(territory, ","after":"cid) {\n  return (territory && territory.","group":"callsites","label":"cityExists2"}
BATCH_PATCH {"at":511126,"text":"/** @type {string} */ ","before":" nuevas.\nfunction gldCupoFicha202(admin,","after":"feature){\n const id=canonicalFeatureId11","group":"callsites","label":"gldCupoFicha202"}
BATCH_PATCH {"at":327592,"text":"/** @type {string} */ ","before":"id\"));\n}\nfunction featureEnabled(admin, ","after":"name) {\n  if(String(name||'').trim().toU","group":"callsites","label":"featureEnabled"}
BATCH_PATCH {"at":357362,"text":"/** @type {(undefined)|((string)[])} */ ","before":"string} idField */\nfunction relObjects2(","after":"values, map, idField) {\n  return ids3(va","group":"callsites","label":"relObjects2"}
BATCH_PATCH {"at":409593,"text":"/** @type {string} */ ","before":"nknown}} env */\nasync function hmac(env,","after":"value){\n  const secret=text(env.SERVER_S","group":"callsites","label":"hmac"}
BATCH_PATCH {"at":444020,"text":"/** @type {(undefined)|((string)[])} */ ","before":"string} idField */\nfunction relObjects3(","after":"values, map, idField) {\n  return ids5(va","group":"callsites","label":"relObjects3"}
BATCH_PATCH {"at":749776,"text":"/** @type {string} */ ","before":" function writePublicationModeration(db,","after":"collection,id,version,patch) {\n if(!vers","group":"callsites","label":"writePublicationModeration"}
BATCH_PATCH {"at":749787,"text":"/** @type {string} */ ","before":"ritePublicationModeration(db,collection,","after":"id,version,patch) {\n if(!version.doc||pu","group":"callsites","label":"writePublicationModeration"}
BATCH_PATCH {"at":511746,"text":"/** @type {string} */ ","before":"0);\n}\nfunction gldContratoPiso202(admin,","after":"feature){\n const contract=admin?.contrat","group":"callsites","label":"gldContratoPiso202"}
BATCH_PATCH {"at":509448,"text":"/** @type {GLDCommercialPatch228} */ ","before":"aptureAdministrativeChanges198(previous,","after":"patch,auth){\n const state=administrative","group":"callsites","label":"captureAdministrativeChanges198"}
BATCH_PATCH {"at":1045750,"text":"/** @type {string} */ ","before":"/\nfunction moderatedCreation155(req,aid,","after":"level,now,cache){\n return prepareAdverti","group":"callsites","label":"moderatedCreation155"}
BATCH_PATCH {"at":1045756,"text":"/** @type {string} */ ","before":"tion moderatedCreation155(req,aid,level,","after":"now,cache){\n return prepareAdvertiserCre","group":"callsites","label":"moderatedCreation155"}
BATCH_PATCH {"at":589193,"text":"/** @type {(GLDPriceRow228)|(GLDAdditionalPrice228)} */ ","before":"{string} name */\n function pushRow(name,","after":"price,quantity=1){\n  if(price?.importe==","group":"callsites","label":"pushRow"}
BATCH_PATCH {"at":508607,"text":"/** @type {(string)[]} */ ","before":"atureAssignments198(purchased,overrides,","after":"legacy){\n const enabled=new Set([...lega","group":"callsites","label":"mergeFeatureAssignments198"}
BATCH_PATCH {"at":1042288,"text":"/** @type {string} */ ","before":"ction validityOnContract155(admin,rules,","after":"at){\n if(admin?.vigencia_excepcion?.modo","group":"callsites","label":"validityOnContract155"}
BATCH_PATCH {"at":603245,"text":"/** @type {string} */ ","before":"ined} row */\nfunction roleProjection192(","after":"c,row){\n if(!row)return null;\n if(c!=='s","group":"callsites","label":"roleProjection192"}
BATCH_PATCH {"at":613062,"text":"/** @type {string} */ ","before":"/\nasync function gldLeerCom190(read,sid,","after":"rol){\n const key=gldKeyCom190(sid,rol),m","group":"callsites","label":"gldLeerCom190"}
BATCH_PATCH {"at":630185,"text":"/** @type {string} */ ","before":"nown}} env */\nasync function hmac4(env, ","after":"value) {\n  const secret = text81(env.SER","group":"callsites","label":"hmac4"}
BATCH_PATCH {"at":644460,"text":"/** @type {string} */ ","before":"nd);\n}\nfunction assertModeratorV72(auth,","after":"kind,decision=\"\"){\n  if(!moderatorAllows","group":"callsites","label":"assertModeratorV72"}
BATCH_PATCH {"at":648816,"text":"/** @type {string} */ ","before":"(x)))];}\nfunction roleCanAssign155(auth,","after":"role){\n if(auth.rol===\"SUPERADMIN_PRINCI","group":"callsites","label":"roleCanAssign155"}
BATCH_PATCH {"at":672079,"text":"/** @type {string} */ ","before":"et:null,rev}}\n  }\n  async function save(","after":"key,data,rev,meta={}){\n    // Llenado op","group":"callsites","label":"save"}
BATCH_PATCH {"at":670578,"text":"/** @type {string} */ ","before":"key */\n  async function putRequired(key,","after":"value){\n    try{await kv.put(key,value)}","group":"callsites","label":"putRequired"}
BATCH_PATCH {"at":677451,"text":"/** @type {string} */ ","before":";\n  }\n  async function overlayFavorites(","after":"sid,rows,packet,rev){\n    if(!kv||typeof","group":"callsites","label":"overlayFavorites"}
BATCH_PATCH {"at":677467,"text":"/** @type {string} */ ","before":"nction overlayFavorites(sid,rows,packet,","after":"rev){\n    if(!kv||typeof kv.list!=='func","group":"callsites","label":"overlayFavorites"}
BATCH_PATCH {"at":691927,"text":"/** @type {string} */ ","before":"ngify(value));}}\n  async function merge(","after":"key,packet,marker,saveCompaction=true){\n","group":"callsites","label":"merge"}
BATCH_PATCH {"at":724340,"text":"/** @type {string} */ ","before":"nc function supportActorV74(env,request,","after":"id,admin){\n if(admin){const a=await veri","group":"callsites","label":"supportActorV74"}
BATCH_PATCH {"at":759583,"text":"/** @type {string} */ ","before":"/\nasync function gldReviewScope189(auth,","after":"tipo,/** @type {GLDRecord228} */ row,id,","group":"callsites","label":"gldReviewScope189"}
BATCH_PATCH {"at":718005,"text":"/** @type {Response} */ ","before":"};\n}\nasync function adultPublicResponse(","after":"response,env,request,visibility=null){\n ","group":"callsites","label":"adultPublicResponse"}
BATCH_PATCH {"at":898073,"text":"/** @type {string} */ ","before":"}\n\nasync function cityBookActor(env,key,","after":"op,params,report){\n const name='public-c","group":"callsites","label":"cityBookActor"}
BATCH_PATCH {"at":906340,"text":"/** @type {boolean} */ ","before":"\n function rememberDate(value,kind,city,","after":"end){\n  const text=String(value||'').tri","group":"callsites","label":"rememberDate"}
BATCH_PATCH {"at":906924,"text":"/** @type {string} */ ","before":"ty,true);\n }\n async function projection(","after":"name,city,ids){\n  const spec=features[na","group":"callsites","label":"projection"}
BATCH_PATCH {"at":1040331,"text":"/** @type {string} */ ","before":"null;\n}\nfunction validityPeriod155(at,r,","after":"origen){const today=argentinaDay155(at);","group":"callsites","label":"validityPeriod155"}

## Lote validado 46678047915

Base: ac6515a8b893b0ebb3a46de3dc5cd55558f4dfab. Compilación, perfiles de diagnóstico, workerd, regresiones e integraciones aprobados. Sin instalable ni despliegue.

BATCH_META {"sourceLength":1067387,"sha256":"d1f22e4c663270a730899e5e3e35885af263415fdfcd16ebe46d8d385e790650","base":1399,"strict":1383,"t1":1382,"other":0,"accepted":12,"proposals":106,"trials":198,"remainingGroups":0}

BATCH_PATCH {"at":1043591,"text":"/** @type {{ [x: string]: { con_titular: ReturnType<(modo: string, dias: number) => { modo: string; dias: number; }>; sin_titular: ReturnType<(modo: string, dias: number) => { modo: string; dias: number; }>; excepciones: boolean; }; }} */ ","before":"\n}\nfunction validityOnContract155(admin,","after":"rules,/** @type {string|number} */ at){\n","group":"callsites","label":"validityOnContract155"}
BATCH_PATCH {"at":672863,"text":"/** @type {string} */ ","before":"ion save(/** @type {string} */ key,data,","after":"rev,meta={}){\n    // Llenado opcional. U","group":"callsites","label":"save"}
BATCH_PATCH {"at":1033529,"text":"/** @type {{ action: string; }} */ ","before":" */\nfunction adminPanelRoute155(request,","after":"p){\n const url=new URL(request.url),path","group":"callsites","label":"adminPanelRoute155"}
BATCH_PATCH {"at":604631,"text":"/**\n* @param {string} sql\n* @param {string[]} args\n*/\n ","before":"PRIMARY KEY,value TEXT NOT NULL)');\n }\n ","after":"query(sql,...args){const cursor=this.sta","group":"inferred","label":"query"}
BATCH_PATCH {"at":604844,"text":"/**\n* @param {GLDRecord228 | null | undefined} row\n*/\n ","before":"n+=cursor.rowsWritten??0;return rows;}\n ","after":"put(/** @type {string} */ c,/** @type {s","group":"inferred","label":"put"}
BATCH_PATCH {"at":877938,"text":"/**\n* @param {string} sql\n* @param {(string | number | null | undefined)[]} args\n*/\n ","before":"cutoff));\n  });\n  return {ok:true};\n }\n ","after":"query(sql,...args){const cursor=this.sql","group":"inferred","label":"query"}
BATCH_PATCH {"at":880267,"text":"/**\n* @param {{ module: string; field: string | number; }} def\n*/\n ","before":" Efemerides packet');return packet;\n }\n ","after":"async read(/** @type {string} */ key,def","group":"inferred","label":"read"}
BATCH_PATCH {"at":888036,"text":"/**\n* @param {Request} request\n*/\n ","before":"extPacket:null;\n  return {ok:true};\n }\n ","after":"async fetch(request){\n  if(this.actions1","group":"inferred","label":"fetch"}
BATCH_PATCH {"at":921714,"text":"/** @type {{ type: string; }} */ ","before":")return async(/** @type {string} */ key,","after":"options)=>{if(!cityDefinition119(key)||o","group":"inferred","label":"inferencia"}
BATCH_PATCH {"at":927613,"text":"/**\n* @param {string} c\n* @param {string} id\n* @param {null} row\n*/\n ","before":".get(k)===pending)cache.delete(k);}\n }\n ","after":"function remember(c,id,row){cache.set(c+","group":"inferred","label":"remember"}
BATCH_PATCH {"at":939462,"text":"/** @type {string} */ ","before":"119.prototype.pending126=async function(","after":"op){\n if(!this.pendingTable126){this.sql","group":"inferred","label":"inferencia"}
BATCH_PATCH {"at":966914,"text":"/** @type {{ op: string; }} */ ","before":"otype.commerceRequest209=async function(","after":"body){\n /** @type {GLDReport228} */\n con","group":"inferred","label":"inferencia"}

## Lote validado 46687388173

Base: 7efb0126e577839c13f099251f5954b863a27eb9. Compilación, perfiles de diagnóstico, workerd, regresiones e integraciones aprobados. Sin instalable ni despliegue.

BATCH_META {"sourceLength":1068418,"sha256":"d42fcb37bed9b4854186a8db846efb7572a2783845a4c57746903ea024e9ed58","base":1381,"strict":1380,"t1":1379,"other":0,"accepted":1,"proposals":85,"trials":163,"remainingGroups":0}

BATCH_PATCH {"at":607355,"text":"/** @type {GLDSourceDb228} */ ","before":"','pending');});\n }\n async execute(body,","after":"db){\n  await this.recover(db);\n  if(body","group":"ports","label":"execute"}

## Lote validado 46700350530

Base: d02e4ad28037a5e5b7aacc162e594f90e69f05cf. Compilación, perfiles de diagnóstico, workerd, regresiones e integraciones aprobados. Sin instalable ni despliegue.

BATCH_META {"sourceLength":1068448,"sha256":"f29d8b34e7fe3c34249c3af2d76efb963fca16f57fd745dad19f4924b3dd4839","base":1380,"strict":1378,"t1":1377,"other":0,"accepted":3,"proposals":8,"trials":2,"remainingGroups":0}

BATCH_PATCH {"at":402,"text":"/** @typedef {{todas_provincias?:unknown,todas_ciudades?:unknown,provincias?:unknown,ciudades?:unknown}} GLDEfemPermissionConfig231 */\n/** @typedef {Record<string,unknown> & {EFEMERIDES_LOCAL?:GLDEfemPermissionConfig231,EFEMERIDES_PROVINCIAL?:GLDEfemPermissionConfig231}} GLDEfemPermissionMap231 */\n/** @typedef {Record<string,unknown> & {funcionalidades?:unknown,funcionalidades_config?:GLDEfemPermissionMap231}} GLDEfemPermissionAdmin231 */\n","before":"irestore.\nconst WORKER_VERSION = '222';\n","after":"/** @typedef {Record<string, unknown>} G","group":"efemerides-permisos231","label":"/** @typedef {Record<string, unknown>} GLDRecord228 */"}
BATCH_PATCH {"at":329511,"text":"/** @param {GLDEfemPermissionAdmin231|null|undefined} admin */\n","before":"iser_id=aid;\n  return { session: s };\n}\n","after":"function efemPermisos(admin){\n  const a=","group":"efemerides-permisos231","label":"function efemPermisos(admin"}
BATCH_PATCH {"at":490290,"text":"/** @param {GLDEfemPermissionAdmin231|null|undefined} admin */\n","before":"_id\") || url.searchParams.get(\"id\"));\n}\n","after":"function efemPermisos2(admin){\n  const a","group":"efemerides-permisos231","label":"function efemPermisos2(admin"}

## Lote validado 46703193625

Base: c4c7b8400f98a73c815b0fe9329056b285dc5c04. Compilación, perfiles de diagnóstico, workerd, regresiones e integraciones aprobados. Sin instalable ni despliegue.

BATCH_META {"sourceLength":1069017,"sha256":"95c0a7dcfa74ee8165425c8fffb3db53e1f303f147ccc7cc7efbe02eadc08be6","base":1378,"strict":1354,"t1":1353,"other":0,"accepted":12,"proposals":32,"trials":8,"remainingGroups":0}

BATCH_PATCH {"at":1884,"text":"/** @typedef {{cache:GLDCachePort228,cityId:unknown}} GLDCityRead231 */\n","before":"data?:unknown}} GLDKvWriteOptions228 */\n","after":"/** @typedef {Pick<ReturnType<typeof cre","group":"lecturas-publicas-ciudad231","label":"/** @typedef {Pick<ReturnType<typeof createCache>"}
BATCH_PATCH {"at":155626,"text":"/** @param {GLDCityRead231} options */\n","before":"map(s=>sedeConRedesComunes(s,cfg))};\n}\n\n","after":"async function getGuideCity({ cache, cit","group":"lecturas-publicas-ciudad231","label":"async function getGuideCity({ cache, cityId })"}
BATCH_PATCH {"at":160985,"text":"/** @param {GLDCityRead231} options */\n","before":"rue, ciudades_actualizadas: cities };\n}\n","after":"async function getPromosCity({ cache, ci","group":"lecturas-publicas-ciudad231","label":"async function getPromosCity({ cache, cityId })"}
BATCH_PATCH {"at":173821,"text":"/** @param {GLDCityRead231} options */\n","before":"ue, ciudades_actualizadas: targets };\n}\n","after":"async function getPublicityCity({ cache,","group":"lecturas-publicas-ciudad231","label":"async function getPublicityCity({ cache, cityId })"}
BATCH_PATCH {"at":176328,"text":"/** @param {GLDCityRead231} options */\n","before":"iudades_actualizadas: [...targets] };\n}\n","after":"async function getEfemCity({ cache, city","group":"lecturas-publicas-ciudad231","label":"async function getEfemCity({ cache, cityId })"}
BATCH_PATCH {"at":180621,"text":"/** @param {GLDCityRead231} options */\n","before":"ue, ciudades_actualizadas: targets };\n}\n","after":"async function getFarmCity({ cache, city","group":"lecturas-publicas-ciudad231","label":"async function getFarmCity({ cache, cityId })"}
BATCH_PATCH {"at":900,"text":"/** @typedef {{db:GLDSourceDb228,advertiserId:unknown,body:GLDRecord228}} GLDDeleteSede231 */\n","before":"ecord<string, unknown>} GLDRecord228 */\n","after":"/** @typedef {GLDRecord228 & {activo?:un","group":"baja-sedes231","label":"/** @typedef {GLDRecord228 & {activo?:unknown,participantes?"}
BATCH_PATCH {"at":261633,"text":"/** @param {GLDDeleteSede231} options */\n","before":" true, updated: true, sede_id: id4 };\n}\n","after":"async function commerceDeleteSede({ db, ","group":"baja-sedes231","label":"async function commerceDeleteSede({ db, advertiserId, body })"}
BATCH_PATCH {"at":439773,"text":"/** @param {GLDDeleteSede231} options */\n","before":"it wholeRevisionInternal(row)])))};\n\n}\n\n","after":"async function commerceDeleteSedeV3({db,","group":"baja-sedes231","label":"async function commerceDeleteSedeV3({db,advertiserId,body})"}
BATCH_PATCH {"at":1229,"text":"/** @typedef {{db:GLDSourceDb228,cache:GLDCachePort228,advertiserId:unknown,publicityId:unknown}} GLDDeletePublicity231 */\n","before":"iones:boolean}>} GLDValidityRules231 */\n","after":"/** @typedef {Pick<GLDCachePort228,'get'","group":"baja-publicidad231","label":"/** @typedef {Pick<GLDCachePort228,'get'|'put'>} GLDReadWriteCache231 */"}
BATCH_PATCH {"at":316842,"text":"/** @param {GLDDeletePublicity231} options */\n","before":"01({db,cache,advertiserId,ids:ids6});\n}\n","after":"async function publicityDeleteSafeV3({ d","group":"baja-publicidad231","label":"async function publicityDeleteSafeV3({ db, cache, advertiserId, publicityId })"}
BATCH_PATCH {"at":480471,"text":"/** @param {GLDDeletePublicity231} options */\n","before":"lyV101({db,cache,advertiserId,ids});\n}\n\n","after":"async function publicityDeleteSafeV4({db","group":"baja-publicidad231","label":"async function publicityDeleteSafeV4({db,cache,advertiserId,publicityId})"}

## Lote validado 46704241457

Base: 6ad8aced9fc8aa9e55c9de212708f0cb9ef19ea8. Compilación, perfiles de diagnóstico, workerd, regresiones e integraciones aprobados. Sin instalable ni despliegue.

BATCH_META {"sourceLength":1069675,"sha256":"607b6aa881ef48fef21ff0d634bc215d8ddf7a68b0e0035c9276076f62851a9d","base":1354,"strict":1300,"t1":1299,"other":0,"accepted":19,"proposals":36,"trials":10,"remainingGroups":0}

BATCH_PATCH {"at":2101,"text":"/** @typedef {{cache:GLDCachePort228,cityId:string,fecha?:string}} GLDCityDateRead231 */\n","before":"data?:unknown}} GLDKvWriteOptions228 */\n","after":"/** @typedef {{cache:GLDCachePort228,cit","group":"fechas-ciudad","label":"/** @typedef {{cache:GLDCachePort228,cityId:unknown}} GLDCityRead231 */"}
BATCH_PATCH {"at":178788,"text":"/** @param {GLDCityDateRead231} options */\n","before":" 7) + 1 === week;\n  }\n  return false;\n}\n","after":"async function efemeridesPublicV2({ cach","group":"fechas-ciudad","label":"async function efemeridesPublicV2("}
BATCH_PATCH {"at":222443,"text":"/** @param {GLDCityDateRead231} options */\n","before":" 7) + 1 === week;\n  }\n  return false;\n}\n","after":"async function efemeridesPublicV3({ cach","group":"fechas-ciudad","label":"async function efemeridesPublicV3("}
BATCH_PATCH {"at":234860,"text":"/** @param {GLDCityDateRead231} options */\n","before":"()\n      });\n    }\n  }\n  return rows;\n}\n","after":"async function farmTurnosPublicV3({ cach","group":"fechas-ciudad","label":"async function farmTurnosPublicV3("}
BATCH_PATCH {"at":1607,"text":"/** @typedef {{db:GLDSourceDb228,cache:GLDCachePort228,id:string,permisos:GLDEfemerideScope228}} GLDEfemMutation231 */\n","before":"ual'|'listCollection'>} GLDReadDb231 */\n","after":"/** @typedef {{efemerides_grl:unknown,ef","group":"mutaciones-efemerides","label":"/** @typedef {{efemerides_grl:unknown,"}
BATCH_PATCH {"at":323977,"text":"/** @param {GLDEfemMutation231} options */\n","before":"sting });\n  return { success: true };\n}\n","after":"async function efemDeleteV2({ db, cache,","group":"mutaciones-efemerides","label":"async function efemDeleteV2("}
BATCH_PATCH {"at":490189,"text":"/** @param {GLDEfemMutation231} options */\n","before":" { success: true, efemeride: saved };\n}\n","after":"async function efemDeleteV3({ db, cache,","group":"mutaciones-efemerides","label":"async function efemDeleteV3("}
BATCH_PATCH {"at":323469,"text":"/** @param {GLDEfemMutation231 & {activo:unknown}} options */\n","before":"wait db.get(\"efemerides_bis\", id4) };\n}\n","after":"async function efemToggleV2({ db, cache,","group":"mutaciones-efemerides","label":"async function efemToggleV2("}
BATCH_PATCH {"at":489472,"text":"/** @param {GLDEfemMutation231 & {activo:unknown}} options */\n","before":" { success: true, efemeride: saved };\n}\n","after":"async function efemToggleV3({ db, cache,","group":"mutaciones-efemerides","label":"async function efemToggleV3("}
BATCH_PATCH {"at":900,"text":"/** @typedef {{db:GLDSourceDb228,cache:GLDCachePort228}} GLDSyncPorts231 */\n","before":"ecord<string, unknown>} GLDRecord228 */\n","after":"/** @typedef {{db:GLDSourceDb228,adverti","group":"sincronizacion-territorial","label":"/** @typedef {{db:GLDSourceDb228,advertiserId:unknown,body:GLDRecord228}} GLDDeleteSede231 */"}
BATCH_PATCH {"at":179804,"text":"/** @param {GLDSyncPorts231 & {cycleId:unknown,previousCity?:string}} options */\n","before":"   return ad.localeCompare(bd);\n  });\n}\n","after":"async function syncFarmCycle({ db, cache","group":"sincronizacion-territorial","label":"async function syncFarmCycle("}
BATCH_PATCH {"at":175353,"text":"/** @param {GLDSyncPorts231 & {efemerideId:unknown,previous?:GLDRecord228|null}} options */\n","before":"(c.provincia_id);\n  }\n  return false;\n}\n","after":"async function syncEfemeride({ db, cache","group":"sincronizacion-territorial","label":"async function syncEfemeride("}
BATCH_PATCH {"at":317118,"text":"/** @param {Omit<GLDDeletePublicity231,'publicityId'> & {ids:unknown[]}} options */\n","before":" {return publicityContractV101(admin);}\n","after":"async function publicityActiveChangeV3({","group":"publicidad-activacion","label":"async function publicityActiveChangeV3("}
BATCH_PATCH {"at":480855,"text":"/** @param {Omit<GLDDeletePublicity231,'publicityId'> & {ids:unknown[],admin:GLDRecord228}} options */\n","before":"cache,advertiserId,body,config:cfg});\n}\n","after":"async function publicityActiveChangeV4({","group":"publicidad-activacion","label":"async function publicityActiveChangeV4("}
BATCH_PATCH {"at":1519,"text":"/** @typedef {GLDReadDb231 & {panelReadDb?:()=>GLDReadDb231}} GLDFarmPanelDb231 */\n/** @typedef {{db:GLDFarmPanelDb231,advertiserId:string,featureAllowed:(admin:GLDRecord228)=>boolean}} GLDFarmPanel231 */\n","before":"8,'get'|'put'>} GLDReadWriteCache231 */\n","after":"/** @typedef {Pick<GLDSourceDb228,'get'|","group":"panel-farmacias","label":"/** @typedef {Pick<GLDSourceDb228,'get'|'queryEqual'|'listCollection'>} GLDReadDb231 */"}
BATCH_PATCH {"at":324477,"text":"/** @param {GLDFarmPanel231} options */\n","before":"onstruccion/worker/modules/farmacias.js\n","after":"async function farmaciasPanelData({ db, ","group":"panel-farmacias","label":"async function farmaciasPanelData("}
BATCH_PATCH {"at":347013,"text":"/** @param {GLDFarmPanel231 & {cache:GLDCachePort228,allowedCityIds?:string[]}} options */\n","before":"b.nombre_ref||b.nombre_sede),\"es\"));\n}\n\n","after":"async function farmaciasPanelDataV3({db,","group":"panel-farmacias","label":"async function farmaciasPanelDataV3("}
BATCH_PATCH {"at":351344,"text":"/** @param {{db:GLDFarmPanelDb231,cache:GLDCachePort228,aid:string}} options */\n","before":" 403) };\n  }\n  return { session: s };\n}\n","after":"async function allowedFarmCities({ db, c","group":"panel-farmacias","label":"async function allowedFarmCities("}
BATCH_PATCH {"at":500463,"text":"/** @param {{db:GLDFarmPanelDb231,cache:GLDCachePort228,aid:string}} options */\n","before":"_id\") || url.searchParams.get(\"id\"));\n}\n","after":"async function allowedFarmCities2({ db, ","group":"panel-farmacias","label":"async function allowedFarmCities2("}

## Lote validado 46709684508

Base: d5635d0a6b6e56e0b8ee43e42fe679ac918f186f. Compilación, perfiles de diagnóstico, workerd, regresiones e integraciones aprobados. Sin instalable ni despliegue.

BATCH_META {"sourceLength":1071154,"sha256":"bdb5b87f3d87435b19ca98e81b71bee56f6c79a8b3baeb4a7b00f9b0ccf61c40","base":1300,"strict":1278,"t1":1277,"other":0,"accepted":10,"proposals":25,"trials":10,"remainingGroups":0}

BATCH_PATCH {"at":503167,"text":"/** @param {{db:Pick<GLDSourceDb228,'queryEqual'>,limit?:number}} options */\n","before":"known} */ v) => String(v ?? \"\").trim();\n","after":"async function pendingEventsV2({ db, lim","group":"moderacion","label":"async function pendingEventsV2("}
BATCH_PATCH {"at":640182,"text":"/** @param {{db:GLDFarmPanelDb231}} options */\n","before":"cludes(text82(value).toUpperCase()));\n}\n","after":"async function pendingAllV3({ db }) {\n  ","group":"moderacion","label":"async function pendingAllV3("}
BATCH_PATCH {"at":558241,"text":"/** @param {{cache:GLDReadWriteCache231,tipo:string,cityId?:string}} options */\n","before":"\"es\", { sensitivity: \"base\" });\n  });\n}\n","after":"async function listAdminCatalogV2({ cach","group":"catalogos","label":"async function listAdminCatalogV2("}
BATCH_PATCH {"at":568941,"text":"/** @param {{cache:GLDReadWriteCache231,db:GLDSourceDb228,reconstruir?:boolean}} options */\n","before":"m.activo!==false};\n }\n return result;\n}\n","after":"async function gldLeerPrecios162({cache,","group":"catalogos","label":"async function gldLeerPrecios162("}
BATCH_PATCH {"at":421511,"text":"/** @param {{cache:GLDCachePort228,subscriberId:unknown}} options */\n","before":"urn { success: true, changed: true };\n}\n","after":"async function removeSubscriberIndexV2({","group":"indices","label":"async function removeSubscriberIndexV2("}
BATCH_PATCH {"at":380800,"text":"/** @param {{cache:GLDCachePort228,patches:Map<string,GLDRecord228>}} options */\n","before":" });\n  return { success: true, row };\n}\n","after":"async function patchAdvertiserIndexRowsV","group":"indices","label":"async function patchAdvertiserIndexRowsV2("}
BATCH_PATCH {"at":420684,"text":"/** @param {{cache:GLDCachePort228,subscriber:GLDSubscriberView228}} options */\n","before":"re), \"es\", { sensitivity: \"base\" }));\n}\n","after":"async function upsertSubscriberIndexV2({","group":"indices","label":"async function upsertSubscriberIndexV2("}
BATCH_PATCH {"at":461722,"text":"/** @param {{db:GLDFarmPanelDb231,advertiserId:unknown}} options */\n","before":"known} */ v) => String(v ?? \"\").trim();\n","after":"async function promoListOwnV3({ db, adve","group":"panel-lectura","label":"async function promoListOwnV3("}
BATCH_PATCH {"at":432094,"text":"/** @param {{db:GLDFarmPanelDb231,advertiserId:string,catalogs:GLDRecord228}} options */\n","before":"vidad_ids\",\"accion_ids\",\"nodo_ids\"\n]);\n\n","after":"async function commercePanelDataV3({db,a","group":"panel-lectura","label":"async function commercePanelDataV3("}
BATCH_PATCH {"at":475814,"text":"/** @param {GLDSyncPorts231 & {advertiserId:string,action:string,activityId:string}} options */\n","before":"   updated: !!current && changed\n  };\n}\n","after":"async function activityActionV3({ db, ca","group":"actividad-acciones","label":"async function activityActionV3("}
