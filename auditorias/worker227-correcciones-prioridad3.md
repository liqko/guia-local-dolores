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
