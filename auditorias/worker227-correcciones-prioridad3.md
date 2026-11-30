# Worker 227 — intervención Prioridad 3
Base inmutable: 12575b14e0f7d59c9fb213a86faaed8ab30bdd00; compilado instalado f14220d284e91fd57890db23a86ee2c61ec8f8ed7ff7257857c9f6b630779fa6.
Correcciones fuente: bd52e5c6972460028153c7cd250432a24fed8974 (tres defectos aprobados) y de68a7178522578e43adf04711af39d8deb6a594 (validación de cuerpo JSON). Pruebas registradas en 21f6fbf5b9f64f441a0e30135debe4f4e1977ecb.

## Evidencia local
Se aplicaron los mismos reemplazos unívocos a la copia completa del artefacto instalado, sin cambiar las dependencias del compilador. Se verificó la fórmula de revisión original y se recalculó para el candidato local.
Revisión candidata: 07e4efa505623016bdb49257e228f061d03c47ad699f037011d56f5e4efbfcc5.
SHA-256 candidato local: 8618fb3818ec60b7e0f4d474b390f1d232e1fc209bd023db87ea2e8ecf5db029.
Node 22.16.0: sintaxis del candidato aprobada; 9/9 pruebas aisladas antes/después, incluida autorización 401/403 y rechazo de 25 cuerpos inválidos en cinco rutas sin operaciones DB simuladas ni escrituras. TS 5.8.3: 0 diagnósticos ordinarios del archivo completo. No se ha ejecutado una nueva compilación oficial con esbuild/TypeScript 5.9.3 en Actions; las pruebas no equivalen a una verificación integral de producción.

- Alta Free: recuperación del mismo identificador/fingerprint antes del cupo de guardados; nuevo identificador conserva cupo, fingerprint distinto devuelve 409; recuperación sin escritura.
- Actividades: retirar settings/cfg sin uso; lectura de configuración cache simulada 2→1, escrituras y proyección constantes.
- Publicidad: retirar global/special sin uso; lectura de configuración simulada 1→0 y respuesta sin cambios idéntica.
- Grupo T3 (contratos de objetos JSON): routeSupportConversationV74, routeEmpleo109 (dos rutas) y routeModeratorsV72 (dos rutas). El cuerpo null ocasionaba una excepción sin estado explícito. Se rechazan null, arreglos, escalares y JSON malformado con 400. No se modifican controles de autorización. En excepciones Free se conserva lectura previa del índice; no se afirma ahorro físico.
- Inventario estricto restante: no está validado funcionalmente ni se ha cuantificado cuántos defectos independientes subsisten. Priorizar autorización, integridad y valores ausentes. No se eliminan declaraciones sin validar efectos.
- Ningún cambio al corte de 01:00, Hosting, Firestore, infraestructura, main ni producción. No publicar ni integrar sin el control independiente y autorización. 


## Continuación acumulada — 29/11/2026
Estado: **abierto; no autorizado para instalación**. La rama conserva todas las correcciones previas. No se ha generado ni subido un instalable de esta intervención.

### Cambios y evidencias
| Grupo / cambio | Commit fuente | Evidencia |
|---|---|---|
| Contratos JSON en 14 rutas adicionales, decisiones de moderación, recuperación de contraseña sin autorización de revisión, claves propias de tipos de revisión, token OAuth no válido | 220767ca | Pruebas en worker227-contratos.cjs |
| Parser compartido de cuerpos, validación de claves propias en listados/catálogos/roles, preservación de claves especiales como datos en los mapas Firestore | a043deca | JSON ausente compatible, rechazo de null/escalares, claves heredadas y escritura de mapas |
| Validación de respuestas de list/query Firestore y despacho de acciones en Guía, comercio y anunciantes | 842dae40 | 503 ante respuesta ambigua; resultados vacíos legítimos conservados |
| Despacho de actividad comercial | d9398b59 | HTTP 400 en lugar de 500; seis rutas verificadas sobre Worker completo sin fetch externo |
| Excepciones no Error, mensajes y estados | 88e5d2c1, ee1facd1 | errorMessage227, errorStatus227, errorCode227 y pruebas de preservación de estados |
| Contratos REST y batchGet Firestore, entradas de precios/funciones/coeficientes | 01649423, 606f3a0d | 404 real y DELETE compatible, 503 en ausencia no confirmada; entradas inválidas sin escrituras |
| Tipos de ayuda de acciones, nivel y eliminación de código sin referencias | 059a5054 | JSDoc concreto; bloque clasificación y tres auxiliares sin uso retirados |
| Ajuste de simulador de Firestore | a10455d5 | Se añadió el campo name al documento simulado de corte-ciudad.test.mjs; no se modificaron las aserciones ni la lógica productiva del corte |

