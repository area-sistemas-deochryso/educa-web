---
exclusive: false
isolation: worktree
touches:
  - src/app/features/intranet/pages/admin/pagos/meses-pagados/**
  - .claude/plan/pulido-ux-pagos.md
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend, branch `main`). **Solo FE**: sin cambios de BE ni de contratos.
> **Plan**: [`plan/pulido-ux-pagos.md`](../../plan/pulido-ux-pagos.md) (F12) · **Fase**: F8 — A4 · Meses pagados · **Creado**: 2026-11-27 · **Estado**: ✅ cerrado localmente 2026-11-30 (commit en `chat/982-fe-f12-f8-a4-meses-pagados`, pendiente `/wt-merge`).
> **Validación prod**: ⏳ pendiente desde 2026-11-30 — salón de 30+ alumnos, rol Asistente Administrativo y 429 con `SIN_TOAST` (ver «Resultado de `/validate`»).
> **MODO SUGERIDO**: /design → /execute → /validate — `/design` primero porque hay decisiones de diseño por mejora; luego `/execute` y `/validate`.
> **modules**: `payments`, `ui`
> **depends_on**: F3, F4, F5, F7 (verificar que esas fases estén cerradas antes de arrancar)
> **Worktree**: sí (`/wt-new`, con junction de `node_modules`). Levantar FE/BE para verificar en vivo no se hace en el checkout principal.

---

# F12 · F8 — A4 · Meses pagados

## Objetivo

Que la matriz responda su pregunta al primer vistazo: el total «Meses pagados» junto al nombre del alumno, en el móvil cada alumno como tarjeta con su total, encabezados que no se pierden en salones grandes, y poder ir desde la fila de un alumno a su estado de cuenta y a «Registrar pago».

## Pre-work

1. **Leer** el plan `plan/pulido-ux-pagos.md`: la rúbrica R1-R8, «Qué NO cambia», la fase correspondiente y las filas de esta fase en «Decisiones de mejoras» (esa tabla es la fuente de verdad de lo aprobado).
2. **Leer los hallazgos y el artifact de la página** en `plan/pulido-ux-pagos-hallazgos.md` (§4 hallazgos, §3 enlace al artifact, §8 decisión y alternativa elegida por mejora). El artifact es el detalle de «cómo quedaría»; si no abre o difiere del documento, el documento manda.
3. **ADR-0006 — plan como contrato, no como plano**: el plan fija *qué* y *por qué*. Investigar el código **de hoy** antes de implementar y dejar el *cómo* descubierto en este brief, no en el plan.
4. **Invariantes que el pulido no puede romper**: `educa-coord/invariants/pagos.md` (`INV-PG17` «sin dato» se ve «En revisión» y sin monto, `INV-PG18` solo su propia cuenta, `INV-PG19`, `INV-EX01` cero diferencias con el estado de cuenta del colegio). El pulido toca **cómo se ve y se recorre**, nunca las reglas de dinero ni lo que cada rol puede ver u operar.
5. **Referencias de diseño**: `reference/design-system.md`, `reference/a11y.md`, `reference/eduui.md` (fuente única en `educa-web`, no en `educa-libs`), `reference/templates.md`, `reference/testing.md`.
6. **Entorno**: local contra BBDD de TEST (`UseTestEnv: true`, confirmar antes de mutar); la URL pública de prod es solo lectura (`rules/browsing.md`). No recorrer todas las opciones de un selector en el navegador: dispara el rate limit del BE.
7. **Verificación en vivo**: cada hallazgo se verifica con la **misma observación que lo detectó** (§7 del documento de hallazgos: iframe de 375 px, estados forzados parchando `fetch`), a escritorio y a 375 px, con el antes y el después. Las excepciones de Angular no salen en consola en dev: se ven interceptando `POST /api/sistema/errors`.

## Scope

Solo las mejoras **aprobadas** de esta fase. Cada una trae su decisión y la alternativa elegida en el §8 del documento de hallazgos.

- **A4-P01** — El total «Meses pagados» junto al nombre del alumno, no tras 10 columnas de cuotas
- **A4-P02** — En el móvil, cada alumno como tarjeta con su total y solo las cuotas que importan
- **A4-P03** — Desde la fila de un alumno, ir a su estado de cuenta y a «Registrar pago»
- **A4-P05** — Encabezado de meses y totales que no se pierden en salones grandes
- **A4-P06** — Error que dice qué hacer y un solo aviso
- **A4-P07** — Al recargar, decirlo: «Actualizando…» y sin mensajes viejos
- **A4-P08** — Sin resultados: «Quitar búsqueda», sin leyenda de relleno y sin exportar un Excel vacío
- **A4-P10** — Pie que se lea («0 de 5»), selector de salón agrupado y controles de 44 px en móvil

**Hallazgos 🟠 que esta fase debe cerrar**: A4-01, A4-02, A4-03.

### Notas de F2 para esta fase
- A4-P03 **toca qué opera el cajero** («decidir aparte»): aprobada con la opción A. La pantalla deja de ser solo lectura; los enlaces respetan los permisos de cada rol.
- A4-P01, A4-P02 y A4-P05 reordenan la misma tabla: se implementan en un solo cambio. A4-P02 reutiliza el patrón de tarjeta de F7.
- Reglas de la matriz (`INV-PG19`): no se cambia qué significa cada celda, solo cómo se lee.

## Out of scope

- Cualquier mejora que no esté en la lista de arriba (aunque aparezca en el artifact): sin aprobación explícita no entra.
- Cambios de BE, contratos y reglas de dinero (recargo, mínimo, reparto, anulación, corte).
- Mejoras aprobadas de **otras fases** (si se cruzan, coordinar por brief; un archivo, un agente).
- Los pedidos de BE (BE-02, BE-03, BE-04): están fuera del plan.

## Regla de parada

Si una mejora de esta fase exige BE o un contrato, **no se implementa**: se registra como pedido de BE en «Decisiones de mejoras» y se avisa al usuario. Si una propuesta rozara lo que un rol ve u opera más allá de lo ya decidido, parar y preguntar.

## Criterio de cierre

- [x] Cada mejora de la lista implementada, o con su razón registrada si se descartó al investigar. (las 8, opción A)
- [x] Los 🟠 A4-01, A4-02 y A4-03 resueltos con la misma observación de F1; R1 de «ver un salón y cobrar a quien está vencido» baja respecto de la medición base. (cobrar desde la matriz: de ≥4 acciones a 1 clic; «Meses pagados» de x=1324 a x=241)
- [x] Verificado en vivo con la misma observación que detectó el hallazgo, a escritorio y a 375 px, con antes y después. (local + BBDD de TEST, administrador de prueba; estados forzados parchando `fetch`)
- [x] `lint`, `build` y tests en verde; tests nuevos para la lógica que cambió. (1032 tests del módulo de pagos, ESLint 0, build de desarrollo sin errores)
- [~] Sin cambios fuera del alcance; `Qué NO cambia` respetado (verificado con el rol afectado). Fuera de `touches`: `pagos-api.service.ts` (+ spec) y `foto-fecha-selector.component.scss`, justificados arriba. **No** verificado en vivo con el rol Asistente Administrativo; se sostiene por código (todas las pestañas heredan `PAGOS_API_MANAGE`).
- [x] Plan y maestro actualizados al cerrar (estado de la fase).

## Resultado de `/validate` (2026-11-30)

- Tests: 63 archivos / 1032 tests en verde en `pages/admin/pagos`. Nuevos: lógica (fila, sede, textos), facade (`texto`, `limpiarBusqueda`), API (`SIN_TOAST`), tabla y tarjetas (orden de columnas, enlaces, desplegable).
- Aviso conocido sin causa identificada: un test imprime «Not implemented: navigation» de jsdom; no falla y no apareció al correr solo «Ver los 2 meses».
- Hallazgo de la verificación en vivo, corregido: `--primary-color` es cian claro (#86d7f5); como texto o fondo de botón no pasa 4,5:1. Los enlaces/botones nuevos usan `--blue-700` en claro y el cian en modo oscuro.
- Pendiente post-deploy: salón de 30+ alumnos (la matriz de prueba tiene 5), rol Asistente Administrativo, y que `SIN_TOAST` no oculte un 429 que el usuario deba ver (el estado de error propio aparece igual).

## Siguiente

La fase siguiente del plan según su `depends_on` (ver tabla de fases) y, al final, Fcierre (990).

---

## Diseño (descubierto en `/design`, 2026-11-28 — ADR-0006: el *cómo* vive acá, no en el plan)

**Decisiones del usuario** (plan §«Decisiones de mejoras» / hallazgos §8): las 8 mejoras de F8 están aprobadas con la **opción A**. A4-P04 y A4-P09 (contraste) ya las hizo F4 (`meses-pagados-celda.component.scss`); no se tocan acá.

**Hechos del código de hoy**
- Matriz: `meses-pagados-tabla.component.ts` (plantilla inline), `meses-pagados.component.html/ts/scss`, `meses-pagados.facade.ts`, `meses-pagados.logic.ts`. Patrón de tarjeta móvil de F7: `RecordCardListComponent`/`RecordCardComponent` + `injectIsMobile('(max-width: 640px)')` (corte móvil de «Pagos»); mixins táctiles en `styles/_pagos.scss` (`touch-input`, `touch-targets`).
- Enlaces: «Quiénes deben» ya usa `routerLink` a `/intranet/admin/pagos/estado-cuenta/:id` y `/intranet/admin/pagos/registrar` con `queryParams {estudianteId, nombre}`. Todas las pestañas heredan `PAGOS_API_MANAGE` (`pagos.routes.ts`): quien ve esta pantalla ya puede abrir ambas rutas, así que los enlaces no amplían lo que ningún rol puede operar.
- Toast duplicado (A4-07): lo emite el interceptor global; `PagosApiService` ya tiene `SIN_TOAST` (`X-Skip-Error-Toast`) para silenciarlo y deja el reporte silencioso de 5xx.
- `OpcionSalon` no trae la sede; el DTO `SalonAdminListDto` sí (`sede`, `gradoOrden`, `grado`, `seccion`).

**Cómo se implementa cada mejora**
| Mejora | Diseño |
|---|---|
| P01 | Orden de columnas: Alumno · **Meses pagados** · pensiones · informativas. Dos columnas fijas a la izquierda (ancho de «Alumno» fijo y `left` de «Meses pagados» igual a ese ancho, vía variable CSS). Pie con el mismo orden. Solo cambia lo que se pinta; los datos del BE no se reordenan. |
| P02 | `≤ 640 px`: tarjetas (`app-record-card`) en lugar de tabla. Título = nombre (enlace), insignia = «N de M meses pagados», datos = solo celdas que no son «Sin cargo»/«No aplica» (texto del estado + saldo), botón «Ver los M meses» (`aria-expanded`) que muestra la fila completa con las celdas de siempre. Filtros plegados en una barra de una línea («Salón · corte») que abre los controles. |
| P03 | Nombre = enlace «Ver el estado de cuenta de …». «Registrar pago» como enlace-botón **dentro de la celda del alumno** (fija, siempre visible; una columna aparte quedaría fuera de pantalla otra vez), solo si la fila tiene alguna celda `Vencida` o `Pendiente` (no `EnPlazo`, no `SinDato`: INV-PG17). Las celdas siguen siendo solo lectura. |
| P05 | `.matriz` con `max-height` ≈ 70 vh y desplazamiento propio; `thead` y `tfoot` `sticky`. En móvil no aplica (tarjetas). |
| P06 | Mensaje «No pudimos cargar los meses pagados de {salón}. Revisa tu conexión e inténtalo de nuevo.», foco en «Reintentar» al aparecer, y `SIN_TOAST` en `mesesPagados()` (un solo aviso). |
| P07 | Recargando con datos: «Actualizando…» (`role="status"`) y `aria-busy` en la matriz; el vacío viejo no se muestra mientras `loading()`. |
| P08 | Vacío: «Ningún alumno coincide con «{texto}».» + «Quitar búsqueda» (limpia el texto en el acto y consulta); leyenda plegada (`<details>`) sin filas; «Exportar a Excel» deshabilitado sin filas. Requiere `texto` crudo en la facade para controlar el input. |
| P10 | Pie «Pagaron la cuota» con celdas «0 de 5»; selector con `<optgroup>` por sede (solo si hay más de una; el primer salón elegido es el primero que se ve); controles a 44 px bajo 640 px. |

**Archivos fuera de `touches` que se tocan (mínimo, justificado)**: `services/pagos-api.service.ts` (+ spec) para `SIN_TOAST`; posiblemente `foto-fecha/foto-fecha-selector.component.*` para el 44 px de «Al corte / A hoy» (verificar si F4/F6 ya lo cubre; si lo comparte F9/983, coordinar).

**Riesgos**: (1) `SIN_TOAST` también silencia el toast de 429/503 de esta petición — el estado de error propio de la pantalla pasa a ser el único aviso (es lo pedido en P06); (2) los dos `sticky` anidados necesitan `z-index` ordenado (esquina > encabezado > columna); (3) un salón sin cronograma/parámetros conserva sus avisos.

**Tests previstos**: lógica (`puedeCobrar`, celdas relevantes, agrupar por sede, textos de pie/error), facade (`texto`/`limpiarBusqueda`), API (`SIN_TOAST`), tabla (orden de columnas y enlaces).
