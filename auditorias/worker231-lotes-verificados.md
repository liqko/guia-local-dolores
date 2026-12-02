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

## Lote validado 46711299535

Base: 62b786c23d8c147e6d24ad935a82e17962aca853. Compilación, perfiles de diagnóstico, workerd, regresiones e integraciones aprobados. Sin instalable ni despliegue.

BATCH_META {"sourceLength":1071933,"sha256":"23bb66220ded1076887739fea8ed2677e48b98aecdb3a0f80c3e05cd713dff84","base":1278,"strict":1234,"t1":1233,"other":0,"accepted":16,"proposals":38,"trials":12,"remainingGroups":0}

BATCH_PATCH {"at":283241,"text":"/** @type {GLDRecord228[]|null|undefined} */ ","before":"ows */\nfunction freeDuplicateMatchesV75(","after":"rows,/** @type {GLDRecord228} */ data){\n","group":"duplicados-eventos","label":"rows,/** @type {GLDRecord228} */ data){\n const city=text30"}
BATCH_PATCH {"at":900,"text":"/** @typedef {GLDFarmPanelDb231 & {cachedPanelRows?:(collection:string,field:string,value:unknown)=>Promise<GLDRecord228[]|null>,notePanelCacheCheck?:(entry:object)=>void}} GLDDuplicateDb231 */\n/** @typedef {{db:GLDDuplicateDb231,advertiserId:string,data:GLDRecord228}} GLDDuplicateEvent231 */\n","before":"ecord<string, unknown>} GLDRecord228 */\n","after":"/** @typedef {{db:GLDSourceDb228,cache:G","group":"duplicados-eventos","label":"/** @typedef {{db:GLDSourceDb228,cache:GLDCachePort228}} GLDSyncPorts231 */"}
BATCH_PATCH {"at":283715,"text":"/** @param {GLDDuplicateEvent231} options */\n","before":"e.lugar_texto)===place))).slice(0,5);\n}\n","after":"async function eventDuplicateCheckV75({d","group":"duplicados-eventos","label":"async function eventDuplicateCheckV75("}
BATCH_PATCH {"at":284333,"text":"/** @param {GLDDuplicateEvent231} options */\n","before":"eventos','ciudad_id',city,500),data);\n}\n","after":"async function similarFree({db,advertise","group":"duplicados-eventos","label":"async function similarFree("}
BATCH_PATCH {"at":342511,"text":"/** @param {Omit<GLDDuplicateEvent231,'data'> & {payload:GLDRecord228}} options */\n","before":"s_free: enriched.filter(isFree2)\n  };\n}\n","after":"async function checkFreeDuplicatesV2({db","group":"duplicados-eventos","label":"async function checkFreeDuplicatesV2("}
BATCH_PATCH {"at":163568,"text":"/** @param {{cache:Pick<GLDCachePort228,'get'>,type:string,id:unknown,current:GLDRecord228,load:()=>Promise<unknown>}} options */\n","before":"|| row?.actualizado_en || row?.creado);\n","after":"async function getPreparedRelationsV1({ ","group":"relaciones-lectura","label":"async function getPreparedRelationsV1("}
BATCH_PATCH {"at":1595,"text":"/** @typedef {GLDSourceDb228 & {panelReadDb?:(scope?:{advertiserId?:string})=>GLDSourceDb228,rememberPanelRows?:(collection:string,rows:unknown)=>void}} GLDCommerceDb231 */\n/** @typedef {{db:GLDCommerceDb231,cache:GLDCachePort228,advertiserId:string,body:GLDRecord228}} GLDCommerceWrite231 */\n","before":"8,'get'|'put'>} GLDReadWriteCache231 */\n","after":"/** @typedef {GLDReadDb231 & {panelReadD","group":"comercio-datos","label":"/** @typedef {GLDReadDb231 & {panelReadDb?"}
BATCH_PATCH {"at":258358,"text":"/** @param {GLDCommerceWrite231} options */\n","before":"a '+max+' caracteres de carga.');\n }\n}\n\n","after":"async function commerceSetDatos({ db, ca","group":"comercio-datos","label":"async function commerceSetDatos("}
BATCH_PATCH {"at":262076,"text":"/** @param {GLDDeleteSede231} options */\n","before":"length,id:advertiserId,sedes:saved};\n}\n\n","after":"async function commerceSetRelacionesSede","group":"comercio-datos","label":"async function commerceSetRelacionesSede("}
BATCH_PATCH {"at":319566,"text":"/** @param {{db:GLDFarmPanelDb231,permisos:(advertiserId:string)=>Promise<GLDEfemerideScope228>,advertiserId:string,canSee:(row:GLDRecord228,p:GLDEfemerideScope228)=>boolean}} options */\n","before":"nstruccion/worker/modules/efemerides.js\n","after":"async function efemeridesPanelData({ db,","group":"permisos-lectura","label":"async function efemeridesPanelData("}
BATCH_PATCH {"at":312240,"text":"/** @param {GLDSyncPorts231 & {advertiserId:string,h:GLDRecord228}} options */\n","before":"UpperCase()).includes(\"ACTIVIDADES\");\n}\n","after":"async function validateSchedule({ db, ca","group":"validacion-ubicaciones","label":"async function validateSchedule("}
BATCH_PATCH {"at":466978,"text":"/** @param {GLDSyncPorts231 & {advertiserId:string,h:GLDRecord228}} options */\n","before":"UpperCase()).includes(\"ACTIVIDADES\");\n}\n","after":"async function validateHorario({ db, cac","group":"validacion-ubicaciones","label":"async function validateHorario("}
BATCH_PATCH {"at":276177,"text":"/** @param {GLDSyncPorts231 & {advertiserId:string,row:GLDRecord228,fallbackCity?:string,allowVirtualLinkless?:boolean}} options */\n","before":".ciudad_id || c.id) === text30(cid));\n}\n","after":"async function validateLocation({ db, ca","group":"validacion-ubicaciones","label":"async function validateLocation("}
BATCH_PATCH {"at":274685,"text":"/** @param {GLDDeleteSede231 & {cache:GLDCachePort228,body:GLDRecord228 & {payload?:GLDRecord228}}} options */\n","before":" true, promo_id: id4, promo: saved };\n}\n","after":"async function promoDeleteV2({ db, cache","group":"promociones-baja","label":"async function promoDeleteV2("}
BATCH_PATCH {"at":93754,"text":"/** @param {GLDRecord228 & {administracion_publicacion?:{estado?:string}}|null|undefined} row */\n","before":"ity, primary]) => ({city, primary}));\n}\n","after":"function publicationAuthority(row) {\n  r","group":"publicacion-autoridad","label":"function publicationAuthority(row)"}
BATCH_PATCH {"at":93854,"text":"/** @param {{options?:GLDWriteOptions228 & Partial<Record<typeof PUBLICATION_AUTHORITY_WRITE,boolean>>,patch?:GLDRecord228,remove?:boolean}} entry @param {GLDRecord228 & {administracion_publicacion?:{estado?:string}}|null|undefined} current */\n","before":"acion_publicacion?.estado || 'LIBRE';\n}\n","after":"function checkPublicationWrite(entry, cu","group":"publicacion-autoridad","label":"function checkPublicationWrite(entry, current)"}

## Lote validado 46712833672

Base: 78f41d8f3af3284fbae70e74e365e92a044b464f. Compilación, perfiles de diagnóstico, workerd, regresiones e integraciones aprobados. Sin instalable ni despliegue.

