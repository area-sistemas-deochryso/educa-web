---
exclusive: false
isolation: worktree
touches:
  - src/app/features/intranet/services/attendance/attendance-data.service.ts
  - src/app/features/intranet/services/attendance/attendance-data.service.spec.ts
  - src/app/features/intranet/pages/cross-role/attendance-component/models/attendance.types.ts
  - src/app/features/intranet/components/attendance/attendance-combined-heatmap/
  - src/app/features/intranet/pages/cross-role/attendance-component/attendance-estudiante/
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend, branch `main`). Abrir el chat nuevo en este repo, en worktree bajo `EducaWeb/WT/educa-web/`.
> **Plan**: — (pedido directo del jefe, sin plan) · **Chat**: 1 · **Fase**: — · **Creado**: 2026-12-03 · **Estado**: ✅ cerrado localmente 2026-12-03 (FE + fix BE «ver como»).

---

# Asistencia del estudiante: vista unificada (ingreso y salida en la misma celda)

> **Validación prod**: ⏳ pendiente desde 2026-12-03

## OBJETIVO

En «Mis asistencias» del estudiante, hoy ingresos y salidas se ven en dos calendarios separados. Agregar una vista **unificada**: un solo calendario mensual donde cada día muestra el estado y la hora del ingreso y de la salida juntos. La vista separada actual se conserva detrás de un selector.

## MODO SUGERIDO

Arrancar con `/design` (breve, el diseño ya está acordado abajo; solo confirmar firmas y estructura de archivos) → `/execute` → `/validate` → `/end`. Razón: toca 3+ archivos y crea un componente nuevo; las decisiones de producto ya están tomadas.

## PRE-WORK OBLIGATORIO

- `/wt-new` (worktree en `EducaWeb/WT/educa-web/`, junction de `node_modules`). Nada en `main`: push a `main` = deploy a prod.
- Leer `.claude/rules/` del FE (componentes standalone + OnPush, signals, `inject()`, alias).
- Leer los 2 componentes base antes de escribir el nuevo:
  - `src/app/features/intranet/components/attendance/attendance-heatmap/` (html 132 ln, scss 278 ln, ts 130 ln): colores por estado, layout de semanas, `AttendanceTemporalNavComponent` (selector de mes).
  - `src/app/features/intranet/pages/cross-role/attendance-component/attendance-estudiante/` (ts 217 ln, html 31 ln, spec 188 ln).

## DECISIONES TOMADAS (con el usuario, 2026-12-03 — no re-preguntar)

| Tema | Decisión |
|---|---|
| Alcance | **Solo estudiante**. Apoderado, profesor (propia) y director NO cambian. El componente nuevo queda reutilizable para extenderlo después. |
| Convivencia | Selector **«Unificado \| Separado»** arriba de los calendarios. **Default: Unificado.** La preferencia **no se persiste** (siempre abre en Unificado). |
| Celda | **Partida en dos colores**: mitad izquierda = color del estado de ingreso, mitad derecha = color del estado de salida. Cada mitad muestra la letra (A/T/F/J) y su hora. En celular (≈70 px por celda a 375 px) las horas van **apiladas**, no en línea. Salida pendiente (`-`) → mitad gris con «—». |
| Contadores | **Dos filas** en la cabecera: «Ingresos: nA nT nF nJ» y «Salidas: nA nT nF nJ». |
| Mes | **Un solo selector de mes** en la vista unificada; al cambiar de mes se recargan ingresos y salidas juntos. |
| Backend | Ninguno. Sin endpoint nuevo, sin SQL, sin contrato. |

Boceto original del usuario (día 1):

```
| A          | - | A          |
| 07:50 a.m. | - | 02:09 p.m. |
```

## ALCANCE

1. `models/attendance.types.ts` — tipos nuevos: día combinado (`date`, `ingreso: { status, hora }`, `salida: { status, hora }`), semana combinada, tabla combinada (`weeks`, `ingresosCounts`, `salidasCounts`, `selectedMonth/Year`, `dayHeaders`, `title`). Nombres en inglés.
2. `services/attendance/attendance-data.service.ts` — función pública que **combina por índice** las dos `AttendanceTable` que ya devuelve `processAsistencias` (mismas semanas, mismos días, mismo orden). ~40 ln.
3. `components/attendance/attendance-combined-heatmap/` (nuevo, ts/html/scss) — standalone + OnPush, `input.required<CombinedAttendanceTable>()`, `output<number>()` para `monthChange`. Reutiliza `AttendanceTemporalNavComponent` y los colores/tokens del heatmap actual (no duplicar la paleta: extraerla a un partial SCSS compartido si hace falta).
4. `attendance-estudiante.component.ts/html` — signal `viewMode: 'unified' | 'split'` (default `'unified'`), selector de vista, `computed` que arma la tabla combinada desde `ingresos()` + `salidas()`, y un único `onMonthChange(month)` que hace un solo fetch y setea ambas tablas.
5. Specs: `attendance-data.service.spec.ts` (combinación) + spec del componente nuevo + ampliar `attendance-estudiante.component.spec.ts`.

