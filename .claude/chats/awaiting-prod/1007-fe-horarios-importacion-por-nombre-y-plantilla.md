---
exclusive: false
isolation: worktree
depends_on: [1006]
touches:
  - src/app/features/intranet/pages/admin/schedules/helpers/horario-import.config.ts
  - src/app/features/intranet/pages/admin/schedules/components/horarios-import-dialog/
  - src/app/core/services/excel/excel.service.ts
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend, branch `main`). Abrir el chat en un worktree bajo `EducaWeb/WT/educa-web/`.
> **Plan**: — (hallazgo C7 del brief 1006, separado por decisión del usuario el 2026-12-04) · **Chat**: 1 · **Creado**: 2026-12-04 · **Estado**: ✅ cerrado en rama 2026-12-04.
> **Validación prod**: ⏳ pendiente desde 2026-12-04

---

# Horarios (admin): importación desde Excel por nombre y plantilla descargable

## OBJETIVO

Que el personal pueda cargar un horario semanal desde Excel sin conocer IDs internos. Hoy la importación exige `SalonId` y `CursoId` **numéricos** (`horarios-import-dialog.component.ts`, mensaje «Verifica que las columnas sean: Dia, HoraInicio, HoraFin, SalonId, CursoId»), y nadie en el colegio los conoce.

## MODO SUGERIDO

`/design` corto (cerrar las preguntas abiertas con el usuario) → `/execute` → `/validate` (con un .xlsx real en local con BBDD TEST) → `/end`.

## PRE-WORK OBLIGATORIO

- `/wt-new` (worktree + junction de `node_modules`). Nada en `main`.
- Confirmar que 1006 está en `main` (`git log --oneline main | grep "schedules"`: commits `8eb27e1d` … `7f636e68`).
- Leer `educa-coord/invariants/horarios.md` (INV-U05 sin doble reserva, cruce de salón) y el brief 1006 (`closed/`), sección «Fase C».
- **BE solo lectura**: `HorarioAsignacionService.ImportarHorariosAsync` (`Services/Academico/Horarios/HorarioAsignacionService.cs:231`). Valida rango, cruce dentro del lote y cruce de salón. **No** valida `CursoGrado` ni asigna estudiantes.

## HECHOS (verificados el 2026-12-04)

- **Parseo**: `parseExcel` (diálogo de importación) toma la primera hoja y detecta las columnas por header con `findColumnKey` y los matchers de `horario-import.config.ts:65-71`. `SALON` y `CURSO` ya se aceptan como header, pero el valor pasa por `parseId`: un texto da `null` y la fila queda inválida.
- **Payload**: `ImportarHorarioItem { diaSemana, horaInicio, horaFin, salonId, cursoId }` → `POST /api/horario/importar`. El contrato del BE no cambia: la resolución de nombres a IDs se hace en el FE.
- **Opciones ya cargadas en la página**: `salonesOptions` (label = `nombreSalon`, ej. «2DO SECUNDARIA A - Sede Principal - 2026», más `grado`, `seccion`, `sede`, `gradoId`) y `cursosOptions` (`label` = nombre, `gradoIds`, `niveles`). Hoy no llegan al diálogo como inputs.
- **Búsqueda sin tildes**: 1006 agregó `foldForSearch` y `filterCursosByNombre` en `horario-mapping.utils.ts`. Reusar `foldForSearch` para matchear nombres (hoy es privado: exportarlo).
- **Precedente de plantilla**: Pagos (`admin/pagos/importacion/importacion-plantilla.ts` + `importacion.facade.ts:57 descargarPlantilla`) usa `ExcelService.exportToXlsx` con columnas y filas de ejemplo. Sin listas desplegables.
- **`ExcelService`** (`core/services/excel/excel.service.ts`) carga ExcelJS de forma diferida. No expone validación de datos (listas) ni varias hojas: para listas desplegables hay que extenderlo (core).

## ALCANCE

