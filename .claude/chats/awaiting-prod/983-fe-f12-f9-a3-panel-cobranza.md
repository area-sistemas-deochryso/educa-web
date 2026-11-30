---
exclusive: false
isolation: worktree
touches:
  - src/app/features/intranet/pages/admin/pagos/panel-cobranza/**
  - src/app/features/intranet/pages/admin/pagos/quienes-deben/**
  - src/app/features/intranet/pages/admin/pagos/foto-fecha/**
  - src/app/features/intranet/pages/admin/pagos/services/pagos-api.service.ts
  - .claude/plan/pulido-ux-pagos.md
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend, branch `main`). **Solo FE**: sin cambios de BE ni de contratos.
> **Plan**: [`plan/pulido-ux-pagos.md`](../../plan/pulido-ux-pagos.md) (F12) · **Fase**: F9 — A3 · Panel de cobranza · **Creado**: 2026-11-27 · **Estado**: ✅ cerrado localmente 2026-11-30 (commit en `chat/983-fe-f12-f9-a3-panel-cobranza`, pendiente `/wt-merge`).
> **Validación prod**: ⏳ pendiente desde 2026-11-30 — rol Asistente Administrativo, tema claro y 429/503 sin aviso global en `panel()` y `deben()` (ver «Resultado de /execute»).
> **MODO SUGERIDO**: /design → /execute → /validate — `/design` primero porque hay decisiones de diseño por mejora; luego `/execute` y `/validate`.
> **modules**: `payments`, `ui`
> **depends_on**: F3, F4, F5, F7 (verificar que esas fases estén cerradas antes de arrancar)
> **Worktree**: sí (`/wt-new`, con junction de `node_modules`). Levantar FE/BE para verificar en vivo no se hace en el checkout principal.

---

# F12 · F9 — A3 · Panel de cobranza

## Objetivo

Que el panel deje de obligar a desplazarse de lado: en «¿Quiénes deben?» las acciones a la vista en escritorio, en el móvil cada deudor como tarjeta con su deuda y sus acciones, llegar rápido a la lista sin abrir con 1190 px de tarjetas, indicadores sin huecos y errores y filtros vacíos que dicen qué hacer.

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

- **A3-P02** — En «¿Quiénes deben?», las acciones a la vista en escritorio
- **A3-P03** — En el móvil, cada deudor como tarjeta con su deuda y sus acciones
- **A3-P05** — En el móvil, llegar rápido a «¿Quiénes deben?» y no abrir con 1190 px de tarjetas
- **A3-P06** — Tarjetas e indicadores repartidos sin huecos, y «Antigüedad de la deuda» sin cortes
- **A3-P07** — Error que dice qué hacer, sin avisos duplicados, y totales que no engañan si la lista falla
- **A3-P08** — Filtro sin resultados: «Quitar filtros» y sin exportar un Excel vacío
- **A3-P09** — Detalle de cuotas: concepto con tilde una sola vez y «el saldo incluye el recargo»

**Hallazgos 🟠 que esta fase debe cerrar**: A3-02.

### Notas de F2 para esta fase
- A3-P05 **toca cómo opera el cajero** («decidir aparte»): aprobada con la opción A.
- A3-P04 («Cobrar matrícula» solo cuando se puede cobrar) **no está en esta fase**: exige BE (BE-04) y se registra como pedido aparte.
- A3-P03 reutiliza el patrón de tarjeta de F7; A3-P09 depende de la utilidad de concepto de F3.

## Out of scope

- Cualquier mejora que no esté en la lista de arriba (aunque aparezca en el artifact): sin aprobación explícita no entra.
- Cambios de BE, contratos y reglas de dinero (recargo, mínimo, reparto, anulación, corte).
- Mejoras aprobadas de **otras fases** (si se cruzan, coordinar por brief; un archivo, un agente).
- Los pedidos de BE (BE-02, BE-03, BE-04): están fuera del plan.

## Regla de parada

Si una mejora de esta fase exige BE o un contrato, **no se implementa**: se registra como pedido de BE en «Decisiones de mejoras» y se avisa al usuario. Si una propuesta rozara lo que un rol ve u opera más allá de lo ya decidido, parar y preguntar.

## Criterio de cierre

- [ ] Cada mejora de la lista implementada, o con su razón registrada si se descartó al investigar.
- [ ] El 🟠 A3-02 resuelto con la misma medición; ninguna acción de «¿Quiénes deben?» queda fuera de pantalla a 1179 px; verificado a 375 px.
- [ ] Verificado en vivo con la misma observación que detectó el hallazgo, a escritorio y a 375 px, con antes y después.
- [ ] `lint`, `build` y tests en verde; tests nuevos para la lógica que cambió.
- [ ] Sin cambios fuera del alcance; `Qué NO cambia` respetado (verificado con el rol afectado).
- [ ] Plan y maestro actualizados al cerrar (estado de la fase).

## Siguiente

La fase siguiente del plan según su `depends_on` (ver tabla de fases) y, al final, Fcierre (990).

---

## Diseño (/design, 2026-11-30) — el *cómo* descubierto (ADR-0006: vive aquí, no en el plan)

### Estado de hoy (código leído)
- «¿Quiénes deben?»: tabla de 9 columnas (detalle, alumno, salón, categoría, cuotas, atraso, deuda, último pago, acciones) dentro de un contenedor con scroll horizontal; las 3 acciones van apiladas como enlaces. El detalle de cuotas ya usa `etiquetaConcepto` (la tilde de F3 ya está): **A3-P09 se reduce** a título único y encabezados.
- Estados de la lista: el error usa `app-error-state` sin anunciar ni llevar el foco; el panel usa un `error-box` propio; ni `panel()` ni `deben()` llevan `X-Skip-Error-Toast` (de ahí el aviso duplicado). Los totales se pintan con `facade.data()`, que **sobrevive al error**.
- «Quitar filtros» no existe; el buscador usa debounce con `distinctUntilChanged` (misma trampa que F8 resolvió con la señal `texto`).
- Panel: conteos = chips en `flex-wrap` con frase larga; KPIs `auto-fit minmax(15rem)`; desglose `auto-fit minmax(19rem)` (la tabla de antigüedad pide ~436 px dentro de una tarjeta de ~357); «Cómo se calcula» siempre desplegado.
- Reutilizable: `app-record-card(-list)` + `injectIsMobile('(max-width: 640px)')` (F7/F8), `app-error-state [announce] [focusRetry]` (F7), patrón «Quitar búsqueda» y `SIN_TOAST` (F8).
- Confirmado contra BE: `saldo` de la cuota **incluye** el recargo (el Excel de «quiénes deben» ya dice «incluye recargo S/ …»). Escribirlo en pantalla es consistente con el Excel.

### Decisiones
| Decisión | Elegido | Por qué |
|---|---|---|
| Corte móvil | 640 px (no 600 del artifact) | Es el corte de todo «Pagos»; evita dos umbrales |
| Tabla ↔ tarjetas | `injectIsMobile` (DOM distinto) en la lista; **CSS** en el panel (solo cambia el aspecto) | Tabla y tarjeta son estructuras distintas; el panel solo reordena |
| «Cobrar matrícula» | **Se mantiene** como acción terciaria en tabla y tarjeta | El artifact la omite, pero quitarla es la opción B de A3-P04 (no aprobada; A3-P04 es BE-04/brief 996). Quitarla cambia lo que opera el cajero |
| Tabla entre 641 px y ~1100 px | Columna «Acciones» fija a la derecha como red de seguridad | El criterio duro es 1179 px; por debajo puede faltar ancho |
| Orden en móvil | Sin control de orden en tarjetas (el servidor ordena por mayor deuda) | Precedente F7/F8; **pendiente de confirmar** |
| Toast | `X-Skip-Error-Toast` en `panel()` y `deben()` | Un solo aviso. Efecto: se pierde también el aviso de 429/503 en estas dos lecturas (igual que F8) |
| Foco tras error | Panel: foco en «Reintentar». Lista: anuncia y lleva el foco **salvo que la persona esté escribiendo en el buscador** | Mover el foco a mitad de una búsqueda rompe la escritura |
| Foco tras «Quitar filtros» | Al buscador | El botón desaparece al cargar; sin esto el foco cae al `body` |
| Frases de los conteos en móvil | Un único `<details>` «Qué significa cada cifra» solo en móvil; en escritorio no cambia | Es lo aprobado en A3-P05 (A); `details` nativo = teclado y lector sin JS |
| «Cómo se calcula» | Plegado solo en móvil; escritorio sigue desplegado | Lo aprobado; el contenido no cambia |
| «Ir a ¿Quiénes deben?» | Botón (no ancla) que desplaza y enfoca el `h2`, respetando `prefers-reduced-motion` | El enlace con ancla no mueve el foco; el patrón de reduced-motion ya existe en `registrar-pago` |
| Detalle de cuotas | Título único («Pensión · 8 cuotas vencidas») solo si **todas** las cuotas son del mismo concepto; si hay mezcla, columna «Concepto». En móvil, filas apiladas | Evita ocultar el concepto cuando importa; sin scroll lateral dentro de la tarjeta |
| Reinicio de búsqueda | «Quitar filtros» reinicia también la línea base del debounce | Si no, volver a escribir el mismo texto no consulta |

### Fases (un solo chat, en este orden)
1. **Lista accionable** (A3-P02, P03, P09) — cierra el 🟠 A3-02. Va primero porque es el hallazgo grave y porque P09 vive dentro de la fila expandida/tarjeta.
2. **Estados de lista y panel** (A3-P07, P08) — depende de la forma de la lista (vacío y totales); toca el servicio compartido de API (una cabecera).
3. **Aspecto del panel** (A3-P06, P05) — independiente; al final porque es casi todo CSS y se verifica con el mismo iframe de 375 px.

### Trampas
- `QuienesDebenFiltersComponent` y `QuienesDebenCuotasComponent` los usa también «Sin dato» (F11, brief 985): toda API nueva debe ser **opcional** y no cambiar el comportamiento de esa pantalla. Si 985 corre en paralelo, avisar.
- No tocar los mixins compartidos de `_pagos.scss` (los usan F6/F7/F8…): el ajuste de la tabla de antigüedad y de las grillas es local.
- INV-PG17/18/19 e INV-EX01: ninguna cifra, categoría ni acción cambia de rol a rol; los totales ocultos en error no alteran lo que el Excel exporta.

### Contract checklist
- [ ] A 1179 px, «Registrar pago», «Estado de cuenta» y «Cobrar matrícula» de cada fila quedan dentro de la pantalla sin desplazar de lado.
- [ ] A 375 px cada deudor es una tarjeta con categoría, deuda, salón, último pago y las tres acciones; sin scroll horizontal.
- [ ] El detalle de cuotas se abre dentro de la tarjeta; con un solo concepto lo muestra una vez en el título y los encabezados dicen «Saldo (con recargo)» y «Recargo incluido».
- [ ] `panel()` y `deben()` no producen aviso emergente al fallar; el mensaje de error dice qué hacer y se anuncia una sola vez.
- [ ] Si la lista falla, los totales no se muestran.
- [ ] Con filtro sin resultados aparece «Quitar filtros», que limpia búsqueda y salón, y «Exportar a Excel» queda deshabilitado.
- [ ] Tras «Quitar filtros», volver a escribir el mismo texto vuelve a consultar.
- [ ] Bajo 640 px el panel ofrece «Ir a ¿Quiénes deben?», conteos en dos columnas y «Cómo se calcula» plegado; a más ancho nada de eso cambia.
- [ ] A 1179 px las cuatro tarjetas de situación van en una fila y «Antigüedad de la deuda» no corta ninguna columna ni a 375 px.
- [ ] Tests nuevos para: resumen de concepto del detalle, `limpiarFiltros` (incl. línea base del debounce), totales ocultos en error y tabla↔tarjetas.

---

## Resultado de /execute (2026-11-30)

Decisiones del usuario sobre el diseño: (1) sin control de orden en las tarjetas móviles; (2) «llegar rápido» se mide solo con el salto (un toque lleva el foco al encabezado de la lista).

**Verificado en vivo** (local, BBDD de TEST, BE `Development` con `UseTestEnv: true`, sesión «Administrador», solo lectura):
- A3-02 (misma medición de F1, 1178 px): tabla 1103/1365 → **1103/1103** (sin scroll lateral); «Registrar pago» / «Estado de cuenta» / «Cobrar matrícula» de x=1259 → **x≈1012–1128**, a la vista. Filas de ~95 px (acciones apiladas).
- 375 px (iframe): 7 tarjetas, sin scroll horizontal, acciones de 44 px; el detalle se abre dentro de la tarjeta («Pensión · 8 cuotas vencidas», 8 × S/ 325.00 = S/ 2,600.00); bloque de conteos 303 px (antes ~1190); «Cómo se calcula» 69 px (antes ~370); salto lleva el foco al `h2` y la vista a la lista; «Antigüedad de la deuda» 324/324 (antes 320/436 cortada).
- 1178 px: las 4 categorías en una fila; indicadores 3 + 2 repartiendo el ancho; antigüedad 459/459.
- Estados forzados parchando `fetch` (500): mensaje del panel con la fecha, `role="alert"`, foco en «Reintentar»; lista con mensaje y anuncio, totales ocultos con la nota, «Exportar» deshabilitado, sin aviso emergente. Filtro sin resultados: «Quitar filtros» (1 consulta, buscador vacío y con foco, 7 filas, exportar activo); volver a escribir el mismo texto consulta de nuevo.

**Desvíos / hallazgos del chat**: la clase `sr-only` no existe como global en el componente de la tabla (se definió con el mixin del módulo); la `th` con rótulo corto + texto completo oculto ensanchaba la tabla hasta que se definió. Los 2 `app-error-state`/`error-box` anuncian a la vez si ambos fallan (panel y lista). Se perdió, en `panel()` y `deben()`, el aviso 429/503 (acepta F8).
**No verificado en vivo**: rol Asistente Administrativo (misma autorización `PAGOS_API_MANAGE`), tema claro (la sesión estaba en oscuro), captura de pantalla (la pestaña no respondió a `screenshot`; todo se midió por DOM).
**Calidad**: `vitest` pagos 66 archivos / 1061 tests en verde; `eslint` limpio en los archivos tocados; `ng build` verde (aviso previo de presupuesto inicial +2 kB).
