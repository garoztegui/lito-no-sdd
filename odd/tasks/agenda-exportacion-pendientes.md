# Agenda administrativa · historias #42 y #43
Rama: feat/agenda-exportacion-pendientes. Estrategia: ask-on-risk, un commit por historia.
Verificación: Node, TypeScript, Playwright y Supabase local para permisos. Estimación: alrededor de 400 líneas nuevas o modificadas.

## Specs

### S1 · #42 · Exportar la agenda de los próximos tres meses

> Como administrador, quiero descargar la agenda en un archivo Excel (`.xlsx`) para consultar las citas organizadas por mes y día.

- [ ] Dado que estoy en la agenda administrativa, cuando descargo el archivo, entonces obtengo una hoja por cada mes que abarca el período. El rango comienza el día de la exportación y termina en la fecha correspondiente tres meses después, inclusive. Se usa la zona horaria de Montevideo.
- [ ] Dado un día del período, cuando abro su hoja, entonces veo un encabezado con fondo gris claro y la fecha escrita como «15 de noviembre». Debajo aparecen las citas de ese día ordenadas por hora, con el nombre, el servicio y el estado que muestra la agenda.
- [ ] Dado un día sin citas, cuando abro su hoja, entonces debajo del encabezado aparece únicamente «sin citas para este dia».

> Selección de un rango de fechas personalizado.

### S2 · #43 · Consultar las citas pendientes de aprobación

> Como administrador, quiero ver todas las citas pendientes de aprobación en una sola sección para revisar primero las más próximas.

- [ ] Dado que inicié sesión como administrador, cuando entro a «Citas pendientes de aprobación» desde el menú de administración, entonces veo todas las solicitudes vigentes que esperan mi decisión, con fecha, hora, nombre y servicio.
- [ ] Dadas varias solicitudes pendientes, cuando consulto la sección, entonces aparecen ordenadas por fecha y hora, de la más próxima a la más lejana.
- [ ] Dado que no hay solicitudes vigentes pendientes de aprobación, cuando consulto la sección, entonces veo «No hay citas pendientes de aprobación».

> Aprobar, rechazar o proponer otro horario desde esta sección.

## Tasks

- [x] T1 · S1 · inline · Excel desde la agenda administrativa · def3fc8a673ab665e66c4c49708572fc7ad6f465. Revisión nativa aprobada y cerrada.
- [x] T2 · S2 · inline · sección de consulta de pendientes · f2ece46b500f48c1b696b51136b729de5327e705. Revisión nativa aprobada y cerrada.

## Log

L1 · implementa las hitorias que recien refinamos. y solo detente si hay dudas.

L2 · Se preservó el worktree original con el ajuste del juego. Ambas historias se implementan en el worktree separado. Los dos flujos usan las RPC existentes y los permisos de administrador. Para un mes final sin el número de día correspondiente, la fecha final es el último día de ese mes.

L3 · S1 RED: importación de la planilla ausente. GREEN: tres pruebas Node de la planilla, descarga Playwright con paquete ZIP/XML válido, comprobación con OpenPyXL y prueba real de agenda completada aprobadas. Verificadas fecha local, último día del mes corto, texto literal, zona horaria, encabezado gris y roles.

L4 · S2 RED: enlace ausente y ruta 404. GREEN: navegador con datos sintéticos verifica orden, exclusiones, vacío, error y cliente rechazado. Prueba SQL real y transaccional confirma el plazo dinámico, el filtro de pendientes y el rechazo de lectura al cliente. Verificación independiente de S1/S2 y TypeScript aprobadas. La implementación y sus pruebas cambian 391 líneas. No se publicó ni actualizó GitHub.

L5 · S1: Gentle AI aprobó la exportación y confirmó el cierre. Avisos no bloqueantes sobre el alcance mensual de completadas, el uso de dos consultas sin una instantánea compartida y la cobertura del directorio central ZIP en las pruebas unitarias. El XLSX fue abierto independientemente con OpenPyXL. S2 se registró en su propio commit y queda pendiente de revisión nativa.

L6 · S2: Gentle AI aprobó el listado y confirmó el cierre. Avisos no bloqueantes sobre paginación por desplazamiento si cambian las solicitudes durante la carga, el límite de filas de la API y cobertura SQL frente al flujo de página. El límite local configurado es 1000, por encima de las 500 filas por consulta. Los cinco casos de navegador sintético verificaron la descarga y el listado, incluida la consulta filtrada y en orden. Se retiraron los dos directorios temporales de verificación. Las dos historias quedan en commits locales y sus revisiones están cerradas.
