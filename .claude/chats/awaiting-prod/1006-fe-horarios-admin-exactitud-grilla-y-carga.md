---
exclusive: false
isolation: worktree
touches:
  - src/app/features/intranet/pages/admin/schedules/
  - src/app/features/intranet/pages/estudiante/schedules/estudiante-horarios.component.ts
  - src/app/features/intranet/pages/profesor/schedules/
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend, branch `main`). Abrir el chat nuevo en este repo, en worktree bajo `EducaWeb/WT/educa-web/`.
> **Plan**: — (hallazgos de uso real en prod, sin plan) · **Chat**: 1 · **Fase**: — · **Creado**: 2026-12-03 · **Estado**: ✅ cerrado localmente 2026-12-04 (A, B y C; C7 → brief 1007).
> **Validación prod**: ⏳ pendiente desde 2026-12-04 — tras el deploy, con `/verify 1006`: grilla de 3ro Secundaria A proporcional (bloques de 45/90 min), «Archivar» único, selector de cursos filtrado por grado con buscador, y crear un bloque en 2 días con «Asignar a todos» (solo en local o en un salón de prueba; en la URL de prod, solo lectura).

---

# Horarios (admin): exactitud de la grilla, visibilidad y eficiencia de carga

## OBJETIVO

Corregir lo observado al cargar a mano el horario completo de 3ro Secundaria A en prod (21 bloques, 2026-12-03):

1. **Exactitud (crítico)**: la grilla semanal del admin no representa las horas reales de los bloques.
2. **Visibilidad**: indicadores ambiguos, acciones con nombre engañoso, cursos que desaparecen sin explicación.
3. **Eficiencia**: cargar un horario semanal cuesta ~15 interacciones por bloque más ~7 para asignar estudiantes.

## MODO SUGERIDO

Arrancar con `/investigate` (corto: confirmar cada hallazgo en el código y en local con BBDD TEST) → `/design` (decidir alcance por fase y las preguntas abiertas de abajo) → `/execute` por fase → `/validate` → `/end`.
Razón: hay varios subsistemas (grilla, formulario, drawer, importación) y decisiones de producto abiertas. Si al diseñar el alcance resulta grande, **partir en briefs por fase** (A, B y C) en vez de hacer un solo chat.

## PRE-WORK OBLIGATORIO

- `/wt-new` (worktree en `EducaWeb/WT/educa-web/`, junction de `node_modules`). Nada en `main`.
- Leer `.claude/rules/` del FE y `educa-coord/invariants/horarios.md` (INV-AS01..AS06, INV-D03 soft-delete).
- Reproducir en local con BBDD TEST: un salón con bloques que **no empiecen en hora en punto** y duren ≠ 60 min (ej. 08:00–09:30, 09:30–11:00, 11:40–12:25, 11:40–13:10, 12:25–14:00). El horario de 3ro Secundaria A de prod es el caso de referencia (tabla en APRENDIZAJES).

## HALLAZGOS

### A. Exactitud de la representación visual (prioridad 1)

| # | Hallazgo | Evidencia |
|---|---|---|
| A1 | **La grilla agrupa los bloques por la hora de inicio y no por su duración.** Cada bloque ocupa exactamente una fila de hora: 09:30–11:00 se dibuja en la fila 09:00 (parece empezar a las 9:00) y la fila 10:00 queda vacía. 11:40–13:10 ocupa solo la fila 11:00, así que la fila 12:00 aparece **libre** aunque haya clase. Un bloque de 45 min y uno de 90 min se ven iguales. | `schedule-weekly-grid.component.ts:55` y `:64-66` (`horaInicio.substring(0, 2)` como clave de fila). Captura en prod, 3ro Sec A, 2026-12-03. |
| A2 | **Los huecos reales no se ven**: el recreo 11:00–11:40 no existe visualmente, porque Física y Química quedan pegadas en filas contiguas. | Mismo origen que A1. |
| A3 | **El alto de las filas depende del contenido**: el nombre largo de DPCC hace más alta la fila 08:00, así que el eje del tiempo no es lineal. | Captura en prod. |
| A4 | **Dos implementaciones distintas del mismo dibujo**: las vistas de estudiante y profesor sí posicionan en proporción (`PX_PER_HOUR = 60`, `top`/`height` por minutos) y la del admin no. El mismo horario se ve distinto según el rol. | `estudiante/schedules/estudiante-horarios.component.ts:48-61`; `profesor/schedules/profesor-horarios.component.ts:71`. |
| A5 | **README desactualizado**: `pages/admin/schedules/README.md` dice «Grid de 60px por hora» y «posicionamiento dinámico top/height», pero la grilla real (`schedule-weekly-grid`) agrupa por hora. | README §6 y §7. |
| A6 | *A verificar*: en las vistas proporcionales, un bloque de 45 min mide 45 px. Hay que comprobar si caben nombre del curso + hora + profesor sin cortarse (visibilidad), en escritorio y a 375 px. | No verificado. |
| A7 | «Comprimir horas sin clases» colapsa filas de hora completas. Con un dibujo proporcional, esa lógica hay que repensarla (colapsar tramos sin bloques, no filas). | `schedule-weekly-grid.component.ts:90-123`. |

