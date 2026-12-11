---
exclusive: false
isolation: worktree
touches: [src/app/features/intranet/**/*.facade.ts]
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend, branch `main`). Abrir el chat nuevo en este repo.
> **Plan**: — (deriva de briefs 1012, 1014 y 1015) · **Chat**: 1 · **Creado**: 2026-12-07 · **Estado**: ✅ cerrado 2026-12-11 (worktree `chat/1017-fe-loader-migracion-lote-3`, pendiente `/wt-merge`).
> **Validación prod**: ⏳ pendiente desde 2026-12-11

---

# Migrar cargas a `createLoader` — lote 3

## OBJETIVO

Seguir migrando las cargas "loading → llamar → datos/error → apagar" a `createLoader` en los facades que el lote 2 no evaluó. Sin cambiar lo que ve el usuario salvo aprobación. Las dos decisiones que frenaban los lotes ya están tomadas (ver abajo), así que la migración es mecánica.

## MODO SUGERIDO

`/execute` → `/validate`. No hace falta `/ask` salvo que un facade tenga un patrón que el helper no cubra (en ese caso: descartarlo y anotarlo, no inventar).

## DECISIONES YA TOMADAS (brief 1015, no reabrir)

1. **Toast con texto propio → opción `toast` del helper.** `run(source$, { action, onData, onError?, notify?, toast? })`. `toast: { summary, detail }` pasa por `FacadeErrorHandler.notify`, que muestra `resolveErrorMessage(err, detail)` (un `errorCode` catalogado del BE gana al `detail`). `notify: false` suprime también el `toast`. Sin `toast` ni `notify: false` el toast sale de `action` ("No se pudo {action}").
2. **Facades con WAL: se migran solo las cargas.** No se toca `wal.execute`/`walHelper.execute` ni los refetch cross-tab.

## ESTADO DE PARTIDA

- `main` local tiene los lotes 1 y 2 **sin push** (`a92bba69` es el merge del lote 2; helper con `toast` en `1725c0a9`). El lote 1 (brief 1014) sigue en `awaiting-prod/` sin verificar.
- Antes de arrancar, confirmar con `git log --oneline -5` que `main` sigue ahí. Si ya hubo push, nada cambia.

## PRE-WORK OBLIGATORIO

- Leer `src/app/core/helpers/loader.ts` y `error-policy.ts` (`FacadeErrorHandler.notify`).
- Leer la sección "Cargas con loading" de `.claude/reference/state-management.md`.
- Leer `.claude/chats/closed/1015-fe-loader-migracion-lote-2.md`: tabla de migrados, descartados y notas de validación.
- Trabajar en worktree/rama `chat/*` (`/wt-new`, `WT/educa-web/<NNN>-<slug>`). El push a `main` despliega a producción.

## ALCANCE — candidatos NO evaluados en el lote 2

Ruta relativa a `src/app/features/intranet/pages/`. Conteo heurístico por texto; **leer cada facade antes de decidir**:

| Facade | `subscribe(` | Notas |
|---|---:|---|
| `admin/classrooms/services/salones-admin.facade.ts` | 14 | WAL; mutaciones y cargas comparten `setLoading`. Migrar solo la carga y anotar el flag compartido; si el loader de la carga puede apagar el loading de una mutación en curso, no migrar esa carga. |
| `estudiante/services/estudiante-cursos.facade.ts` | 19 | WAL; `Subscription` manual (`hubLoadSub`, `notasSub`, `asistenciaSub`): exige varios loaders. Mismo patrón que `curso-contenido-data` del lote 2 (`resetForHub` → `cancel()`). |
| `profesor/final-classrooms/services/profesor-final-salones.facade.ts` | 8 | WAL + `switchMap`: las cargas con `switchMap` no se tocan. |
| `profesor/cursos/services/calificaciones.facade.ts` | 8 | 11 usos de WAL; revisar con cuidado. |
| `cross-role/mensajeria/services/mensajeria.facade.ts` | 6 | WAL (5). |
| `profesor/services/profesor.facade.ts` | 6 | WAL. |
| `admin/users/services/usuarios-data.facade.ts` | 7 | WAL (2). |
| `admin/users/services/usuarios-crud.facade.ts` | 1 | WAL (6); probablemente solo mutaciones. |
| `admin/notificaciones-admin/services/notificaciones-admin.facade.ts` | 3 | WAL. |
| `admin/events-calendar/services/eventos-calendario.facade.ts` | 3 | WAL. |
| `profesor/classrooms/services/grupos.facade.ts` | 3 | WAL (9). |
| `profesor/classrooms/services/health-permissions.facade.ts` | 4 | WAL (6). |

