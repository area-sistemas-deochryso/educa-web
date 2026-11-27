---
exclusive: false
isolation: main
touches:
  - .claude/plan/pulido-ux-pagos.md
  - .claude/plan/pulido-ux-pagos-hallazgos.md
  - .claude/plan/maestro.md
  - .claude/chats/open/**
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend, branch `main`). Solo toca `.claude/` — **sin código de producto**. Abrir el chat nuevo en este repo.
> **Plan**: [`plan/pulido-ux-pagos.md`](../../plan/pulido-ux-pagos.md) (F12) · **Fase**: F2 — alineación y priorización · **Creado**: 2026-11-26 · **Estado**: ✅ cerrado 2026-11-27. **No arrancar hasta que 975 (F1) esté cerrado.**
> **MODO SUGERIDO**: `/ask` + `/design` — conversación con el usuario, página por página, y luego diseñar las fases de ejecución.
> **modules**: `payments`, `ui`
> **depends_on**: 975

---

# F12 · F2 — Revisión de propuestas con el usuario y definición de las fases de ejecución

## Objetivo

Que **el usuario decida** qué mejoras propuestas en F1 entran al plan, y convertir **solo lo aprobado** en las fases de ejecución F3…Fn, ordenadas por severidad. Sin aprobación explícita, nada entra.

## Pre-work

- Cerrado el brief 975: el documento `plan/pulido-ux-pagos-hallazgos.md` y **un artifact por página** (enlaces dentro del documento).
- Releer en el plan la regla «Propuesta por página» y la sección «Qué NO cambia».
- Si algún artifact no abre o está desactualizado respecto del documento de hallazgos, republicarlo antes de la revisión; no revisar de memoria.

## Scope

### 1. Revisión página por página
Con el usuario, en el orden de los hallazgos más severos primero:
- Mostrar el artifact de la página y confirmar la lectura: ¿lo que se midió coincide con lo que él ve y lo que dicen quienes operan el módulo? Dónde no coincide, corregir el hallazgo y no seguir de largo.
- Para **cada mejora propuesta**, registrar su decisión: **aprobada**, **descartada** o **diferida**, con la razón y la fecha. Si hay alternativa, registrar cuál eligió y por qué.
- Las mejoras que rocen lo que un rol ve u opera se discuten aparte y no se aprueban en bloque.
- Mejoras nuevas que el usuario sume durante la revisión se registran con id nuevo y pasan por la misma decisión.

### 2. Registrar las decisiones en el plan
Agregar a `plan/pulido-ux-pagos.md` una sección **«Decisiones de mejoras»**: una tabla con id, página, mejora, decisión, razón y fecha. **La fuente de verdad de lo aprobado es esta tabla**, no los artifacts.

### 3. Definir las fases F3…Fn
Con **solo lo aprobado**: agrupar por flujo o por afinidad, ordenar por severidad (🔴 antes que 🟠), anotar `depends_on` entre fases (por ejemplo, un componente compartido antes de las pantallas que lo usan). Escribirlas en el plan siguiendo su formato (intención y decisiones; sin rutas de archivos, firmas ni horas). Una fase = un brief = un chat. Corregir la fase «Fcierre» para que dependa de las fases definidas.

### 4. Materializar los briefs
Generar en `chats/open/` un brief por fase de ejecución y el de la fase de cierre, con la numeración global (revisar el último número en todos los repos y los manifiestos de worktree antes de numerar). Actualizar `plan/maestro.md` (índice, inventario y cola de F12) con las fases y los briefs.

## Out of scope

- **Implementar cualquier mejora** (es de F3…Fn).
- Aprobar por el usuario: ninguna decisión se infiere de su silencio ni de un «parece bien» genérico; si responde vago, pedir precisión.
- Cambios de BE, reglas de dinero, otros módulos.

## Regla de parada

Si una mejora aprobada exige BE o un contrato, **no entra al plan**: se registra aparte como pedido de BE y se avisa al usuario. Si la revisión cuestiona la rúbrica o el alcance, detener y decidir con el usuario antes de definir fases.

## Criterio de cierre

- [x] **Toda** mejora propuesta en F1 tiene su decisión (aprobada, descartada o diferida) con razón y fecha, en la sección «Decisiones de mejoras» del plan.
- [x] Las fases F3…Fn están en el plan, construidas únicamente con lo aprobado, ordenadas por severidad y con `depends_on`; el usuario aprobó el orden.
- [x] Un brief por fase de ejecución y uno de cierre en `chats/open/`, con numeración sin colisiones.
- [x] `plan/maestro.md` actualizado con las fases y los briefs.
- [x] Cero cambios de código de producto.

## Siguiente

Las fases F3…Fn (briefs que genera este chat), en el orden aprobado, y al final la fase de cierre con la re-medición de la rúbrica.
