---
exclusive: false
isolation: worktree
touches:
  - .claude/plan/pulido-ux-pagos.md
  - .claude/plan/pulido-ux-pagos-hallazgos.md
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend). **Sin cambios de código de producto**: solo documentos y artifacts.
> **Plan**: [`plan/pulido-ux-pagos.md`](../../plan/pulido-ux-pagos.md) (F12) · **Fase**: F1 — auditoría con rúbrica · **Creado**: 2026-11-26 · **Estado**: ✅ cerrado 2026-11-27.
> **MODO SUGERIDO**: `/investigate` (recorrer y medir) y luego publicar un artifact por página. **No** pasar a `/execute`: F1 no implementa nada.
> **modules**: `payments`, `ui`
> **depends_on**: — (primer paso: confirmar qué está desplegado, ver «Pre-work»)
> **Worktree**: sí (`/wt-new`, con junction de `node_modules`). Levantar FE/BE para verificar en vivo **no** se hace en el checkout principal de `educa-web`.

---

# F12 · F1 — Auditoría del módulo de pagos con rúbrica y propuestas por página

## Objetivo

Dejar, para cada página del módulo de pagos, (a) cómo está hoy medido con la rúbrica R1-R8 del plan, y (b) un **artifact con mejoras propuestas** que el usuario aprobará en F2. **No se cambia nada del producto y no se decide nada por el usuario.**

## Pre-work

1. **Leer** el plan completo: `plan/pulido-ux-pagos.md` (rúbrica R1-R8, severidades, alcance de roles y flujos, regla «Propuesta por página», «Qué NO cambia»).
2. **Confirmar el estado desplegado** antes de auditar: el brief 962 (pulido de pagos) y el 971 («Mis pagos») pasaron a `awaiting-prod/`. Se auditan los dos como parte del alcance, sin asumirlos correctos. Anotar en el documento de hallazgos de qué commit se parte.
3. **Invariantes que el pulido no puede romper**: `educa-coord/invariants/pagos.md` (`INV-PG17` «sin dato» se ve «En revisión» sin monto, `INV-PG18` sin portal de apoderado, `INV-PG19` matriz de meses pagados) e `INV-EX01`.
4. **Referencias de diseño**: `reference/design-system.md`, `reference/a11y.md`, `reference/eduui.md` (fuente única en `educa-web`, no en `educa-libs`), `reference/skeletons.md`, `reference/templates.md`.
5. **Reglas de entorno** (`educa-coord/.claude/rules/browsing.md`): la URL pública `educa.com.pe/intranet` es **solo lectura**; cualquier prueba con mutación va en local con `UseTestEnv: true` (BBDD de TEST). Confirmar `UseTestEnv: true` en el `appsettings` de `Educa.API` antes de cada paso. Login: el switcher de sesión de `/intranet/login`, sin tipear credenciales.
6. **Entrar como Estudiante** en local: usar los datos de TEST que dejó 970 (estudiantes 283 y 284, hermanos con el pago de familia `id 19`, y 285 ajeno). No tipear contraseñas reales.
7. **Cosas a ignorar en la auditoría** (no son defectos del producto): paneles de debug y llave inglesa solo-localhost (diff `environment.ts` vs `environment.development.ts`), el FAB «Acciones» (es intencional), logs/JSON visible en el dev server.
8. **Trampas de la verificación en navegador**: usar referencias de elemento y no coordenadas (el viewport cambia entre llamadas); si Chrome está en ventana oculta, forzar frames antes de concluir «falta en el DOM»; para móvil, login en la pestaña y luego iframe de 375 px (el viewport real no se achica); «medir tiempos» es ms reales (click real + network/performance API), no percepción.

## Scope

### 1. Confirmar la lista de páginas y flujos
Recorrer el módulo y confirmar contra las pantallas reales la lista de la hipótesis del plan (E1, A1-A5, C1-C3): qué es página propia y qué es pestaña o diálogo dentro de otra, y qué roles acceden a cada una (Estudiante; Asistente Administrativo por usuario; Director y Administrador por rol). Corregir la tabla de alcance del plan si algo no coincide. Candidatas de partida: Mis pagos, Registrar pago, Estado de cuenta (buscador y detalle), Panel de cobranza, Quiénes deben, Foto a una fecha, Meses pagados, Sin dato, Consistencia, Configurar año, Importar, Oferta de matrícula.