Listar en este brief los elegidos antes de editar. Es esperable que varios se descarten (solo mutaciones, `Subject` + `switchMap`, flag compartido con mutación).

## ELEGIDOS (2026-12-11, leídos los 12 antes de editar)

| Facade | Loaders | Cargas que se migran | Quedan a mano (razón) |
|---|---:|---|---|
| `salones-admin` | 3 | horarios, asistencia y notas del salón | `loadAll`/`refreshSalones` (`loading` compartido con 6 mutaciones), `loadAprobaciones` (compartido con `aprobarMasivo`) |
| `estudiante-cursos` | 7 | horarios, contenido hub, refresh de contenido, notas, asistencia, refresh de asistencia, asistencia hub | cargas de archivos (sin flag) |
| `profesor-final-salones` | 5 | `loadAll`, `refreshSalones`, horarios, asistencia, notas | `loadAprobaciones` (compartido con `aprobarMasivo`), `loadRendimientoEstudiantes` (`switchMap`) |
| `calificaciones` | 1 | `loadCalificaciones` (pasa a devolver `void`) | `refreshCalificaciones` (usa `saving`), impacto y grupos (sin flag) |
| `mensajeria` | 2 | conversaciones, detalle de conversación | `initForo` (`foroLoading` sigue encendido durante la mutación `crearForo`), destinatarios (sin flag) |
| `profesor` | 3 | `loadData`, estudiantes del salón, notas del salón | boletas (descargas) |
| `notificaciones-admin` | 1 | `loadAll` | `refreshItemsOnly` (sin flag) |
| `health-permissions` (profesor) | 1 | `loadResumen` | `validarFechas` (`Subject` + `switchMap`) |

**Descartados completos**: `usuarios-data` (`loading` compartido con `createUsuario`/`updateUsuario` de `usuarios-crud`; búsqueda con `Subject` + `switchMap`), `usuarios-crud` (solo mutaciones e importación), `eventos-calendario` (`loadAll` es `Subject` + `switchMap`), `grupos` (`loadGruposForHorario` usa `switchMap`; `refetchGrupos` usa `saving`).

## RESULTADO (2026-12-11)

Worktree `WT/educa-web/1017-fe-loader-migracion-lote-3`, rama `chat/1017-fe-loader-migracion-lote-3`. **8 facades, 23 loaders.**

**Cambios de comportamiento no visibles**
- "Gana la última" en cargas que antes no se cancelaban: detalle de salón (`salones-admin`, `profesor-final-salones`), `loadAll`/`refreshSalones` del profesor, horarios y refrescos de `estudiante-cursos`, `loadData` de `profesor`, `loadAll` de notificaciones.
- `loadCalificaciones` devuelve `void`; la página de notas y el hub comparten un loader. Se actualizó 1 test de `calificaciones.facade.hub.spec.ts` que verificaba el `Subscription` devuelto.
- El loading se apaga en `complete`, después de `onData`.

**Validación**: `bun run lint` ✅ (0 errores, 12 warnings en archivos no tocados) · `tsc` app y spec ✅ · vitest 550/550 archivos, 6030 tests ✅ · build ✅ (aviso previo de presupuesto, +3,08 kB). Sin prueba en navegador.

**Extra**: `.claude/reference/state-management.md` actualizado (opción `toast` y regla del flag compartido). Deuda registrada: `debt/debt-educa-web-loading-compartido-con-mutaciones.md`.

## QUÉ VERIFICAR EN PRODUCCIÓN (solo lectura)

En cada pantalla: los datos cargan, el indicador de carga se apaga y no aparece un toast de error.

- [ ] Estudiante · Mis cursos: abrir un curso, cambiar rápido de horario, pestañas de notas y asistencia.
- [ ] Profesor · salones finales: abrir un salón (horarios, asistencia, notas).
- [ ] Profesor · calificaciones: página de notas y pestaña del hub de curso, cambiando de curso.
- [ ] Profesor · mis datos, diálogo de estudiantes de un salón, notas del salón y permisos de salud.
- [ ] Mensajería: lista de conversaciones y abrir una.
- [ ] Admin · salones: detalle de un salón (horarios, asistencia, notas).
- [ ] Admin · notificaciones: listado.

## REGLAS OBLIGATORIAS