1. **Aceptar nombres (o ID)** en las columnas Salón y Curso: un número se usa como ID (compatibilidad), un texto se resuelve contra las opciones cargadas. No encontrado o ambiguo → fila inválida con un motivo claro («Salón "2DO SEC A" no existe», «"Matemática" coincide con: Matemática I, Matemática II»).
2. **Plantilla descargable** desde el diálogo («Descargar plantilla»), con las columnas Día, HoraInicio, HoraFin, Salón y Curso, más una fila de ejemplo. Su forma depende de la pregunta 2.
3. **Vista previa** con el nombre resuelto (no el ID) en las columnas Salón y Curso, para que el admin vea qué se va a crear.
4. Actualizar el texto de ayuda del diálogo y el mensaje de «No se encontraron horarios».

## PREGUNTAS ABIERTAS (para `/design`)

1. **Cómo se escribe el salón**: ¿nombre completo («2DO SECUNDARIA A - Sede Principal - 2026») o corto («2DO SECUNDARIA A»)? El corto es ambiguo si hay más de una sede o año activos. Recomendado: aceptar los dos y marcar ambigüedad si el corto matchea más de uno.
2. **Plantilla**: (a) listas desplegables con validación de datos de ExcelJS (extiende `ExcelService`, que es core) o (b) una hoja «Referencia» con los salones y cursos válidos para copiar y pegar (sin tocar core). Al cerrar 1006 se recomendaba (a).
3. **Curso fuera del grado del salón** (`CursoGrado`, B4 de 1006): ¿la fila queda inválida, va con advertencia o pasa? El BE no lo valida.
4. **Estudiantes**: ¿la importación también ofrece «Asignar a todos los estudiantes del salón» (C4 de 1006)? Serían N POST `asignar-todos-estudiantes` después de importar. Si se quiere en un solo llamado → endpoint nuevo → xrepo.
5. **¿Plantilla por salón?** Si el admin tiene un salón elegido, ¿la plantilla sale con esa columna ya rellenada?

## TESTS MÍNIMOS

- Resolución: ID numérico, nombre exacto, nombre sin tildes ni mayúsculas, nombre corto único, nombre ambiguo (fila inválida con candidatos) y nombre inexistente.
- `parseExcel` con un .xlsx de nombres produce el payload con IDs correctos.
- Plantilla: columnas, fila de ejemplo y (si es la opción a) las validaciones de lista presentes en la hoja.
- Lo existente sigue en verde: `horario-import.config.spec.ts`, conflictos dentro del lote y rango/duración.

## REGLAS OBLIGATORIAS

- FE: standalone + OnPush, `inject()`, signals, alias, `@edu-ui`. Código en inglés, UI en español. Gestor **bun**.
- No tocar el BE. Si la pregunta 4 requiere un endpoint → re-scopear a xrepo desde coord.
- Si se extiende `ExcelService` (core), que el cambio sea aditivo: Pagos y Usuarios lo usan.

## FUERA DE ALCANCE

- Importar profesores o estudiantes por fila.
- Validar en el BE (`CursoGrado`, nombres): sería otro xrepo.

## CRITERIOS DE CIERRE

- [ ] Un .xlsx con nombres (sin IDs) importa correctamente en local con BBDD TEST.
- [ ] Plantilla descargada, rellenada y reimportada sin editar headers.
- [ ] Lint + tests de `schedules/` en verde; build OK.

## COMMIT MESSAGE sugerido

`feat(schedules): import schedules by classroom and course name with a downloadable template` (inglés, sin `Co-Authored-By`).

---

## HALLAZGOS DE EJECUCIÓN (2026-12-04, leyendo código; sin probar en runtime)