BATCH_META {"sourceLength":1073882,"sha256":"f13361e92e663f22995e90859f803b13de8da0130c17bed6bb4c087fbeb5e879","base":1234,"strict":1195,"t1":1194,"other":0,"accepted":13,"proposals":23,"trials":5,"remainingGroups":0}

BATCH_PATCH {"at":157831,"text":"/** @param {{url:URL,cache:GLDCachePort228,at?:number}} options */\n","before":" reconstruccion/worker/modules/guide.js\n","after":"async function guidePublic({ url, cache,","group":"lectura-publica","label":"async function guidePublic("}
BATCH_PATCH {"at":171531,"text":"/** @param {{cache:Pick<GLDCachePort228,'get'>,cityId:unknown,at?:number|null}} options */\n","before":"rue, ciudades_actualizadas: cities };\n}\n","after":"async function getEventsCityV2({ cache, ","group":"lectura-publica","label":"async function getEventsCityV2("}
BATCH_PATCH {"at":2265,"text":"/** @typedef {GLDFarmPanelDb231 & {commerceMasterRead209?:(advertiserId:unknown)=>Promise<GLDRecord228|null>}} GLDPanelMasterDb231 */\n/** @typedef {{db:GLDPanelMasterDb231,cache:GLDCachePort228,advertiserId:string}} GLDPanelRead231 */\n","before":"()=>GLDReadDb231}} GLDFarmPanelDb231 */\n","after":"/** @typedef {{db:GLDFarmPanelDb231,adve","group":"paneles-comerciales","label":"/** @typedef {{db:GLDFarmPanelDb231,advertiserId:string,featureAllowed:"}
BATCH_PATCH {"at":266611,"text":"/** @param {GLDPanelRead231 & {cupoFromAdmin:(admin:GLDRecord228)=>number}} options */\n","before":" return \"PRO-\" + crypto.randomUUID();\n}\n","after":"async function promosPanelDataV2({ db, c","group":"paneles-comerciales","label":"async function promosPanelDataV2("}
BATCH_PATCH {"at":311076,"text":"/** @param {GLDPanelRead231 & {featureAllowed:(admin:GLDRecord228)=>boolean,cupoMax:(admin:GLDRecord228)=>number}} options */\n","before":"struccion/worker/modules/actividades.js\n","after":"async function actividadesPanelData({ db","group":"paneles-comerciales","label":"async function actividadesPanelData("}
BATCH_PATCH {"at":342299,"text":"/** @param {GLDPanelRead231 & {featureEnabled:(admin:GLDRecord228,name:string)=>boolean,cupo:(admin:GLDRecord228,name:string)=>number}} options */\n","before":"e && e.nivel).toUpperCase() === \"FREE\";\n","after":"async function eventsPanelDataV2({ db, c","group":"paneles-comerciales","label":"async function eventsPanelDataV2("}
BATCH_PATCH {"at":311708,"text":"/** @type {(GLDRecord228 & {horarios:unknown})[]} */\n  ","before":"],advertiser=master.advertiser.datos;\n  ","after":"const conHorarios = await Promise.all(ac","group":"paneles-comerciales","label":"const conHorarios = await Promise.all(actividades.map"}
BATCH_PATCH {"at":1194,"text":"/** @typedef {{env:GLDRecord228,request:Request,cache:GLDReadWriteCache231}} GLDTerritoryContext231 */\n","before":":GLDRecord228}} GLDDuplicateEvent231 */\n","after":"/** @typedef {{db:GLDSourceDb228,cache:G","group":"territorio-administrativo","label":"/** @typedef {{db:GLDSourceDb228,cache:GLDCachePort228}} GLDSyncPorts231 */"}
BATCH_PATCH {"at":121615,"text":"/** @param {GLDTerritoryContext231 & {db:Pick<GLDSourceDb228,'patch'|'get'>,idFromPath?:string}} options */\n","before":"son({ success: true, ...packet(p) });\n}\n","after":"async function saveCountry({ env, reques","group":"territorio-administrativo","label":"async function saveCountry("}
BATCH_PATCH {"at":123049,"text":"/** @param {GLDTerritoryContext231 & {db:Pick<GLDSourceDb228,'patch'|'get'>,idFromPath?:string}} options */\n","before":"json({ success: true, pais: saved });\n}\n","after":"async function saveProvince({ env, reque","group":"territorio-administrativo","label":"async function saveProvince("}
BATCH_PATCH {"at":124804,"text":"/** @param {GLDTerritoryContext231 & {db:Pick<GLDSourceDb228,'patch'|'get'>,idFromPath?:string}} options */\n","before":"{ success: true, provincia: saved });\n}\n","after":"async function saveCity({ env, request: ","group":"territorio-administrativo","label":"async function saveCity("}
BATCH_PATCH {"at":121278,"text":"/** @param {{env:GLDRecord228,request:Request,cache:Pick<GLDCachePort228,'get'>}} options */\n","before":"son({ success: true, ...packet(p) });\n}\n","after":"async function territoryAdmin({ env, req","group":"territorio-administrativo","label":"async function territoryAdmin("}
BATCH_PATCH {"at":154945,"text":"/** @param {GLDTerritoryContext231 & {db:Pick<GLDSourceDb228,'listCollection'>}} options */\n","before":"s)||0)+1;await store.put(key,job);\n }\n}\n","after":"async function rebuildTerritoryRaw138({ ","group":"territorio-administrativo","label":"async function rebuildTerritoryRaw138("}

## Lote validado 46717087129

Base: c17492e424427e6a0276dc6605b417681d079fc5. Compilación, perfiles de diagnóstico, workerd, regresiones e integraciones aprobados. Sin instalable ni despliegue.

BATCH_META {"sourceLength":1075302,"sha256":"2dc7b36d8baf33f708fa9c09dfd3a00f648ff52e532ab22ef22d7c27bccfc6b1","base":1195,"strict":1180,"t1":1179,"other":0,"accepted":12,"proposals":12,"trials":2,"remainingGroups":0}