**Dirección propuesta (confirmar en `/design`)**: una sola función de posicionamiento compartida (minutos desde el inicio del día → `top`/`height`) que usen las tres vistas, con un eje de tiempo lineal y bloques de altura proporcional a su duración. Opcional: líneas cada 15 o 30 min.

### B. Visibilidad y claridad

| # | Hallazgo | Evidencia |
|---|---|---|
| B1 | El badge de la lista de salones (`0/21` con ⚠) no explica qué cuenta. Parece «horarios con profesor / total». Necesita etiqueta o tooltip. | Captura en prod. |
| B2 | **Eliminar es en realidad desactivar** (INV-D03: `HorEstado = false`), pero el diálogo dice «¿Está seguro de eliminar…?», como si fuera definitivo. Además existe un botón «Desactivar» aparte, con un efecto casi igual. Hay dos acciones con nombres que no dicen lo que hacen. | `HorarioRepository.DeleteAsync` (BE) vs `horario-detail-drawer.component.html:87-91`. |
| B3 | Un curso **sin grados vinculados** (le pasaba a Arte) no aparece en el selector de cursos, y nada avisa por qué. | `horario-mapping.utils.ts:45-51` (`groupCursosByNivel` filtra por `niveles`). |
| B4 | El selector de cursos muestra **todos los cursos del nivel**, no los del grado del salón elegido. Permite elegir un curso que no corresponde al grado (por ejemplo, Matemática I y II aparecen aunque solo una aplique). | Mismo helper; el backend tampoco valida `CursoGrado` al crear (`HorarioService.Commands.cs:24-58`). |
| B5 | El toast de éxito tapa el encabezado del drawer (el título queda cortado: «Matemátic…»). | Captura en prod. |
| B6 | *A verificar*: los KPIs (Total/Activos) parecieron quedar desfasados justo después de eliminar. Comprobar si «Total» cuenta los inactivos o si es un refresco tardío. | Observado una vez; no confirmado. |

### C. Eficiencia de carga

| # | Hallazgo | Costo observado |
|---|---|---|
| C1 | El formulario **no se rellena con el salón** que ya está seleccionado en la lista izquierda: hay que abrir el desplegable y buscarlo en cada bloque. | +3 interacciones por bloque. |
| C2 | No se puede **crear desde una celda vacía** con día y hora ya puestos. *Verificar*: al pasar el mouse aparece un «+» en celdas vacías; ¿qué hace hoy? | +4 interacciones por bloque. |
| C3 | Sin «repetir en otros días» ni «duplicar bloque»: los cursos que se repiten en la semana se cargan desde cero. | 21 formularios completos para 3ro Sec A. |
| C4 | **Los estudiantes se asignan después y por separado** en cada horario: drawer → scroll → «Agregar estudiantes» → buscar → marcar → «Asignar». No hay opción en el formulario de creación ni forma de asignar un estudiante a **todos** los horarios de su salón de una vez. | ~7 interacciones × 21 bloques. |
| C5 | El selector de cursos es un modal de tarjetas **sin buscador**; en Secundaria hay 17 tarjetas y hay que desplazarse. | +2 a 3 interacciones por bloque. |
| C6 | Las horas empiezan siempre en 07:00–08:00. No se propone la hora de fin según la última duración ni según el bloque anterior. | Se escriben dos horas en cada bloque. |
| C7 | La importación desde Excel exige `SalonId` y `CursoId` **numéricos**, que el personal no conoce. Aceptar nombres o códigos, o dar una plantilla descargable con listas desplegables. | `horarios-import-dialog.component.ts:77`. |
| C8 | Después de crear y cerrar el drawer, la página queda desplazada y el botón «Nuevo Horario» queda fuera de vista. | +1 interacción por bloque. |

