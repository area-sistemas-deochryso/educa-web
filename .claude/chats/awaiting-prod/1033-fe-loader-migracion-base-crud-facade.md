---
exclusive: false
isolation: worktree
touches: [src/app/core/services/facades/base-crud.facade.ts, src/app/core/services/facades/base-crud.facade.spec.ts]
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend, branch `main`). Abrir el chat nuevo en este repo.
> **Plan**: — (deriva del brief 1017) · **Chat**: 1 · **Fase**: — · **Creado**: 2026-12-11 · **Estado**: ✅ cerrado localmente 2026-12-11.
> **Validación prod**: ⏳ pendiente desde 2026-12-11

---

# Migrar las cargas de `BaseCrudFacade` a `createLoader`

## OBJETIVO

Pasar a `createLoader` las dos cargas con loading de `core/services/facades/base-crud.facade.ts` (`loadAll` y `refreshItemsOnly`), sin cambiar lo que ve el usuario salvo aprobación. El brief 1017 lo dejó fuera por ser una clase base; acá es un lote propio.

## MODO SUGERIDO

`/execute` → `/validate`. Razón: la decisión de qué migrar ya está tomada (abajo); solo hay una cuestión de diseño chica (cuándo crear los loaders, ver IMPLEMENTATION DETAIL). Si aparece algo que el helper no cubre: descartarlo y anotarlo, no inventar.

## ESTADO DE PARTIDA

- `main` local en `8ab62487` (merge del 1017), **sin push** (21 commits por delante de `origin/main`). Lotes 1 (1014) y 3 (1017) siguen en `awaiting-prod/` sin verificar; el lote 2 (1015) ya está mergeado.
- Confirmar con `git log --oneline -5` que `main` sigue ahí. Si ya hubo push, nada cambia.

## PRE-WORK OBLIGATORIO

- Leer `src/app/core/helpers/loader.ts` y `error-policy.ts` (`FacadeErrorHandler.notify`).
- Leer la sección "Cargas con loading" de `.claude/reference/state-management.md` y `.claude/reference/crud-patterns.md` (describe esta clase; doc-watch la vincula a `core/services/facades/**`).
- Leer `.claude/chats/awaiting-prod/1017-fe-loader-migracion-lote-3.md`: reglas, descartes y notas de validación.
- Trabajar en worktree/rama `chat/*` (`/wt-new`, `WT/educa-web/<NNN>-<slug>`). El push a `main` despliega a producción.

## ALCANCE

Un solo archivo de código, más su spec:

- `src/app/core/services/facades/base-crud.facade.ts` (407 líneas).
- `src/app/core/services/facades/base-crud.facade.spec.ts` (665 líneas).

**Consumidores** (corrección al brief 1017, que decía "lo heredan muchos facades"): solo **2** extienden la clase, `admin/cursos/services/cursos.facade.ts` y `admin/vistas/services/vistas.facade.ts`. Ninguno llama `subscribe` ni `setLoading` por su cuenta; usan los hooks `getLoadAllSources`, `applyLoadAllResult` y llaman `refreshItemsOnly()` (cursos:166, vistas:132 y 138).

## IMPLEMENTATION DETAIL (ADR-0006)

Hallado leyendo el código el 2026-12-11; verificar contra el código actual.

**Cargas que se migran**

| Método | Flag | Error de hoy | Con el helper |
|---|---|---|---|
| `loadAll()` | `store.setLoading` | `showError(CORE_UI_MESSAGES.error, resolveErrorMessage(err, config.loadErrorMessage))` + `store.setError(message)` | `toast: { summary: CORE_UI_MESSAGES.error, detail: this.config.loadErrorMessage }` y `onError: setError(resolveErrorMessage(...))` |
| `refreshItemsOnly(silent = false)` | `store.setLoading`, **solo si no es silent** | `showError(CORE_UI_MESSAGES.error, resolveErrorMessage(err, CORE_UI_MESSAGES.refreshDataError))`, con o sin silent | `toast: { summary: CORE_UI_MESSAGES.error, detail: CORE_UI_MESSAGES.refreshDataError }` |