BATCH_PATCH {"at":1373,"text":"/** @typedef {GLDRecord228 & {icono?:string,nombre?:string,vigencia_con_titular_modo?:string,vigencia_sin_titular_modo?:string,vigencia_con_titular_dias?:number,vigencia_sin_titular_dias?:number}} GLDCatalogItem231 */\n","before":"he:GLDCachePort228}} GLDSyncPorts231 */\n","after":"/** @typedef {{db:GLDSourceDb228,adverti","group":"catalogos-escritura","label":"/** @typedef {{db:GLDSourceDb228,advertiserId:unknown,body:GLDRecord228}} GLDDeleteSede231 */","remove":0}
BATCH_PATCH {"at":563541,"text":"/** @param {GLDSyncPorts231 & {tipo:string,item:GLDCatalogItem231,cityId?:string}} options */\n","before":"iserValidityRules155(rows) } : {}) };\n}\n","after":"async function saveAdminCatalogV2({ db, ","group":"catalogos-escritura","label":"async function saveAdminCatalogV2(","remove":0}
BATCH_PATCH {"at":565316,"text":"/** @type {string|undefined} */ (item[p+'_modo']),d=/** @type {number|undefined} */ (item[p+'_dias']),mode=m??current?.[p+'_modo'];","before":"'vigencia_sin_titular']){\n      const m=","after":"item[p+'_modo'],d=item[p+'_dias'],mode=m","group":"catalogos-escritura","label":"item[p+'_modo'],d=item[p+'_dias'],mode=m??current?.[p+'_modo'];","remove":63}
BATCH_PATCH {"at":3515,"text":"/** @typedef {{path:string,request:Request,url:URL,cache:GLDCachePort228,db?:GLDSourceDb228|Record<string,()=>Promise<never>>,cityBookCutoff?:number,publicVisibilityOnly?:boolean}} GLDPublicRoute231 */\n","before":"g,fecha?:string}} GLDCityDateRead231 */\n","after":"/** @typedef {{cache:GLDCachePort228,cit","group":"rutas-publicas","label":"/** @typedef {{cache:GLDCachePort228,cityId:unknown}} GLDCityRead231 */","remove":0}
BATCH_PATCH {"at":184319,"text":"/** @param {GLDPublicRoute231} options */\n","before":"us ? json(r, r.status) : publicJson(r);\n","after":"async function routePublicV4({ path, req","group":"rutas-publicas","label":"async function routePublicV4(","remove":0}
BATCH_PATCH {"at":193565,"text":"/** @param {GLDPublicRoute231} ctx */\n","before":"lter(active3),\n    source: \"kv\"\n  };\n}\n\n","after":"async function routePublicV5(ctx) {\n  co","group":"rutas-publicas","label":"async function routePublicV5(","remove":0}
BATCH_PATCH {"at":197488,"text":"/** @param {GLDPublicRoute231} ctx */\n","before":"cado y sus validaciones independientes.\n","after":"async function routePublicV6(ctx) {\n  re","group":"rutas-publicas","label":"async function routePublicV6(","remove":0}
BATCH_PATCH {"at":203979,"text":"/** @param {GLDPublicRoute231} ctx */\n","before":"known} */ v) => String(v ?? \"\").trim();\n","after":"async function routePublicV7(ctx) {\n  co","group":"rutas-publicas","label":"async function routePublicV7(","remove":0}
BATCH_PATCH {"at":218060,"text":"/** @param {GLDPublicRoute231} ctx */\n","before":"known} */ v) => String(v ?? \"\").trim();\n","after":"async function routePublicV9(ctx) {\n  co","group":"rutas-publicas","label":"async function routePublicV9(","remove":0}
BATCH_PATCH {"at":225833,"text":"/** @param {GLDPublicRoute231} ctx */\n","before":"known} */ v) => String(v ?? \"\").trim();\n","after":"async function routePublicV10(ctx) {\n  c","group":"rutas-publicas","label":"async function routePublicV10(","remove":0}
BATCH_PATCH {"at":238629,"text":"/** @param {GLDPublicRoute231} ctx */\n","before":"known} */ v) => String(v ?? \"\").trim();\n","after":"async function routePublicV12(ctx) {\n  c","group":"rutas-publicas","label":"async function routePublicV12(","remove":0}
BATCH_PATCH {"at":572950,"text":"/** @overload @param {{cache:GLDReadWriteCache231,db?:GLDSourceDb228|Record<string,()=>Promise<never>>,reconstruir:false}} options @returns {ReturnType<GLDCachePort228['get']>} */\n/** @overload @param {{cache:GLDReadWriteCache231,db:GLDSourceDb228,reconstruir?:boolean}} options @returns {ReturnType<GLDCachePort228['get']>} */\n","before":"m.activo!==false};\n }\n return result;\n}\n","after":"/** @param {{cache:GLDReadWriteCache231,","group":"rutas-publicas","label":"/** @param {{cache:GLDReadWriteCache231,db:GLDSourceDb228,reconstruir?:boolean}} options */","remove":0}

## Lote validado 46720212755

Base: 9c7c3329c6838af27c5aa98603e47a494f329edb. Compilación, perfiles de diagnóstico, workerd, regresiones e integraciones aprobados. Sin instalable ni despliegue.

BATCH_META {"sourceLength":1076482,"sha256":"d5356af2988a881e616063068c938ef52628d9d0c9d46b90814e85affef9cbf3","base":1180,"strict":1132,"t1":1131,"other":0,"accepted":15,"proposals":23,"trials":7,"remainingGroups":0}

BATCH_PATCH {"at":1297,"text":"/** @typedef {{env:GLDRecord228,request:Request}} GLDSubscriberSession231 */\n/** @typedef {GLDSubscriberSession231 & {db:GLDSourceDb228}} GLDSubscriberAccess231 */\n/** @typedef {GLDSubscriberAccess231 & {body:GLDRecord228}} GLDSubscriberMutation231 */\n/** @typedef {GLDSourceDb228 & {cachedSubscriberProjection:(sid:string)=>Promise<GLDSubscriberView228|null>}} GLDSubscriberProjectionDb231 */\n","before":"iteCache231}} GLDTerritoryContext231 */\n","after":"/** @typedef {{db:GLDSourceDb228,cache:G","group":"suscriptores-perfil","label":"/** @typedef {{db:GLDSourceDb228,cache:GLDCachePort228}} GLDSyncPorts231 */","remove":0}
BATCH_PATCH {"at":254173,"text":"/** @param {GLDSubscriberSession231} options */\n","before":"t: true,\n    source: \"firestore\"\n  };\n}\n","after":"async function subscriberSession({ env, ","group":"suscriptores-perfil","label":"async function subscriberSession(","remove":0}
BATCH_PATCH {"at":408539,"text":"/** @param {GLDSubscriberSession231 & {db:GLDSubscriberProjectionDb231}} options */\n","before":", suscriptor: publicProfile(saved) };\n}\n","after":"async function getSubscriberProfileV2({ ","group":"suscriptores-perfil","label":"async function getSubscriberProfileV2(","remove":0}
BATCH_PATCH {"at":408934,"text":"/** @param {GLDSubscriberSession231 & {db:GLDSubscriberProjectionDb231,body:GLDRecord228}} options */\n","before":"ue, suscriptor: publicProfile(doc) };\n}\n","after":"async function updateSubscriberProfileV2","group":"suscriptores-perfil","label":"async function updateSubscriberProfileV2(","remove":0}
BATCH_PATCH {"at":410890,"text":"/** @param {GLDSubscriberMutation231 & {cache:GLDCachePort228}} options */\n","before":", suscriptor: publicProfile(saved) };\n}\n","after":"async function updateSubscriberCityV2({ ","group":"suscriptores-perfil","label":"async function updateSubscriberCityV2(","remove":0}
BATCH_PATCH {"at":411674,"text":"/** @param {GLDSubscriberMutation231} options */\n","before":", suscriptor: publicProfile(saved) };\n}\n","after":"async function changeSubscriberPasswordV","group":"suscriptores-perfil","label":"async function changeSubscriberPasswordV2(","remove":0}
BATCH_PATCH {"at":412630,"text":"/** @param {GLDSubscriberAccess231} options */\n","before":"ve actualizada. Volvé a ingresar.\" };\n}\n","after":"async function deleteSubscriberAccountV2","group":"suscriptores-perfil","label":"async function deleteSubscriberAccountV2(","remove":0}
BATCH_PATCH {"at":432783,"text":"/** @param {GLDSubscriberMutation231} options */\n","before":"known} */ v) => String(v ?? \"\").trim();\n","after":"async function deleteSubscriberAccountSe","group":"suscriptores-perfil","label":"async function deleteSubscriberAccountSecureV2(","remove":0}
BATCH_PATCH {"at":413384,"text":"/** @param {{env:GLDRecord228,body:GLDRecord228}} options */\n","before":" deleted: true, suscriptor_id: sid };\n}\n","after":"async function recoveryBridgeV2({ env, b","group":"suscriptores-correo","label":"async function recoveryBridgeV2(","remove":0}
BATCH_PATCH {"at":426522,"text":"/** @param {GLDSyncPorts231 & {env:GLDRecord228,body:GLDRecord228}} options */\n","before":"nown} */ v) => text51(v).toLowerCase();\n","after":"async function subscriberMailBridgeV2({ ","group":"suscriptores-correo","label":"async function subscriberMailBridgeV2(","remove":0}
BATCH_PATCH {"at":404328,"text":"/** @param {{env:GLDRecord228,request:Request,db:unknown,body:GLDRecord228}} options */\n","before":"sion.sid),{action:'list',tipo:type});\n}\n","after":"async function addFavoriteV2({env,reques","group":"favoritos-rutas","label":"async function addFavoriteV2(","remove":0}
BATCH_PATCH {"at":404602,"text":"/** @param {{env:GLDRecord228,request:Request,db:unknown,body:GLDRecord228}} options */\n","before":"mbre_ref,ciudad_id:body?.ciudad_id});\n}\n","after":"async function removeFavoriteV2({env,req","group":"favoritos-rutas","label":"async function removeFavoriteV2(","remove":0}
BATCH_PATCH {"at":404132,"text":"/** @param {{env:GLDRecord228,request:Request,db:unknown,type?:string}} options */\n","before":"[...rows.values()]});\n  return value;\n}\n","after":"async function listFavoritesV2({env,requ","group":"favoritos-rutas","label":"async function listFavoritesV2(","remove":0}
BATCH_PATCH {"at":557108,"text":"/** @param {{id:string,env:GLDRecord228,report:GLDHttpReport228}} options */\n","before":"04(env,id,'gh-detail-invalidate204');\n}\n","after":"async function adminAdvertiserDetailV2({","group":"administracion-consultas","label":"async function adminAdvertiserDetailV2(","remove":0}
BATCH_PATCH {"at":554481,"text":"/** @param {{cache:GLDCachePort228,url:URL,env:GLDRecord228}} options */\n","before":"earchParams.get(\"offset\")):null\n  });\n}\n","after":"async function adminSearchSubscribersV2(","group":"administracion-consultas","label":"async function adminSearchSubscribersV2(","remove":0}