## PREGUNTAS ABIERTAS (para `/design`, preguntar al usuario)

1. **A**: ¿eje lineal completo (07:00–17:00) o compacto, que solo muestre el rango con clases? ¿Marcas cada 15 o cada 30 min?
2. **B2**: ¿unificar «Eliminar» y «Desactivar» en una sola acción, o renombrar «Eliminar» a algo que diga que se puede revertir?
3. **B4**: ¿filtrar el selector por el grado del salón y, además, validarlo en el BE (rechazar un curso sin `CursoGrado` para ese grado)? Lo segundo es un cambio de BE y convertiría esto en xrepo.
4. **C4**: en salones con asignación por curso, ¿asignar por defecto a todos los estudiantes del salón al crear, o mantener la elección manual? ¿Agregar la acción «asignar este estudiante a todos los horarios del salón»? Si requiere un endpoint nuevo → BE.
5. **Partición**: ¿un chat por fase (A, B y C) o uno solo?

## ALCANCE (tentativo; se fija en `/design`)

- **Fase A**: helper de posicionamiento compartido + `schedule-weekly-grid` proporcional + migrar las vistas de estudiante y profesor al helper + rehacer «Comprimir horas» + actualizar el README. Es la de más valor y la que menos decisiones necesita.
- **Fase B**: etiquetas/tooltip del badge, texto de eliminar/desactivar, aviso de cursos sin grado, filtro por grado, toast.
- **Fase C**: rellenar salón y hora, crear desde celda, duplicar o repetir, buscador de cursos, asignación de estudiantes en lote, plantilla de importación.

## TESTS MÍNIMOS

- Helper de posicionamiento: 08:00–09:30 → `top` = 60 min desde las 07:00 y `height` = 90 min (proporcional). 11:40–12:25 → altura de 45 min. Bloques contiguos (12:25–13:10 seguido de 13:10–14:00) no se solapan. Un bloque que cruza el límite de una hora (11:40–13:10) ocupa las dos filas.
- La grilla del admin y la del estudiante dan el mismo `top`/`height` para el mismo horario.
- «Comprimir horas» no colapsa un tramo que tiene un bloque en curso (por ejemplo, 12:00–13:00 con 11:40–13:10).
- Cada cambio de B y C, con su test de componente.

## REGLAS OBLIGATORIAS

- FE: standalone + OnPush, `inject()`, signals, alias, `takeUntilDestroyed`, componentes de `@edu-ui` (`src/app/shared/edu-ui`).
- INV-D03 (soft-delete), INV-AS01..AS06 (asignación profesor-salón-curso): no romperlos.
- Gestor **bun**. Código en inglés, UI en español.
- Si alguna decisión requiere BE (B4 con validación, C4 con endpoint nuevo) → **re-scopear a xrepo desde coord**, no tocar el BE desde este chat.

## IMPLEMENTATION DETAIL (ADR-0006)