- `loadAll` junta `getLoadAllSources()` en un `forkJoin` con `withRetry`; el retry va en el pipe del `source$`. `applyLoadAllResult` es overridable: `cursos.facade.ts:66` hace `super.applyLoadAllResult(result)` y agrega lo suyo. Verificar que ese override **no lea el flag de loading** (el helper lo apaga en `complete`, después de `onData`).
- **Dos loaders para items**: uno con `setLoading` real y otro con `setLoading` vacío para el modo silent. Con un único loader, un refetch silencioso (cross-tab o post-CRUD) cancelaría una carga visible y su `complete` no apagaría el loading: quedaría encendido. Mismo patrón que `refreshHorariosOnly(silent)` en `horarios-data.facade.ts`.
- **`errHandler` se asigna tarde**: es `protected readonly errHandler!` y se asigna en `initErrorHandler()` (que el facade concreto llama en su constructor, junto con `crudOps`). `createLoader` pide el `errHandler` al construirse, así que los loaders **no pueden ser campos inicializados**: crearlos dentro de `initErrorHandler()`, como `crudOps`.
- **`refreshEstadisticas()` no se toca**: no tiene flag de loading.
- **El flag no se comparte con mutaciones**: `WalCrudOps` (`wal-crud-ops.ts`) usa `setSaving`, nunca `setLoading`. Por eso estas cargas sí se pueden migrar (a diferencia de los 4 facades descartados en el 1017).
- **Quedan intactos**: `initCrossTabRefetch()` y su suscripción (`refetchItems` sigue llamando `silentRefreshAfterCrud()` → `refreshItemsOnly(true)`), los `wal*`, `refresh()` (solo encadena `loadAll`) y los hooks de etiquetas.

**Cambio de comportamiento no visible a anotar**: `setSearchTerm`, `setFilterEstado`, `clearFilters` y `loadPage` disparan `refreshItemsOnly()` sin cancelar la anterior. Con el helper gana la última emitida (hoy gana la última que responde). Verificar si la pantalla pone debounce al buscador; si no, es una mejora visible solo en carreras.

## TESTS MÍNIMOS

- Los specs existentes de `base-crud.facade.spec.ts` siguen en verde sin tocar asserts de `setLoading`: `loadAll` (~línea 223: loading true al empezar, éxito, error) y `refreshItemsOnly` silent (~línea 514: no enciende loading).
- Un test nuevo: dos `refreshItemsOnly()` seguidos con la primera respuesta tardía → solo se aplica la segunda y el loading termina apagado. Comprobar que falla si se quita la cancelación.
- Un test nuevo: un refetch silencioso mientras hay una carga visible en vuelo no deja el loading encendido.
- Specs de `cursos` y `vistas` (si existen) en verde.

## REGLAS OBLIGATORIAS

- **Un loader por carga independiente**; dos cargas que comparten flag van en loaders separados con el mismo `setLoading`.
- **Mismo comportamiento visible**: toast con texto propio → `toast: { summary, detail }`; errores de `loadAll` guardan el mensaje con `setError` en `onError`.
- **Conservar** la firma pública y `protected` de `loadAll`, `refreshItemsOnly(silent)`, `getLoadAllSources` y `applyLoadAllResult`: los consumen 2 subclases.
- No tocar WAL, refetch cross-tab ni `Subject` + `switchMap`.
- FE: standalone + OnPush, `inject()`, alias `@core/helpers`, `logger`, nunca `console.*`.

## APRENDIZAJES TRANSFERIBLES (del chat 1017)

- **Filtro de WAL**: buscar `walHelper|WalFacadeHelper|wal.execute`, no solo uno.
- **Orden de efectos**: el helper apaga el loading en `complete`, después de `onData`. Verificar que ningún callback dentro de `onData` (acá, `applyLoadAllResult` y sus overrides) lea el flag.
- **"Gana la última"** corrige carreras en recargas sin guard; anotarlo como cambio no visible.
- **Una carga cuyo flag comparte una mutación no se migra** (el loader apagaría el loading de la mutación). Acá no pasa, pero queda un derivado: `debt/debt-educa-web-loading-compartido-con-mutaciones.md`.
- **Límite de líneas**: si el archivo queda bajo 300 líneas efectivas y tenía un `eslint-disable max-lines`, quitarlo. Al revés, un import multilínea puede empujar un archivo cerca del límite (pasó en `notificaciones-admin`).
- **Suite de tests**: el corte silencioso se arregló en el brief 1032. Una sola corrida `bunx --no-install vitest run --maxWorkers=2` es suficiente (550 archivos, 6030 tests al 2026-12-11, ~4 min). Nunca `--maxWorkers=1`: rompe el setup de Angular.
- **Edición**: los archivos del repo son **LF**; con la tool Edit no hay problema, con scripts de Python usar `newline=''`.
- **Spec de un facade que mockea `FacadeErrorHandler`** debe incluir `notify` (el tipo lo exige).