## Lote validado 46720890830

Base: 7973390760318fffdc3219d23429d422ca1fde7d. Compilación, perfiles de diagnóstico, workerd, regresiones e integraciones aprobados. Sin instalable ni despliegue.

BATCH_META {"sourceLength":1077879,"sha256":"785cea79fa335b75736f9c769ff56e179f876191f8b0a63a96c806353ddf2eac","base":1132,"strict":1101,"t1":1100,"other":0,"accepted":9,"proposals":9,"trials":3,"remainingGroups":0}

BATCH_PATCH {"at":2980,"text":"/** @typedef {{db:GLDFarmPanelDb231,cache:GLDCachePort228,advertiserId:string,cupoFromAdmin:(admin:GLDRecord228)=>number}} GLDPromoQuota231 */\n","before":"()=>GLDReadDb231}} GLDFarmPanelDb231 */\n","after":"/** @typedef {GLDFarmPanelDb231 & {comme","group":"promociones-gestion","label":"/** @typedef {GLDFarmPanelDb231 & {commerceMasterRead209?","remove":0}
BATCH_PATCH {"at":270982,"text":"/** @param {GLDPromoQuota231 & {excludeId?:string}} options */\n","before":"logo_categoria: text29(cat.logo)\n  };\n}\n","after":"async function quota({ db, cache, advert","group":"promociones-gestion","label":"async function quota(","remove":0}
BATCH_PATCH {"at":269788,"text":"/** @param {{db:Pick<GLDSourceDb228,'queryEqual'>,cache:Pick<GLDCachePort228,'get'>,advertiserId:string,data:GLDRecord228}} options */\n","before":"poGuardado(cupoFromAdmin(admin))\n  };\n}\n","after":"async function validateContext({ db, cac","group":"promociones-gestion","label":"async function validateContext(","remove":0}
BATCH_PATCH {"at":272674,"text":"/** @param {GLDSyncPorts231 & {advertiserId:string,body:GLDRecord228 & {payload?:GLDRecord228},cupoFromAdmin:(admin:GLDRecord228)=>number}} options */\n","before":"hasta '+maxOtros+' caracteres.',400);\n}\n","after":"async function promoCreateV2({ db, cache","group":"promociones-gestion","label":"async function promoCreateV2(","remove":0}
BATCH_PATCH {"at":274700,"text":"/** @param {GLDSyncPorts231 & {advertiserId:string,body:GLDRecord228 & {payload?:GLDRecord228},cupoFromAdmin:(admin:GLDRecord228)=>number}} options */\n","before":"turn { success: true, promo: saved };\n}\n","after":"async function promoUpdateV2({ db, cache","group":"promociones-gestion","label":"async function promoUpdateV2(","remove":0}
BATCH_PATCH {"at":370629,"text":"/** @param {GLDSyncPorts231 & {advertiserId:unknown,affectedCityIds?:string[],confirmed?:{advertiser:GLDRecord228|null,admin:GLDRecord228|null,sedes:GLDRecord228[]}}} options */\n","before":"  img10: text41(s.img10)\n    }))\n  };\n}\n","after":"async function syncGuideAdvertiserV2({ d","group":"guia-proyecciones","label":"async function syncGuideAdvertiserV2(","remove":0}
BATCH_PATCH {"at":458990,"text":"/** @param {{cache:GLDReadWriteCache231,advertiserId:unknown,patch:GLDRecord228|null}} options */\n","before":").filter(Boolean);\n  }\n  return out2;\n}\n","after":"async function patchGuideAdvertiserDataF","group":"guia-proyecciones","label":"async function patchGuideAdvertiserDataFromCacheV2(","remove":0}
BATCH_PATCH {"at":347361,"text":"/** @param {GLDPanelRead231 & {featureEnabled:(admin:GLDRecord228)=>boolean,configFromAdmin:(admin:GLDRecord228)=>ReturnType<typeof publicityContractV101>}} options */\n","before":"{unknown} */ v)=>String(v??\"\").trim();\n\n","after":"async function publicidadPanelDataV2({db","group":"publicidad-panel","label":"async function publicidadPanelDataV2(","remove":0}
BATCH_PATCH {"at":347973,"text":"/** @type {(GLDRecord228 & {media:unknown,segmentacion:unknown,estado_efectivo:string})[]} */\n  ","before":"e no tiene PUBLICIDAD habilitada.\"};\n\n  ","after":"const publicidades=await Promise.all(doc","group":"publicidad-panel","label":"const publicidades=await Promise.all(docs.filter(p=>publicationAuthority(p)!=='ELIMINADA')","remove":0}

## Lote validado 46721373189

Base: f8d80baba6f602c97b22b5e9554ca782f5714ac7. Compilación, perfiles de diagnóstico, workerd, regresiones e integraciones aprobados. Sin instalable ni despliegue.

BATCH_META {"sourceLength":1079062,"sha256":"93f6a0cab7996993ca25861b55ba274fecb3a03e749a17ebec6e09ee807973dd","base":1101,"strict":1066,"t1":1065,"other":0,"accepted":16,"proposals":38,"trials":12,"remainingGroups":0}