- **Files touched**: `admin/schedules/**` (grilla, formulario, selector de cursos, drawer, stores y facades, helpers y specs), `estudiante/schedules/estudiante-horarios.component.ts`, `intranet/shared/helpers/horario-block.helpers.ts` (lo usa la vista del profesor), `shared/constants/{ui-confirm-messages,ui-feature-messages}.ts`, `src/styles.scss`, `.claude/reference/{design-system,state-management}.md`, `debt/debt-educa-web-horarios-form-error-horas.md`. Ver `git diff --stat main...chat/1006-…`.
- **Grilla del admin**: `components/schedule-weekly-grid/` (ts 219 ln, html 152, scss 355). La usa `schedule-grid-layout` (33 ln). `horarios-weekly-view/` (114 ln) es otra vista semanal que el README describe como la proporcional; **verificar si sigue en uso o es código muerto**.
- **Vistas proporcionales que ya existen**: `estudiante-horarios.component.ts:48-61` (`PX_PER_HOUR = 60`, calcula `topPx`/`heightPx` desde `horaInicio`/`horaFin`) y `profesor-horarios.component.ts`. Es el punto de partida natural para el helper compartido.
- **Selector de cursos**: `horarios-options.store.ts:67-70` + `helpers/horario-mapping.utils.ts:40-51` (agrupa por nivel, sin grado).
- **Flujo de creación**: `horarios.component.ts:286` (`usuarioReg = dni || nombreCompleto`); asignación de estudiantes `:356-364`; endpoints `POST /api/horario`, `POST /api/horario/asignar-estudiantes` (`estudianteIds: null` = todos los del salón), `POST /api/horario/{id}/asignar-todos-estudiantes`.
- **BE de referencia (solo leer)**: `HorarioService.Commands.cs:24-58` (create no valida `CursoGrado` ni pide profesor); `HorarioRepository.cs:162-169` (delete = soft).
- **Current state**: A, B y C implementadas y verificadas en local (BBDD TEST). 6 commits en `chat/1006-…`, sin push. Pendiente: merge (`/wt-merge`) y validación post-deploy.

### Decisiones de `/design` (2026-12-03)

- **Partición**: todo en este chat (A → B → C), un commit por fase. B4 y C4 solo en su versión FE; si piden BE → xrepo.
- **Escala**: geometría compartida en minutos; cada vista elige su escala. Admin a **96 px/h**, estudiante y profesor siguen en 60 px/h. La tarjeta del admin se adapta al alto: `compact` (<60 px: curso + hora), `medium` (<92 px: + profesor), `full` (todo). El tooltip siempre muestra todo.
- **Marcas**: línea de hora + línea punteada cada 30 min.
- **Comprimir**: colapsa tramos de ≥2 horas completas que **ningún bloque toca** en ningún día (por solapamiento, no por hora de inicio).

### Hallazgos de `/investigate` que corrigen el brief

- El helper compartido ya existe: `intranet/shared/helpers/horario-block.helpers.ts` (`buildBlocks` a 60 px/h). Lo usan profesor y 3 widgets del home. Estudiante tenía una **copia inline** (`buildBlocks`, `getNextOccurrence`, `HorarioBlock`).
- El admin ya calculaba `duracionMinutos`/`posicionVertical` en `horario-time.utils.ts`, pero solo los usaba `horarios-weekly-view`, que es **código muerto** (ningún template lo usa).
- `validateRangoYDuracion` (`horario-form.utils.ts`) restringe los bloques nuevos a 07:00–17:00. Igual, el eje se extiende si hay datos viejos fuera de ese rango.

### Implementación Fase A

- `horario-block.helpers.ts`: exporta `timeToMinutes` y `blockGeometry(inicio, fin, pxPerHour)`; `buildBlocks` lo usa.
- `HorarioWeeklyBlock`: `duracionMinutos`/`posicionVertical` → `startMinutes`/`endMinutes` (absolutos).
- Nuevo `admin/schedules/helpers/weekly-grid-layout.utils.ts`: `buildAxis` (segmentos de hora y colapsados), `placeBlock` (minuto → px sobre el eje), `assignLanes` (bloques que se solapan van lado a lado: conflictos e inactivos), `blockDensity`.
- `schedule-weekly-grid`: reescritura con columnas por día y bloques absolutos.
- Estudiante: migrado al helper compartido.
- Se borra `horarios-weekly-view/`; se actualizan el README y `design-system.md:1141`.
- **Commit local `8eb27e1d`** (branch `chat/1006-…`, sin push). Pasan los tests del área (23 suites, 251 tests; 17 nuevos), el lint de los archivos tocados y el build.
- **Pendiente de A**: validación visual en local con BBDD TEST (caso de referencia, recreo, 375 px, capturas antes/después). Es el primer ítem de VALIDACIÓN FINAL y no se hizo.

### Fase B (implementada, sin commitear)

Decisiones del usuario: **B2** se unifica en un solo botón «Archivar / Restaurar» · **B4** filtro por grado del salón con «Ver todos» · **B5** arreglo global.