## VALIDACIÓN FINAL

- [ ] `bunx --no-install eslint` sobre los archivos tocados y `bun run lint` (hay 12 warnings previos en archivos ajenos).
- [ ] `bunx --no-install tsc -p tsconfig.app.json --noEmit` y `bun run typecheck:spec`.
- [ ] `bunx --no-install vitest run --maxWorkers=2` completo, con el total de archivos verificado contra `git ls-files 'src/*.spec.ts'`.
- [ ] `bun run build` (hay un aviso previo de presupuesto del bundle inicial, +3,08 kB sobre 1,00 MB; no es de este trabajo).

## RECURSOS

Equipo de 15,3 GB RAM. Lint, typecheck, tests y build de a uno, con `NODE_OPTIONS=--max-old-space-size=4096`. Cerrar navegador y otros dev servers antes y no dejar procesos propios vivos al terminar. Una regla bloquea leer `node_modules` desde las tools: usar `bunx --no-install tsc -v` para chequear versiones.

## FUERA DE ALCANCE

- `WalCrudOps`, los métodos `wal*` y el refetch cross-tab.
- Separar los flags que cargas y mutaciones comparten (otros facades): brief propio, ver la deuda citada.
- Reaplicar `toast` a los 15 facades del lote 1 con `notify: false` + `showError`: opcional, y solo después de `/verify 1014`.
- Política de retry, backend, y unificar el texto de los toasts (decisión de producto).

## CRITERIOS DE CIERRE

- [ ] Loaders creados en `initErrorHandler()`, con loader aparte para el modo silent.
- [ ] Mismo comportamiento visible; el cambio "gana la última" anotado.
- [ ] Tests nuevos agregados y verificados (fallan si se quita la cancelación).
- [ ] Validación final pasa.
- [ ] `reference/crud-patterns.md` revisado (si describe cómo carga la clase base, actualizarlo).
- [ ] Brief movido `running/` → `closed/` o `awaiting-prod/` en el mismo commit.

## QUÉ VERIFICAR EN PRODUCCIÓN (solo lectura)

En Admin → Cursos y Admin → Vistas: la lista carga, el indicador de carga se apaga, buscar, filtrar por estado, paginar y el botón Actualizar funcionan, y no aparece un toast de error.

## COMMIT MESSAGE sugerido

`refactor: migrate BaseCrudFacade loads to createLoader`. En inglés, sin `Co-Authored-By`.

## CIERRE

Preguntar al usuario: ¿seguimos con separar los flags de loading que comparten cargas y mutaciones? ¿Reaplicamos `toast` al lote 1 una vez verificado?

## RESULTADO (2026-12-11)

- `loadAll` y `refreshItemsOnly` migrados a `createLoader`: 3 loaders creados en `initErrorHandler()` (`loadAllLoader`, `itemsLoader`, `silentItemsLoader` con `setLoading` vacío). Firmas públicas y `protected` intactas; `refreshEstadisticas`, `wal*` y refetch cross-tab sin tocar.
- Tests nuevos (2) en `base-crud.facade.spec.ts`; verificados por mutación: con un solo loader falla el de refetch silencioso, y sin `cancel()` en el helper falla el de "gana la última".
- Validación: eslint + `bun run lint` (0 errores, 12 warnings previos), `tsc` app y spec, vitest 550/550 archivos y 6032 tests, build OK.
- Cambio no visible: `setSearchTerm`/`setFilterEstado`/`clearFilters`/`loadPage` ahora cancelan la carga anterior (gana la última emitida). No se verificó si el buscador tiene debounce.
- Sin verificar a mano: que el override `applyLoadAllResult` de `cursos.facade.ts:66` no lea el flag de loading (specs de cursos/vistas en verde).
- `reference/crud-patterns.md` revisado: sin cambios.
