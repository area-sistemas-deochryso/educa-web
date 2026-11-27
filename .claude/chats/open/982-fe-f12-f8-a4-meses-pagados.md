---
exclusive: false
isolation: worktree
touches:
  - src/app/features/intranet/pages/admin/pagos/meses-pagados/**
  - .claude/plan/pulido-ux-pagos.md
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend, branch `main`). **Solo FE**: sin cambios de BE ni de contratos.
> **Plan**: [`plan/pulido-ux-pagos.md`](../../plan/pulido-ux-pagos.md) (F12) · **Fase**: F8 — A4 · Meses pagados · **Creado**: 2026-11-27 · **Estado**: ⏳ pendiente arrancar.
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

- [ ] Cada mejora de la lista implementada, o con su razón registrada si se descartó al investigar.
- [ ] Los 🟠 A4-01, A4-02 y A4-03 resueltos con la misma observación de F1; R1 de «ver un salón y cobrar a quien está vencido» baja respecto de la medición base.
- [ ] Verificado en vivo con la misma observación que detectó el hallazgo, a escritorio y a 375 px, con antes y después.
- [ ] `lint`, `build` y tests en verde; tests nuevos para la lógica que cambió.
- [ ] Sin cambios fuera del alcance; `Qué NO cambia` respetado (verificado con el rol afectado).
- [ ] Plan y maestro actualizados al cerrar (estado de la fase).

## Siguiente

La fase siguiente del plan según su `depends_on` (ver tabla de fases) y, al final, Fcierre (990).