- **B1**: tooltip y `aria-label` en el badge «N de M horarios con profesor asignado» (`schedule-entity-list`).
- **B2**: se sacó el botón «Eliminar» del drawer, `onDelete`, `facade.delete`, `api.delete` y sus tests. El toggle pasa a decir Archivar/Restaurar, con confirmación «Dejará de aparecer en la grilla y en los listados» y toast «archivado/restaurado». Hallazgo: en el BE `DeleteAsync` ≡ `ToggleEstadoAsync` (`HorEstado = false`), pero el primero se salteaba la máquina de estados. El endpoint DELETE sigue en el BE, sin uso desde esta pantalla.
- **B3/B4**: `CursoOption.gradoIds` y `SalonOption.gradoId`. El selector recibe todos los cursos y el grado del salón, filtra por `CursoGrado` con el escape «Ver todos», avisa qué cursos no tienen grado y abre en el primer nivel con cursos.
- **B5**: `styles.scss` hace que, con un drawer derecho abierto, los toasts `top-right` se muevan arriba a la izquierda (`body:has(...)`). En pantallas ≤768px bajan a 5rem.
- **B6**: el desfase era real. `toggleEstado` no ajustaba `horariosSinProfesor` y `delete` sí. Corregido, con test. Causa de fondo: el BE filtra `HorEstado = true` en todas las lecturas (`HorarioRepository.cs:102`, `:115`, …), así que un archivado desaparece al recargar y el total del BE solo cuenta activos. Decisión (opción 1, solo FE): archivar resta 1 al Total y restaurar lo suma (optimistic + rollback, con tests); se sacó el sublabel «incluye N inactivos», que era engañoso.
- **Bug encontrado en la verificación**: el drawer de detalle no reflejaba el nuevo estado tras archivar. `store.toggleHorarioEstado` ahora también actualiza `_horarioDetalle` (2 tests).
- Validación: pasan los tests del módulo (8 suites, 135), el lint de los archivos tocados (2 warnings que ya estaban en `horarios-api.service.spec.ts`) y el build. El budget inicial se pasa por 3,08 kB (antes 2,86; +0,22 kB por la regla del toast).
- **Verificado en pantalla** (local, BBDD TEST, 11 horarios `TEST-1006` en el salón 37): A1/A2 geometría al píxel, A6 densidad, A7 compresión, B1 badge, B2 un solo botón, B5 toast a la izquierda.
- **B4 verificado en pantalla** (1ro Secundaria A): «Mostrando 15 cursos de 1RO SECUNDARIA», aviso de 4 cursos sin grado y «Ver todos» ↔ «Solo 1RO SECUNDARIA». Bug encontrado y corregido: un curso vinculado a grados de varios niveles (ej. «Arte») aparecía también en los tabs Inicial y Primaria, y el selector abría en Inicial. Ahora `CoursePickerGrado` trae `nivel` (`detectarNivel(salon.grado)`), `groupCursosForGrado` pone los cursos filtrados solo bajo el nivel del salón y el selector abre en ese tab (2 tests nuevos). Commit `158e342b`.
- **Vistas estudiante/profesor verificadas** («Ver como», salón 37 = 2DO SECUNDARIA A): Biología jue 11:00–12:00 → `top 240 / h 60`; profesor además 07:00–08:00 → `top 0 / h 60`; contenedor 660 px (07–18 a 60 px/h). Solo había bloques en horas en punto; los no alineados (90/45 min) quedan cubiertos por los tests de `blockGeometry`. Observación: el estudiante solo ve Biología (el único horario con profesor) de los 10 activos del salón; comportamiento previo, no investigado.
- **375 px verificado** (iframe de 375 px; la ventana de Chrome no se dejaba redimensionar): la grilla mantiene la geometría (90 min = 142 px, 45 min = 78 px `medium`) y scrollea en horizontal dentro de `.grid-container` (700 px en 404), igual que en `main`. **Desborde horizontal de página de 38 px, previo a este brief**: (1) `span.entity-name` con `nowrap` sin truncar empuja `.entity-panel` y la columna de `.grid-layout` a 404 px; (2) la barra «Por Salón / Por Profesor / Vista Global» + select «Todos los horarios» llega a 383 px. Ninguno de esos SCSS cambió en la branch. **Corregido en `5684e674`** (decisión del usuario: arreglarlo acá): (1) `.entity-panel { min-width: 0 }`; (2) a ≤1024 `.view-toolbar { flex-wrap: nowrap }` (en columna con wrap, `stretch` tomaba el max-content de la línea), a ≤768 `.view-tabs` con scroll horizontal y `position: relative` (el `.edu-button__status` absoluto escapaba del recorte y estiraba la página a 513 px), y `.view-filters-inline` con wrap. Medido: 375 px → documento 365 en viewport 375, sin desborde; 900 y 1280 px sin cambios de layout ni desborde.
- **Task xrepo → brief 1008**: que el BE devuelva los inactivos (al menos en el listado admin) para que «Restaurar» funcione después de recargar y el filtro «Inactivos» tenga sentido.

