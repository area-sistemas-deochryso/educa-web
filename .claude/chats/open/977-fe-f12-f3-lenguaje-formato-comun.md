---
exclusive: false
isolation: worktree
touches:
  - src/app/features/intranet/pages/admin/pagos/**
  - src/app/features/intranet/pages/estudiante/mis-pagos/**
  - .claude/plan/pulido-ux-pagos.md
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend, branch `main`). **Solo FE**: sin cambios de BE ni de contratos.
> **Plan**: [`plan/pulido-ux-pagos.md`](../../plan/pulido-ux-pagos.md) (F12) · **Fase**: F3 — Lenguaje y formato comunes del módulo · **Creado**: 2026-11-27 · **Estado**: ⏳ pendiente arrancar.
> **MODO SUGERIDO**: /design → /execute → /validate — `/design` primero porque hay decisiones de diseño por mejora; luego `/execute` y `/validate`.
> **modules**: `payments`, `ui`
> **depends_on**: F2 (verificar que esas fases estén cerradas antes de arrancar)
> **Worktree**: sí (`/wt-new`, con junction de `node_modules`). Levantar FE/BE para verificar en vivo no se hace en el checkout principal.

---

# F12 · F3 — Lenguaje y formato comunes del módulo

## Objetivo

Una sola utilidad para escribir los conceptos con tilde (Matrícula, Inscripción, Pensión, Útiles) y una sola para dar formato a importes y cantidades («S/ 320.00», «2,604»), aplicadas en las 10 pantallas del módulo. La etiqueta del concepto se resuelve en el front (el origen en BE, BE-01, no se eligió). Es la base de las demás fases: ninguna pantalla debe volver a inventar su propio formato.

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

- **E1-P03** — Escribir con tilde los nombres de concepto
- **A1-P04** — Un solo formato para los importes
- **A1-P08** — Concepto con tilde también en el reparto: «Pensión»
- **A2-P07** — Aplicar aquí las tildes y el formato de importe ya aprobados
- **A5a-P08** — Conceptos con tilde: «Pensión», «Matrícula», «Inscripción»
- **A5b-P08** — Conceptos con tilde: «Matrícula» e «Inscripción»
- **C2-P07** — Conceptos con tilde: «Matrícula» y «Pensión»
- **C1-P05** — Cifras con el mismo formato: «S/ 320.00» en todas partes y «2,604» con separador de miles

**Hallazgos 🟠 que esta fase debe cerrar**: ninguno (resuelve 🟡/⚪).

### Notas de F2 para esta fase
- E1-P03, A1-P04 y A1-P08 se solapan: una sola utilidad de concepto con tilde. A2-P07 no crea nada nuevo, aplica estas tres.
- C1-P05 (formato de cifras) cruza pantallas: se resuelve con la misma utilidad de formato que A1-P04, no con otra.
- No cambia qué importes se muestran ni cuándo: un cargo «sin dato» sigue sin monto (`INV-PG17`).

## Out of scope

- Cualquier mejora que no esté en la lista de arriba (aunque aparezca en el artifact): sin aprobación explícita no entra.
- Cambios de BE, contratos y reglas de dinero (recargo, mínimo, reparto, anulación, corte).
- Mejoras aprobadas de **otras fases** (si se cruzan, coordinar por brief; un archivo, un agente).
- Los pedidos de BE (BE-02, BE-03, BE-04): están fuera del plan.

## Regla de parada

Si una mejora de esta fase exige BE o un contrato, **no se implementa**: se registra como pedido de BE en «Decisiones de mejoras» y se avisa al usuario. Si una propuesta rozara lo que un rol ve u opera más allá de lo ya decidido, parar y preguntar.

## Criterio de cierre

- [ ] Cada mejora de la lista implementada, o con su razón registrada si se descartó al investigar.
- [ ] Ninguna pantalla del módulo muestra un concepto sin tilde ni un importe con otro formato; las dos utilidades tienen tests; verificado en vivo, a escritorio y a 375 px, en las pantallas donde cambia el texto.
- [ ] Verificado en vivo con la misma observación que detectó el hallazgo, a escritorio y a 375 px, con antes y después.
- [ ] `lint`, `build` y tests en verde; tests nuevos para la lógica que cambió.
- [ ] Sin cambios fuera del alcance; `Qué NO cambia` respetado (verificado con el rol afectado).
- [ ] Plan y maestro actualizados al cerrar (estado de la fase).

## Siguiente

La fase siguiente del plan según su `depends_on` (ver tabla de fases) y, al final, Fcierre (990).
