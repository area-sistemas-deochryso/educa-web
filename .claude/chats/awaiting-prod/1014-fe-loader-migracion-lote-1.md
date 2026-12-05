---
exclusive: false
isolation: worktree
touches: [src/app/features/intranet/pages/**/services/*.facade.ts]
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend, branch `main`). Abrir el chat nuevo en este repo.
> **Plan**: — (deriva de brief 1012) · **Chat**: 1 · **Creado**: 2026-12-05 · **Estado**: ⏳ pendiente arrancar.

---

# Migrar cargas a `createLoader` — lote 1 (20 facades)

## OBJETIVO

Migrar las cargas "loading → llamar → datos/error → apagar" de 20 facades al helper `createLoader` creado en 1012, sin cambiar lo que ve el usuario salvo que se apruebe.

## MODO SUGERIDO

`/execute` → `/validate`. Razón: el patrón ya está validado en 3 pilotos; es una migración mecánica por lotes.

## PRE-WORK OBLIGATORIO

- **Dependencia**: el brief 1012 tiene que estar cerrado y su rama `chat/1012-loader` mergeada a `main`. Si no, el helper no existe en `main`.
- Leer `src/app/core/helpers/loader.ts` y los 3 pilotos (ver IMPLEMENTATION DETAIL).
- Trabajar en worktree/rama `chat/*`. Push a `main` despliega a producción.

## ALCANCE

20 facades bajo `src/app/features/intranet/pages/**/services/`. Elegirlos al arrancar con este orden:
1. Facades sin cargas solapadas, con 1 a 3 bloques `subscribe({` de carga.
2. Excluir los que usan WAL (`wal.execute`), `BaseCrudFacade` (se migra aparte) y los flujos con `switchMap` encadenado a un `Subject` (no son cargas sueltas).

Listar los 20 elegidos en este brief antes de editar.

## TESTS MÍNIMOS

- Specs existentes de cada facade migrado en verde.
- Si un facade tiene spec que asertaba `setLoading(false)` en el callback, debe seguir pasando sin tocar la aserción.
- No hace falta repetir tests de cancelación ni destrucción: ya los cubre `loader.spec.ts`.

## REGLAS OBLIGATORIAS

- **Un loader por carga independiente**, no uno por facade. Si dos métodos comparten un mismo loader, uno cancela al otro.
- **Mismo comportamiento visible**: donde hoy no hay toast → `notify: false`. Donde hoy hay `errorHandler.showError` o `.handle()` → default (`notify` true).
- `withRetry` y `catchError` de degradación se quedan en el pipe del `source$`; el helper no los agrega.
- Cargas por clave (ej. archivos por semana, en caché): no forzar el helper si "gana la última" rompería cargas en paralelo legítimas. Dejarlas y anotarlas.
- `logger`, nunca `console.*`. Imports desde `@core/helpers`.

## IMPLEMENTATION DETAIL (ADR-0006)

- **Helper**: `src/app/core/helpers/loader.ts`, exportado en `core/helpers/index.ts`.
  - `createLoader({ tag, destroyRef, errHandler, setLoading })` → `{ run(source$, { action, onData, onError?, notify? }), cancel() }`.
  - `run` cancela la carga en vuelo (sin apagar el loading), enciende loading, apaga en `complete` o en error.
  - Error: corre `onError`, después `errHandler.handle(err, action, apagar)` o, con `notify:false`, `logger.error` + apagar.
  - `destroyRef.onDestroy` cancela la carga: la respuesta tardía no se escribe.
- **Tests**: `loader.spec.ts` (6). Se verificó inyectando defectos (sin cancelar la anterior / sin `onDestroy`) que fallan.
- **Pilotos migrados (referencia de forma)**:
  - `admin/admin-rendimiento/services/admin-rendimiento.facade.ts` — simple, `notify:false`.
  - `estudiante/rendimiento/services/estudiante-rendimiento.facade.ts` — `forkJoin` con fuente degradable, `notify:false`.
  - `admin/email-outbox-dashboard-dia/services/email-outbox-dashboard-dia.facade.ts` — toast + `setError(código)`; cambio aprobado: cambiar fecha cancela la carga en vuelo.
- **Patrón de construcción** en el facade:
  ```ts
  private readonly loader = createLoader({
    tag: 'XFacade',
    destroyRef: inject(DestroyRef),
    errHandler: facadeErrorHandler({ tag: 'XFacade', errorHandler: inject(ErrorHandlerService) }),
    setLoading: (loading) => this.store.setLoading(loading),
  });
  ```

## APRENDIZAJES TRANSFERIBLES (del chat 1012)

- Conteo heurístico: ~158 bloques `.subscribe({` con loading + `error`. No revisados uno a uno.
- Estilos de error que conviven: `logger.error` + `setError` sin toast; `errorHandler.showError`; `facadeErrorHandler().handle`. El helper absorbe los tres vía `onError` + `notify`.
- `estudiante-cursos.facade.ts` (538 ln) maneja varias cargas con `Subscription` manual (`hubLoadSub`, `notasSub`, `asistenciaSub`): es el caso que exige varios loaders. Buen candidato para un lote posterior, no para el primero.
- `vitest` escanea un `dist/` viejo y tira "could not be resolved: main-*.js": ruido, no afecta los tests.
- Recursos del equipo: correr lint/typecheck/tests/build uno a la vez, `--maxWorkers=2`, build con `--max-old-space-size=4096`.

## FUERA DE ALCANCE

- `BaseCrudFacade` (`loadAll` / `refreshItemsOnly`): lo heredan muchos facades; migrarlo es un brief propio.
- Flujos WAL, backend, política de retry.
- Lotes 2+ (un brief por lote).

## VALIDACIÓN FINAL

- [ ] `bunx eslint` sobre los archivos tocados.
- [ ] `bun run typecheck:spec` y `tsc -p tsconfig.app.json --noEmit`.
- [ ] `bunx vitest run --maxWorkers=2` sobre las carpetas tocadas.
- [ ] `bun run build`.

## CRITERIOS DE CIERRE

- [x] 20 facades migrados con el mismo comportamiento visible (cambios aprobados anotados aquí).
- [x] Facades descartados del lote anotados con la razón.
- [x] **Condición de corte** evaluada: si aparece un facade que el helper no cubre sin cambiar lo visible, parar el lote y revisar el helper antes del lote 2.
- [x] Validación final pasa.
- [x] Brief movido `running/` → `awaiting-prod/` en el mismo commit.

## EJECUCIÓN (2026-12-05, worktree `WT/educa-web/1014-fe-loader-migracion-lote-1`, rama `chat/1014-fe-loader-migracion-lote-1`)

### Migrados (20 facades · 38 loaders)

Ruta relativa a `src/app/features/intranet/pages/`. `notify` = default (toast vía `handle`) · `false+onError` = toast propio conservado en `onError`.

| # | Facade | Loaders | Error |
|---|---|---|---|
| 1 | `estudiante/schedules/services/estudiante-horarios.facade.ts` | 1 | `notify:false` + `setError` |
| 2 | `estudiante/mis-pagos/services/mis-pagos.facade.ts` (component-scoped) | 1 | `notify:false` + `errorVista` |
| 3 | `estudiante/notas/services/estudiante-notas.facade.ts` | 1 | `notify:false` + `setError` |
| 4 | `admin/auditoria-correos/services/auditoria-correos.facade.ts` | 1 | `false+onError` (`showError` propio) |
| 5 | `admin/email-outbox/services/email-domain-pause-data.facade.ts` | 1 | `notify:false` |
| 6 | `admin/email-outbox/services/email-defer-event-data.facade.ts` | 2 (lista, trend) | `notify:false` |
| 7 | `admin/email-outbox/services/email-quarantine-data.facade.ts` | 2 (lista, trend) | `notify:false` |
| 8 | `admin/email-outbox/services/blacklist-data.facade.ts` | 2 (lista, trend) | `notify:false` |
| 9 | `admin/email-outbox/services/email-outbox-ui.facade.ts` | 3 (preview, intentos, export) | `notify:false`; export `false+onError` |
| 10 | `admin/email-outbox/services/email-outbox-data.facade.ts` | 4 (data, page, throttle, deferFail) | `notify` (ya usaba `handle`) |
| 11 | `admin/email-outbox-dashboard-dia/services/email-monitoreo.facade.ts` | 6 (un loader por tile) | `notify` |
| 12 | `admin/email-outbox-diagnostico/tab-correo-individual/services/correo-individual.facade.ts` | 1 (`buscar`) | `false+onError` (`handleError` por errorCode) |
| 13 | `admin/campus/services/campus-admin.facade.ts` | 2 (pisos, destPiso) | `notify` |
| 14 | `admin/pagos/services/pago-adjuntos.facade.ts` (component-scoped) | 1 (`cargar`) | `notify:false` + mensaje por código |
| 15 | `admin/sistema/diagnostico-db/services/diagnostico-db.facade.ts` | 9 (un loader por widget) | `notify:false` + `setXError` |
| 16 | `admin/classrooms/components/salon-estudiantes-tab/salon-estudiantes-tab.facade.ts` | 2 (estudiantes, búsqueda) | `notify:false`; búsqueda `false+onError` |
| 17 | `profesor/cursos/services/curso-contenido-ui.facade.ts` | 2 (archivos, entregas) | `false+onError` |
| 18 | `cross-role/videoconferencias/services/videoconferencias.facade.ts` | 1 (`loadCursos`) | `false+onError` (toast + `setError` mismo texto) |
| 19 | `cross-role/campus-navigation/services/campus-navigation.facade.ts` | 1 (forkJoin) | `notify` |
| 20 | `cross-role/attendance-reports/services/attendance-reports.facade.ts` | 5 (salones, bimestres, reporte, pdf, excel) | `notify:false` |

Facades con ≥4 loaders usan un `private loaderFor(setLoading)` local para no repetir la config.

### Desvíos del brief (decididos al ejecutar)

- **Criterio "1 a 3 cargas" no alcanza 20**: con ese filtro (y sin WAL/`BaseCrudFacade`/`switchMap`+`Subject`) salen ~15. Se completó con los más uniformes de ≥4 cargas (`diagnostico-db`, `email-monitoreo`, `attendance-reports`, `email-outbox-data`) y con `salon-estudiantes-tab.facade.ts`, que vive en `components/`, no en `services/`.
- **Regla "`showError` → `notify` default" no conserva lo visible**: `handle` muestra `('Error', <mensaje BE o "No se pudo {accion}">)`; los `showError` existentes usan título/detalle propios (`'Error al exportar'`, `'Intenta refrescar…'`, `UI_ATTACHMENT_MESSAGES`). En esos casos: `notify:false` + el `showError` original en `onError`. `notify` default solo donde ya había `facadeErrorHandler().handle`.

### Cambios de comportamiento (no visibles salvo en carrera)

- **Recarga solapada sin guard → gana la última** (mismo criterio aprobado en 1012 para dashboard-dia): `estudiante-horarios`, `estudiante-notas`, `mis-pagos`, `campus-navigation`, `campus-admin.loadDestPisoNodos`, `email-outbox-ui` (preview/intentos al abrir otro correo), `email-monitoreo` (cambio de ventana), `email-outbox-data` throttle/deferFail (polling), `diagnostico-db` (polling 30s), `salon-estudiantes-tab.buscarSinSalon` (typeahead sin debounce). Antes la respuesta vieja podía pisar a la nueva y apagar el loading antes de tiempo.
- `pago-adjuntos.cargar`: el guard manual `pagoId !== pagoId` se reemplaza por la cancelación del loader (mismo efecto).
- `pago-adjuntos` y `mis-pagos`: ahora cancelan la carga al destruirse el componente (antes `pago-adjuntos` no tenía `takeUntilDestroyed`). Sin efecto visible: el componente ya no existe.
- Logs: los loaders con `notify:false` emiten `logger.error('<tag>: Error al <acción>')` donde antes había `logger.warn`/`tagged` o nada (`loadTrend`, preview). Solo consola.
- Orden: el loading se apaga en `complete`, después de `onData` (antes, en algunos, antes de callbacks como `onSuccess`/`selectPiso`/`navigateToSalon`). Se verificó que ninguno de esos callbacks lee el loading.

### Descartados (con razón)

| Facade | Razón |
|---|---|
| `admin/pagos/services/constancia-pago.facade.ts` | Descarga "primera gana" sin `DestroyRef`; migrarla cancelaría la descarga al salir de la pantalla. |
| `cross-role/ctest-k6/services/ctest-k6.facade.ts` | `testLogin` es una acción (POST), no una carga; doble click cancelaría la primera credencial. |
| `admin/users/services/usuarios-ui.facade.ts` | `openDetail`/`editUsuario` no tienen loading: no es el patrón. |
| `admin/sistema/runtime-health/services/runtime-health.facade.ts` | Usa WAL (`walHelper.execute`). |
| `admin/rate-limit-events`, `email-outbox-diagnostico/tab-correos-dia`, `admin/users/usuarios-data`, `admin/attendances/attendances-data` | Cargas vía `Subject` + `switchMap`. |
| `admin/error-groups/error-groups-data`, `admin/schedules/horarios-data`, `admin/classrooms/salones-admin` | ≥8 cargas acopladas a mutaciones/count; candidatos para un lote propio. |
| Bloques sueltos no migrados dentro de facades migrados | `email-defer-event-data.loadCatalogoTipos` y `videoconferencias.refreshCursos`, `email-outbox-ui.loadDetalle` (sin loading); `campus-admin` `loadPisoCompleto$` (`switchMap`). |

### Condición de corte

No se encontró un facade que el helper no cubra **sin cambiar lo visible**: todos los toasts propios entran por `onError` + `notify:false`. Hallazgo para el helper (no bloqueante): `notify:true` solo sirve donde ya se usaba `handle`; casi la mitad de los toasts existentes tienen texto propio. Si se quiere unificar el texto de los toasts, es una decisión de producto aparte, no del helper.

### Validación

lint ✅ (20 archivos) · `tsc -p tsconfig.app.json` ✅ · `typecheck:spec` ✅ · vitest `--maxWorkers=2` sobre carpetas tocadas + `loader.spec.ts`: 49 archivos / 496 tests ✅ (sin tocar specs) · `bun run build` ✅ (warnings NG8113/NG8011 preexistentes en componentes no tocados).

**Cierre (`/end`)**: `bun run lint` completo 0 errores / 12 warnings preexistentes · suite completa por bloques **548/548 archivos ✅** (la corrida única se corta sin aviso: ver `debt/debt-educa-web-vitest-suite-truncada.md`, ocurrencia agregada) · `reference/state-management.md` actualizado (doc-watch: loaders que comparten flag, toast propio, `loaderFor`).

> **Validación prod**: ⏳ pendiente desde 2026-12-05 — smoke de auditoría de correos, monitoreo de correos, diagnóstico DB y vouchers de pago: mismos toasts y loadings que antes.

## COMMIT MESSAGE sugerido

`refactor: migrate 20 facades to createLoader (batch 1)`

## CIERRE

Preguntar al usuario: ¿el lote mostró algún caso que el helper no cubre? ¿Se sigue con el lote 2 o se ajusta el helper primero?
