# Worker 278 · segundo control

Candidato `254dbdb12168a13a960f4ee0bdbed0ea73a6b149`. Segundo padre y base inspeccionada `118c5341dd065a2358208c9317f6a4e5173d3212`. Los cambios de entrega están limitados a auditorías.

## Evidencia de ejecución

[156 resultados](pruebas.txt) en orden original, con duración y resumen de Node 24.22.3. Se extrajeron los renglones de éxito y totales del registro local (SHA-256 original `9c447c774c0e66eb0de7875cf2a1242190c4f31de679bbaa33ac4473b01b7b7f`), excluyendo la telemetría de los simuladores. La orden original de ocho suites figura en el registro maestro. No se volvió a ejecutar ese lote.

[390 px](panel-390.png) y [1280 px](panel-1280.png). Chromium, altura de ventana de 850 px, capturas completas del panel con antecedentes desplegados. Datos ficticios, incluidas las fechas. Se ejecutó exclusivamente el [control visual](../../../tests/browser/estado-sistema.cjs) con esta línea de captura tras la aserción de ancho, en memoria y sin cambiar el archivo del candidato.

```js
await panel.screenshot({path:"auditorias/evidencias/278/panel-"+width+".png"});
```

Ambos tamaños aprobaron acceso exclusivo, navegación sin solicitud, doble clic con un GET, cuatro secciones, separación de causas recuperadas, ausencia de desborde horizontal y un POST manual simulado. El navegador bloqueó las solicitudes externas.

## Correspondencia de las 22 pruebas históricas

Las filas P corresponden a [pruebas.txt](pruebas.txt). C corresponde al [control adicional](control.mjs) que importa los dos Workers oficiales directamente desde Git en memoria. La primera columna indica líneas en [la suite 226](../../../tests/publicacion-worker226.test.mjs). Se distinguen la comprobación del Worker y los ensayos del coordinador compartido P110–127.

| Líneas | Garantía original | Evidencia vigente y alcance |
|---|---|---|
| 6, 14 | Versión, Cron desactivado y configuración incompleta | C valida versiones internas, inactividad y rechazo de configuración incompleta. Se retiró la versión en el nombre del archivo. |
| 105 | Corte normal, concurrencia y alarma | P55, P110, P115, C exclusión. El vigilante del próximo corte se conserva por diseño en keepWake. La retirada total de alarmas ya no corresponde. |
| 115, 122 | Independencia privada, reinicio, reanudación del borrador y cambio de dueño | P82, P106, P112–117, P120–121, C reinicia el coordinador. Ya no existe la preparación privada diaria. |
| 129 | Tres intentos y fin de sondeo del fallo | C verifica wake-plan sin próximo intento tras agotar tres, y conserva la fase al reabrir. P123–125 cubren versiones activa, anterior y ajena. |
| 134 | Identidad inválida | C exige 401 en ambas rutas internas sin llegar al actor. |
| 140 | Urgencia activada con respuesta perdida | P55, P116, P120 y C confirman intención urgente con versión activa sin POST adicional. |
| 149–175 | Normal, sin cambios, repetido, recuperado, fallos y fallo tardío | P8–14, P110–114, P121–125, P128–131 y comparación inferior. Cobertura funcional y de operaciones locales. No hay equivalencia de costos globales con el simulador histórico. |
| 176, 180 | ETag, ausencia de HEAD y cambio de base | C usa ETag débil ajeno y exige GET y POST en confirmación. P14, P118, P128–131 comprueban índice, base e integridad. |
| 187, 202, 210 | Reapertura, concurrencia manual y programada, activación interrumpida | P113–116, P119, P127, C exclusión, reapertura y operación ya confirmada. El navegador controla doble clic. Son ensayos por componente, sin reproducir la carrera completa entre Cron y dos peticiones HTTP. |
| 220, 235 | Ventana de una solicitud incierta y exclusión de código agotado | C comprueba cero reenvíos antes del vencimiento, uno después y cero para la intención de código agotada. P119, P123–125. |
| 247 | Sesión y administrador principal | C exige 401 sin sesión y verifica la condición del rol en el código. Chromium comprueba la ocultación para ADMIN_LOCAL. Sin sesión de producción. |

## Comparación operativa y económica

[Resultado](economia.json) del mismo escenario SQLite local, sin emisor, un fallo en fase publicada y posterior confirmación. La base no contiene archivos de ciudades y la prueba de roles usa tres marcas de disponibilidad. Los contadores reflejan filas devueltas por el adaptador y cambios de SQLite. No miden las filas físicas facturadas por Cloudflare.

| Medida | 277 | 278 |
|---|---:|---:|
| Filas devueltas por consulta vacía del coordinador | 1 | 1 |
| Filas devueltas por el coordinador tras recuperación | 5 | 4 |
| Filas de historial persistidas | 2 | 1 |
| Avisos sin emisor en cola | 2 | 0 |
| Llamadas adicionales al actor de roles por consulta | 0 | 1 |
| Filas devueltas por esa lectura | 0 | 3 |
| Escrituras en las lecturas de estado | 0 | 0 |

En este ejemplo el subtotal tras recuperación pasa de 5 a 7 filas devueltas incluyendo roles. El historial local ocupa una fila menos y la cola queda vacía. La migración inicial modifica esquema, índice y filas heredadas. La lectura de antecedentes crece con su cantidad. Sin estimación monetaria ni extrapolación a tráfico real, restauración, almacenamiento, alarmas o costos totales de Hosting.

Verificación desde la raíz con ambos commits disponibles y Node 24, sin red ni instalación.

```sh
sha256sum -c auditorias/evidencias/278/SHA256SUMS
node auditorias/evidencias/278/control.mjs > /tmp/comparacion-278.json && diff -u auditorias/evidencias/278/economia.json /tmp/comparacion-278.json
git diff --exit-code 254dbdb -- worker plataforma scripts tests
```