## TESTS MÍNIMOS

- Combinar: día con ingreso T 07:53 y salida A 15:09 → celda con ambos estados y horas.
- Día hábil pasado sin registro → F en ambas mitades (viene de `estadoDiaSinRegistro`, no recalculado).
- Feriado / fin de semana / futuro / antes del 2026-01-26 → X en ambas mitades.
- Día de hoy con ingreso y sin salida → salida `-` (gris, «—»).
- Celdas `date: null` (relleno de semana) → celda vacía.
- Semana con sábado (INV-C14: columna solo si hay registro) → 6 columnas también en la vista unificada.
- Contadores: `ingresosCounts` y `salidasCounts` iguales a los `counts` de cada tabla de origen.
- Estudiante: abre en vista unificada; el selector cambia a separada y vuelve; `onMonthChange` llama una sola vez a `getMisAsistencias` y actualiza ingresos y salidas.
- Estudiante fuera de alcance (INV-C11, `GRA_Orden < 5`): sigue mostrando el aviso, sin selector ni calendarios.

## REGLAS OBLIGATORIAS

- FE: standalone + `ChangeDetectionStrategy.OnPush`, `inject()`, signals (`input()`/`output()`/`computed`), alias `@features/@data/@core`, logger de `@core/helpers`, `takeUntilDestroyed`.
- Código en inglés, UI en español.
- Componentes de `@edu-ui` (fuente única en `src/app/shared/edu-ui`; no resincronizar desde educa-libs) para el selector de vista si existe uno adecuado.
- INV-C11 (fuera de alcance) e INV-C14 (columna sábado) se mantienen.
- Gestor: **bun** (nunca `npm run`).

## IMPLEMENTATION DETAIL (ADR-0006)

- **Files touched**: ninguno todavía; todo lo de abajo es lo investigado en el chat de origen.
- **Datos**: el BE (`getMisAsistencias(mes, anio)`) ya devuelve por día una sola fila `AsistenciaDetalle` con `estadoIngreso`, `estadoSalida`, `horaEntrada`, `horaSalida`, más `conteoEstados.{ingresos,salidas}` y `feriados`. El FE la parte en dos en `AttendanceDataService.buildWeeksFromAsistencias` (`attendance-data.service.ts:98`). Las dos tablas resultantes tienen idéntica forma (mismas semanas/días/índices), por eso combinarlas por índice es seguro y evita duplicar la lógica de F/X (`estadoDiaSinRegistro`, `:85`, espejo del BE).
- **Conteos**: `processAsistencias` usa `conteoEstados` del BE + `faltasSinRegistro` cuando viene; si no, `calculateCounts`. La tabla combinada debe tomar `counts` de cada tabla, no recalcular.
- **Página del estudiante** (`attendance-estudiante.component.html:24-25`): hoy dos `<app-attendance-heatmap>` con `onIngresosMonthChange` / `onSalidasMonthChange` independientes (cada uno hace su fetch y solo actualiza la otra tabla si coincide el mes). En la vista unificada eso se reemplaza por un único handler. La vista separada puede quedar con sus handlers actuales.
- **Heatmap actual** (`AttendanceHeatmapComponent`): inputs `table`, `icon`, `allowCellClick`, `showSelector`, `hidePersonName`, `hideTemporalNav`, `hijos`, `selectedHijoId`; outputs `monthChange`, `hijoChange`, `cellClick`. Usa `EduSelect`, `EduTooltip`, `AttendanceTemporalNavComponent`. Lo usan estudiante, apoderado, director (estudiantes/profesores/staff) y profesor (propia/estudiantes): **no modificar su API**.
- **Mini-dashboard** arriba de los calendarios usa solo `ingresos().counts`; no cambia.
- **Current state (2026-12-03, chat 1005)**: implementado en worktree `chat/1005-fe-asistencia-estudiante-vista-unificada`. Specs tocados 45/45, suite completa 532 files / 5800 tests verde, eslint limpio en archivos tocados, `ng build` OK. **Pendiente: validación manual local (FE 4201 + BE 5139).**
- **Implementado**:
  - `attendance.types.ts`: `AttendanceMark`, `CombinedAttendanceDay`, `CombinedAttendanceWeek`, `CombinedAttendanceTable`.
  - `AttendanceDataService.combineTables(ingresos, salidas, title)` → `CombinedAttendanceTable | null` (null si mes/año o forma difieren; counts copiados, no recalculados).
  - `components/attendance/_attendance-status-colors.scss` (nuevo): paleta + mixin `status-classes`; `attendance-heatmap.component.scss` lo usa con `@include` (mismo CSS, API del heatmap intacta).
  - `attendance-combined-heatmap/` (nuevo): celda = grid 2 columnas (`.cell-half` ingreso/salida con `getStatusClass`), número de día dentro de la mitad de ingreso, hora partida en `time` + `period` (≤768 px se apilan en columna), `-` → «—» gris, `X` → vacío. `role="img"` + `aria-label` = tooltip.
  - `attendance-estudiante`: `viewMode` signal (default `'unified'`, no persistido), `EduSelectButton` «Unificado | Separado» con `[allowEmpty]="false"`, `combined` computed, `loadMonth(month, year)` único (lo usan init y `onMonthChange`), `setViewMode` resincroniza el mes si `combined()` es null (volver de Separado con meses distintos).
