---
exclusive: false
isolation: worktree
touches: [src/app/features/intranet/**/*.facade.ts]
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend, branch `main`). Abrir el chat nuevo en este repo.
> **Plan**: — (deriva de briefs 1012 y 1014) · **Chat**: 1 · **Creado**: 2026-12-05 · **Estado**: ✅ cerrado 2026-12-07 (worktree `chat/1015-fe-loader-migracion-lote-2`, pendiente `/wt-merge`).

---

# Migrar cargas a `createLoader` — lote 2

## OBJETIVO

Seguir migrando las cargas "loading → llamar → datos/error → apagar" a `createLoader`, después de resolver las dos decisiones que dejó abiertas el lote 1. Sin cambiar lo que ve el usuario salvo aprobación.

## MODO SUGERIDO

`/ask` → `/execute` → `/validate`. Razón: hay dos decisiones sin tomar que cambian el alcance y la forma del helper. Con ellas resueltas, la migración vuelve a ser mecánica.

## DECISIONES PENDIENTES (preguntar antes de editar)

1. **Toasts con texto propio en el helper.** En el lote 1, 15 de 20 facades terminaron con `notify: false` + `showError` propio en `onError`, porque `handle` muestra `('Error', <mensaje BE o "No se pudo {accion}">)` y esos facades tienen título y detalle propios.
   - **(a)** Dejar el helper como está: estandariza loading y cancelación, pero el error lo arma cada facade.
   - **(b)** Agregar al helper una opción de toast fijo (por ejemplo `toast: { summary, detail }`) para que esos casos también pasen por él. Toca `loader.ts` y `loader.spec.ts`, y se puede reaplicar a los 15 del lote 1.
2. **Facades con WAL.** El lote 1 excluyó enteros los facades que usan WAL. De los 35 facades que todavía tienen loading manual, 25 usan WAL para sus **mutaciones**, pero sus **cargas** son lecturas comunes.
   - **(a)** Migrar solo las cargas de esos facades, sin tocar `walHelper.execute`/`wal.execute` ni los refetch cross-tab.
   - **(b)** Mantener la exclusión. Entonces el lote 2 se reduce a unos 3 facades.

## PRE-WORK OBLIGATORIO

- Leer `src/app/core/helpers/loader.ts` y la sección "Cargas con loading" de `.claude/reference/state-management.md` (actualizada en 1014: loaders que comparten flag, toast propio, `loaderFor`).
- Leer el brief `.claude/chats/awaiting-prod/1014-fe-loader-migracion-lote-1.md` (tabla de migrados, desvíos y descartados).
- Trabajar en worktree/rama `chat/*`. El push a `main` despliega a producción.

## ALCANCE

Candidatos medidos el 2026-12-05 (facades con `subscribe({` y `setLoading(true)`, conteo heurístico por texto). La ruta es relativa a `src/app/features/intranet/`:

| Facade | Cargas aprox. | Notas |
|---|---:|---|
| `pages/admin/schedules/services/horarios-data.facade.ts` | 6 | sin WAL; `loadAll`/`loadBySalon`/`loadByProfesor`/`loadDetalle` + `refreshHorariosOnly(silent)` |
| `pages/admin/error-groups/services/error-groups-data.facade.ts` | 6 | sin WAL; lista + count + página + detalle + ocurrencias + eventos; `Subject` solo para búsqueda |
| `pages/admin/pagos/fichas/ficha-form.facade.ts` | 1 | sin WAL; usa `cargando` |
| `pages/admin/classrooms/services/salones-admin.facade.ts` | 11 | WAL; mutaciones y cargas comparten `setLoading` |
| `pages/estudiante/services/estudiante-cursos.facade.ts` | 7 | WAL; `Subscription` manual (`hubLoadSub`, `notasSub`, `asistenciaSub`): exige varios loaders |
| `pages/admin/sistema/runtime-health/services/runtime-health.facade.ts` | 6 | WAL solo en `deleteAlerts`; el resto son widgets simples |
| `pages/estudiante/classrooms/services/estudiante-salones.facade.ts` | 4 | WAL |
| `pages/profesor/final-classrooms/services/profesor-final-salones.facade.ts` | 8 | WAL + `switchMap` |
| Resto (17 facades con WAL, 1-2 cargas c/u) | — | `usuarios-crud`, `feedback-reports`, `profesor`, `attendance-course`, `curso-contenido-data`, `permisos-usuarios-data`, `calificaciones`, `notificaciones-admin`, `permisos-roles`, `attachments-modal`… |

