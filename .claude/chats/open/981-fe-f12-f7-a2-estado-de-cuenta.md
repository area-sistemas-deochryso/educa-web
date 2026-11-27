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
> **Plan**: [`plan/pulido-ux-pagos.md`](../../plan/pulido-ux-pagos.md) (F12) · **Fase**: F7 — A2 · Estado de cuenta (crea el patrón de tarjeta móvil) · **Creado**: 2026-11-27 · **Estado**: ⏳ pendiente arrancar.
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

- [ ] Cada mejora de la lista implementada, o con su razón registrada si se descartó al investigar.
- [ ] Los 🟠 A2-01 y A2-02 resueltos y verificados a 375 px; el patrón de tarjeta existe como componente reutilizable y documentado para las fases siguientes; R1 de «consultar y corregir un alumno» no empeora.
- [ ] Verificado en vivo con la misma observación que detectó el hallazgo, a escritorio y a 375 px, con antes y después.
- [ ] `lint`, `build` y tests en verde; tests nuevos para la lógica que cambió.
- [ ] Sin cambios fuera del alcance; `Qué NO cambia` respetado (verificado con el rol afectado).
- [ ] Plan y maestro actualizados al cerrar (estado de la fase).

## Siguiente

La fase siguiente del plan según su `depends_on` (ver tabla de fases) y, al final, Fcierre (990).