- **Un loader por carga independiente.** Si dos cargas comparten flag pero no deben cancelarse entre sí, van en loaders separados con el mismo `setLoading` (patrón `loaderFor` en facades con ≥4 cargas; ver `horarios-data`, `error-groups-data`, `runtime-health`).
- **Mismo comportamiento visible**: toast con texto propio → `toast: { summary, detail }`; sin toast (solo log) → `notify: false`; toast genérico por defecto solo donde ya se usaba `handle`. Si el facade ya hacía `setError(...)`, va en `onError`.
- **Conservar los guards** `if (loading()) return` existentes: son parte del comportamiento.
- **Mutaciones no**: nada con `wal.execute`/`walHelper.execute`, `signal` de saving, ni flags compartidos con una mutación en curso.
- No tocar refetch cross-tab, flujos `Subject` + `switchMap`, ni cargas **sin** flag de loading (`loadCount`, `loadEstadisticas`, etc.).
- Descargas "primera gana" sin `DestroyRef`: no migrar.
- FE: standalone + OnPush, `inject()`, alias `@core/helpers`, `logger`, nunca `console.*`.

## APRENDIZAJES TRANSFERIBLES (del chat 1015)

- **Filtro de WAL**: buscar `walHelper|WalFacadeHelper|wal.execute`, no solo uno.
- **Orden de efectos**: el helper apaga el loading en `complete`, **después** de `onData`. Verificar que ningún callback dentro de `onData` lea el flag (o un guard de otro método llamado ahí).
- **Dos loaders, un flag** (p. ej. `loadData` + `loadPage`): se solapan igual que antes; el guard del facade es lo que lo evita.
- **`cancel()` del helper** apaga el loading solo si había carga en vuelo. `resetForHub`/`resetAsistencia` lo llaman justo antes de `store.reset()`: es inocuo, pero si un facade nuevo hace algo entre `cancel()` y el reset, revisar.
- **"Gana la última"** corrige carreras en recargas sin guard. Anotarlo como cambio no visible en el brief.
- **Edición**: usar un script Python con `assert count == 1` por reemplazo (fallar si no matchea). Los archivos del repo son **LF**: abrir/escribir con `newline=''` o Python en Windows convierte a CRLF y ensucia `git status`.
- **Efectos secundarios de migrar**: si el facade queda bajo el límite de 300 líneas, el `eslint-disable max-lines` queda sin efecto y `eslint` avisa; quitarlo. Los imports `takeUntilDestroyed`/`logger`/`Subscription` pueden quedar sin uso.
- **Tests**: ninguno de los 548 specs necesitó cambios en el lote 2. El spec de un facade que mockea `FacadeErrorHandler` debe incluir `notify` (el tipo lo exige).

## VALIDACIÓN FINAL

- [x] `bunx eslint` sobre los archivos tocados.
- [x] `bunx tsc -p tsconfig.app.json --noEmit` y `bun run typecheck:spec`.
- [x] Tests con `--maxWorkers=2`: corrida completa, 550/550 archivos (el corte silencioso quedó resuelto en el brief 1032, ya no hace falta ir por carpetas).
- [x] `bun run build` (hay un aviso previo de presupuesto del bundle inicial; no es de este trabajo).

## RECURSOS

Equipo de 15,3 GB RAM. Lint, typecheck, tests y build de a uno, `NODE_OPTIONS=--max-old-space-size=4096`. En el chat 1015 el sistema mató una corrida larga por falta de memoria: cerrar navegador y otros dev servers antes, y no dejar procesos propios vivos al terminar. Hay una regla que bloquea leer `node_modules` desde las tools: usar `bunx --no-install tsc -v` para chequear versiones.

## FUERA DE ALCANCE

- `BaseCrudFacade` (`core/services/facades/base-crud.facade.ts`): lo heredan muchos facades; brief propio.
- Reaplicar `toast` a los 15 facades del lote 1 con `notify: false` + `showError`: opcional, y solo después de verificar el lote 1 en `/verify 1014`.
- Flujos WAL, `Subject` + `switchMap`, política de retry, backend.
- Unificar el texto de los toasts entre pantallas (decisión de producto).

## CRITERIOS DE CIERRE

- [x] Facades elegidos listados en este brief antes de editar; descartados anotados con la razón.
- [x] Migrados con el mismo comportamiento visible (cambios aprobados anotados).
- [x] Validación final pasa.
- [x] Brief movido `running/` → `closed/` o `awaiting-prod/` en el mismo commit.

## COMMIT MESSAGE sugerido

`refactor: migrate facade loads to createLoader (batch 3)`. En inglés, sin `Co-Authored-By`.

## CIERRE

Preguntar al usuario: ¿quedan facades con un patrón de carga que el helper no cubra? ¿Seguir con `BaseCrudFacade` como lote propio?