Listar en este brief los elegidos antes de editar. Lote de hasta 20 facades, o menos si la decisión 2 es (b).

## TESTS MÍNIMOS

- Specs existentes de cada facade migrado en verde, sin tocar asserts de `setLoading(false)`.
- Si se elige (b) en la decisión 1: tests nuevos en `loader.spec.ts` para el toast fijo, inyectando el defecto (sin toast o con el texto equivocado) y comprobando que fallan.

## REGLAS OBLIGATORIAS

- **Un loader por carga independiente.** Si dos cargas comparten flag pero no deben cancelarse entre sí (ej. `loadData` + `loadPage`), van en loaders separados con el mismo `setLoading`.
- **Mismo comportamiento visible**: toast propio → `notify: false` + `showError` en `onError` (o la opción nueva si se elige 1b); `notify` default solo donde ya se usaba `handle`.
- **Mutaciones no**: si una mutación y una carga comparten `setLoading` (caso `salones-admin`), migrar solo la carga y anotar el flag compartido. El loader de la carga no debe apagar el loading de una mutación en curso: si eso pasa, no migrar esa carga.
- No tocar `wal.execute`/`walHelper.execute`, refetch cross-tab ni flujos `Subject` + `switchMap`.
- Descargas "primera gana" sin `DestroyRef` (tipo `constancia-pago`): no migrar.
- FE: standalone + OnPush, `inject()`, alias `@core/helpers`, `logger`, nunca `console.*`.

## IMPLEMENTATION DETAIL (ADR-0006)

- **Helper**: `src/app/core/helpers/loader.ts` → `createLoader({ tag, destroyRef, errHandler, setLoading })` → `{ run(source$, { action, onData, onError?, notify? }), cancel() }`. `run` cancela la carga en vuelo (`loader.ts:58`), enciende el loading y lo apaga en `complete` (`:63`) o en error. Exporta también el tipo `Loader`.
- **Patrón `loaderFor`** (facades con ≥4 cargas), ver `diagnostico-db.facade.ts`, `email-monitoreo.facade.ts`, `attendance-reports.facade.ts`, `email-outbox-data.facade.ts`:
  ```ts
  private loaderFor(setLoading: (loading: boolean) => void): Loader {
    return createLoader({ tag: 'XFacade', destroyRef: this.destroyRef, errHandler: this.errHandler, setLoading });
  }
  ```
- **Estado**: lote 1 mergeado en `main` local (`638ee0b9`, sin push): 20 facades, 38 loaders. Helper y pilotos en `cc1c0e13` (1012).
- **Bloques que quedaron sin migrar a propósito** dentro de facades ya migrados: `email-defer-event-data.loadCatalogoTipos`, `videoconferencias.refreshCursos`, `email-outbox-ui.loadDetalle` (sin loading); `campus-admin` `loadPisoCompleto$` (`switchMap`). Las mutaciones de `salon-estudiantes-tab` y `email-outbox-ui` (manual retry) siguen a mano.

## APRENDIZAJES TRANSFERIBLES (del chat 1014)

