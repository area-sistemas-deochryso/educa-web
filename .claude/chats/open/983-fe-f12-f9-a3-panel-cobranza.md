---
exclusive: false
isolation: worktree
touches:
  - src/app/features/intranet/pages/admin/pagos/panel-cobranza/**
  - src/app/features/intranet/pages/admin/pagos/quienes-deben/**
  - src/app/features/intranet/pages/admin/pagos/foto-fecha/**
  - .claude/plan/pulido-ux-pagos.md
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend, branch `main`). **Solo FE**: sin cambios de BE ni de contratos.
> **Plan**: [`plan/pulido-ux-pagos.md`](../../plan/pulido-ux-pagos.md) (F12) · **Fase**: F9 — A3 · Panel de cobranza · **Creado**: 2026-11-27 · **Estado**: ⏳ pendiente arrancar.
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