### 2. Auditar cada página con la rúbrica
Para cada página, con un **recorrido de usuario nuevo** (sin ayuda):
- **R1**: contar clics y pantallas hasta completar la tarea principal; esa es la **medición base** que el cierre del plan comparará. Dejar el recorrido exacto escrito para repetirlo.
- **R2-R5, R8**: revisión de obviedad, estados (vacío, cargando, error, éxito: **forzar cada uno** en local), orden/limpieza, lenguaje (ningún `INV-*` ni jerga interna) y consistencia con el sistema de diseño.
- **R6**: escritorio y 375 px (iframe tras login). En «Mis pagos» es prioridad.
- **R7**: recorrido solo con teclado, foco visible, contraste, etiquetas.
- Registrar cada hallazgo con id estable (`<flujo>-NN`), criterio violado, severidad (🔴/🟠/🟡/⚪) y evidencia reproducible (pasos y captura).

### 3. Documento de hallazgos
Crear `plan/pulido-ux-pagos-hallazgos.md` con: commit de partida; tabla de páginas (con «sin hallazgos» si aplica); tabla de hallazgos por severidad; mediciones base de R1 por flujo; **solapes** con P98, P110 y P84 (anotar, no duplicar ni absorber); hallazgos que exigirían BE (anotados aparte, **fuera** del plan).

### 4. Un artifact por página (propuesta de mejoras)
Para **cada** página, publicar un artifact privado (`Artifact`, cargando antes la skill `artifact-design`) con:
- **Cómo está hoy**: captura o descripción del recorrido, medición base de R1 y los criterios R1-R8 que falla.
- **Mejoras propuestas**: cada una con id estable (`A1-03`), criterio que mejora, severidad, cambio concreto, efecto esperado (clics, texto, orden) y **una alternativa con su costo** cuando haya más de una forma razonable.
- **Cómo quedaría**: maqueta o descripción visual (escritorio y 375 px).
- **Decisión por mejora**: aprobar / descartar / dejar para después. Es una casilla para que el usuario decida; **no** viene marcada.
- Marcar toda propuesta que roce lo que un rol ve u opera (regla «Qué NO cambia») para que el usuario decida aparte.

Registrar el enlace de cada artifact en el documento de hallazgos. Los artifacts son material de decisión: la fuente de verdad de lo aprobado será el plan (lo registra F2).

## Out of scope

- **Implementar cualquier mejora** o tocar código de producto. Si algo es un bug evidente que bloquea, anotarlo como hallazgo 🔴 y abrir brief aparte.
- Decidir qué mejoras entran: es de F2 y del usuario. **Esperar su aprobación.**
- Reglas de dinero y cambios de BE o contrato.
- Otros módulos de la intranet y el motion (F10/F11).
- Resolver defectos que destape el brief 972 (operativa de «Mis pagos»); si aparecen, entran aquí como hallazgo.

## Regla de parada

Si hay duda, hallazgo crítico (por ejemplo, un rol viendo datos que no debe), contradicción con un `INV-*` o algo sospechoso: **detener y consultar**. Nunca adivinar hacia adelante. Un hallazgo que muestre un dato de otra cuenta es un bloqueo de producto y se reporta de inmediato, aparte del resto.

## Criterio de cierre

- [x] Lista de páginas y flujos confirmada contra las pantallas reales; tabla de alcance del plan corregida si hizo falta.
- [x] **Todas** las páginas del alcance tienen fila en el documento de hallazgos (aunque sea «sin hallazgos») y cada flujo tiene su medición base de R1 con el recorrido escrito.
- [x] Estados vacío, cargando, error y éxito **forzados y observados** (no supuestos) en cada página donde apliquen.
- [x] Revisión a 375 px hecha en cada página; recorrido con teclado hecho.
- [x] **Un artifact por página** publicado y enlazado; ninguna casilla de decisión marcada.
- [x] Solapes con P98/P110/P84 anotados; hallazgos que exigen BE anotados aparte.
- [x] Cero cambios de código de producto (`git status` solo muestra los documentos de `.claude/plan/`).
- [x] **El usuario fue avisado de que los artifacts esperan su revisión** (la aprobación ocurre en F2, brief 976).

## Siguiente

Brief **976** (F2): revisar los artifacts con el usuario, registrar sus decisiones y definir las fases de ejecución.

## Cierre (2026-11-27)

- 10 páginas auditadas (E1, A1–A5b, C1–C3) con artifacts privados; entre 9 y 13 hallazgos por página en las de admin (0 críticos en el módulo); decisiones del usuario registradas en §8 del documento de hallazgos (todas «opción A» salvo A4-P04 = B).
- BE-only anotado: BE-01, BE-02, BE-03. Pendiente para F2 (976): contrastar P98/P110/P84 (planes no encontrados) y confirmar si A3-P04 exige BE.
- Límites: sin mutaciones (altas y generación simuladas en el navegador); Consistencia inicial, éxito de Importar y generación de Configurar año solo verificados en código.
