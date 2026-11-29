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
