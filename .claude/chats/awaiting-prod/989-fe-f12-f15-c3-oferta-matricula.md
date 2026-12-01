---
exclusive: false
isolation: worktree
touches:
  - src/app/features/intranet/pages/admin/pagos/matricula-oferta/**
  - src/app/features/intranet/pages/admin/usuarios/**
  - src/app/features/intranet/pages/admin/salones/**
  - .claude/plan/pulido-ux-pagos.md
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend, branch `main`). **Solo FE**: sin cambios de BE ni de contratos.
> **Plan**: [`plan/pulido-ux-pagos.md`](../../plan/pulido-ux-pagos.md) (F12) · **Fase**: F15 — C3 · Oferta de matrícula · **Creado**: 2026-11-27 · **Estado**: ⏳ pendiente arrancar.
> **MODO SUGERIDO**: /design → /execute → /validate — `/design` primero porque hay decisiones de diseño por mejora; luego `/execute` y `/validate`.
> **modules**: `payments`, `ui`
> **depends_on**: F3, F4, F5 (verificar que esas fases estén cerradas antes de arrancar)
> **Worktree**: sí (`/wt-new`, con junction de `node_modules`). Levantar FE/BE para verificar en vivo no se hace en el checkout principal.

---

# F12 · F15 — C3 · Oferta de matrícula

> **Validación prod**: ⏳ pendiente desde 2026-12-01

## Objetivo

Que la oferta de matrícula se entienda desde sus dos puertas (Usuarios y Salones): «Generar» siempre a la vista en el móvil, error con «Reintentar», después de generar decir qué sigue y llevar ahí, foco que no se pierde y jerarquía y textos coherentes.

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

- **C3-P01** — En el móvil, «Generar» siempre a la vista y casilla de 44 px
- **C3-P02** — Error de la vista previa: qué hacer y un botón «Reintentar»
- **C3-P03** — Después de generar, omitir o cerrar: decir qué sigue y llevar ahí
- **C3-P05** — No perder el foco al aparecer la oferta y dejar el buscador limpio
- **C3-P06** — Usuarios: secciones distinguibles y avisar de que asignar salón abre la oferta
- **C3-P08** — Jerarquía y textos: el resumen no pesa más que el título, «Cerrar» cuando no hay nada que crear, mismo nombre en las dos puertas

**Hallazgos 🟠 que esta fase debe cerrar**: ninguno (resuelve 🟡/⚪).

### Notas de F2 para esta fase
- La oferta vive en dos pantallas fuera de `pagos/` (Usuarios y Salones): **todo cambio se hace en las dos puertas a la vez**.
- C3-P03 añade un enlace a «Estado de cuenta» y un botón «Ir a Consistencia», visibles solo para quien ya ve la oferta (permiso de pagos).
- C3-P04 (ver cuánto se va a cobrar) **no está en esta fase**: exige BE (BE-03), se registra como pedido aparte.
- C3-P07 (contraste) se resolvió en F4.

## Out of scope

- Cualquier mejora que no esté en la lista de arriba (aunque aparezca en el artifact): sin aprobación explícita no entra.
- Cambios de BE, contratos y reglas de dinero (recargo, mínimo, reparto, anulación, corte).
- Mejoras aprobadas de **otras fases** (si se cruzan, coordinar por brief; un archivo, un agente).
- Los pedidos de BE (BE-02, BE-03, BE-04): están fuera del plan.

## Regla de parada

Si una mejora de esta fase exige BE o un contrato, **no se implementa**: se registra como pedido de BE en «Decisiones de mejoras» y se avisa al usuario. Si una propuesta rozara lo que un rol ve u opera más allá de lo ya decidido, parar y preguntar.

## Criterio de cierre

- [ ] Cada mejora de la lista implementada, o con su razón registrada si se descartó al investigar.
- [ ] Las dos puertas muestran el mismo flujo y los mismos textos; ningún usuario sin permiso de pagos ve los enlaces nuevos; verificado a 375 px.
- [ ] Verificado en vivo con la misma observación que detectó el hallazgo, a escritorio y a 375 px, con antes y después.
- [ ] `lint`, `build` y tests en verde; tests nuevos para la lógica que cambió.
- [ ] Sin cambios fuera del alcance; `Qué NO cambia` respetado (verificado con el rol afectado).
- [ ] Plan y maestro actualizados al cerrar (estado de la fase).

## Siguiente

La fase siguiente del plan según su `depends_on` (ver tabla de fases) y, al final, Fcierre (990).

---

## Notas de ejecución (2026-12-01)

**Estado**: implementado y validado (lint 0 errores, build OK, 5630 tests).

**Cómo quedó**
- El aviso «sin cargo» (con «Ir a Consistencia», 12 s) vive en `MatriculaOfertaComponent`; también salta al cerrar con X/Escape.
- Input nuevo `confirmacion`; `MatriculaOfertaResultado` ya no trae `sinCargo`.
- Nombre sin coma en las dos puertas (`nombreSinComa`).
- «Sección» en Usuarios: valor `salonId`, etiqueta `sección · sede · año`. Antes el valor era la letra y elegir la segunda «A» seleccionaba la primera.
- `EduAutoComplete.clear()/focus()` nuevos.
- `EduToast` pasa al top layer (`popover="manual"`): quedaba detrás de cualquier diálogo y el botón del aviso no se podía pulsar. **Afecta a todos los avisos de la intranet.**

**Verificado en vivo** (BBDD de TEST, escrituras simuladas parcheando `fetch`): Usuarios y Salones a escritorio; Salones en iframe de 375 px («Generar» en y=504 de 564, antes 602). El paso 2 de Usuarios no se midió a 375 px. El rol sin permiso de pagos no se probó en vivo (cubierto por tests).

**No visto**: artifact C3 (`artifact not found`); se siguió el documento del plan.

**Fuera de alcance, observado**: en modo oscuro el texto de los avisos emergentes sale negro (hereda `body`).

## ⚠️ Docs flagged for review (skipped)

<!-- doc-watch-skipped -->

| Doc | Disparador |
|---|---|
| reference/eduui.md | `shared/edu-ui/lib/toast/**`, `shared/edu-ui/lib/autocomplete/**` |
| reference/a11y.md, reference/design-system.md | plantillas y SCSS de la oferta, Usuarios y Salones |
| reference/testing.md | specs nuevos |
| reference/state-management.md | `matricula-oferta.facade.ts` |
| reference/dialogs-sync.md | `usuario-form-dialog.component.*` |
| educa-coord/invariants/matricula.md, estructura-academica.md | `matricula-oferta/**`, `salon-estudiantes-tab/**` |

