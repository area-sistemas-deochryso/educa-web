---
exclusive: false
isolation: worktree
touches:
  - src/app/features/intranet/pages/admin/pagos/registrar-pago/**
  - .claude/plan/pulido-ux-pagos.md
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend, branch `main`). **Solo FE**: sin cambios de BE ni de contratos.
> **Plan**: [`plan/pulido-ux-pagos.md`](../../plan/pulido-ux-pagos.md) (F12) · **Fase**: F6 — A1 · Registrar pago · **Creado**: 2026-11-27 · **Estado**: ⏳ pendiente arrancar.
> **MODO SUGERIDO**: /design → /execute → /validate — `/design` primero porque hay decisiones de diseño por mejora; luego `/execute` y `/validate`.
> **modules**: `payments`, `ui`
> **depends_on**: F3, F4, F5 (verificar que esas fases estén cerradas antes de arrancar)
> **Worktree**: sí (`/wt-new`, con junction de `node_modules`). Levantar FE/BE para verificar en vivo no se hace en el checkout principal.

---

# F12 · F6 — A1 · Registrar pago

## Objetivo

Que registrar un pago sea obvio y seguro para el cajero: ver lo que debe el alumno en cuanto se lo elige, que «Registrar otro pago» no arrastre los datos del anterior, una pantalla de éxito que diga qué se registró, el reparto entre hermanos explicado o propuesto solo, y el formulario cómodo a 375 px.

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

- **A1-P01** — Mostrar lo que debe el alumno en cuanto se lo elige
- **A1-P02** — Que «Registrar otro pago» no arrastre los datos del pago anterior
- **A1-P03** — Una pantalla de éxito que diga qué se registró
- **A1-P05** — Explicar que los hermanos van marcados, o marcar solo al alumno
- **A1-P06** — Comprobante: que «S/N» no se duplique al escribir
- **A1-P07** — Formulario cómodo a 375 px: sin botón encima y con el error a la vista
- **A1-P09** — Marcar los campos obligatorios para lectores de pantalla
- **A1-P10** — No repetir el nombre del alumno cuando paga uno solo
- **A1-P11** — Proponer el reparto solo, sin un clic obligatorio

**Hallazgos 🟠 que esta fase debe cerrar**: A1-01, A1-02.

### Notas de F2 para esta fase
- A1-P01, A1-P02, A1-P05 y A1-P11 **tocan cómo cobra el cajero** («decidir aparte»): el usuario eligió la opción A en las cuatro (2026-11-26).
- A1-P02 se aprobó, por lo que el arrastre de datos del pago anterior se considera no intencional.
- A1-P07 comparte patrón (pie fijo, objetivos de 44 px) con A2-P02/P08: esta fase lo define y la siguiente lo reutiliza.
- No cambia las reglas de dinero (recargo, mínimo, reparto): solo cómo se muestran y se recorren.

## Out of scope

- Cualquier mejora que no esté en la lista de arriba (aunque aparezca en el artifact): sin aprobación explícita no entra.
- Cambios de BE, contratos y reglas de dinero (recargo, mínimo, reparto, anulación, corte).
- Mejoras aprobadas de **otras fases** (si se cruzan, coordinar por brief; un archivo, un agente).
- Los pedidos de BE (BE-02, BE-03, BE-04): están fuera del plan.

## Regla de parada

Si una mejora de esta fase exige BE o un contrato, **no se implementa**: se registra como pedido de BE en «Decisiones de mejoras» y se avisa al usuario. Si una propuesta rozara lo que un rol ve u opera más allá de lo ya decidido, parar y preguntar.

## Criterio de cierre

- [ ] Cada mejora de la lista implementada, o con su razón registrada si se descartó al investigar.
- [ ] Los 🟠 A1-01 y A1-02 resueltos y verificados con el mismo recorrido de F1; R1 de «registrar un pago» no empeora; estados forzados (vacío, cargando, error, éxito) revisados a escritorio y a 375 px.
- [ ] Verificado en vivo con la misma observación que detectó el hallazgo, a escritorio y a 375 px, con antes y después.
- [ ] `lint`, `build` y tests en verde; tests nuevos para la lógica que cambió.
- [ ] Sin cambios fuera del alcance; `Qué NO cambia` respetado (verificado con el rol afectado).
- [ ] Plan y maestro actualizados al cerrar (estado de la fase).

## Siguiente

La fase siguiente del plan según su `depends_on` (ver tabla de fases) y, al final, Fcierre (990).