- **El filtro de WAL tiene que buscar `walHelper|WalFacadeHelper`, no solo `wal.execute`.** En el lote 1, `runtime-health` y `salones-admin` pasaron el primer filtro por eso.
- **Orden de efectos**: el helper apaga el loading en `complete`, después de `onData`. Si un callback dentro de `onData` lee el loading (o un guard `if (loading()) return` de otro método llamado ahí), el comportamiento cambia. En el lote 1 se verificó caso por caso (`selectPiso`, `navigateToSalon`, `onSuccess` de auditoría); ninguno lo leía.
- **"Gana la última" corrige carreras en recargas sin guard** (typeahead sin debounce, polling, cambio de filtro). Va anotado como cambio de comportamiento no visible en el brief de cada lote.
- **Facades con `@Injectable()` a nivel componente** (`mis-pagos`, `pago-adjuntos`): `inject(DestroyRef)` es el del componente. Antes `pago-adjuntos` no cancelaba al destruirse.
- **Edición**: para patrones idénticos repetidos (9 cargas en `diagnostico-db`, 6 en `email-monitoreo`) se usó un script Python con regex que falla si el número de reemplazos no coincide. Más seguro que editar a mano.
- **`vitest run` en una sola corrida se corta sin aviso** (exit 0, sin resumen): ver `debt/debt-educa-web-vitest-suite-truncada.md`. Correr por carpetas y contar los archivos del resumen contra `find src -name '*.spec.ts'` (548 al 2026-12-05).
- **Recursos**: lint, typecheck, tests y build de a uno, tests con `--maxWorkers=2`, `NODE_OPTIONS=--max-old-space-size=4096`. Hay una regla que bloquea leer `node_modules` desde las tools: para chequearlo, usar un comando que lo resuelva (`bunx --no-install tsc -v`).
- **`/wt-clean`**: desvincular el junction con `cmd /c rmdir` + `Test-Path` antes de `git worktree remove` (funcionó sin incidentes en 1014).

## DECISIONES TOMADAS (2026-12-07)

1. **Toast fijo: (b).** Commit aparte `1725c0a9 feat(helpers): add fixed toast option to createLoader`. `FacadeErrorHandler` gana `notify(err, { summary, detail }, cleanup?)` y `run()` gana `toast`. El detalle es el *fallback*: si el BE manda un `errorCode` catalogado gana su mensaje (`resolveErrorMessage`, igual que hacían los facades a mano). `notify: false` suprime también el `toast`. Tests: `loader.spec.ts` (2 nuevos) y `error-policy.spec.ts` (2 nuevos); se comprobó que el test de `toast` falla si se desactiva la rama. **No se reaplicó a los 15 facades del lote 1**: ese lote sigue en `awaiting-prod/` sin verificar y tocarlo ahora mezclaría dos cambios en la misma validación. Queda como seguimiento opcional.
2. **WAL: (a).** Solo cargas; `wal.execute`/`walHelper.execute` y refetch cross-tab intactos.

## LOTE 2 — RESULTADO

| Facade | Loaders | Notas |
|---|---:|---|
| `admin/schedules/.../horarios-data.facade.ts` | 6 | `allLoader` (loadAll admin/profesor, enciende `loading` + `optionsLoading`), por salón, por profesor, detalle, refresh y refresh silencioso (`setLoading` vacío). Guards `if (loading()) return` conservados. Toasts con `toast`. |
| `admin/error-groups/.../error-groups-data.facade.ts` | 6 | lista, página, detalle, ocurrencias, eventos lista/página. Errores solo log (`notify: false`). Count/export/trend/heatmap sin tocar; `Subject` de búsqueda sin tocar. |
| `admin/attendances/.../attendances-data.facade.ts` | 2 | `loadItems` (toast por defecto, como antes) y `loadPersonas`. `loadEstadisticas`/`loadCierres`/`refreshItemsOnly` no tienen loading. |
| `estudiante/classrooms/.../estudiante-salones.facade.ts` | 4 | datos, notas, asistencia, grupos. |
| `admin/permissions-roles/.../permisos-roles.facade.ts` | 1 | `loadAll` con `toast`. |
| `admin/permissions-users/.../permisos-usuarios-data.facade.ts` | 2 | catálogo + overview comparten `setLoading` (loaders separados). |
| `admin/sistema/runtime-health/.../runtime-health.facade.ts` | 5 | snapshot, historial, alertas, umbrales, slow requests. `deleteAlerts` (WAL), `saveThresholds`, `forceGc` intactos. |
| `profesor/cursos/.../curso-contenido-data.facade.ts` | 2 | hub + refresh; reemplaza `hubLoadSub` manual (`resetForHub` → `cancel()`). |
| `admin/health-permissions/.../admin-health-permissions.facade.ts` | 2 | salones, resumen. |
| `admin/feedback-reports/.../feedback-reports.facade.ts` | 2 | lista, detalle. |
| `profesor/cursos/.../attendance-course.facade.ts` | 2 | registro + resumen; reemplaza `registroSub`/`resumenSub` (`resetAsistencia` → `cancel()`). |

