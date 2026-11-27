---
exclusive: false
isolation: worktree
touches:
  - src/app/features/intranet/shared/components/page-header/**
  - src/app/shared/edu-ui/**
  - src/app/shared/components/**
  - src/app/features/intranet/**
  - .claude/plan/pulido-ux-pagos.md
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend, branch `main`). **Solo FE**: sin cambios de BE ni de contratos.
> **Plan**: [`plan/pulido-ux-pagos.md`](../../plan/pulido-ux-pagos.md) (F12) · **Fase**: F4 — Componentes, contraste y accesibilidad compartidos · **Creado**: 2026-11-27 · **Estado**: ✅ implementado y verificado en local 2026-11-27 (commit `9f126ef8`, rama `chat/978-fe-f12-f4-componentes-contraste-compartidos`, pendiente `/wt-merge`)
> **Validación prod**: ⏳ pendiente desde 2026-11-27 — mirar ya desplegado: modo oscuro, T-01 (mensaje de error con tildes) y las pantallas fuera de pagos.
> **MODO SUGERIDO**: /design → /execute → /validate — `/design` primero porque hay decisiones de diseño por mejora; luego `/execute` y `/validate`.
> **modules**: `payments`, `ui`
> **depends_on**: F2 (verificar que esas fases estén cerradas antes de arrancar)
> **Worktree**: sí (`/wt-new`, con junction de `node_modules`). Levantar FE/BE para verificar en vivo no se hace en el checkout principal.

---

# F12 · F4 — Componentes, contraste y accesibilidad compartidos

## Objetivo

Corregir una sola vez, en el sistema de diseño de `educa-web` (no en `educa-libs`), lo que las pantallas comparten: el título de página como encabezado principal, el enlace «Saltar al contenido», los selectores y el paginador con nombre accesible y objetivos de 44 px, el selector de fecha, los tokens de contraste de textos secundarios, iconos y botones, y los transversales del shell (mensaje de error con tildes, migas y «Menú» táctiles, foco del avatar). Las fases de pantalla se apoyan en esto y no repiten nada de lo anterior.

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

- **E1-P07** — Que el título de la página sea un encabezado principal (`h1`)
- **E1-P08** — Enlace «Saltar al contenido» al inicio de la intranet
- **A3-P10** — «Al corte / A hoy» y «filas por página» que un lector de pantalla entienda
- **C1-P07** — Selector de fecha con nombre y objetivos táctiles de 44 px
- **A3-P01** — Que la frase de las tarjetas se lea: contraste suficiente, también en la tarjeta seleccionada
- **A5a-P04** — Textos secundarios con contraste suficiente
- **A5b-P02** — Textos secundarios con contraste suficiente
- **C1-P03** — Textos de ayuda, encabezados y el botón «Generar N cargos» con contraste suficiente
- **C2-P05** — Textos secundarios y botones pequeños con contraste suficiente
- **C3-P07** — Mensajes y textos de apoyo con contraste suficiente
- **A4-P09** — Iconos de estado con contraste suficiente
- **A4-P04** — «Sin cargo» y «No aplica» discretos, para que lo que importa se vea
- **A5a-P02** — La acción principal, «Confirmar en bloque…», que se lea
- **T-01** — Mensaje global de error con tildes («aplicación», «página»)
- **T-02** — Migas de pan y botón «Menú» con objetivo táctil de 44 px en el móvil
- **T-03** — Anillo de foco visible en el botón del avatar

**Hallazgos 🟠 que esta fase debe cerrar**: A3-01, A5a-02.

### Notas de F2 para esta fase
- Esta fase **toca componentes que usan otros módulos de la intranet**: cada cambio se verifica, además de en pagos, en al menos una pantalla fuera de pagos que use ese componente.
- A4-P04 se aprobó con la opción B (solo contraste, sin pasar a guion tenue): se resuelve junto con A4-P09.
- A3-P10, y las partes de paginador/selector de A5a-P10, A5b-P03/P09 y C2-P06, comparten componente: aquí solo va el componente; lo específico de cada pantalla queda en su fase.
- Contraste mínimo 4.5:1 para texto (ver `reference/a11y.md`).

## Out of scope

- Cualquier mejora que no esté en la lista de arriba (aunque aparezca en el artifact): sin aprobación explícita no entra.
- Cambios de BE, contratos y reglas de dinero (recargo, mínimo, reparto, anulación, corte).
- Mejoras aprobadas de **otras fases** (si se cruzan, coordinar por brief; un archivo, un agente).
- Los pedidos de BE (BE-02, BE-03, BE-04): están fuera del plan.

## Regla de parada

Si una mejora de esta fase exige BE o un contrato, **no se implementa**: se registra como pedido de BE en «Decisiones de mejoras» y se avisa al usuario. Si una propuesta rozara lo que un rol ve u opera más allá de lo ya decidido, parar y preguntar.

## Criterio de cierre

- [ ] Cada mejora de la lista implementada, o con su razón registrada si se descartó al investigar.
- [ ] Los 🟠 A3-01 y A5a-02 resueltos con la misma medición que los detectó (contraste calculado); los componentes compartidos verificados dentro y fuera de pagos; ninguna regresión visible en otros módulos.
- [ ] Verificado en vivo con la misma observación que detectó el hallazgo, a escritorio y a 375 px, con antes y después.
- [ ] `lint`, `build` y tests en verde; tests nuevos para la lógica que cambió.
- [ ] Sin cambios fuera del alcance; `Qué NO cambia` respetado (verificado con el rol afectado).
- [ ] Plan y maestro actualizados al cerrar (estado de la fase).

## Siguiente

La fase siguiente del plan según su `depends_on` (ver tabla de fases) y, al final, Fcierre (990).

---

## Notas de ejecución (ADR-0006: el *cómo* descubierto, 2026-11-27)

**Worktree**: `WT/educa-web/978-fe-f12-f4-componentes-contraste-compartidos` · rama `chat/978-fe-f12-f4-componentes-contraste-compartidos` (sin commit aún).
**Decisión del usuario (contraste)**: corregir en el **token global**, no por módulo ni por componente.

| Mejora | Cómo quedó |
|---|---|
| T-01 | `shared/constants/ui-error-messages.ts`: «aplicación», «validación», «página». |
| E1-P07 | `page-header.component.html/.scss`: `h2` → `h1` (+ spec nuevo). |
| E1-P08 | `intranet-layout.component.html`: enlace `.skip-link` + `<main id="main-content" tabindex="-1">`; estilos al final de su `.scss`. El `href="#…"` se intercepta (`preventDefault` + `focus()`) por el `<base href>` de Angular. |
| A3-P10 | `edu-paginator.ts`: `aria-label` en 4 botones de navegación, páginas («Página N», `aria-current`) y selector («Filas por página») (+ spec nuevo). |
| C1-P07 | `edu-datepicker`: input `ariaLabel` nuevo; áreas de 44 px vía `::after` en limpiar/calendario; `parametros-anio` pasa el nombre. |
| Tokens (A5a-P04, A5b-P02, C2-P05, A3-P01 base) | `styles.scss`: `--text-color-secondary` `#64748b` → `#475569`; `tokens.css`: `--eduui-text-muted-color` (claro) → `surface-600`; botones `outlined`/`text` secundarios usan `--eduui-text-muted-color`. |
| A5a-P02 | `edu-button.scss`: `outlined`/`text` primarios usan `--eduui-primary-strong-color` (emerald-700). |
| A3-P01 | `cobranza-conteos`: `.chip--total small { color: inherit }` (blanco sobre azul). |
| A4-P09 / A4-P04 | `meses-pagados-celda.scss`: icono = estado mezclado 60 % con negro (oscuro: color original); «Sin cargo»/«No aplica» heredan el token oscurecido (opción B, sin cambio de forma). |
| C1-P03 | `configurar-anio.component.scss`: `.acciones edu-button` fuerza primary-700/hover emerald-800 (acotado: el botón sólido primario global sigue en emerald-500, 2,5:1 — **pendiente decidir si se corrige global**). |
| C3-P07 | `edu-message.ts` (claro): info sky-700, success green-800, warn yellow-700, danger red-700. |
| T-02 | `mobile-menu`: hamburguesa 44×44; migas clicables `min-height: 44px` ≤ 840 px. |
| T-03 | `user-profile-menu.scss`: `:focus-visible` con `outline` 2 px `--eduui-focus-ring-color` (antes `box-shadow` celeste ≈1,4:1). |

**Validación**: `vitest` (edu-ui, intranet/shared, constants, pagos) ✅ 105 archivos / 1164 tests · `ng lint` ✅ 0 errores · `ng build --configuration development` ✅.
**Falta**: verificación en vivo (escritorio + 375 px, antes/después, contraste medido, una pantalla fuera de pagos por componente compartido) y actualizar plan/maestro al cerrar.

### Verificación en vivo (2026-11-27, local `:4201` + BE `:5139`, `UseTestEnv=True`, admin de prueba)

Contraste calculado en el navegador (composición alfa sobre fondos reales; los iconos vía canvas porque `color-mix` devuelve `color(srgb …)`).

| Hallazgo | Antes | Después |
|---|---|---|
| A3-01 frase de tarjeta seleccionada (azul) | 1,41 | **6,7** (otras tarjetas 4,64–6,53) |
| A5a-02 «Confirmar en bloque…» | 2,19 | **4,73** |
| A5a-04 / A5b-02 encabezados de tabla | 3,71 | **5,9** (pie del paginador 6,53) |
| C1-P03 / C2-P05 ayudas y texto secundario | 3,5–4,2 | **6,53** |
| A4-P09 iconos de estado (Meses pagados) | — | **4,43–6,29** (mín. 3:1); texto 6,5–8,0 |
| E1-P07 `h1` | 0 | **1** por página, 24 px (sin heredar 48 px global), 0 `h2` en `.page-header` |
| A3-P10 paginador | sin nombres | 4 botones + «Página N» + «Filas por página» |
| C1-P07 datepicker | 16–20 px, sin nombre | área **44×44**, `aria-label` «Fecha inicial del sistema» |
| E1-P08 skip link | no existía | 1.er `Tab` lo enfoca y lo muestra; `Enter` enfoca `main#main-content` sin cambiar la URL |
| T-03 avatar | sombra celeste ≈1,4:1 | `outline` 2 px `rgb(4,120,87)` |
| T-02 (iframe 375 px) | ~18 / 40 px | migas **44 px**, hamburguesa **44×44**, sin scroll horizontal |

Fuera de pagos (`/intranet/admin/usuarios`): `h1` 24 px, paginador con nombres, secundarios ≥ 7,6:1, sin scroll horizontal. «Guardar parámetros» deshabilitado (2,28) queda exento.
**No verificado**: capturas de pantalla (el renderer de la pestaña no respondió a `captureScreenshot`; todo se midió por DOM/JS), T-01 (cadena de texto cubierta por inspección, no se forzó el error), modo oscuro, y el «antes» se tomó de los hallazgos de F1, no se re-midió en `main`.

### Pendientes y hallazgos al cierre
- **Decisión abierta**: el botón sólido primario global (`edu-button` severity primary) sigue en emerald-500 con texto blanco ≈2,5:1; solo «Generar N cargos» quedó corregido (acotado en `configurar-anio.component.scss`). Cambiarlo global altera el verde de todos los botones principales de la intranet → decidir en Fcierre (990) o con el usuario.
- **Tests rojos preexistentes** (fallan igual en `main` sin estos cambios, no tocados): `salones-admin.component.spec.ts` (2, «Reabrir periodo (dev)») y `crosschex-sync-banner.component.spec.ts` (1, «QUEUED → …Encolando sincronización…»; recibe el mensaje de «No hay avance», parece depender de la fecha). Suite completa: 5138 ✅ / 3 ❌ preexistentes.
- `ng lint`: 0 errores (warnings preexistentes).