### Fase C — decisiones (2026-12-04)

- **Hallazgos del `/investigate`**: C2 ya existe (click en celda vacía → `openNewDialogWithContext` rellena día, hora y salón; en la vista «Por profesor» sin salón). El BE no asigna estudiantes al crear (`HorarioService.Commands.cs:24-68`). Después de crear se abre el drawer de detalle (`loadDetalle`): ahí nace C8. **Bug latente**: el formulario usa `[(ngModel)]="formData().x"`, que muta el objeto del signal sin `set`; `formValid` (computed) queda viejo y puede dejar «Crear» habilitado con un rango que el FE rechazaría (el BE solo valida inicio < fin).
- **C3**: multi-día al crear (Lun–Vie): un POST por día, en secuencia; un cruce en un día no frena los demás.
- **C4**: casilla «Asignar a todos los estudiantes del salón», marcada por defecto, que encadena `POST /{id}/asignar-todos-estudiantes`. «Asignar un estudiante a todos los horarios del salón» → **task xrepo** (endpoint nuevo; desde el FE serían N POST seguidos).
- **C7**: fuera de este chat (otro brief).
- **Commits**: C-1 formulario (C1, C5, C6, C8 + bug de ngModel), C-2 (C3, C4).

### Fase C — implementada (2026-12-04)

- **C-1 `e3677db6`**: los campos suben como parche (`fieldChange` → `SchedulesUiFacade.updateForm` → `setFormData`); `formValid` ya recalcula (verificado: fin 18:00 → «Crear» deshabilitado). C1: «Nuevo Horario» con `contextSalonId`. C6: `rememberDuration` al crear, la hora de fin acompaña a la de inicio y, al crear sin horas elegidas, día + salón proponen el hueco tras el último bloque (`suggestNextSlot`; verificado: lunes del salón 37 → 14:00–15:00 tras Matemática II 13:10–14:00; celda vacía del martes → 15:00–15:45 con la duración recordada). C5: buscador sin tildes + Enter con un único resultado (verificado «quimica» → Química). 
- **C8 no reproducido**: tras crear y cerrar el drawer, `scrollY` 0 y «Nuevo Horario» visible (1178×564). Con C2 + C6 el siguiente bloque se crea desde la celda, sin volver al botón; no se fuerza un scroll.
- **C-2 `7f636e68`**: «Días» multi-select al crear (`diaSemana` + `diasExtra`), `createForDays` (un POST por día, cola del WAL; un aviso por lote; detalle solo si es uno) y casilla «Asignar a todos los estudiantes del salón» marcada, que encadena `asignar-todos-estudiantes` (`quiet`). Verificado: Química mar+jue 15:00–15:45 en el salón 37 → dos bloques; detalle del martes con 24 estudiantes asignados. El badge «Asignación Por curso» del drawer es el modo de **profesores** (INV-AS), no de estudiantes.
- **Datos de prueba nuevos en TEST (salón 37)**: Química lun/mar/jue 15:00–15:45.
- **Tests**: 169 en `schedules`, 32 nuevos en esta fase: `horario-form.utils.spec`, `horarios-ui.facade.spec`, specs de componente del selector y del formulario, `createForDays` en el crud spec.
- **Observado, fuera de alcance**: el formulario no muestra el motivo cuando las horas son inválidas (`horaInicioError`/`horaFinError` existen en el store pero el diálogo no los pinta); solo se deshabilita «Crear».
- **Pendiente, con brief creado (2026-12-04)**:
  - C7 → `educa-web/.claude/chats/open/1007-fe-horarios-importacion-por-nombre-y-plantilla.md`.
  - Listar archivados para que «Restaurar» sobreviva al recargar → `educa-coord/chats/open/1008-xrepo-horarios-admin-listar-archivados.md`. Al escribirlo apareció un gap del BE: `ToggleEstadoAsync` no valida cruces al restaurar (`invariants/horarios.md:74` lo exige).
  - Asignar un estudiante a todos los horarios del salón → `educa-coord/chats/open/1009-xrepo-horarios-asignar-estudiante-a-todo-el-salon.md`.