**11 facades, 34 loaders.** Se quitaron 2 `eslint-disable max-lines` que quedaron sin efecto (`horarios-data`, `error-groups-data`).

### Cambios de comportamiento no visibles
- "Gana la última" en cargas sin guard: `loadGroupDetalle`, `loadOcurrencias`, `loadPersonas`, `openDetalle` (feedback), `refreshHorariosOnly`.
- `loadDetalle(force)` de horarios: antes la GET vieja podía escribir después de la nueva; ahora se cancela.
- Orden: el loading se apaga en `complete`, después de `onData` (se revisó que ningún callback lee el flag).
- Toasts con `toast`: el texto resuelto pasa por `resolveErrorMessage` (catálogo de `errorCode`), igual que el código anterior.

### Descartados (con razón)
- `ficha-form`: `cargar` es `async`/`Promise` que otros métodos esperan; el único `subscribe` (`cargarGrados`) no tiene flag de loading.
- `rate-limit-events`, `correos-dia`, `attendance-panel`, `correlation`: `Subject` + `switchMap` (fuera de alcance).
- `usuarios-ui`: `profesorCursosLoading` lo comparten la carga y las mutaciones `asignar`/`desasignar`. `ctest-k6`: el loading es de un login (mutación).
- Sin migrar a propósito dentro de facades migrados: cargas sin loading (`loadProfesoresCandidatos`, `loadProfesoresCurso`, `loadEstudiantesDisponibles`, `loadCount`, `loadEstadisticas`, `loadCierres`, `silentRefresh`).
- **No evaluados en este lote (candidatos al lote 3)**: `salones-admin`, `estudiante-cursos`, `profesor-final-salones`, `calificaciones`, `mensajeria`, `profesor`, `usuarios-data`, `usuarios-crud`, `notificaciones-admin`, `eventos-calendario`, `grupos`, `health-permissions` (profesor).

## FUERA DE ALCANCE

- `BaseCrudFacade` (`core/services/facades/base-crud.facade.ts`): lo heredan muchos facades; brief propio.
- Flujos WAL, `Subject` + `switchMap`, política de retry, backend.
- Unificar el texto de los toasts entre pantallas (decisión de producto, no del helper).

## VALIDACIÓN FINAL

- [x] `bunx eslint` sobre los archivos tocados.
- [x] `tsc -p tsconfig.app.json --noEmit` y `bun run typecheck:spec`.
- [x] `bunx vitest run --maxWorkers=2` por carpetas, con el total de archivos verificado.
- [x] `bun run build`.

## CRITERIOS DE CIERRE

- [x] Decisiones 1 y 2 tomadas y escritas en este brief.
- [x] Facades del lote migrados con el mismo comportamiento visible (cambios aprobados anotados).
- [x] Descartados anotados con la razón.
- [x] Validación final pasa.
- [x] Brief movido `running/` → `closed/` o `awaiting-prod/` en el mismo commit.

## COMMIT MESSAGE sugerido

`refactor: migrate facade loads to createLoader (batch 2)`. En inglés, sin `Co-Authored-By`. Si se elige 1b, primero un commit aparte: `feat(helpers): add fixed toast option to createLoader`.

## NOTAS DE VALIDACIÓN

- Suite: 548/548 archivos (84 core, 54 shared, 2 data, 51 profesor, 27 estudiante, 47 cross-role, 221 admin, 62 sueltos). **`--maxWorkers=1` rompe el setup de Angular** (`Cannot set base providers because it has already been called`): usar siempre 2.
- `bun run lint`: 0 errores, 12 warnings en archivos no tocados. Build OK; warning de presupuesto del bundle inicial (+3,07 kB sobre 1,00 MB) sin comparar contra `main`.

## CIERRE

Preguntar al usuario: ¿quedan facades con un patrón de carga que el helper no cubra? ¿Seguir con `BaseCrudFacade` como lote propio?