- **Notas de validación**: `tsc -p tsconfig.spec.json` tiene errores pre-existentes (p.ej. `feriados` en el spec del estudiante, test viejo). `ng build` avisa budget inicial +2,85 kB; la página del estudiante es lazy (`intranet.routes.ts:156`), probablemente pre-existente (no comparado contra build de `main`).

## APRENDIZAJES TRANSFERIBLES

- En prod (2026-12-03) se vio el caso típico: día 1 ingreso T 07:53 / salida A 15:09; día 2 ingreso T 08:37 / salida pendiente (gris). Sirve como dato de prueba visual.
- Hallazgo adyacente (no tocar en este chat): el Inicio del estudiante decía «Sin datos» mientras el Historial mostraba la marcación del día.
- Hallazgo (2026-12-03, validación manual): **«ver como» no funciona en `GET /api/ConsultaAsistencia/estudiante/mis-asistencias`**. `Educa.API/Controllers/Asistencias/ConsultaAsistenciaController.cs:74` usa `User.EntityId` en vez de `ResolveViewAsIdentity()` (sí lo usan `HorarioController`, `ConversacionesController`), así que ignora `X-View-As-*` y devuelve vacío para el admin. Viola INV-VIEWAS01. Fix de BE → brief aparte. Para validar la vista hay que iniciar sesión directo como estudiante.
  - **Corregido en este mismo chat (pedido del usuario)**: worktree BE `WT/Educa.API/1005-be-ver-como-mis-asistencias`, rama `chat/1005-be-ver-como-mis-asistencias` (registrada en el manifest del BE). `ObtenerMisAsistencias` usa `RequireEstudianteId(ct: ct)` (mismo patrón que P104 F2/F3 en profesor). +3 tests en `ConsultaAsistenciaControllerTests` (ver como → id impersonado y nunca el del admin; estudiante sin headers → su propio id; sin `USUARIOS_API_IMPERSONATE` → `ForbiddenException`). `ConsultaAsistenciaControllerTests` 37/37. Suite BE completa **no corrida** (RAM baja). **Al cerrar: dos commits (FE + BE), uno por repo.**
  - **Verificado en navegador (2026-12-03)**: BE desde el worktree del fix + FE local, BBDD prod, solo lectura. Admin → «ver como» PURIS ENCISO AKEMY → `/intranet/asistencia` muestra sus datos (dic: 1 T/A, 2 A/A, 3 A/«—»; contadores 2A 1T / 2A 0T), idénticos a su sesión directa. Antes del fix: «No se encontraron registros».