BATCH_PATCH {"at":4270,"text":"/** @typedef {{path:string,request:Request,url:URL,env:GLDRecord228,db:GLDSourceDb228,cache:GLDCachePort228,report:GLDHttpReport228}} GLDAdminRoute231 */\n","before":"g,fecha?:string}} GLDCityDateRead231 */\n","after":"/** @typedef {{path:string,request:Reque","group":"rutas-admin","label":"/** @typedef {{path:string,request:Request,url:URL,cache:GLDCachePort228,db?:GLDSourceDb228","remove":0}
BATCH_PATCH {"at":512791,"text":"/** @param {GLDAdminRoute231} options */\n","before":" request2);\n  return a.ok ? a : null;\n}\n","after":"async function routeAdminV3({ path, requ","group":"rutas-admin","label":"async function routeAdminV3(","remove":0}
BATCH_PATCH {"at":537893,"text":"/** @param {GLDAdminRoute231} ctx */\n","before":"known} */ v) => String(v ?? \"\").trim();\n","after":"async function routeAdminV4(ctx) {\n  con","group":"rutas-admin","label":"async function routeAdminV4(","remove":0}
BATCH_PATCH {"at":544844,"text":"/** @param {GLDAdminRoute231} ctx */\n","before":" writes, firestore_writes: writes };\n}\n\n","after":"async function routeAdminV5(ctx) {\n  con","group":"rutas-admin","label":"async function routeAdminV5(","remove":0}
BATCH_PATCH {"at":552666,"text":"/** @param {GLDAdminRoute231} ctx */\n","before":"DMIN\", \"ADMIN_LOCAL\"].includes(role);\n}\n","after":"async function routeAdminV6(ctx) {\n  con","group":"rutas-admin","label":"async function routeAdminV6(","remove":0}
BATCH_PATCH {"at":555778,"text":"/** @param {GLDAdminRoute231} ctx */\n","before":"known} */ v) => String(v ?? \"\").trim();\n","after":"async function routeAdminV7(ctx) {\n  con","group":"rutas-admin","label":"async function routeAdminV7(","remove":0}
BATCH_PATCH {"at":559934,"text":"/** @param {GLDAdminRoute231} ctx */\n","before":"DetailV2({ db, subscriberId: id4 });\n}\n\n","after":"async function routeAdminV8(ctx) {\n  con","group":"rutas-admin","label":"async function routeAdminV8(","remove":0}
BATCH_PATCH {"at":639528,"text":"/** @param {GLDAdminRoute231} ctx */\n","before":"t80(auth && auth.rol).toUpperCase());\n}\n","after":"async function routeAdminV9(ctx) {\n  con","group":"rutas-admin","label":"async function routeAdminV9(","remove":0}
BATCH_PATCH {"at":646474,"text":"/** @param {GLDAdminRoute231} ctx */\n","before":"gth : 0\n    },\n    source: \"kv\"\n  };\n}\n\n","after":"async function routeAdminV10(ctx) {\n  co","group":"rutas-admin","label":"async function routeAdminV10(","remove":0}
BATCH_PATCH {"at":671366,"text":"/** @param {GLDAdminRoute231} ctx */\n","before":"al:supportRows.length}},version:195};\n}\n","after":"async function routeAdminV11(ctx) {\n  co","group":"rutas-admin","label":"async function routeAdminV11(","remove":0}
BATCH_PATCH {"at":258729,"text":"/** @param {{db?:unknown,cache:GLDCachePort228,advertiserId:unknown,catalogs?:ReturnType<typeof getCommerceCatalogs> extends Promise<infer C>?C:never}} options */\n","before":"staciones).filter(active3)\n    }\n  };\n}\n","after":"async function commerceLoadLimitsV153({d","group":"comercio-limites","label":"async function commerceLoadLimitsV153(","remove":0}
BATCH_PATCH {"at":475782,"text":"/** @param {GLDSyncPorts231 & {advertiserId:string,body:GLDRecord228 & {payload?:GLDRecord228}}} options */\n","before":"ísico necesita nombre y dirección.');\n}\n","after":"async function activitySaveV3({ db, cach","group":"actividades-guardado","label":"async function activitySaveV3(","remove":0}
BATCH_PATCH {"at":461076,"text":"/** @param {{cache:GLDCachePort228,advertiserId:unknown,savedSedes?:GLDRecord228[],deletedSedeId?:string}} options */\n","before":" updated: true, firestore_reads: 0 };\n}\n","after":"async function patchGuideAdvertiserSedes","group":"guia-sedes-proyeccion","label":"async function patchGuideAdvertiserSedesFromCacheV2(","remove":0}
BATCH_PATCH {"at":251797,"text":"/** @param {{env:GLDRecord228,db:Pick<GLDSourceDb228,'get'|'queryEqual'>,body:GLDRecord228}} options */\n","before":"27(x).toUpperCase()).filter(Boolean);\n}\n","after":"async function subscriberLogin({ env, db","group":"login-basico","label":"async function subscriberLogin(","remove":0}
BATCH_PATCH {"at":554299,"text":"/** @param {GLDSyncPorts231 & {env:GLDRecord228,request:Request}} options */\n","before":"on/worker/maintenance/rebuild-all-v2.js\n","after":"async function rebuildAllReadModelsV2({ ","group":"mantenimiento","label":"async function rebuildAllReadModelsV2(","remove":0}
BATCH_PATCH {"at":510914,"text":"/** @param {GLDSyncPorts231 & {eventId:string,decision:string,moderatorId:string,auth:GLDRecord228}} options */\n","before":"t69(e.estado_moderacion)\n    }))\n  };\n}\n","after":"async function resolveEventModerationV2(","group":"moderacion-eventos","label":"async function resolveEventModerationV2(","remove":0}

## Continuación de la ejecución 46721373189

- Base validada: `a168eb8cfe442717b8f1b51ce11de11121b8b0aa`. Se cotejó la fuente de main en `b82de21a93e33f21ce69ca301a5cb446d79258c4` (blob `2a96f57f9884e8f52ffae58a9b9074e563da72ae`). La rama de trabajo conserva la composición específica del Worker 231.
- **Rutas del panel**. Se tipó su contexto común y se conservó la comparación exacta entre los identificadores recibidos y las publicidades activas. El control sigue precediendo a cualquier mutación.
- **Sedes comerciales**. Se distinguieron los campos dinámicos de los tres campos obligatorios del parche. La eliminación de `__id` sigue ocurriendo antes de cada escritura.
- **Datos comerciales V3**. El normalizador de redes y web recibe un valor sin validar y lo trata como registro después del control de forma preexistente. Conserva la normalización y los rechazos.
- **Base privada de Guía**. Se declaró el resultado del método opcional del caché de forma independiente. Las lecturas de origen, el resultado nulo y la escritura de caché siguen los recorridos existentes.
- **Acceso y diagnóstico**. El contrato admite un binding de firma ausente y las dos implementaciones de firma conservan el rechazo existente. Las rutas mantienen las comprobaciones de sesión, rol y capacidad.
- El primer lote pasó la compilación, la comprobación sintáctica, workerd, 174 pruebas automatizadas, integraciones de Titularidad y Eventos, controles de integridad de Administración y gestión de ciudades. Los perfiles de editor estándar y Cloudflare Workers dieron cero diagnósticos. El perfil estricto pasó de 1065 a 1014 T1, con cero diagnósticos adicionales y el caso FP1 del lector de navegador ya registrado. Se usaron TS 5.9.3 y Workers Types 5.20261129.1; los ensayos de consumos corresponden a fixtures.

### Continuación del perfil estricto

