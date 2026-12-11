---
exclusive: false
isolation: worktree
touches: [src/app/features/intranet/pages/admin/classrooms/**, src/app/features/intranet/pages/admin/users/services/**, src/app/features/intranet/pages/profesor/final-classrooms/services/**]
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend, branch `main`). Abrir el chat nuevo en este repo.
> **Validación prod**: ⏳ pendiente desde 2026-12-11
> **Plan**: — (deriva del brief 1017) · **Chat**: 1 · **Fase**: — · **Creado**: 2026-12-11 · **Estado**: ✅ cerrado localmente 2026-12-11 (rama `chat/1034-…`, pendiente `/wt-merge`).

---

# Separar los flags de loading que comparten cargas y mutaciones

## OBJETIVO

Hoy varias cargas y mutaciones encienden y apagan el mismo flag de loading, así que una carga que termina puede apagar el indicador de una mutación en curso (y al revés). Darle a cada una su propio flag y, con eso resuelto, migrar esas cargas a `createLoader`. Sin cambiar lo que ve el usuario salvo aprobación.

## MODO SUGERIDO

`/investigate` → `/design` → `/execute` → `/validate`. Razón: hay que ver qué componentes leen cada flag antes de decidir el nombre y el alcance (ver "Qué hay que decidir"); el cambio toca stores, facades y templates, así que el diseño es obligatorio (3+ archivos).

## ESTADO DE PARTIDA

- `main` local en `8ab62487` (merge del 1017), **sin push**. 1014 y 1017 siguen en `awaiting-prod/` sin verificar.
- Confirmar con `git log --oneline -5` que `main` sigue ahí.
- Deuda de origen: `debt/debt-educa-web-loading-compartido-con-mutaciones.md`.

## PRE-WORK OBLIGATORIO

- Leer `src/app/core/helpers/loader.ts` y la sección "Cargas con loading" de `.claude/reference/state-management.md` (incluye la regla de no migrar cargas con flag compartido).
- Leer `.claude/chats/awaiting-prod/1017-fe-loader-migracion-lote-3.md` (qué se descartó y por qué).
- Trabajar en worktree/rama `chat/*` (`/wt-new`). El push a `main` despliega a producción.

## ALCANCE

Rutas relativas a `src/app/features/intranet/pages/`. Hallazgos al 2026-12-11; verificar contra el código actual.

| Facade / store | Flag compartido | Carga(s) | Mutación(es) |
|---|---|---|---|
| `admin/classrooms/services/salones-admin.facade.ts` + `salones-admin.store.ts` | `loading` | `loadAll`, `refreshSalones` | `crearConfiguracion`, `actualizarConfiguracion`, `crearPeriodo`, `cerrarPeriodo`, `reabrirPeriodoDev`, `crearSalon` |
| ídem | `aprobacionesLoading` | `loadAprobaciones` | `aprobarMasivo` |
| `profesor/final-classrooms/services/profesor-final-salones.facade.ts` + `.store.ts` | `aprobacionesLoading` | `loadAprobaciones` | `aprobarMasivo` (vía `wal.execute`) |
| `admin/users/services/usuarios-data.facade.ts`, `usuarios-crud.facade.ts`, `usuarios-matricula-oferta.service.ts` + `usuarios.store.ts` | `loading` | `loadData`, `refreshUsuariosOnly(silent)` y el pipeline de búsqueda (`Subject` + `switchMap`) | `createUsuario` con matrícula (enciende `loading` y espera al BE), `onError` de `updateUsuario`, y `usuarios-matricula-oferta.service.ts:55,59` |

Notas:
- En `salones-admin` el flag `loading` también es el "guardando" de los diálogos (`cerrar-periodo-dialog`, `config-calificacion-dialog`, `nuevo-salon-dialog` reciben `[loading]="loading()"`) **y** el de la tabla (`salones-admin-table`). Un solo flag hace de dos cosas.
- Los stores de otros módulos ya separan `loading` / `saving` (p. ej. `calificaciones`, `grupos`). Ese es el patrón de referencia.
- `usuarios-data` tiene la búsqueda con `Subject` + `switchMap`: **no se toca** (fuera de alcance); solo `loadData` y `refreshUsuariosOnly` son migrables, y solo después de separar el flag.

## QUÉ HAY QUE DECIDIR (en `/design`, antes de editar)

1. **Nombre y semántica del flag nuevo** para las mutaciones (por ejemplo `saving`), y si reemplaza al actual en los diálogos o se agrega aparte.
2. **Qué lee cada componente**: listar, por flag, quién lo consume (tabla, diálogos, botones deshabilitados). El comportamiento visible depende de eso.
3. **Orden de facades**: empezar por el caso más simple (`profesor-final-salones`, solo `aprobacionesLoading`) y dejar `usuarios` para el final por su acople con la búsqueda.
4. Si `salones-admin` y `usuarios` se parten en briefs aparte por tamaño.

## TESTS MÍNIMOS

- Specs existentes de cada facade y store en verde.
- Por cada flag separado, un test que reproduzca el defecto: una carga que termina con la mutación en curso **no** apaga el indicador de la mutación (debe fallar con el código viejo).
- `salones-admin.store.spec.ts` y el spec del store de `usuarios` cubren el flag nuevo.

## REGLAS OBLIGATORIAS

- **Mismo comportamiento visible**: el indicador de la tabla y el de los diálogos deben verse igual que hoy en el flujo normal; solo cambia el caso de solapamiento.
- **Un loader por carga independiente**; loaders separados con el mismo `setLoading` si comparten flag.
- Toast propio → `toast: { summary, detail }`; solo log → `notify: false`; `setError` en `onError`.
- No tocar `wal.execute`, refetch cross-tab ni flujos `Subject` + `switchMap`.
- FE: standalone + OnPush, `inject()`, alias `@core/helpers`, `logger`, nunca `console.*`.

## APRENDIZAJES TRANSFERIBLES (del chat 1017)

- **Orden de efectos**: el helper apaga el loading en `complete`, después de `onData`; verificar que ningún callback lea el flag.
- **Filtro de WAL**: buscar `walHelper|WalFacadeHelper|wal.execute`.
- **"Gana la última"** corrige carreras en cargas sin guard; anotarlo como cambio no visible.
- **Límite de 300 líneas**: quitar `eslint-disable max-lines` si el archivo queda bajo el límite; un import multilínea puede empujarlo por encima.
- **Tests**: una sola corrida `bunx --no-install vitest run --maxWorkers=2` (550 archivos, 6030 tests, ~4 min); nunca `--maxWorkers=1`.
- **Recursos**: 15,3 GB RAM; lint, typecheck, tests y build de a uno con `NODE_OPTIONS=--max-old-space-size=4096`; no dejar procesos vivos. `node_modules` no se lee desde las tools: `bunx --no-install tsc -v`.

## FUERA DE ALCANCE

- `BaseCrudFacade` (brief 1033).
- Búsqueda de usuarios (`Subject` + `switchMap`), flujos WAL y refetch cross-tab, retry, backend.
- Reaplicar `toast` a los facades del lote 1.

## VALIDACIÓN FINAL

- [ ] `bunx --no-install eslint` sobre los archivos tocados y `bun run lint`.
- [ ] `bunx --no-install tsc -p tsconfig.app.json --noEmit` y `bun run typecheck:spec`.
- [ ] `bunx --no-install vitest run --maxWorkers=2` completo, total verificado contra `git ls-files 'src/*.spec.ts'`.
- [ ] `bun run build` (aviso previo de presupuesto, +3,08 kB; no es de este trabajo).

## CRITERIOS DE CIERRE

- [ ] Diseño escrito en este brief (flags, consumidores, orden) antes de editar.
- [ ] Flags separados y cargas migradas con el mismo comportamiento visible.
- [ ] Tests que reproducen el solapamiento, verificados contra el código viejo.
- [ ] Validación final pasa.
- [ ] `debt/debt-educa-web-loading-compartido-con-mutaciones.md` borrado o reducido a lo que quede.
- [ ] Brief movido `running/` → `closed/` o `awaiting-prod/` en el mismo commit.

## QUÉ VERIFICAR EN PRODUCCIÓN (solo lectura)

Admin → Salones: la tabla carga y los diálogos abren sin quedar con el botón en carga. Profesor → Salones finales: pestaña de aprobaciones. Admin → Usuarios: la lista carga, filtra y pagina. Sin toasts de error.

## COMMIT MESSAGE sugerido

`refactor: split shared loading flags between loads and mutations`. En inglés, sin `Co-Authored-By`.

## CIERRE

Preguntar al usuario: ¿quedan cargas con flag compartido en otros módulos? ¿Se migran ahora las que quedaron pendientes en `usuarios`?

---

## DISEÑO (escrito en `/design`, 2026-12-11; hallazgos contra el código actual)

### Hallazgos

- **`profesor-final-salones`**: `aprobarMasivo.onCommit` llama `loadAprobaciones(salonId)` (enciende el flag) y **en la línea siguiente** `setAprobacionesLoading(false)` lo apaga: hoy el indicador se apaga con la recarga todavía en vuelo. Es el solapamiento real.
- **`salones-admin`**: mismo patrón con `loading` (`crearSalon` → `loadAll()` y luego `setLoading(false)`) y con `aprobacionesLoading` (`aprobarMasivo` → `loadAprobaciones` y luego `false`). `crearConfiguracion`/`actualizarConfiguracion`/`crearPeriodo`/`cerrarPeriodo` también comparten `loading`. `reabrirPeriodoDev` es válido: `onNext` no apaga el flag porque `loadAll()` lo gobierna.
- **Consumidores de `loading` (salones-admin)**: tabla (`salones-admin-table`, `[loading]`), 3 diálogos (`config-grade`, `close-period`, `nuevo-salon`, `[loading]` = botón "guardando"), y `onReabrirPeriodoDev` (`if (vm().loading) return`).
- **Consumidores de `aprobacionesLoading`**: un solo input `loading` de `salon-aprobacion-tab` (skeleton + botones deshabilitados). Un flag hace de "cargando" y de "guardando".
- **`usuarios`**: `usuarios.component.ts:264,410,436` lee `vm().loading` / `snapshot.loading` para lógica de búsqueda por DNI, no solo para pintar. Separar ahí exige tocar esa lógica → riesgo de comportamiento no visible.

### Decisiones

1. **Flag nuevo**: `saving` (mutaciones de salones-admin) y `aprobacionesSaving` (aprobación masiva), en los stores. Los flags `loading`/`aprobacionesLoading` quedan **solo para cargas**.
2. **Mismo comportamiento visible**: el `vm` conserva `loading` = `loading || saving` y `aprobacionesLoading` = `aprobacionesLoading || aprobacionesSaving` *para pintar* (tabla, diálogos, tab). Cambia solo el estado interno y el caso de solapamiento (una carga que termina ya no apaga el indicador de la mutación).
3. **Orden**: (a) `profesor-final-salones` → (b) `salones-admin` → (c) `usuarios` en brief aparte.
4. **Split**: `usuarios` sale a un brief nuevo (la lógica de DNI lee el flag; no es mecánico).
5. Cargas migradas a `createLoader` tras separar: `loadAprobaciones` (ambos), `loadAll`, `refreshSalones`. Un loader por carga; `loadAll` y `refreshSalones` comparten `setLoading` en loaders separados.

## RESULTADO (2026-12-11)

- Hecho en `profesor-final-salones` y `salones-admin`: `saving` / `aprobacionesSaving` en los stores; `vm.loading` y `vm.aprobacionesLoading` conservan la unión para pintar (mismo comportamiento visible); cargas `loadAll`, `refreshSalones`, `loadAprobaciones` (ambos facades) migradas a `createLoader`.
- Cambios no visibles: "gana la última" en `loadAprobaciones`/`loadAll`/`refreshSalones`; `loadAprobaciones` ahora loguea vía `createLoader` (`notify: false`, como antes solo log); `reabrirPeriodoDev` apaga `saving` justo después de `loadAll()`.
- **`usuarios` → brief 1035** (decisión del usuario): la lógica de DNI lee el flag.
- Tests: 9 nuevos (3 salones-admin facade, 2 salones-admin store, 2 profesor facade nuevos + 2 adaptados); 11 fallan con el código viejo. Suite completa 550/550 archivos, 6039 tests. eslint, `tsc` app y spec, `bun run lint` (0 errores) y `bun run build` OK.
- Deuda `debt/debt-educa-web-loading-compartido-con-mutaciones.md`: **no existe** en el repo (no hay carpeta `debt/`); nada que borrar.
