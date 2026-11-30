---
exclusive: false
isolation: worktree
touches:
  - src/app/features/intranet/pages/estudiante/mis-pagos/**
  - src/app/features/intranet/pages/estudiante/**
  - .claude/plan/pulido-ux-pagos.md
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend, branch `main`). **Solo FE**: sin cambios de BE ni de contratos.
> **Plan**: [`plan/pulido-ux-pagos.md`](../../plan/pulido-ux-pagos.md) (F12) · **Fase**: F10 — E1 · Mis pagos (Estudiante) · **Creado**: 2026-11-27 · **Estado**: ✅ implementado 2026-11-30.
> **Validación prod**: ⏳ pendiente desde 2026-11-30 (verificar en prod con el rol Estudiante: acceso desde el inicio, importes sin tapar a 375 px, pago sin comprobante; y alumno con hermano / pago de familia, `INV-PG18`).
> **MODO SUGERIDO**: /design → /execute → /validate — `/design` primero porque hay decisiones de diseño por mejora; luego `/execute` y `/validate`.
> **modules**: `payments`, `ui`
> **depends_on**: F3, F4, F5 (verificar que esas fases estén cerradas antes de arrancar)
> **Worktree**: sí (`/wt-new`, con junction de `node_modules`). Levantar FE/BE para verificar en vivo no se hace en el checkout principal.

---

# F12 · F10 — E1 · Mis pagos (Estudiante)

## Objetivo

Que el estudiante, desde el celular, llegue a «Mis pagos» sin abrir el cajón de menú, lea sus importes sin que el botón flotante los tape, y vea cada pago con jerarquía clara y sin «Comprobante» vacío.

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

- **E1-P01** — Dar acceso a «Mis pagos» desde el inicio del Estudiante
- **E1-P02** — Que el botón flotante no tape los importes al final de la página
- **E1-P04** — No mostrar «Comprobante» cuando no hay número
- **E1-P05** — Estado vacío sin repetir el título de la página
- **E1-P06** — Ordenar la jerarquía de cada pago registrado

**Hallazgos 🟠 que esta fase debe cerrar**: E1-01.

### Notas de F2 para esta fase
- E1-P01 **toca lo que ve un rol** (el inicio del Estudiante): el usuario eligió la opción A, con cifras. Debe respetar `INV-PG17`: una cuota «en revisión» se muestra sin importe.
- Verificar siempre con el rol Estudiante, incluido un alumno con hermano y pago de familia (`INV-PG18`: solo su propia cuenta).
- Móvil es prioridad en esta pantalla (R6).

## Out of scope

- Cualquier mejora que no esté en la lista de arriba (aunque aparezca en el artifact): sin aprobación explícita no entra.
- Cambios de BE, contratos y reglas de dinero (recargo, mínimo, reparto, anulación, corte).
- Mejoras aprobadas de **otras fases** (si se cruzan, coordinar por brief; un archivo, un agente).
- Los pedidos de BE (BE-02, BE-03, BE-04): están fuera del plan.

## Regla de parada

Si una mejora de esta fase exige BE o un contrato, **no se implementa**: se registra como pedido de BE en «Decisiones de mejoras» y se avisa al usuario. Si una propuesta rozara lo que un rol ve u opera más allá de lo ya decidido, parar y preguntar.

## Criterio de cierre

- [ ] Cada mejora de la lista implementada, o con su razón registrada si se descartó al investigar.
- [ ] El 🟠 E1-01 resuelto: el acceso desde el inicio medido en clics y comparado con la base de F1; ningún importe tapado a 375 px; la cuenta de un estudiante nunca muestra datos de otro.
- [ ] Verificado en vivo con la misma observación que detectó el hallazgo, a escritorio y a 375 px, con antes y después.
- [ ] `lint`, `build` y tests en verde; tests nuevos para la lógica que cambió.
- [ ] Sin cambios fuera del alcance; `Qué NO cambia` respetado (verificado con el rol afectado).
- [ ] Plan y maestro actualizados al cerrar (estado de la fase).

## Siguiente

La fase siguiente del plan según su `depends_on` (ver tabla de fases) y, al final, Fcierre (990).

---

## Ejecución y verificación (2026-11-30)

**Implementado (cómo, descubierto contra el código de hoy)**
- **E1-P01**: widget `app-estudiante-pagos-widget` en el inicio (`cross-role/home-component/components/`), con `MisPagosFacade` (no el api service: la regla de capas lo prohíbe). Gate en `HomeComponent.showPagosWidget` = `isEstudiante` + capability `PAGOS_ESTUDIANTE_PAGE_API_VIEW`. Muestra deuda vencida y pendiente total (las mismas cifras que la pantalla) y el aviso de cuotas en revisión sin importes propios (`INV-PG17`). Si la consulta falla (red, «Ver como») queda el acceso sin cifras. Toca `home-component`, fuera de los `touches` del brief: inevitable, el acceso vive ahí.
- **E1-P02**: `:host { padding-bottom: calc(5.5rem + safe-area) }` en «Mis pagos».
- **E1-P04**: `detalleDePago()` en `mis-pagos.logic.ts`: «Comprobante N» solo con número (también oculta el solo-espacios).
- **E1-P05**: el vacío ya no usa `app-empty-state` (que repetía cabecera + título): bloque propio con mensaje y ayuda.
- **E1-P06**: importe 1.125rem en negrita; medio y comprobante 0.875rem secundario.
- Enlace «Ver mis pagos»: color de texto principal + subrayado (el azul de acento daba ~2.6:1 en tema oscuro).

**Verificación en vivo** (local, BBDD de TEST, estudiante creado en el brief 970; iframe 375 px y escritorio, `fetch` parchado para forzar estados)
- E1-01: del inicio a «Mis pagos» = **1 clic** (base F1: 3 clics + 1 scroll).
- E1-02: scroll al máximo a 375 px: botón flotante en `top 484`, último importe `bottom 438` → sin solape.
- E1-04: pago con comprobante vacío o en blanco → solo «Efectivo» / «Transferencia»; con número → «Yape · Comprobante B001-23».
- E1-05: vacío con un solo «Mis pagos».
- Cifras del widget = cifras de la pantalla (320 + 150 = 470, `INV-EX01`).
- Sin verificar en vivo: alumno con hermano y pago de familia (`INV-PG18`). El endpoint sale del token y el FE no cambió contrato, pero no se probó con esa cuenta.

**Validación**: lint ✅ · build (development) ✅ · tests ✅ (83 en las carpetas tocadas).