- **Importación rota (previa a este chat)**: `SchedulesApiService.importarHorarios` envía `{ items }`; `ImportarHorariosRequestDto` espera `Horarios`. El BE recibiría una lista vacía → 0 creados, 0 rechazados. El spec del api service fija `{ items }`.
- El payload no envía `fila` (el BE la usa en los errores) y el BE devuelve errores `{ fila, detalle, razon }`, pero el FE espera `{ fila, dia, horaInicio, horaFin, razon }`.
- **Horas de Excel**: una celda `08:00` tipada como hora llega como fracción de día (0.333…) y `parseHora` no la convierte. Afecta a la plantilla rellenada.
- `salonesOptions` ya viene filtrado a activos + año actual + periodo (regular/verano). El label es `{grado} {seccion} - {sede}`, sin año: el nombre corto solo es ambiguo entre sedes.
- `ExcelService.exportToXlsx` genera una sola hoja: la opción (b) «hoja Referencia» también requiere extenderlo (o un builder propio).
- Archivos extra a tocar: `services/horarios-api.service.ts` (+ spec), `helpers/horario-mapping.utils.ts`, `horarios.component.html`.

## DECISIONES DE DISEÑO (usuario, 2026-12-04)

1. Salón: se acepta nombre completo y corto (`{grado} {seccion}`); corto repetido entre sedes → fila inválida con candidatos. ID numérico sigue valiendo.
2. Plantilla: hoja «Horarios» (con desplegables en Día, Salón y Curso) + hoja «Referencia». Extensión aditiva en `ExcelService`.
3. Curso fuera del grado del salón → fila inválida.
4. Estudiantes: **fuera de este chat**; se deriva un brief **xrepo** (endpoint para asignar en un solo llamado / devolver IDs creados). Crearlo al cierre.
5. Plantilla genérica, sin prellenar salón.
6. Se corrigen de paso: body `{ horarios }` con `fila`, shape de errores `{ fila, detalle, razon }` y horas de Excel como fracción de día.

## EJECUCIÓN Y VALIDACIÓN (2026-12-04) — listo para /end

Worktree `chat/1007-…`, sin commit. Decisiones añadidas durante la prueba:
- Las opciones de salón mezclan años (`filtrarPorPeriodoAcademico` filtra por sección, no por año). Nombre con año («… - Sede Principal - 2026»); sin año = año actual, estricto (decisión del usuario).
- Solo lunes a viernes (plantilla e importación): la grilla y el formulario no manejan sábado/domingo.

Evidencia:
- Tests: schedules 187/187, users 102/102, specs de `importacion` (usan ExcelService) 43/43. Lint 0 errores (2 warnings previos). Build OK.
- Local + BBDD TEST: plantilla generada y reimportada sin cambios (OK); .xlsx propio con celdas de hora → 2 creados, fila errónea excluida; reimportar → 2 rechazados con detalle por nombre.
- Datos de prueba: horarios 1050 y 1051 (sábado) quedaron **archivados** en TEST.
- **No verificado**: apertura de la plantilla en Excel real (desplegables comprobados solo leyendo con ExcelJS).

Pendiente para /end:
- Brief **xrepo**: asignar estudiantes a los horarios importados en una sola llamada (la importación deja 0 asignados).
- Debt: selector de salón del formulario mezcla años.
- Debt: `vitest run …/admin/pagos` termina con exit 0 sin resumen tras 52 de 83 specs, igual en `main` (previo; puede dar verde falso).
- Debt: el BE acepta sábado/domingo en importar; esos horarios no se ven en la grilla.

## CIERRE (2026-12-04)

- Lint completo: 0 errores. Build OK. Suite completa **no verificada** (se corta, ver debt); specs de `schedules`, `users` e `importacion` ejecutados aparte en verde.
- Criterios: importación por nombres en TEST ✅ · plantilla generada y reimportada sin editar ✅ (el archivo con datos se generó aparte, con los mismos headers) · lint/tests de `schedules/` y build ✅.
- Deudas registradas en `debt/` (3). Xrepo: `educa-coord/chats/open/1010-…`. `invariants/horarios.md` actualizado en coord, **sin commitear**.
- Doc-watch: `context/domain.md`, `reference/a11y.md`, `design-system.md`, `dialogs-sync.md`, `testing.md` descartados (sin cambios de lo que describen).

## VERIFICAR POST-DEPLOY

1. Descargar la plantilla en prod y abrirla en Excel: los desplegables de Día, Salón y Curso funcionan.
2. En local contra BBDD de prueba o en la primera carga real del colegio: rellenar y reimportar. En la URL de prod no crear datos de prueba.
