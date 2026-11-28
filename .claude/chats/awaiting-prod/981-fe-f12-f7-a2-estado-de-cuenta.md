---
exclusive: false
isolation: worktree
touches:
  - src/app/features/intranet/pages/admin/pagos/estado-cuenta/**
  - src/app/shared/components/**
  - .claude/plan/pulido-ux-pagos.md
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend, branch `main`). **Solo FE**: sin cambios de BE ni de contratos.
> **Plan**: [`plan/pulido-ux-pagos.md`](../../plan/pulido-ux-pagos.md) (F12) · **Fase**: F7 — A2 · Estado de cuenta (crea el patrón de tarjeta móvil) · **Creado**: 2026-11-27 · **Estado**: ✅ cerrado 2026-11-28 (commit en `chat/981-fe-f12-f7-a2-estado-de-cuenta`, pendiente `/wt-merge`).
> **Validación prod**: ⏳ pendiente desde 2026-11-28
> **MODO SUGERIDO**: /design → /execute → /validate — `/design` primero porque hay decisiones de diseño por mejora; luego `/execute` y `/validate`.
> **modules**: `payments`, `ui`
> **depends_on**: F3, F4, F5, F6 (verificar que esas fases estén cerradas antes de arrancar)
> **Worktree**: sí (`/wt-new`, con junction de `node_modules`). Levantar FE/BE para verificar en vivo no se hace en el checkout principal.

---

# F12 · F7 — A2 · Estado de cuenta (crea el patrón de tarjeta móvil)

## Objetivo

Que el estado de cuenta se lea y se opere desde el móvil: el botón «Registrar un pago» sin tapar el nombre, cada cargo y cada pago como tarjeta con su acción a la vista, lo vencido primero y los «Sin dato» en una sola fila, «Cobrar matrícula» solo cuando se puede cobrar, y estados de error y carga que se anuncian. **Esta fase crea el patrón de tarjeta móvil compartido** que reutilizan Meses pagados, Panel, Sin dato, Consistencia e Importar.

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

- **A2-P01** — Que el botón «Registrar un pago» no tape el nombre del alumno en el móvil
- **A2-P02** — En el móvil, cada cargo y cada pago como tarjeta, con su acción a la vista
- **A2-P03** — Cargos: lo vencido primero y los «Sin dato» recogidos en una sola fila
- **A2-P04** — «Cobrar matrícula» solo cuando se puede cobrar
- **A2-P05** — Alumno sin cargos: «Sin cargos», no «Al día», y una sola caja vacía
- **A2-P06** — Error y carga que se anuncian y dicen de qué alumno hablan
- **A2-P08** — Botones de las tablas con tamaño táctil en el móvil
- **A2-P09** — El buscador conserva el nombre elegido y las fechas se leen igual
- **A2-P10** — Diálogo «Registrar ajuste»: foco en el primer campo y campos con aire

**Hallazgos 🟠 que esta fase debe cerrar**: A2-01, A2-02.

### Notas de F2 para esta fase
- A2-P03 y A2-P04 **tocan qué ve y qué opera el cajero** («decidir aparte»): el usuario eligió la opción A en ambas.
- Regla de parada: si A2-P04 exige un dato que el servidor no entrega, parar y registrarlo como pedido de BE, como se hizo con A3-P04.
- El patrón de tarjeta móvil se diseña como componente compartido, no copiado por pantalla.
- A2-P02 y A2-P08 comparten el patrón táctil que definió A1-P07.

## Out of scope

- Cualquier mejora que no esté en la lista de arriba (aunque aparezca en el artifact): sin aprobación explícita no entra.
- Cambios de BE, contratos y reglas de dinero (recargo, mínimo, reparto, anulación, corte).
- Mejoras aprobadas de **otras fases** (si se cruzan, coordinar por brief; un archivo, un agente).
- Los pedidos de BE (BE-02, BE-03, BE-04): están fuera del plan.

## Regla de parada

Si una mejora de esta fase exige BE o un contrato, **no se implementa**: se registra como pedido de BE en «Decisiones de mejoras» y se avisa al usuario. Si una propuesta rozara lo que un rol ve u opera más allá de lo ya decidido, parar y preguntar.

## Criterio de cierre

- [x] Cada mejora de la lista implementada, o con su razón registrada si se descartó al investigar.
- [x] Los 🟠 A2-01 y A2-02 resueltos y verificados a 375 px; el patrón de tarjeta existe como componente reutilizable y documentado para las fases siguientes; R1 de «consultar y corregir un alumno» no empeora.
- [x] Verificado en vivo con la misma observación que detectó el hallazgo, a escritorio y a 375 px, con antes y después.
- [x] `lint`, `build` y tests en verde; tests nuevos para la lógica que cambió.
- [x] Sin cambios fuera del alcance; `Qué NO cambia` respetado (verificado con el rol afectado).
- [ ] Plan y maestro actualizados al cerrar (estado de la fase).

## Siguiente

La fase siguiente del plan según su `depends_on` (ver tabla de fases) y, al final, Fcierre (990).

---

## Diseño descubierto (ADR-0006: el *cómo* vive acá, no en el plan)

> Hallado al investigar el código de hoy (2026-11-28). Todas las mejoras eran opción A del artifact; ninguna exige BE.

**Hechos del código**
- Ya existe `shared/components/mobile-card-list` (+ `card-row`, `card-actions`, `injectIsMobile`): lista **paginada de a 5** con filas «etiqueta/valor» apiladas. Sirve para listados largos (tickets, FAQ), no para una cuenta de ~12 cargos donde lo vencido debe verse completo → **no se reutiliza**; se crea una tarjeta compacta de registro.
- `etiquetaConcepto` ya devuelve tildes (F3); `formatSoles`/`formatFechaConDia` ya son los comunes → A2-P07 (F3) no se toca.
- `precargarCobro(cargos, ['MATRICULA'])` (registrar-pago.logic) es la regla que usa «Registrar pago» para decidir si una matrícula es cobrable → A2-P04 la reutiliza para no divergir (sin dato nuevo del servidor).
- `facade.error` es un string fijo sin nombre; el nombre del alumno solo se conoce si se eligió con el buscador (`seleccionado`) o si ya hubo una cuenta cargada.

**Decisiones de implementación**
1. **Componente compartido** `shared/components/record-card/` → `RecordCardListComponent` (`role="list"`, grilla con gap) + `RecordCardComponent` (`role="listitem"`): `title`, `muted` (anulado), `fields: {label, value, emphasis?}[]` en grilla de 2 columnas, y slots `[badge]`, `[detail]`, `[actions]` (acciones a ancho completo, mín. 44 px). Presentacional, OnPush, sin lógica de pagos. JSDoc con ejemplo de uso para F8-F13.
2. **`EstadoCuentaTablaComponent`** decide tabla vs tarjetas con `injectIsMobile('(max-width: 640px)')` (mismo corte que A1-P07). Se agregan `tituloTarjeta` (input) y por columna `soloTabla` / `destacada`; la columna con `etiqueta` es el badge. Una sola definición de columnas alimenta tabla y tarjetas. Desvío del artifact: 640 px en vez de 600 px, por consistencia con `_pagos.scss`.
3. **A2-P03**: `ordenarCargosPorUrgencia` (lógica pura): Vencida → Pendiente → En plazo → Pagado, estable dentro del estado. Los «Sin dato» salen de la tabla y quedan en una fila plegable «N cargos sin dato · no cuentan como deuda» con el enlace «Confirmar los de X» (reemplaza el `edu-message` + párrafo actuales; conserva `data-testid="ir-sin-dato"`).
4. **A2-P04**: `precargarCobro` → botón «Cobrar matrícula» si hay cobrables; si no y hay `sinConfirmar`, texto «Matrícula sin confirmar · Confirmarla en «Sin dato»» (enlace); si no, nada.
5. **A2-P05**: categoría de vista «Sin cargos» (gris, cifras sin verde) cuando `cargos.length === 0`; una sola caja vacía cuando cargos, pagos y ajustes están vacíos.
6. **A2-P06**: `app-error-state` gana `role="alert"` + `focusOnShow`/foco en «Reintentar» opcional (retrocompatible); mensaje con el nombre si se conoce (si no: «de este alumno»); carga = `app-skeleton-loader`.
7. **A2-P01**: cabecera apilada ≤640 px (avatar+nombre en fila; botones a ancho completo debajo).
8. **A2-P08**: botones de acción a 44 px en móvil (dentro de la tarjeta).
9. **A2-P09**: campo del buscador conserva el nombre (también al llegar por URL); `Vence` sin salto de línea; pagos siempre con hora cuando el servidor la manda.
10. **A2-P10**: foco inicial del diálogo «Registrar ajuste» en «Tipo» + 12 px entre campos.

## Resultado (2026-11-28)

**Hecho**: las 9 mejoras (A2-P01…P06, P08, P09, P10). Componente compartido `shared/components/record-card/` (documentado en `reference/design-system.md` B16). Sin cambios de BE ni de contratos.

**Verificación en vivo** (BE local `UseTestEnv: true` + FE desde el worktree; iframe de 375 px y escritorio; alumnos 81 y 82; error/carga forzados parchando `fetch`/XHR; sin mutar nada):

| Hallazgo | Antes (F1) | Después |
|---|---|---|
| A2-01 | botón sobre el nombre (x=198,y=325 sobre bloque x=182,y=276) | nombre completo legible, botón de 284×46 debajo |
| A2-02 | `.tabla__wrap` 320/1074, 320/840, 320/660 | 0 tablas, `scrollWidth` 361 < 375; 4 cargos + pagos + ajustes como tarjetas |
| A2-06 | 8 «Sin dato» primero, deuda en filas 9-10 | Sept. y Oct. «Vencida» primero; «8 cargos sin dato» plegado con «Confirmar los de …» |
| A2-03 | «Cobrar matrícula» con matrícula «Sin dato» | sin botón; «Matrícula sin confirmar · Confirmarla en «Sin dato»» |
| A2-07 | «Al día» + 3 cajas | «Sin cargos» (gris) + 1 caja |
| A2-08 | `role="status"`, texto genérico, sin foco | `role="alert"`, foco en «Reintentar», nombre del alumno; esqueleto de 3 bloques en carga |
| A2-09 | botones 27–34 px | 46 px (cargos, pagos) |
| A2-10 | campo vacío tras elegir | conserva el nombre (por búsqueda y por URL) |
| A2-12 | foco en «Cerrar», campos pegados | foco en «Tipo» (`cdkFocusInitial`), 85 px entre campos |

**Hallazgos del chat**
- A2-P09: la causa era que `/estado-cuenta` y `/estado-cuenta/:id` son rutas distintas → el componente se recrea y pierde `seleccionado`. Se sincroniza desde la cuenta cargada.
- Bug propio corregido en vivo: el nombre del error podía ser el del alumno anterior (la página se reutiliza al cambiar de `:id`). Ahora se lee en cada cambio de ruta y solo vale si el `estudianteId` del estado coincide. Test de regresión incluido.
- A2-P11 (fechas con/sin hora): las fechas de «Vence» y «Fecha» ya no parten línea (`nowrap`). La hora de un pago depende de que el servidor mande `horaPago` (el 20 y el 17 de la cuenta 81 ya la traen).

**Desvíos del artifact**: corte móvil 640 px (no 600) por consistencia con A1-P07; el nombre del error es «de este alumno» cuando se llega por URL sin pasar por el buscador (no hay otro modo de conocerlo sin pedido de BE).

**Validación**: `lint` 0 errores y 0 warnings en archivos propios; `ngc` sin errores; `ng build` (development) ✅; suite completa 5471/5474 — los 3 fallos (`salones-admin` ×2, `crosschex-sync-banner` ×1) **fallan igual en `main`**, no son de este cambio.

**Pendiente post-deploy**: foco inicial del diálogo en dispositivo táctil real; el `:has()` que oculta `[detail]`/`[actions]` vacíos en un Safari antiguo (<15.4) mostraría la línea divisoria.

## ⚠️ Docs flagged for review (skipped)
<!-- doc-watch-skipped -->

| Doc | Archivos disparadores | Origen |
|---|---|---|
| `reference/a11y.md` | `estado-cuenta.component.html`, `estado-cuenta-tabla.component.html`, `record-card.component.html`, `ajuste-dialog.component.html` | local |
| `reference/dialogs-sync.md` | `ajuste-dialog.component.{html,ts,scss}` (solo foco inicial y espaciado; la sincronía del overlay no cambió) | local |
| `context/domain.md` | `src/app/features/intranet/**` (match amplio; sin cambio de flujo por rol) | local |

`reference/design-system.md` sí se actualizó en este chat (B16, tarjeta móvil).