### Compilación y comparación oficial
[Ejecutado sobre 28b49f1f](https://github.com/liqko/guia-local-dolores/actions/runs/46310034882), Node 24, esbuild 0.25.12, TypeScript 5.9.3; el artefacto base recompilado pasó la comprobación SHA-256 contra el Worker 227 instalado. Compilación oficial y sintaxis del candidato aprobadas. El workflow es exclusivamente de pruebas de esta rama, con permiso contents:read, sin upload de artefactos y sin despliegue.

| Perfil | Base | Acumulado | Diferencia |
|---|---:|---:|---:|
| Diagnósticos ordinarios | 0 | 0 | 0 |
| Sugerencias ordinarias | 2081 | 2044 | -37 |
| Diagnósticos estrictos | 3624 | 3477 | -147 |
| Sugerencias estrictas | 36 | 29 | -7 |
| WebWorker | 1 | 1 | 0 |

La reducción estricta incluye TS7006 2025→1995, TS2339 443→368, TS7053 160→153, TS2345 22→6, TS18046 29→8; algunos códigos subieron por inferencia de tipos más específica (TS7023 15→17, TS7024 10→12, TS7022 17→18), por lo que no se certifica cierre por conteo neto. TS6133 35→29. El diagnóstico WebWorker permanece en código de navegador incluido en el paquete, no se ha suprimido.

### Pruebas y consumo
- 9/9 regresiones específicas originales; 28/28 pruebas de contratos adicionales.
- 39/44 pruebas existentes de acceso, roles y anunciantes: cinco fallos del conjunto. Comparación con base en [ejecución 46310298115](https://github.com/liqko/guia-local-dolores/actions/runs/46310298115).
- 30/30 publicación coordinada y Worker; 45/45 continuidad, suscriptores y eliminación territorial. Las dos suites verifican regresión, no una modificación al corte.
- Eventos145: integración aprobada tanto en base como acumulado, cinco circuitos informados.
- Titularidad159: integración fallida en ambas versiones en alta /superadmin/advertisers/create (HTTP 500, Cannot read properties of undefined (reading 'split')). El simulador no implementa todos los contratos de transacción; causa definitiva pendiente, no se presenta como problema productivo confirmado.
- Total Node test: 151/156; integraciones separadas. No se declara CI verde.
- Consumos comprobados en simulación: Actividades 2→1 lecturas de configuración, Publicidad 1→0, alta Free recuperada sin escritura. Sin medición económica real ni extrapolación al tráfico.

### Pendientes y límites
No se completó la clasificación funcional de las 3477 incidencias estrictas ni el tratamiento exhaustivo de todos los grupos. El número de diagnósticos no es número de defectos independientes. Pendiente resolver fallos de titularidad/alta, validar contratos de datos y tipos restantes, y reejecutar pruebas completas antes de aceptar una única versión instalable. No se modificaron los perfiles del compilador ni se añadieron supresiones globales. Los cambios abarcan únicamente Worker, pruebas y documentación/CI de la rama; ningún cambio en scripts del corte de las 01:00, interfaces, Hosting, infraestructura, main, bases de datos productivas ni Cloudflare. No se autorizó publicación.

### Confirmación comparativa final de esta ejecución
La ejecución 46310298115 (12efc09e) terminó con las mismas cifras diagnósticas y compilación aprobada. Confirmó los mismos cinco casos fallidos de regresión (39/44 tanto en base como acumulado) y la misma integración fallida de titularidad; Eventos145 aprobado en ambas. No se acredita una nueva regresión en las suites ejecutadas. No se certifica cierre del inventario ni se habilita entrega. 


## Worker 228 — cierre de regresiones funcionales y compilación
Base: f38d4acdba3a2f7976e1c8d3fbec6022e922b8e5 (continuación), preservando las correcciones acumuladas del Worker 227. Fuente validada: 02acd1510fdc996b2b15dcd366481aa07051d108; revisión oficial 0049cce8c3194d9e7a259c3c34d0fe08f5f48935c894eadc06c371dbfe7df915.
Ejecución íntegra aprobada: https://github.com/liqko/guia-local-dolores/actions/runs/46314732308 . Comparación con el artefacto original 227 recompilado y verificado contra su SHA-256 instalado.

### Resolución de pruebas anteriormente fallidas
- Titularidad: el simulador REST omitía beginTransaction y rollback; el alta caía en un parser de URL de documento para una URL de transacción. Se agregó el contrato de simulación, un documento territorial válido y ciudad en las altas básicas. Se mantuvo la transacción real.
- Las pruebas unitarias utilizaban recortes que omitían prepareAdvertiserCreation y suponían que moderatedCreation155 era síncrona. Ahora ejecutan las funciones del Worker completo, sustituyendo sólo la gestión de sesión en la prueba unitaria de titularidad, con las mismas comprobaciones de conflicto y permisos.
- Las comprobaciones de GH esperaban elementos del formulario previo (ghAltaCiudad, ghAltaDescripcion) y código de alta duplicado. Se contrastan con el formulario común, sus campos dinámicos y la ruta de creación vigente. No se modificó HTML ni interfaz. La integración de titularidad confirma altas, permisos, transferencia, vigencia, idempotencia y rechazo de cuentas no verificadas.
- Se comprobó el nivel 3 predeterminado con la función asíncrona y catálogo territorial real simulado.
- No se omitieron suites fallidas ni se alteró el perfil de tipos para lograr aprobación.

### Cambios reales del Worker en esta continuación
- 41a9ea77, 49c6522d: validación de la confirmación transaccional territorial: se exige identificador de transacción válido y una respuesta inequívoca por cada documento; rollback ante lectura parcial/inválida o ciudad restringida. Se conserva el contrato previo ante ausencia explícitamente confirmada (distinto de falta de confirmación). No agrega lecturas en la operación válida.
- 41a9ea77: comprobación de claves propias en revisión, moderación y catálogos; cuerpos válidos para regularización y sesión administrativa.
- 55d1305e: parser de objetos en ocho despachos administrativos, contratación, roles y diagnóstico; verificación de contenido del token antes de acceder a la copia; rechazo de campos de Firestore que no corresponden a objetos. No se cambió la programación del corte.
- 02acd151: pruebas directas de respuesta incompleta/ambigua, rollback sin commit, campos inválidos y cuerpo inválido de diagnóstico.
- El compilador oficial admite 228 (único cambio al script de compilación). Sin cambios en el puente ni en los módulos del corte.

### Comparación por grupos (perfil estricto, sin sumar perfiles)
| Grupo | 227 original | 228 | Observación |
|---|---:|---:|---|
| T1 Tipado implícito | 2799 | 2774 | Contratos de auxiliares y parámetros precisados en la rama; resta deuda de documentación de tipos. |
| T2 Índices dinámicos | 176 | 168 | Guardas de claves de catálogo, revisión y mapas; quedan accesos dinámicos por tipar/validar individualmente. |
| T3 Propiedades y estructura | 455 | 349 | Contratos JSON, estructura de respuestas y campos; quedan estructuras dinámicas. |
| T4 Valores ausentes | 84 | 81 | Validación de nulidad de solicitudes, autenticación y confirmaciones de origen; queda revisión exhaustiva. |
| T5 Excepciones desconocidas | 29 | 8 | Manejo robusto de errores y estados; quedan expresiones en código heredado/integrado. |
| T6 Incompatibilidades | 80 | 62 | Tipos de cupo, promesa de token y claves; queda revisión exhaustiva. |
| FP1 Contexto navegador incluido | 1 | 1 | reload en módulo navegador incluido por el compilador; no se silenció. |
| TOTAL estricto | 3624 | 3443 | -181; no equivale a 3443 defectos funcionales. |
| Sugerencias ordinarias (no sumar) | 2081 | 2044 | -37. |
| Diagnósticos ordinarios | 0 | 0 | Sin nuevos diagnósticos. |
| S3 sin uso (subconjunto de sugerencias) | 35 | 29 | -6; conservar interfaces y parámetros aún requeridos por contratos. |

Los resultados funcionales verificados no equivalen a haber inspeccionado individualmente todos los 3443 diagnósticos del perfil estricto. No se certifica ausencia de defectos no probados; se conserva el inventario pendiente, sin supresiones.

### Pruebas y consumos
160/160 pruebas Node reportadas: 9+32 específicas, 44 regresiones de roles/alta y formularios, 30 publicación coordinada, 45 continuidad/territorio. Integraciones de titularidad y Eventos aprobadas adicionalmente. Compilación oficial y sintaxis aprobadas. Lecturas de configuración: Actividades 2→1 y Publicidad 1→0; recuperación Free sin escritura; rechazo de solicitudes y transacción incompleta sin commit. Sin medición de ahorro real en producción.
El paso de entrega única del workflow sólo sube un artefacto 228 con huella si toda la ejecución aprueba. Commit de entrega 8ae55f5434456b85b1b763b1117f37d762ca4687. No se modifica main, Hosting, Cloudflare, datos reales ni corte de las 01:00; no es una autorización de despliegue.

### Entrega única confirmada
Ejecución final 46314899108, resultado success; artefacto 15331276818 (worker228-final). Enlace: https://github.com/liqko/guia-local-dolores/actions/runs/46314899108/artifacts/15331276818. SHA-256 del MJS: f06a888353a353efff4001c0739e44abc9394902fdf2b38ab78ea13e972a21de. Archivo descargado, huella verificada localmente, sintaxis Node aprobada, WORKER_VERSION 228. Repetidas 160/160 pruebas y ambas integraciones sin fallos. Entrega para instalación autorizada; no desplegada. 


## Continuación de clasificación exhaustiva — 29/11/2026
- Punto de partida comprobado: e247e17884728adb307d3c4fd1d964bd7b93f23d; 3443 diagnósticos estrictos, 160/160 pruebas y dos integraciones previas aprobadas. La entrega anterior no acredita cierre del inventario y queda como antecedente, no como nueva entrega definitiva.
- Integrados los cuatro commits concurrentes de main hasta 2a7d46ba7d970f0fcc0bc03bed2d8ca52fc2b1a1 mediante f6bdaa2388376156126e0782af95ddd59ad75b6d. La comparación posterior confirma 0 commits pendientes de main. No se alteraron fuentes del Worker en esa integración.
- Incorporado inventario reproducible por diagnóstico (código, posición, ámbito y mensaje) sobre la compilación oficial, manteniendo los perfiles originales y sin supresiones. Ejecución específica sin subir instalables ni repetir suites no afectadas. No se da por revisado ningún diagnóstico por su mera inclusión en un grupo.
- Bloqueo del entorno local de esta conversación: sin acceso de red a GitHub; se utiliza exclusivamente el conector y Actions de pruebas en la rama. No se ha modificado producción ni main.

- Inventario oficial de partida: [ejecución 46315593085](https://github.com/liqko/guia-local-dolores/actions/runs/46315593085), éxito, 3443 filas individualizadas; TS 5.9.3, SHA idéntico al candidato previo f06a888353a353efff4001c0739e44abc9394902fdf2b38ab78ea13e972a21de. El artefacto anterior fue recuperado y verificado localmente, TS 5.8.3 reproduce exactamente los 3443 códigos y cantidades.
- Primera intervención acumulada: T5, manejo de excepciones en copia privada y coordinador, estado HTTP validado para el puente y rechazo inequívoco de Hosting; T2, bloqueo de recuperación ante clave de publicación ausente y retorno nulo al no encontrar familia en el paquete de ciudad. T4/T6: guardas explícitas de cupos Free, sedes, reconstrucción territorial, configuración, roles, fecha de fin y escape HTML. Sin nuevas lecturas de datos ni cambios en la programación del corte. Cinco pruebas nuevas sobre copia local completa aprobadas (Node 22); diagnóstico local estricto 3443→3394, TS18046 8→0, TS2538 3→0. Pendiente contrastar compilación oficial y suites afectadas; no se da por concluida la clasificación. No se genera entrega instalable de esta fase.

- Confirmación oficial de la primera intervención: [46316197627](https://github.com/liqko/guia-local-dolores/actions/runs/46316197627), éxito. TS 5.9.3: 3394 estrictos (T1 2774, T2 165, T3 344, T4 50, T5 0, T6 60, FP1 1). SHA de compilación de prueba 3deb00461c3b1f11ede3ee0490ca5dae679872c74a9d5ee894ad6e37d9b9bef7. Editor ordinario sin nuevos diagnósticos; cinco pruebas nuevas, 30 de coordinación/publicador y 68 regresiones seleccionadas aprobadas, más integración Eventos145. Sin artefacto ni despliegue. Fuente aefa2ab78a52c8f6a93d5c58bcf2ce0aae652c94. Estado: T5 resuelto; otros grupos abiertos.

- Segunda intervención: cierre local de T4 por comprobación de confirmación territorial, reconstrucción, destino de cobertura, edad única por operación, inicialización explícita de métricas y correlación de catálogo instalado. TS 5.8.3: 3394→3328, T4 50→0, T5 0. Cinco pruebas específicas previas aprobadas en el candidato acumulado; pendiente verificación oficial y regresiones. No se genera instalable. Los cambios de métricas no agregan operaciones externas.

- Confirmación oficial segunda intervención: [46316591903](https://github.com/liqko/guia-local-dolores/actions/runs/46316591903), éxito; 3328 estrictos TS 5.9.3 (T1 2774, T2 165, T3 328, T4 0, T5 0, T6 60, FP1 1). SHA 70022b43d2afe742e7fad0845803186bae926b7f2fc50789e0ec59cc95ec6432; editor ordinario 0, pruebas e integración Eventos aprobadas. No artefacto.
- Tercera intervención: contratos JSDoc de valores por defecto demasiado estrechos (null, undefined, never[]), cuerpos de Firestore, relaciones, proyecciones, acceso, paginación, titularidad, fuente privada y métricas. Tipos precisos, registros abiertos de datos de origen con valores unknown y retornos derivados; no supresión ni modificación de lógica de ejecución. TS 5.8.3 local: 3328→3228; T6 60→0, T4/T5 0, sintaxis aprobada; pendiente compilación oficial. No se genera instalable.

- Confirmación oficial tercera intervención: [46316804141](https://github.com/liqko/guia-local-dolores/actions/runs/46316804141), éxito, 3228 estrictos TS 5.9.3 (T1 2760, T2 165, T3 302, T4/T5/T6 0, FP1 1). SHA 076a86486a128ccd8f9608a5c85e3cd4ba46d39dff36c1112ae3cc0704c46628. 5+30+68 pruebas afectadas aprobadas, Eventos145 aprobado, editor ordinario 0. Sin artefacto.
- Cuarta intervención: 71 normalizadores de texto de implementación idéntica tipados como unknown (coerción explícita sin supresiones); formas nulas de promociones/efemérides, proyecciones, alcance territorial y estado de anunciantes; tratamiento de excepciones restantes del bloque de Worker; diccionarios de directorios/revisiones con validación propia preexistente y guarda propia para delegación y catálogo publicitario. Verificación local previa 3103 diagnósticos TS 5.8.3, cinco pruebas específicas aprobadas; pendiente verificar oficialmente las modificaciones exactas de fuente. Sin instalable.
- FP1 justificado individualmente: TS2339 en root.location.reload() del código de navegador de paquete-ciudad.js incluido en el bundle. La rama CommonJS usada por el publicador retorna inmediatamente después de module.exports, antes de registrar los listeners de navegador y de ejecutar recheck(). Por tanto no se invoca en el Worker; en navegador location es Location con reload(). Se mantiene la línea y el diagnóstico visible, sin supresión.
- Se detectó además la referencia histórica a cambios_activos_por_dia_max en publicidad V3. No se cambia el régimen comercial de cupos: las acciones vigentes pasan por routePanelV13 y publicityActiveChangeV4. Falta constatar exhaustivamente alcanzabilidad de la rama heredada antes de justificarla o retirarla.

- Confirmación oficial cuarta intervención: [46317116619](https://github.com/liqko/guia-local-dolores/actions/runs/46317116619), éxito; 3103 diagnósticos estrictos TS 5.9.3 (T1 2688, T2 156, T3 258, T4/T5/T6 0, FP1 1 justificado). SHA de compilación de prueba 5c078ceb393862cc4793ad514883ff60fe208f052c587515c79920dcd9461939. 104/104 pruebas (6+30+68), integración Eventos145 y editor ordinario 0; sin instalable. 340 diagnósticos eliminados desde e247e178; 3102 aún pendientes de tratamiento/justificación individual. Comparación con main: behind_by=0, cabeza main 2a7d46ba7d970f0fcc0bc03bed2d8ca52fc2b1a1, cuatro commits concurrentes conservados. Estado NO cerrado: queda T1/T2/T3; la compilación es de prueba, no es entrega definitiva y no se autoriza publicación.

- Quinta intervención (T2/T3): corregida administración de excepciones Free que invocaba freeEventPolicyV95 sin la configuración requerida; lee el paquete de configuración publicado sin fallback Firestore, respeta la autorización y rechaza habilitar excepciones prohibidas. Fallback de Publicidad V3 delegado al motor mensual vigente, sin contador diario obsoleto. Registros territoriales anidados inválidos se rechazan; métricas KV no confunden propiedades heredadas con contadores y conservan claves especiales como datos. Contratos reutilizables de efemérides, opciones de escritura, parches dinámicos, cuerpos de rutas y claves de catálogo. Pruebas específicas añadidas. Pendiente resultado oficial; sin entrega ni despliegue.

- Primera comprobación de quinta intervención: [46325614142](https://github.com/liqko/guia-local-dolores/actions/runs/46325614142), 9/9 pruebas específicas aprobadas; editor ordinario detectó seis errores nuevos de inferencia en categoría y cuerpo de Empleo. Se precisan contratos de categorías y campos anidados de Empleo antes de repetir el control afectado. Resultado 3006 de esa ejecución NO aceptado (5 diagnósticos ordinarios adicionales clasificados como FP por el inventario, no justificados; T5 reapareció por unknown). Sin entrega.

- Confirmación oficial quinta intervención: [46325715539](https://github.com/liqko/guia-local-dolores/actions/runs/46325715539), éxito. TS 5.9.3: 3000 estrictos (T1 2685, T2 133, T3 181, FP1 1; T4/T5/T6 0), SHA abbe1b0cc49e5ed64b45b6674adac91d533f1eb014474a84196244c89b2ada87. Editor ordinario 0; 9 específicas + 30 + 68 regresiones aprobadas; Eventos145 aprobado. 103 diagnósticos eliminados respecto a 0eb91cd; acumulado 443. Fuente 03506b5246b55b3c422ba383f2f98157d41bc067. Sin entrega ni despliegue. Quedan 2999 diagnósticos pendientes de revisión individual.

- Sexta intervención: contratos comunes de observación (operaciones, KV, métricas de almacenes, informes HTTP), opciones de escritura en capas de persistencia, catálogo de precios y coeficientes. Una consulta a colecciones de roles distingue claves propias y heredadas. Guardas de tablas de caché y tipos de sedes, alcance de resumen GH y perfil territorial. Una prueba específica adicional. Pendiente CI; sin artefacto instalable.

- Primera ejecución sexta intervención [46326143798](https://github.com/liqko/guia-local-dolores/actions/runs/46326143798): detenida por ancla textual del compilador al separar la declaración de métricas de su informe tipado. Se conserva la misma sustitución de concurrencia de la copia privada; se ajusta únicamente el límite del ancla hasta la declaración de métricas, dejando intacto el nuevo contrato. No hubo artefacto, ni resultado aceptado.

- Segunda comprobación sexta intervención [46326251995](https://github.com/liqko/guia-local-dolores/actions/runs/46326251995): compilación y 11 pruebas específicas aprobadas; control ordinario rechazó comparación de descuento unknown, estrictos 2883 con 4 nuevos T4/T6. Se corrigen las comparaciones de descuento y nivel nulo mediante guardas explícitas equivalentes. Se añadió activación del workflow de pruebas por cambios en fuentes del publicador/compilador; no hay despliegue ni artefacto.

- Confirmación oficial sexta intervención: [46326348708](https://github.com/liqko/guia-local-dolores/actions/runs/46326348708), éxito; 2879 estrictos TS 5.9.3 (T1 2676, T2 92, T3 110, FP1 1; T4/T5/T6 0), SHA 4f9e23ce7dbf80cf102902297d4380c02863a2bfe161dd0fa77895d81859152e. 11 pruebas específicas, 30 y 68 regresiones, integración Eventos y editor ordinario 0. Fuente 70f5e7eb8abbc63708feaa24e9c7f8a5f8ddb355. 224 diagnósticos eliminados desde 0eb91cd; acumulado 564 desde e247e178. Quedan 2878 pendientes. No se generó instalable ni despliegue.

### Séptima intervención — contratos de publicación, reglas y observador DB (en verificación)
- Se preservan las comprobaciones de propiedad propia al acceder a catálogos y estados; se tipan claves previamente verificadas. Se corrigen fallbacks de distribución, relaciones territoriales y registro de revisiones para no interpretar miembros heredados como datos. Contratos explícitos de reglas, contador de períodos, proyección de moderación y respuesta de guardado. Observador de DB genérico con conservación de receptor, resultados, errores y contadores; prueba dirigida añadida. Sin entregable intermedio ni publicación.

- CI inicial 46326810930: 12/12 pruebas dirigidas aprobadas; no se aceptan los dos errores ordinarios de restricción genérica en Reflect.get y el nuevo T6. Se explicita el contrato y se comprueban objeto y método invocable antes de delegar. Pendiente CI corregido.

- Confirmación oficial séptima intervención: [46326910065](https://github.com/liqko/guia-local-dolores/actions/runs/46326910065), éxito; TS 5.9.3, 2806 estrictos (T1 2668, T2 58, T3 79, FP1 1, T4/T5/T6 0), ordinario 0, SHA c0a1afa65b81fdc899ff582cae0d140220f12f021bcc5220e2ccceed5ec4e8ef. 12 específicas + 30 + 68 = 110 aprobadas, Eventos145 aprobado. Fuente 839112c3ad02e80be224f15a687c3d51ed4ed4e1. 297 diagnósticos eliminados en la continuación; 637 desde e247e178. Quedan 2805 pendientes sin justificar. Sin instalable ni despliegue.

### Octava intervención — contratos comerciales, titularidad y vigencias (en verificación)
- Contrato reutilizable de parche comercial y configuración de prestaciones; validación temprana de registros y arreglos de cobertura, rechazo de claves peligrosas. Se conservan niveles, vigencias y cuotas. Se ajustan discriminantes de resultados de titularidad y campos realmente retornados por el acceso al panel, límites y cotizaciones, inventario de ciudades y respuestas de regularización. Sin despliegue ni instalable.

- CI 46327137467: compilación y editor ordinario 0, 13 específicas + 98 regresiones e integración Eventos correctas. Inventario 2754, pero no se acepta reapertura de seis T4 por inferencia de propiedades opcionales: se mantienen referencias locales ya inicializadas, sin cambiar su contenido. Pendiente validación del ajuste.


### Continuación — 30/11/2026
- Base verificada `33628966a7a584b43016796e74cf155075d54240`: [46327244437](https://github.com/liqko/guia-local-dolores/actions/runs/46327244437), 2748 diagnósticos estrictos (T1 2663, T2 48, T3 36, FP1 1), T4/T5/T6 0; 111 pruebas dirigidas y regresiones aprobadas, integración Eventos145 aprobada, sin artefacto.
- `e0ad949be79248a36669adcd94ad9a04342b2371`: [46425572527](https://github.com/liqko/guia-local-dolores/actions/runs/46425572527) compilación y perfil ordinario 0, estricto 2722 (T1 2656, T2 29, T3 36, FP1 1; recuento por códigos: T2 TS7017 13 + TS7053 16; TS2339 37 incluye FP1). T4/T5/T6 0. 13 específicas aprobadas; prueba estática de alta GH falló al exigir una expresión anterior, integraciones de titularidad y Eventos y suites de publicación/continuidad aprobadas. No se acepta como cierre.
- `cb54e8cd4cc0698395a5d2f904ef2cc1808b8ee8`: prueba estática actualizada al discriminante vigente y ambas proyecciones confirmadas; conserva comprobaciones de ruta y permisos.
- `163f970e2f542174be8512f7227d66ca5d28e8a5`: contratos de diagnóstico, diccionarios territoriales de recuperación, guardas de proyección pública y métricas de consumo. Pendiente CI; no atribuir reducciones ni aprobación hasta comprobarla. Conservar base y ajustes acumulados; continuar T2/T3 y T1 sin tipos globales permisivos ni supresión. Sin instalable intermedio, publicación, cambios de main o datos reales.

- Confirmación oficial de `163f970`: [46426420874](https://github.com/liqko/guia-local-dolores/actions/runs/46426420874) SUCCESS, 173/173 pruebas Node, integraciones Titularidad y Eventos aprobadas. Ordinario 0, estricto 2679 (T1 2646, T2 17, T3 15, FP1 1; T4/T5/T6 0). Revisión 6fa0c1114b73c852a91c54969018de15ace32bec2ba1d40de5e45a1d68cd1212.
- Contratos acumulados `062680af`, `eaeb2fc0`, `eef71875`, `3deae38e`, `88792402`, `2ec2eb4d`, `86d6441b`, `56964235`: publicidad, caché, excepciones del publicador, puente de corte, mapas de cambios y membresías, fronteras del lector común. [46427476806](https://github.com/liqko/guia-local-dolores/actions/runs/46427476806) compilación y 173/173 pruebas e integraciones aprobadas, estricto 2643 (T1 2640, T2/T3 0 aparte de FP1 1; dos diagnósticos TS2571 nuevos por el retorno de la guarda de almacenamiento de sesión, perfil WebWorker también dos TS2349 nuevos). **No se acepta como cierre** hasta comprobar su corrección. `cdbc5296` separa validación de lectura y escritura de sesión, conservando los contratos por operación. No se alteraron ejecutor, horarios, reglas de publicación ni producción. El lector compartido fue modificado únicamente en rama y debe integrar sus pruebas específicas.
- `98a53178`: se añade al flujo de pruebas sin publicación una operación explícita de inferencia basada en usos del compilado, filtrando `any`, supresiones y modificaciones ejecutables, validando cada conjunto con el compilador oficial y sin aceptar nuevas incidencias fuera de T1. No sube artefactos; sólo emite anotaciones con anclas, que deberán incorporarse al código fuente y pasar las pruebas. Se incluye la suite existente del lector de ciudad en el flujo completo. Pendiente evidencia CI y aplicación de las anotaciones; no confundir inferencias propuestas con correcciones persistidas.


### Confirmación de T2/T3 y continuación T1 — 30/11/2026
- [46427953641](https://github.com/liqko/guia-local-dolores/actions/runs/46427953641) confirma `cdbc5296560d077804cc155ff94ae2a532859f29`: 173/173 pruebas Node, integraciones Titularidad y Eventos correctas, editor ordinario 0, estricto 2641 (T1 2640; T2/T3/T4/T5/T6 0; FP1 1). Revisión `4f3ed0dbe7de87ffe856780fc8ad5b25ab9a89ce53cfdb7de3c58c476da84ed1`. T2 y T3 cerrados en este punto verificado; T1 abierto. FP1 sigue identificado en root.location.reload del lector de navegador, no ejecutado en contexto Worker.
- [46428101448](https://github.com/liqko/guia-local-dolores/actions/runs/46428101448): pruebas y comparación aprobadas, operación getCombinedCodeFix falló dentro de TS 5.9.3 (Debug Failure en formato JSDoc). Se sustituyó por inferencias individuales, `314b11f0340c345cd3fa99fe38a1a6fa2015aba8`.
- [46428365795](https://github.com/liqko/guia-local-dolores/actions/runs/46428365795) SUCCESS: pruebas completas y diagnóstico base 2641; operación aislada obtuvo 2229 ediciones propuestas (3 consultas fallidas), 361 mapeables sin supresión ni any nuevo, 12 anotaciones admitidas por el compilador y reducción experimental a 2625 diagnósticos. No fue modificación persistente ni instalable. 
- `73e665eea686ac5f7c499bc91c9bd356c0f84893`: se incorporan nueve anotaciones verificadas por inferencia y 28 normalizadores con entrada unknown. Se descartan tres propuestas por contrato demasiado estrecho o dudoso (listCollection, query y fieldsFromFs). El recuento posterior requiere CI, no extrapolar el resultado experimental al commit.
- `2d217a39eba534c2940a211f6a0efe8292cf2717`: incluye pruebas del lector compartido en la suite completa y añade control estricto de entrega: bloquea cualquier diagnóstico distinto del FP1 identificado, sin relajar perfil ni introducir supresiones. **No se ha generado artefacto ni publicado.**
- Bloqueo de observación: Opera no respondió en dos consultas de 30 segundos a la lista de ejecuciones; el conector de estado de commit no devuelve checks. No se pudo identificar y comprobar CI de los dos últimos commits. 
- Continuidad: retomar desde la punta de esta misma rama, comprobar CI de `2d217a39` y de `73e665ee`, corregir cualquier regresión, continuar exclusivamente T1 mediante contratos reales reutilizables (incluidas fronteras de persistencia, caché, contextos de rutas y tipos de datos). Mantener T2–T6 a cero y FP1 identificado. No confundir los 2640 pendientes verificados con el recuento aún desconocido de la fuente posterior. No generar instalable ni integrar main ni desplegar hasta completar los controles.


### Continuación exclusiva T1 — 30/11/2026
- Base indicada `7bd914ed4922f684639014e9f9928ad1cf698672`: comprobada [CI 46437586062](https://github.com/liqko/guia-local-dolores/actions/runs/46437586062), 188/188 pruebas, integraciones Titularidad y Eventos aprobadas, ordinario 0, estricto 2550 (T1 2549, T2–T6 0, FP1 1).
- `60060fb070df8abbadd646e4c2fec8580abdd19c`: contratos de entradas desconocidas para normalizadores de booleanos/listas/identificadores, claves de caché, fechas, Request y rutas. Se retira JSDoc duplicado preexistente de cityStable146. [CI 46459002085](https://github.com/liqko/guia-local-dolores/actions/runs/46459002085) SUCCESS: 188/188 pruebas, ambas integraciones aprobadas, ordinario 0, estricto 2495 (T1 2494, T2–T6 0, FP1 1). Se eliminaron 55 diagnósticos T1 sin nueva incidencia de otros grupos. No hubo instalable ni despliegue. Continuar desde punta de la misma rama; completar T1 sin supresión.


### Ampliación de escala T1 — 30/11/2026
- Base `f9168da84bfb7da3f20b4fd46e5af69ba735e763`: 2494 T1 verificados, T2–T6 0, FP1 1 y 188/188 pruebas.
- `eafbc7968776c78959cbceb38f3892e0232467f3`: incorpora contratos comunes de puertos de caché y persistencia derivados de las implementaciones reales, contexto de ruta, registros de actividad/suscriptor y canonicalización. [46460641023](https://github.com/liqko/guia-local-dolores/actions/runs/46460641023): 188/188 e integraciones aprobadas; 2443 T1, pero tres TS2345 nuevos (argumento de cupo opcional). No aceptar este estado como cierre.
- `9a2fea64f896ab9f14a898f3d7890e786a23b3fb`: [46460940045](https://github.com/liqko/guia-local-dolores/actions/runs/46460940045) confirma las tres incompatibilidades en gldCupoMayor202; se añade barrera explícita de CI que rechaza todo diagnóstico ajeno a T1, salvo FP1 individual justificado.
- `e39007435d4d72b53ca01185f90a69d4bbb29af9`: selector por AST para lotes de contratos comunes, sin `any` nuevo, sin supresión, sin modificar AST ejecutable; cada lote debe reducir diagnósticos y no introducir incidencias de otros grupos, la fuente candidata se recompila con el compilador oficial. Emite exclusivamente propuestas de anotación y restaura archivos de prueba; no entrega instalable.
- `cbd2b2dd231de5586dbe43f9e956361ee631e7f9`: gldCupoMayor202 acepta desconocidos con guardas numéricas equivalentes a Number.isSafeInteger, corrige los tres casos de dato ausente sin alterar cuotas. [46461206613](https://github.com/liqko/guia-local-dolores/actions/runs/46461206613) incluye validación del lote; pendiente comprobación del resultado. No publicar ni generar instalable.

### Lotes amplios T1 y continuidad — 30/11/2026
- `cbd2b2dd231de5586dbe43f9e956361ee631e7f9`: [CI 46461206613](https://github.com/liqko/guia-local-dolores/actions/runs/46461206613) SUCCESS, 2443 T1, T2–T6 0, FP1 1; lote experimental: 599 propuestas, 161 aceptadas, 2211 T1 experimentales. No confundir con código persistido.
- `683a4e6b0fe838159bdbbae0e12d88adf2a6343c`: incorporadas 159 propuestas revisadas (dos descartadas, dos precisadas por nulabilidad). [CI 46462398648](https://github.com/liqko/guia-local-dolores/actions/runs/46462398648) SUCCESS, 2218 T1, T2–T6 0, FP1 1, 188/188 e integraciones aprobadas.
- `9a7a9d4e287b628615bae14d004061f797737c63`: 110 propuestas adicionales basadas en uso AST. 2104 T1, pero [CI 46463855977](https://github.com/liqko/guia-local-dolores/actions/runs/46463855977) detectó una regresión en la comprobación textual del filtro territorial. `951be148f771f310d4783516ec8b0b9abb126482` restaura expresión exacta sin modificar prueba; [CI 46464718758](https://github.com/liqko/guia-local-dolores/actions/runs/46464718758) SUCCESS, 2105 T1, 188/188, integraciones aprobadas.
- `1741abef17172b7832d1775167efd91960b0e428`: lote amplio de 395 propuestas, 842 inserciones, basado en inferencia de uso de TS 5.9.3, descarte de propuestas incompatibles, reutilización de GLDRecord228 y GLDEfemerideScope228. Huella de AST ejecutable idéntica antes/después (ignorando comentarios y paréntesis sintácticamente redundantes). Local: 1675 T1, T2–T6 0, FP1 1; CI detectó un TS2345 ordinario en vínculo de ciudades. `90746b4edd8d5248ad3cf4bf873171646166c802` precisa el campo opcional de vínculo territorial y corrige el perfil ordinario.
- **Última base de fuente verificada**: `90746b4edd8d5248ad3cf4bf873171646166c802`, blob `476b8dd2bc90195d1edcdbf4381b8f18783c4df0`. [CI 46466470379](https://github.com/liqko/guia-local-dolores/actions/runs/46466470379) SUCCESS: 188/188, integraciones Titularidad y Eventos ACTUAL=0, ordinario 0, **T1 1675**, T2–T6 0, FP1 1. Compilación local oficial: revisión f05727f4462bb3e014105d903cd00629504c8e5edb94de12d716347ae0cb2a6e, SHA256 e3c7ea5848ec699b8f5de1e1f0c17bb34039d49646692e08187b4c78d8b27afe (compilación de prueba, no entrega). Desde f9168da: 819 diagnósticos T1 resueltos (32,84%).
- Infraestructura de análisis: por ausencia de acceso Git directo se utilizó un archivo temporal exclusivamente de fuentes y herramientas (no Worker compilado), CI 46461762322, retención 1 día; workflow retirado en `6d90174f98287c82d85a2607c1e75f9c4ed2db79`. Para archivos de más de 1 MB usar fetch_blob con SHA, dado que fetch_file puede devolver contenido vacío. Herramienta de selección persistida: auditorias/worker227-lote-t1.cjs. No agregar any, no supresiones, no relajar el perfil, no cambiar pruebas para eludir fallos. Verificar perfiles estricto Y ordinario localmente antes de trasladar un lote a la rama.
- Continuidad: de los 1675 T1 pendientes, 1006 TS7006, 594 TS7031, 21 TS7005, 17 TS7022, 11 TS7034, 10 TS7023, 9 TS7019, 6 TS7024, 1 TS7008. Prioridad de próxima ampliación: contratos reales de bindings del Worker, contexto de ruta, puertos DB/caché enriquecidos, destructuración (594); no repetir normalizadores ya tratados. Los cambios están acumulados en la rama, no en main. Cierre condicionado a T1=0, T2–T6=0, FP1 único justificado, compilación y todas las pruebas aprobadas. No se generó ningún instalable intermedio ni se publicó.
