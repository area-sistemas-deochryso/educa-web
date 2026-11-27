---
exclusive: false
isolation: worktree
touches:
  - src/app/features/intranet/pages/admin/pagos/pagos-shell/**
  - src/app/features/intranet/pages/admin/pagos/pagos.routes.ts
  - src/app/features/intranet/shared/components/**
  - .claude/plan/pulido-ux-pagos.md
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend, branch `main`). **Solo FE**: sin cambios de BE ni de contratos.
> **Plan**: [`plan/pulido-ux-pagos.md`](../../plan/pulido-ux-pagos.md) (F12) · **Fase**: F5 — Navegación del módulo en dos grupos · **Creado**: 2026-11-27 · **Estado**: ✅ implementado y verificado en local 2026-11-27 (rama `chat/979-fe-f12-f5-navegacion-pagos-dos-grupos`, pendiente `/wt-merge`).
> **Validación prod**: ⏳ pendiente desde 2026-11-27 — mirar ya desplegado: la tira de pagos en dos grupos («Operación» / «Configuración») a 1179 px y a 375 px (con la activa a la vista), las migas con el nombre real en Meses pagados, Consistencia, Configurar año e Importar, y que el rol Estudiante/otros siguen sin ver el módulo (permisos sin tocar).
> **MODO SUGERIDO**: /design → /execute → /validate — `/design` primero porque hay decisiones de diseño por mejora; luego `/execute` y `/validate`.
> **modules**: `payments`, `ui`
> **depends_on**: F4 (verificar que esas fases estén cerradas antes de arrancar)
> **Worktree**: sí (`/wt-new`, con junction de `node_modules`). Levantar FE/BE para verificar en vivo no se hace en el checkout principal.

---

# F12 · F5 — Navegación del módulo en dos grupos

## Objetivo

Que las 8 pestañas de pagos dejen de desbordar reagrupándolas en dos grupos, «Operación» (la gestión diaria) y «Configuración» (año, importación y similares), y que las migas de pan muestren el nombre real de cada pantalla. **Qué pestaña va en cada grupo y cómo se nombran lo decide el usuario en la fase `/design`; no se asume.** Cambia cómo se llega a cada pantalla, no qué ve ni qué opera cada rol: los permisos por pestaña no se tocan.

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

- **T-04** — Migas de pan con el nombre real de la pestaña (Meses pagados, Consistencia, Configurar año, Importar)
- **T-05** — Las 8 pestañas de pagos no caben: reagrupar en dos grupos «Operación» y «Configuración»

**Hallazgos 🟠 que esta fase debe cerrar**: ninguno (resuelve 🟡/⚪).

### Notas de F2 para esta fase
- Cambia el recorrido de acceso a pantallas: hay que **volver a medir R1** (clics hasta cada pantalla) y compararlo con la medición base de F1 para que no empeore.
- No se agregan entradas al menú de la intranet ni se cambia qué entradas ve cada rol.
- Va antes de las fases de pantalla para que estas se verifiquen ya con la navegación final.

## Out of scope

- Cualquier mejora que no esté en la lista de arriba (aunque aparezca en el artifact): sin aprobación explícita no entra.
- Cambios de BE, contratos y reglas de dinero (recargo, mínimo, reparto, anulación, corte).
- Mejoras aprobadas de **otras fases** (si se cruzan, coordinar por brief; un archivo, un agente).
- Los pedidos de BE (BE-02, BE-03, BE-04): están fuera del plan.

## Regla de parada

Si una mejora de esta fase exige BE o un contrato, **no se implementa**: se registra como pedido de BE en «Decisiones de mejoras» y se avisa al usuario. Si una propuesta rozara lo que un rol ve u opera más allá de lo ya decidido, parar y preguntar.

## Criterio de cierre

- [ ] Cada mejora de la lista implementada, o con su razón registrada si se descartó al investigar.
- [ ] Ninguna pestaña queda cortada u oculta a 1179 px ni a 375 px; la pestaña activa siempre a la vista; las migas dicen el nombre real en las 8 pantallas; R1 de acceso no empeora en ninguna pantalla; cada rol sigue viendo exactamente lo mismo que antes.
- [ ] Verificado en vivo con la misma observación que detectó el hallazgo, a escritorio y a 375 px, con antes y después.
- [ ] `lint`, `build` y tests en verde; tests nuevos para la lógica que cambió.
- [ ] Sin cambios fuera del alcance; `Qué NO cambia` respetado (verificado con el rol afectado).
- [ ] Plan y maestro actualizados al cerrar (estado de la fase).

## Siguiente

La fase siguiente del plan según su `depends_on` (ver tabla de fases) y, al final, Fcierre (990).

---

## Diseño y ejecución (chat 979, 2026-11-27)

**Decisiones del usuario (`/design`)**: reparto 5 + 3 — «Operación»: Panel de cobranza, Registrar pago, Meses pagados, Estado de cuenta, Sin dato · «Configuración»: Consistencia, Configurar año, Importar. Forma: dos filas apiladas con rótulo, una sola tira que parte en líneas (sin scroll horizontal).

**Cómo quedó (descubierto contra el código de hoy)**
- T-05 — `pagos-shell`: sigue siendo **una sola `edu-tabs`** (una tablist: roving tabindex y flechas recorren las 8). Dos `edu-tabs` habrían dejado el grupo sin pestaña activa fuera del teclado (todos sus botones con `tabindex=-1`). Los rótulos y la línea de cada grupo son `<span ngProjectAs="edu-tab" role="presentation">`; cada grupo es su propio `@for` de un solo `<edu-tab>` (un `@for` con varios nodos raíz no se proyecta). La tira se parte en líneas con `:host ::ng-deep .edu-tabs__list` (mismo recurso que `curso-hub`). Sin cambios en `edu-ui`.
- T-04 — las 4 pestañas sin entrada de menú declaran `data: { breadcrumbLabel }` en `pagos.routes.ts`; `intranet-layout` lo lee de la ruta hoja (`route-breadcrumb-label.ts`, usa `routeConfig.data`, no hereda del padre) y pisa el nombre del menú. No se agregaron entradas al menú ni cambió qué ve cada rol.
- R1: las 8 pestañas siguen a 1 clic entre sí (misma tablist), sin cambio frente a la medición base.

**Estado**: lint ✅ (archivos tocados) · build ✅ · tests ✅ (339 en shell/layout/configurar-anio; 19 nuevos). **Verificado en vivo** (FE del worktree en :4201 + BE `Development`/`UseTestEnv: true` en :5139, cuenta admin de prueba, solo lecturas, medido por JS; los screenshots dieron timeout dos veces):
- Escritorio 1178 px: dos líneas («Operación» 5 pestañas, «Configuración» 3), `overflow-x: visible`, `scrollWidth == clientWidth` (1105), ninguna pestaña fuera de la lista, una sola activa y con `tabindex=0`.
- 375 px (iframe): las 8 dentro del ancho (321 px), sin scroll propio de la tira, activa visible en horizontal. Costo: la tira mide 363 px de alto (6 líneas + 2 rótulos); en un viewport de 700 px la activa de «Configuración» queda bajo el pliegue sin hacer scroll vertical.
- T-04: clic en cada una de las 8 pestañas → miga «Administrador › Pagos › <nombre real>» y pestaña activa correcta en las 8 (antes 4 caían en «Panel de cobranza»).
- R1: las 8 pestañas a 1 clic entre sí (misma tablist), igual que la base de F1.
- Fuera de alcance, observado: a 375 px la página tiene 11 px de desborde horizontal por la tabla de «Consistencia» (502 px), no por las pestañas → fase de esa pantalla.
- Sin verificar: «antes» a 375 px medido de nuevo (se toma el del hallazgo T-05: 1325/324 px, 2 pestañas visibles); rol distinto de admin (permisos no tocados, la ruta padre sigue igual).

**Cierre**: sin compactar la tira en móvil (se dejó como estaba; si se quiere, mejora aparte). Suite completa: 5156 ✅ / 4 ❌ — 3 preexistentes en `main` (`salones-admin` ×2, `crosschex-sync-banner` ×1, ya registrados en el brief 978) y 1 propio (`edu-tabs-template-guard`, corregido y re-ejecutado en verde junto al shell; la suite completa no se repitió después). Se refinó `edu-tabs-template-guard.spec.ts` para aceptar hijos con `ngProjectAs="edu-tab"` y se agregó una nota en `reference/design-system.md` B12 (doc-watch).