- Íconos de entrada/salida **verificados en navegador**: `pi-sign-in`/`pi-sign-out` en cada mitad (escritorio y 375 px); a 375 px número de día e ícono no se pisan (7 px de separación), sin desborde.
- Hallazgo (2026-12-03, pre-existente, no tocado): en vista **Separado** el título decía «Ingresos de ADMINISTRADOR FRANCO» con sesión de estudiante (PURIS AKEMY) tras cambiar de cuenta en el switcher de la misma pestaña. `userName` sale de `authStore.user()?.nombreCompleto` → AuthStore parece quedar con el usuario anterior. La vista Unificada usa título fijo «Mis Asistencias», no le afecta.
  - **Corregido (2026-12-03, post-/end, pedido del usuario)**. Causa raíz: `AuthService` escribía el usuario (login por formulario, `switchSession`, `getProfile`, logout) pero nunca llamaba a `AuthStore.setUser/reset`; el store solo cargaba de storage al arrancar. Fix: único `AuthService.setCurrentUser()` que sincroniza el store (el lint prohíbe `.subscribe()` en stores, por eso no se hizo al revés); `auth.store.ts` importa `AuthUser` con `import type` (evita ciclo runtime). Arregla los 3 consumidores (`attendance-estudiante`, `estudiante-grupos-tab.currentEstudianteId`, `horarios.store`). Además el título usa `viewAsContext.activeContext()?.nombreCompleto` primero (INV-VIEWAS01 labels). +2 tests `auth.service.spec`, +1 spec estudiante; suite 5805/5805, build OK.
  - **Nota**: el switcher (`quickLogin`) hace `window.location.href` → recarga completa, nunca dejó el store stale. El bug se da en **login por formulario** (navegación SPA) con la app arrancada por otro usuario. **No reproducido en vivo** (sin credenciales a mano) → **verificar en `/verify 1005`**: abrir con usuario A, cerrar sesión, entrar por formulario como estudiante B sin recargar → Asistencias → Separado → título con el nombre de B.
- Validación manual (2026-12-03, FE local + BE local contra BBDD prod, solo lectura, sesión directa de estudiante PURIS AKEMY): abre en Unificado; dic: día 1 T 07:50 / A 02:11 p. m., día 2 A/A, hoy (3) A 07:37 / «—» gris; contadores en dos filas; ← a noviembre = **1 sola request** (1 traza en log BE) con columna Sábado (INV-C14) y F/F el día 16; Separado conserva noviembre y vuelve a Unificado. 375 px (iframe): celda ≈50 px (no 70), mitad ≈24 px, horas apiladas, sin desborde, pero ajustado (las horas casi tocan el borde de cada mitad). INV-C11 no verificado a mano (sin estudiante fuera de alcance logueado); cubierto por test renderizado.
- Ajuste post-validación (pedido del usuario, 2026-12-03): ícono `pi-arrow-down-left` (↙) en la mitad de ingreso y `pi-arrow-up-right` (↗) en la de salida — reemplazó a `pi-sign-in`/`pi-sign-out`, que a 0,65rem se veían iguales (feedback del usuario 2026-12-03) — (esquina sup. derecha, `aria-hidden`), solo en mitades con estado ≠ `X`. Spec 11/11, eslint OK, `ng build` OK. **No re-verificado visualmente** (servidores ya bajados).
- Probar en local con BBDD TEST (`UseTestEnv: true`) entrando como estudiante vía «ver como» del admin si no hay sesión de estudiante TEST guardada.
- Responsive: verificar en 375 px con iframe tras login (la ventana de Chrome no se achica).

## FUERA DE ALCANCE

- Vistas de apoderado, profesor y director.
- Persistir la vista elegida (localStorage/preferencias).
- Cambios en backend, endpoints o SQL.
- Refactor del `AttendanceHeatmapComponent` más allá de extraer la paleta compartida si hace falta.
- El bug del Inicio «Sin datos».

## VALIDACIÓN FINAL

- [ ] `bun run lint` sin errores nuevos.
- [ ] `bun run test` (Vitest) verde, incluidos los casos de TESTS MÍNIMOS.
- [ ] `bun run build` OK.
- [ ] Manual en local (FE 4201 + BE 5139, BBDD TEST): estudiante abre en vista unificada, cambia de mes, alterna a separada y vuelve; colores y horas correctos; 375 px con horas apiladas sin desbordar; estudiante fuera de alcance sigue con el aviso.

## CRITERIOS DE CIERRE

- [ ] Validación final pasa.
- [ ] Maestro del FE actualizado si aplica.
- [ ] Brief movido a `closed/` (o `awaiting-prod/` hasta validar en prod tras el deploy).
- [ ] **Commit final único**: código + move del brief.

## COMMIT MESSAGE sugerido

```
feat(attendance): add unified entry/exit calendar for students
```

Inglés, imperativo, ≤ 72 caracteres, **sin `Co-Authored-By`**.

## CIERRE

Pedir al usuario: captura de la vista unificada en escritorio y en celular para mostrarla al jefe, y confirmar si quieren extenderla al apoderado.