- GitHub Actions aprobó los controles de la primera corrección y el diagnóstico de la fuente. [Validación del compilado](https://github.com/liqko/guia-local-dolores/actions/runs/46722685557) · [Diagnóstico de la fuente](https://github.com/liqko/guia-local-dolores/actions/runs/46722685558).
- El siguiente lote revisó contratos de normalización recursiva, el mensaje interno del coordinador territorial, los puertos de búsqueda y sincronización, y los datos de validación y duplicación de eventos y promociones. Conserva el orden de lecturas y escrituras y las comprobaciones de autorización. Se descartaron propuestas que introducían errores de parámetros en llamadores o que no admitían el mensaje ya parseado.
- Perfil estricto del compilado con TypeScript 5.9.3: 977 T1, 88 menos que la base, y el TS2339 FP1 ya registrado. El inventario comprende 690 T1 de la fuente principal, 34 del puente y 253 del módulo empaquetado, que incluye las utilidades emitidas por esbuild. El perfil nativo con Workers Types 5.20261129.1 dio cero diagnósticos.
- Quedan abiertos los contratos entre los adaptadores de persistencia y las rutas, el puente y el módulo empaquetado. La puerta de entrega y la revisión semántica integral siguen pendientes. La rama permanece sin instalable de entrega.

### Contratos preservados en el empaquetado

- GitHub Actions aprobó el lote anterior. [Compilado e integraciones](https://github.com/liqko/guia-local-dolores/actions/runs/46723391913) · [Diagnóstico de la fuente](https://github.com/liqko/guia-local-dolores/actions/runs/46723391771).
- Se tiparon los datos de normalización en la fuente principal, los bindings y contadores del puente y la entrada y salida de archivos del adaptador Web. Los JSDoc `@preserve` mantienen los contratos en el compilado que analiza TypeScript.
- El lector compartido ahora comprueba que su ubicación admite recarga antes de invocarla. El ensayo cubre reconexión, restauración de una página y orden entre persistencia de la marca y recarga. El TS2339 de FP1 dejó de aparecer y la puerta de CI dejó de exceptuarlo.
- Compilación local, 3 pruebas de workerd y 66 pruebas de publicación aprobadas. Los dos perfiles de editor dieron cero diagnósticos. El perfil estricto informó 936 T1 y cero diagnósticos fuera de T1. Quedan 682 en la fuente principal, 23 en el puente y 231 en el módulo empaquetado.

### Protocolo del corte diario

- CI del lote anterior aprobado con la nueva puerta sin FP1. [Compilado e integraciones](https://github.com/liqko/guia-local-dolores/actions/runs/46724509061) · [Diagnóstico de la fuente](https://github.com/liqko/guia-local-dolores/actions/runs/46724508990).
- Se declararon los resultados por acción del coordinador, los datos persistidos de preparación, el transporte restringido a URL, las huellas de archivos y los contratos del adaptador del corte. Se verificaron las transiciones ocupada/disponible, el uso del identificador de exclusión, el contenido de la etapa y la recuperación de la misma revisión.
- Cero diagnósticos en los dos perfiles de editor. El perfil estricto dio 884 T1 y cero diagnósticos adicionales. Sintaxis, workerd y 66 pruebas del circuito de publicación aprobados localmente. Sigue pendiente la revisión semántica integral.

### Rutas administrativas y núcleo de publicación

- CI del protocolo de corte aprobado. [Compilado e integraciones](https://github.com/liqko/guia-local-dolores/actions/runs/46725366834).
- Se reutilizaron los contratos de contexto en rutas administrativas, lectura pública, soporte y control de edad. Se tiparon las opciones del publicador, el inventario de Hosting, la enumeración de archivos y las solicitudes de lectura y activación. Los contratos conservan la comprobación del inventario, la redirección manual y la gestión existente de reintentos.
- Compilación y sintaxis aprobadas. Los perfiles de editor estándar y Cloudflare dieron cero diagnósticos, workerd aprobó tres pruebas y el circuito de publicación aprobó 66. El perfil estricto mantiene 836 diagnósticos T1 (670 en la fuente principal, 23 en el puente y 143 en el módulo empaquetado). La reducción acumulada sobre la base validada es de 229 T1. El resultado estático no acredita revisión semántica integral ni entrega definitiva.
- GitHub Actions verificó el commit `9563028b5a284ddd919e252e8e0297e2d894e401` con 175 pruebas aprobadas (3 + 66 + 4 + 13 + 89), las integraciones y 836 T1. La API de Actions confirmó cero artefactos del run. [Compilado e integraciones](https://github.com/liqko/guia-local-dolores/actions/runs/46725933543) · [Diagnóstico de la fuente](https://github.com/liqko/guia-local-dolores/actions/runs/46725933562).

### Paginación, sesiones y configuración compartida

- Continuidad de `908ec3453c075af9fd525ad721558af93dbd1e13`. Se tiparon los cursores KV según su terminación, se reutilizó la firma de consulta en ambos adaptadores, y se precisaron los entornos de sesión, los bindings de firma y el contrato de representación pública. Se preservó la lectura de configuración exclusivamente desde caché en las rutas públicas.
- Compilación y perfiles de editor estándar y Cloudflare aprobados, con cero diagnósticos en ambos. Cuatro pruebas de contratos aprobadas. El perfil estricto pasó de 836 a 792 T1, con cero diagnósticos de otras familias. La firma de decodificación de Firestore requiere propagar contratos por colección y se mantuvo fuera de este lote.

- La ejecución 46729049124 detectó una incompatibilidad textual del fixture de Titularidad con dos firmas anotadas en línea. Se reubicó el JSDoc sin cambiar las firmas ejecutables ni el fixture. Titularidad aprobó en el ensayo dirigido.
- Se especificaron el mensaje interno de la copia comercial y el estado de preparación en el Durable Object. Se reutilizaron los campos de observación que recibe la capa de caché. Perfil estricto: 786 T1, cero diagnósticos de otras familias. Ambos perfiles de editor dieron cero.

### Observación y entradas del Worker

- GitHub Actions aprobó el lote anterior y las regresiones de Titularidad. [Compilado e integraciones](https://github.com/liqko/guia-local-dolores/actions/runs/46729431960) · [Diagnóstico de la fuente](https://github.com/liqko/guia-local-dolores/actions/runs/46729431760).
- Se compartió el contrato de reporte entre la traza HTTP, las consultas de caché y el cómputo de consumo. Se tiparon los contadores públicos de recuperación, el contexto opcional de ejecución y las entradas HTTP y del programador. Se preservaron los límites y el orden de operaciones.
- 30 pruebas dirigidas de observabilidad, acceso y roles aprobadas. Perfiles de editor y compilación aprobados. Perfil estricto: 761 T1 y cero diagnósticos adicionales.

### Lector de paquetes y puente de publicación

- La ejecución 46730155608 aprobó las regresiones funcionales y detectó en la puerta estricta un TS7053 del contador de operaciones. Se tiparon las claves del contador según sus campos existentes y se añadió al registro de CI el detalle de diagnósticos fuera de las familias T1, conservando la misma condición de fallo.
- Se tiparon el lector y sus formatos de paquete completo, delta, manifestación de revisiones y caché. Conserva la recuperación de una copia completa ante delta inválido, el rechazo de metadatos ajenos y la exclusión de respuestas de revisiones anteriores. El puente ahora declara el puerto de almacenamiento de la alarma y valida el cuerpo de confirmación urgente.
- Compilación, sintaxis, dos perfiles de editor y 19 pruebas dirigidas aprobadas. Perfil estricto: 699 T1 y cero diagnósticos de otras familias, verificados con la misma lista de códigos de CI. Entrega y revisión integral pendientes.

### Datos del corte, configuración y bindings

- CI del lector y puente aprobado. [Compilado e integraciones](https://github.com/liqko/guia-local-dolores/actions/runs/46731076760) · [Diagnóstico de la fuente](https://github.com/liqko/guia-local-dolores/actions/runs/46731076763).
- Se tiparon el manifiesto, las diferencias y las dependencias de entrada/salida del núcleo de publicación. Las filas con forma inválida se rechazan antes de combinar ediciones. También se tiparon la configuración comercial vigente, los permisos de moderación y los puertos de los Durable Objects de acceso, roles, favoritos y corte. Se conservaron los valores históricos de cuotas y los límites de acceso.
- Compilación, sintaxis y perfiles de editor aprobados. Ensayos dirigidos aprobados en publicación (66), contratos (4), roles y Titularidad (10), y acceso, observabilidad y corte (30). Perfil estricto: 632 T1 y cero diagnósticos de otras familias. En esta continuación se redujeron 204 T1 sobre los 836 confirmados.
- GitHub Actions verificó el commit `e916949838841b1ac4e7193d9835b477ab4dd66c` con 175 pruebas, las integraciones, 632 T1, cero diagnósticos adicionales y cero artefactos. Quedan 560 T1 en la fuente principal, 2 en el puente y 70 en el empaquetado. [Compilado e integraciones](https://github.com/liqko/guia-local-dolores/actions/runs/46732148932) · [Diagnóstico de la fuente](https://github.com/liqko/guia-local-dolores/actions/runs/46732148787).

### Continuidad desde cf51aecb

- El control independiente de la base `cf51aecb4260016156b0c16d9b730dd2c64ec7b2` informó 1.034 diagnósticos corregidos, 632 pendientes, 175 pruebas y consumos equivalentes en siete escenarios simulados del corte.
- Se declararon los contratos del lector de paquetes, la base de la edición de Hosting y los mensajes, planes y recursos del coordinador territorial. Se revisó el diff de JavaScript sin comentarios contra esa base. Los cambios ejecutables se limitan al estrechamiento de las guardas de entrada, la lectura de registros ya comprobados y la separación de declaraciones locales. Se mantuvieron las condiciones de reversión de Hosting, el descarte de filas restringidas y la secuencia de persistencia y publicación territorial.
- Compilación y ambos perfiles de editor aprobados. El perfil estricto da 582 T1 y cero diagnósticos de otras familias. 87 pruebas dirigidas aprobadas. Los nueve registros emitidos por ambos ensayos coincidieron con CI 46732148932. El décimo registro de esa ejecución corresponde al tamaño de la etapa privada y queda a cargo de la suite obligatoria de CI del lote.

### Contratos de administración, recuperación y coordinación

- El lote anterior aprobó los controles oficiales. [Compilación e integraciones](https://github.com/liqko/guia-local-dolores/actions/runs/46879738187) · [Diagnóstico de la fuente](https://github.com/liqko/guia-local-dolores/actions/runs/46879738129).
- Se compartieron contratos de moderación, publicidad, campos y permisos, roles privados, el diario de Guía y la coordinación del corte. Se cotejó el JavaScript ejecutable para preservar la lectura del diario después de preparar las referencias, la persistencia de la intención y el armado de la alarma antes de escribir en Firestore.
- El perfil estricto reduce el saldo de 582 a 442 T1 y conserva cero diagnósticos adicionales. Ambos perfiles de editor y 27 pruebas dirigidas aprobados. El ensayo opcional aislado de reclamo de anuncios falla por ausencia de `GLD_ACTIONS138` en su fixture; se reprodujo el mismo error con la base `cf51aecb`.

### Titularidad y puertos de publicación

- CI del lote anterior verificó 442 T1, cero diagnósticos de otras familias, 175 pruebas y cero artefactos. Los diez registros de consumo coinciden con la ejecución 46732148932. [Compilación e integraciones](https://github.com/liqko/guia-local-dolores/actions/runs/46881879196) · [Diagnóstico de la fuente](https://github.com/liqko/guia-local-dolores/actions/runs/46881878976).
- Los contratos de titularidad reutilizan la firma del commit de Firestore, el snapshot de la revisión administrativa y los puertos de preparación. El publicador y Hosting comparten contratos de utilidades y formatos de lectura para Node y Web.
- El cotejo de instrucciones ejecutables confirmó que se conservan la revisión administrativa, su commit condicionado y la validación anterior que rechaza si falta el titular. La comprobación explícita del índice publicado requiere una etapa cuando se solicita cotejar el archivo local.
- Perfil estricto local con 399 T1 y cero diagnósticos adicionales. 29 pruebas dirigidas aprobadas. Los cinco registros de consumo emitidos por esa selección coinciden con la referencia.

### Compatibilidad nativa y contratos de lectura

- El control nativo del lote de 399 T1 detectó una diferencia entre las bibliotecas del editor en el tipo del resultado de TextEncoder. El almacenamiento Web conserva el mismo búfer ordinario y sólo materializa una copia si la memoria recibida no usa ArrayBuffer. La comprobación del límite de preparación precede a la copia. [Validación que detectó el problema](https://github.com/liqko/guia-local-dolores/actions/runs/46882326415).
- Se tiparon las entradas administrativas de sesión y proyección, los recibos de términos y las filas hijas. El corte urgente mantiene la verificación de identidad y sólo interpreta sus declaraciones si está presente la cabecera ya validada. El cotejo semántico confirmó que las lecturas del resumen de uso conservan el orden de invocación y siguen ejecutándose en paralelo.
- El perfil estricto local queda en 366 T1 y cero diagnósticos de otras familias. Ambos perfiles de editor dan cero. Se aprobaron 43 pruebas dirigidas antes de adelantar la comprobación del límite a la copia en la ruta de búfer no ordinario.

### Proyecciones privadas y tipo de entorno del corte

- El lote de 366 T1 aprobó el compilado y las regresiones. El control independiente de la fuente detectó que su anotación de entorno dependía del puente generado y omitía el estado de edición privada. Se corrigió el contrato en la fuente principal y se hizo visible para el verificador la misma comprobación booleana del binding que ya precedía al corte. [Compilado e integraciones](https://github.com/liqko/guia-local-dolores/actions/runs/46882991193) · [Diagnóstico que detectó la diferencia en la fuente](https://github.com/liqko/guia-local-dolores/actions/runs/46882991187).
- Se tiparon opciones de escritura, filas de caché, tablas de identidad y auxiliares de las proyecciones privadas de panel y anunciantes. El cotejo de instrucciones ejecutables conserva el filtro de identificadores válidos, las revocaciones y las lecturas y escrituras. Las 25 pruebas dirigidas de acceso, roles, panel y Titularidad se aprobaron.
- El perfil estricto local da 332 T1 y cero diagnósticos adicionales. El editor de la fuente y el compilado bajo el perfil nativo de Cloudflare dan cero.

### Favoritos y límites de edición

- El lote anterior de 332 T1 pasó ambos controles oficiales. [Compilado e integraciones](https://github.com/liqko/guia-local-dolores/actions/runs/46883361325) · [Diagnóstico de la fuente](https://github.com/liqko/guia-local-dolores/actions/runs/46883361372).
- Se declararon las formas persistidas de favoritos, entradas de preparación privada y los límites globales e individuales. El cotejo preserva la marca persistente anterior al commit de favoritos, el descarte de acciones inválidas y todas las comparaciones de cupos. El valor histórico `-1`, el cero, los valores ausentes y las excepciones conservan sus interpretaciones.
- El perfil estricto local da 294 T1 y cero diagnósticos de otras familias. El editor de la fuente y el perfil nativo del compilado dan cero. Aprobadas 58 pruebas dirigidas y las integraciones de Eventos, Actividades y Guía.

### Escrituras coordinadas y resumen publicado

- El lote anterior de 294 T1 aprobó ambos controles oficiales. [Compilado e integraciones](https://github.com/liqko/guia-local-dolores/actions/runs/46883832809) · [Diagnóstico de la fuente](https://github.com/liqko/guia-local-dolores/actions/runs/46883832854).
- Se compartió el contrato de mutación entre la proyección privada, las escrituras preparadas de una ficha y la caché de la solicitud. Se tiparon el resumen publicado de Gran Hermano y su delta con las cuatro categorías originales. El cotejo confirmó que se conservan las invalidaciones y las lecturas, el orden de persistencia, los límites de escritura y los estados previos de moderación que requieren revisión.
- El perfil estricto local da 256 T1 y cero diagnósticos de otras familias. El editor de la fuente y el perfil nativo del compilado dan cero. Se aprobaron 45 pruebas dirigidas sobre el corte, el diario privado, el guardado de fichas y Titularidad.

### Alcance de eventos y contrato de corte

- El lote anterior de 256 T1 aprobó ambos controles oficiales. [Compilado e integraciones](https://github.com/liqko/guia-local-dolores/actions/runs/46884322933) · [Diagnóstico de la fuente](https://github.com/liqko/guia-local-dolores/actions/runs/46884322852).
- Se declararon los contratos de distribución de eventos, alcance de revisión y titularidad. El cotejo conserva las consultas territoriales condicionadas y la publicación global de eventos históricos sin alcance guardado.
- El transporte del corte comparte el entorno entre el Worker y el puente. El manejador confirma que dispone del binding antes de ejecutar una operación interna. Se preservan autorizaciones, checkpoints, recuperación y orden de publicación.
- El perfil estricto local da 228 T1 y cero diagnósticos adicionales. El editor de la fuente y el perfil nativo del compilado dan cero. Pasaron 38 pruebas dirigidas y las integraciones de Eventos, Actividades y Guía.

### Comandos de acceso y roles y proyecciones preparadas

- El lote anterior de 228 T1 aprobó ambos controles oficiales. [Compilado e integraciones](https://github.com/liqko/guia-local-dolores/actions/runs/46884830318) · [Diagnóstico de la fuente](https://github.com/liqko/guia-local-dolores/actions/runs/46884830211).
- Los objetos privados comparten los contratos de almacenamiento y comando. La revisión conserva la serialización de solicitudes, el orden de reconciliación, las comprobaciones de identidad y la revocación. La eliminación de una proyección preparada sólo exige las capacidades usadas por la operación y mantiene la lectura previa que evita borrar una clave ausente.
- El perfil estricto local da 192 T1 y cero diagnósticos adicionales. El editor de la fuente y el perfil nativo del compilado dan cero. Se aprobaron 32 pruebas dirigidas.

### Diario de publicaciones comerciales

- El lote anterior de 192 T1 pasó ambos controles oficiales. [Compilado e integraciones](https://github.com/liqko/guia-local-dolores/actions/runs/46885137016) · [Diagnóstico de la fuente](https://github.com/liqko/guia-local-dolores/actions/runs/46885136988).
- Se tiparon comandos, intenciones, referencias y recibos del diario comercial. El cotejo preserva la intención existente, la verificación de su huella, el registro antes de la mutación, la recuperación sin repetir la escritura y el máximo de seis reintentos.
- El perfil estricto local da 173 T1 y cero diagnósticos adicionales. El editor de la fuente y el perfil nativo del compilado dan cero. Aprobadas 25 pruebas dirigidas. La regresión histórica opcional de Publicidad 143 exige `worker/base-observado136.mjs`, ausente en esta rama, y terminó antes de cargar el Worker.

### Coordinación de Hosting y sesión de suscriptor

- El lote anterior de 173 T1 pasó ambos controles oficiales. [Compilado e integraciones](https://github.com/liqko/guia-local-dolores/actions/runs/46885612816) · [Diagnóstico de la fuente](https://github.com/liqko/guia-local-dolores/actions/runs/46885612827).
- Se tiparon comandos, exclusión, intenciones, checkpoints y estados persistidos de Hosting. Se cotejaron las ramas de activación incierta, la reconciliación, la edición urgente y las transacciones de etapa. Se conservan el máximo de tres intentos, las ventanas de protección y la secuencia de llamadas externas.
- Se tiparon la sesión de suscriptor, los permisos comerciales, el diario privado y los datos de Guía. Se preserva el acceso a los catálogos y el comportamiento de cuotas y de revocación.
- El perfil estricto local da 136 T1 y cero diagnósticos adicionales. El editor de la fuente y el perfil nativo del compilado dan cero. Se aprobaron 69 pruebas dirigidas.

### Empaquetado nativo y guardado de Guía

- Para Worker 231, el compilador usa la exportación ESM del mismo código compartido del paquete de ciudad. Verifica la forma de la rama CommonJS antes de trasladar su exportación y conserva el puerto privado de cuatro operaciones. Se eliminan adaptadores de entrega CommonJS innecesarios en el compilado de Cloudflare. El lector distribuido de navegador y las versiones de compilación 226–230 conservan su entrada original.
- Se tiparon el comando de guardado, el puerto de diario y el contexto de despacho de Guía. La revisión verificó el reenvío de encabezados vigentes, el identificador de operación y el armado de la intención antes del guardado. Una entrada que no contiene un identificador de operación de texto válido se trata como ausente.
- El perfil estricto local da 112 T1 y cero diagnósticos adicionales. El editor de la fuente y el perfil nativo del compilado dan cero. Pasaron 50 pruebas dirigidas de compilación en workerd, publicación, lector de paquetes, acceso y Titularidad.

## Cierre del Worker 231

- Base de este tramo `cf51aecb4260016156b0c16d9b730dd2c64ec7b2`. Se corrigieron los 632 diagnósticos restantes con contratos compartidos de Firestore, cachés, rutas, proyecciones, catálogos, comandos y respuestas de coordinación. El coordinador conserva las transacciones de SQLite y la respuesta persistida de recuperación manual. Los perfiles estricto, de editor estándar y de Cloudflare dan cero diagnósticos. La fuente sin compilar también pasó el perfil de editor estándar.
- Se cotejaron los árboles sintácticos sin comentarios y las diferencias ejecutables de la aplicación, el compilador, los puertos de publicación y el lector de paquetes. Se contrastaron los caminos de lecturas y escrituras, las invalidaciones, el reenvío de encabezados, la copia privada, el índice público, los checkpoints, la confirmación y el reintento. Se conservan las ventanas de protección y los máximos de tres intentos en Hosting y seis en el diario comercial. Una solicitud de excepción de Eventos Free que necesita escribir exige la versión autoritativa del documento de Firestore y conserva su precondición de actualización. Los casos inválidos de contratos y bindings devuelven errores explícitos antes de utilizar el dato o escribir.
- Pasaron las 175 pruebas obligatorias (3 de workerd, 66 de publicación y observabilidad, 4 de contratos T1, 89 de regresión funcional y 13 de familias antes rechazadas). Pasaron también las integraciones de Titularidad, Eventos, Actividades, Guía, integridad de publicación y gestión de ciudades. Node 24, esbuild 0.25.12, TypeScript 5.9.3, Miniflare 4.20260730.0 y tipos de Cloudflare 5.20261129.1, como en el flujo de entrega.
- Coinciden los diez registros JSON de consumo de la suite con la ejecución aprobada de la base, incluidos los contadores de Hosting, KV, Firestore, SQLite y los tamaños informados. [Ejecución de referencia](https://github.com/liqko/guia-local-dolores/actions/runs/46732148932).
- SHA-256 de `worker231.mjs` `0dad61400db9b44173df19ec98b90ca730bd2c42c6ba50b8461e48f034b31c2f`. Revisión HTTP esperada `17b95d0fe670e2fe4c60194091600bd772efacbf5b512eb036dec4ede6ce9f4d`. Compilado con `node scripts/compilar-worker226.mjs 231`. Sin despliegue.
