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
> **Plan**: [`plan/pulido-ux-pagos.md`](../../plan/pulido-ux-pagos.md) (F12) · **Fase**: F4 — Componentes, contraste y accesibilidad compartidos · **Creado**: 2026-11-27 · **Estado**: ⏳ pendiente arrancar.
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
