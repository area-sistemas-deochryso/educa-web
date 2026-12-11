---
exclusive: false
isolation: worktree
touches: [src/app/features/intranet/pages/admin/users/**]
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend, branch `main`). Abrir el chat nuevo en este repo.
> **Plan**: — (deriva del brief 1034) · **Chat**: 1 · **Fase**: — · **Creado**: 2026-12-11 · **Estado**: ✅ cerrado localmente 2026-12-11 (rama `chat/1035-fe-loader-separar-flags-usuarios`, pendiente `/wt-merge`).
> **Validación prod**: ⏳ pendiente desde 2026-12-11 — smoke en `/intranet/admin/usuarios`: alta de un alumno con matrícula (el indicador no parpadea al terminar una recarga), editar con error y recargar la tabla.

---

# Separar el flag `loading` de usuarios (cargas vs mutaciones)

## OBJETIVO

`usuarios.store` usa un solo `loading` para cargas (`loadData`, `refreshUsuariosOnly`, búsqueda con `Subject` + `switchMap`) y para mutaciones (`createUsuario` con matrícula, `onError` de `updateUsuario`, `usuarios-matricula-oferta.service.ts:55,59`). Darle a las mutaciones su propio flag (`saving`) y migrar `loadData` y `refreshUsuariosOnly` a `createLoader`, sin cambiar lo que ve el usuario.

## MODO SUGERIDO

`/design` → `/execute` → `/validate`. Razón: el flag no solo pinta; la lógica de búsqueda por DNI lo lee (ver abajo), así que hay que decidir cómo se preserva ese comportamiento.

## HALLAZGOS DEL 1034 (patrón ya validado)

- Patrón aplicado en `profesor-final-salones` y `salones-admin`: flag `saving` propio en el store, setters separados, y `vm.loading = loading || saving` para pintar. Las mutaciones usan `setSaving`; las cargas, `createLoader`.
- Defecto reproducible: una mutación que confirma y dispara una recarga apaga el flag de la recarga en la línea siguiente.
- **Riesgo propio de usuarios**: `usuarios.component.ts` lee `vm().loading` / `snapshot.loading` en ~264, ~410 y ~436 (guard de reabrir, resolución de DNI). Decidir si esos consumidores deben leer `loading || saving` (comportamiento actual) o solo `loading`. Cualquier cambio ahí es no visible pero cambia lógica: justificarlo.

## ALCANCE

`admin/users/services/`: `usuarios-data.facade.ts` (`loadData`, `refreshUsuariosOnly`), `usuarios-crud.facade.ts` (`createUsuario` ~217-234, `onError` de `updateUsuario` ~302), `usuarios-matricula-oferta.service.ts:55,59`, `usuarios.store.ts`.

## FUERA DE ALCANCE

El pipeline de búsqueda (`Subject` + `switchMap`), WAL, refetch cross-tab, retry, backend.

## TESTS MÍNIMOS

Por cada flag separado, un test que falle con el código viejo (carga que termina con la mutación en curso no apaga el indicador); specs existentes en verde; cobertura de la lógica de DNI si se toca.

## REGLAS Y VALIDACIÓN

Igual que el brief 1034 (cerrado): standalone + OnPush, `logger`, `createLoader` con un loader por carga, tests con `bunx --no-install vitest run --maxWorkers=2` (una sola corrida), recursos de a uno.

## COMMIT MESSAGE sugerido

`refactor: split shared loading flag between loads and mutations in users`. En inglés, sin `Co-Authored-By`.

---

## DISEÑO Y RESULTADO (chat 1035, 2026-12-11)

**Descubierto**: `UsersStore` hereda de `BaseCrudStore`, que ya trae `saving` / `setSaving` (sin uso en users). No hubo que crear el flag, solo usarlo.

**Decisiones**

- `vm.loading = loading() || saving()` en `usuarios.store.ts`. Los tres consumidores de `usuarios.component.ts` (guard de toggle ~264, auto-open ~410 y ~436) siguen leyendo `vm().loading` **sin cambios**: preserva exactamente el comportamiento anterior, así que el componente no se tocó. Separar esos guards para que lean solo `loading` es posible pero no aporta nada visible y cambia lógica; queda fuera.
- `createUsuario` con matrícula (server-confirmed): `setSaving(true)`; `onError` y `UsersMatriculaOfertaService.abrir` (éxito y fallo) hacen `setSaving(false)`.
- `onError` de `updateUsuario`: se **eliminó** el `setLoading(false)`. La actualización es optimista y nunca enciende `loading`, así que esa línea solo podía apagar el indicador de una carga en vuelo (el mismo defecto que el 1034). No se cambió a `setSaving(false)` por la misma razón: apagaría el `saving` de un alta con matrícula en curso.
- `loadData` y `refreshUsuariosOnly` pasan a `createLoader` con un loader por carga (`dataLoader`, `refreshLoader`). El refetch silencioso usa `silentRefreshLoader` con `setLoading` vacío, para no encender el indicador.
- Efecto lateral aceptado: una segunda `loadData()` cancela la primera en vuelo (gana la última).
- Fuera de alcance, intacto: pipeline de búsqueda (`Subject` + `switchMap`, sigue usando `setLoading`), WAL, cross-tab, retry, backend.

**Tests** (12 fallan con el código viejo, todos en verde con el nuevo): `usuarios-data.facade.spec.ts` (nuevo, 6), `usuarios.store.spec.ts` (+2), `usuarios-crud.facade.spec.ts` (+3), `usuarios-matricula-oferta.service.spec.ts` (adaptado a `setSaving`).

**Validación**: vitest users (9 archivos, 113 tests) ✅ · eslint 0 errores (5 warnings previos) ✅ · `tsc` app y spec ✅.