### Cierre (`/end`, 2026-12-04)

- **Validación**: lint 0 errores (12 warnings previos, ninguno nuevo de la branch); build OK con heap de 4 GB (budget inicial +3,08 kB, previo); tests 538/538 archivos, 5.863 tests. En Windows la salida de una corrida grande redirigida a archivo pierde el final (sin resumen y con exit 0): se corrió en 4 shards y los 56 archivos sin reporte se corrieron aparte (56/56, 418 tests).
- **Doc-watch**: `reference/state-management.md` + regla «No mutar el valor de un signal desde el template». Los demás matches (crud-patterns, design-system, a11y, dialogs-sync, testing, context/domain, coord `invariants/horarios.md`) se revisaron y no quedan desactualizados por este cambio.
- **Deuda**: `debt/debt-educa-web-horarios-form-error-horas.md` (low).
- **Briefs derivados**: 1007 (FE, C7), 1008 y 1009 (xrepo en coord).

### Fuera del brief, mismo chat

- `scripts/build.mjs` + `package.json` `build` (heap 8 GB local / 16 GB CI): **descartado**. `main` ya tiene `d3caab93`, que baja el heap a 4 GB con medición (pico 1,3 GB); el cambio chocaba con esa decisión y con `package.json` al mergear.

## APRENDIZAJES TRANSFERIBLES

- Caso de referencia en prod (salón id 3, 3ro Secundaria A 2026, horarios id 11–31, todos sin profesor, con 1 estudiante):

  | | Lun | Mar | Mié | Jue | Vie |
  |---|---|---|---|---|---|
  | 08:00–09:30 | Arte | Comunicación | Mat II | Arte | DPCC |
  | 09:30–11:00 | Física | Mat II | Comunicación | Ed. Física | Computación |
  | 11:40– | Química →13:10 | Inglés →13:10 | CCSS →12:25 | Biología →13:10 | Emprendimiento →12:25 |
  | 12:25– | | | Taller →14:00 | | Mat II →13:10 |
  | 13:10–14:00 | Mat II | Emprendimiento | | Inglés | Religión |

  Reproducir en TEST una variante de esto (no copiar datos de prod).
- En el selector de cursos, las refs del DOM son estables entre aperturas del modal (dato útil para automatizar QA).
- El backend acepta crear horarios sin profesor; la asignación con profesor en 3ro Sec y superiores exige `ProfesorCurso` (INV-AS02), y puede habilitarse en la misma operación.
- Hallazgo adyacente (no es de este brief): el curso «Taller» se creó en prod sin profesor; falta crear un profesor y asignarlo.

## FUERA DE ALCANCE

- Cambios en BE (si se necesitan → xrepo desde coord).
- Vistas de asistencia y de calendario.
- Crear profesores o cargar datos en prod.

## VALIDACIÓN FINAL

- [ ] `bun run lint`, `bun run test`, `bun run build` en verde.
- [ ] Manual en local (BBDD TEST) con el caso de referencia: cada bloque ocupa exactamente su rango; el recreo 11:00–11:40 se ve como hueco; 12:00–13:00 se ve ocupado donde hay clase; admin, estudiante y profesor muestran la misma geometría; probar a 375 px.
- [ ] Antes/después con capturas de la grilla del admin.

## CRITERIOS DE CIERRE

- [ ] Validación final en verde.
- [ ] README del módulo de horarios actualizado (A5).
- [ ] Brief a `awaiting-prod/` (validar en prod con 3ro Sec A después del deploy) o `closed/`.
- [ ] Commit único por fase: código + move del brief.

## COMMIT MESSAGE sugerido

```
fix(schedules): render admin weekly grid proportionally to block duration
```

Inglés, imperativo, ≤ 72 caracteres, **sin `Co-Authored-By`**. Un mensaje por fase si se parte.

## CIERRE

Pedir al usuario la captura de antes/después de 3ro Secundaria A en la grilla del admin y confirmar qué fases (B y C) quiere priorizar.
