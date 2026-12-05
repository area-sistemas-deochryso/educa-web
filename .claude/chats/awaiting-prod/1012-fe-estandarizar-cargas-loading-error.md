> **Repo destino**: `educa-web` (frontend, branch `main`). Abrir el chat nuevo en este repo.
> **Plan**: — · **Chat**: 1 · **Creado**: 2026-12-05 · **Estado**: ✅ cerrado local.
> **Validación prod**: ⏳ pendiente desde 2026-12-05 — en `/intranet/admin/email-outbox-dashboard-dia`, cambiar de fecha mientras carga: debe mostrar la fecha nueva. Rendimiento admin/estudiante: igual que antes.

---

# Estandarizar las cargas con loading y manejo de error

## OBJETIVO

Un solo mecanismo para "encender loading → llamar → guardar datos / manejar error → apagar loading". Hoy se escribe a mano y el error se maneja de formas distintas.

## MODO SUGERIDO

`/design` → `/execute` → `/validate`. Razón: duplicación amplia y toca más de 3 archivos.

## DECISIÓN PENDIENTE (preguntar antes de diseñar)

¿Qué se quiere mejorar primero: líneas repetidas, consistencia de lo que ve el usuario al fallar, o facilidad de testear? Y cómo se mide la mejora. De eso depende la forma del helper.

## HECHOS (medidos el 2026-12-05, clasificación heurística por texto: aproximados)

- ~158 bloques `.subscribe({` con loading/saving previo y callback `error`.
- Estilos de error que conviven: `logger.error` + `store.setError`; `errorHandler.showError` (`BaseCrudFacade.loadAll` / `refreshItemsOnly`); `facadeErrorHandler().handle(err, accion, cleanup)`.
- `facadeErrorHandler` ya existe en `src/app/core/helpers/error-policy.ts`: log → toast → cleanup, con políticas (`DEFAULT`, `SILENT_404`, `STATIC_MESSAGE`). Usado en ~26 archivos.
- 9 cargas sin callback `error` usan `finalize` (componentes y servicios de asistencia): el loading se apaga.
- Ejemplo del patrón manual: `pages/admin/admin-rendimiento/services/admin-rendimiento.facade.ts` (`loadRendimiento`).
- No se revisaron los 158 bloques uno a uno.

## PROPUESTA DE PARTIDA (no cerrada)

Helper de carga apoyado en `facadeErrorHandler`, sin crear un tercer mecanismo de error. El facade declara la llamada, qué hacer con los datos y el nombre de la acción. Evaluar al menos una alternativa (por ejemplo, un operador RxJS frente a una función que haga el `subscribe`) con su trade-off.

## RIESGOS

- Pasar de `setError` a `handle` añade un toast: cambia lo que ve el usuario. Debe poder elegirse.
- `finalize` también actúa al cancelar: con `switchMap` o recargas solapadas puede apagar el loading de una petición más nueva.
- `handle` usa el fallback "No se pudo {accion}" y puede preferir el mensaje del backend; hoy algunos facades muestran un texto fijo.
- No cambiar la política de retry (`withRetry`).

## ALCANCE

Piloto en 3 facades: uno simple (`admin-rendimiento.facade.ts`), uno con `forkJoin` y uno con recargas solapadas (identificarlos en el diseño). Más el helper y sus tests.

**Fuera de alcance**: migrar el resto de los bloques (brief aparte según resultado del piloto), flujos WAL, backend.

## PRE-WORK

- Leer `src/app/core/helpers/error-policy.ts` y `store/` / `facades/base/base-crud.facade.ts`.
- Revisar `.claude/rules/` sobre facades y manejo de errores.
- Trabajar en rama `chat/*` o worktree. Push a `main` despliega a producción.

## TESTS MÍNIMOS

- Éxito → datos guardados, loading en `false`.
- Error → se avisa según la opción elegida, loading en `false`.
- Recarga solapada → la petición vieja no apaga el loading de la nueva.
- Destrucción del facade → no se escribe en el store.
- Comprobar que los tests fallan al inyectar el defecto (no basta cobertura).

## CRITERIO DE CIERRE

- [ ] `bun run typecheck:spec`, lint, build y tests OK.
- [ ] 3 facades migrados con el mismo comportamiento visible (salvo cambios aprobados).
- [ ] Decisión escrita: migrar el resto o no, y por qué.

## DISEÑO (borrador, 2026-12-05, sin aprobar)

**Prioridad decidida**: C (testear). A descartada (no se busca reducir líneas); B descartada (obliga a elegir en cada paso).

**Pilotos**: `admin-rendimiento.facade.ts` (simple) · `estudiante-rendimiento.facade.ts` (forkJoin) · `email-outbox-dashboard-dia.facade.ts` (`setFecha` → `loadData` sin cancelar la anterior).

**Forma propuesta**: factory que guarda la `Subscription` (cancela la anterior, enciende/apaga loading, `takeUntilDestroyed`); `withRetry` sigue en el pipe del caller; el toast sale por `facadeErrorHandler`.
**Alternativa**: operador RxJS (`finalize`): compone mejor, pero no cancela la carga anterior sin `Subject` + `switchMap` en cada facade.

**Pendiente**: comportamiento en recarga solapada; default del toast.

## EJECUCIÓN (2026-12-05, rama `chat/1012-loader`)

- Defaults tomados sin respuesta explícita del usuario: gana la última (cancela la anterior; loading sigue encendido), un loader por carga independiente, `notify` default `true`.
- Helper `core/helpers/loader.ts` (`createLoader` → `run` / `cancel`) + 6 tests; defecto inyectado (sin cancelar / sin onDestroy) → falla el test correspondiente.
- Pilotos: admin-rendimiento y estudiante-rendimiento con `notify:false` (mismo comportamiento visible); dashboard-dia mantiene toast + setError y ahora cancela la carga anterior al cambiar fecha (cambio de comportamiento: corrige respuesta vieja pisando la nueva).
- Validación: lint ✅ · typecheck app+spec ✅ · 60 tests ✅ · build ✅.
- Pendiente para el cierre: decisión escrita de migrar el resto.

## DECISIÓN (2026-12-05)

- **Migrar el resto: sí, en lotes de 20 facades** (un brief por lote). Criterio usado por el usuario: tamaño de lote, sin métrica de éxito explícita.
- **Cambio de comportamiento en `email-outbox-dashboard-dia` aprobado** (cambiar de fecha cancela la carga en vuelo).
- Regla para los lotes: un loader por carga independiente; `notify:false` donde hoy no hay toast (mismo comportamiento visible salvo aprobación).
