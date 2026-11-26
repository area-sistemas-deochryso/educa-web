# F12 — Pulido de UX del módulo de pagos (todos los roles)

> **Creado**: 2026-11-26 · **Scope**: solo FE (`educa-web`). Sin cambios de BE ni de contratos.
> **Origen**: pedido del usuario (2026-11-26) — «mejorar aún más la interfaz: al terminar todo el plan la UI debe parecer obvia, fácil, ordenado, limpio, simple, sencillo, eficiente para los distintos flujos para los que fue planeada».
> **Decisiones del usuario (2026-11-26)**: (1) el cierre se mide con una **rúbrica por flujo**, no con opinión; (2) alcance = **todo el módulo de pagos, todos los roles con acceso, de Estudiante a Administrador**; (3) **independiente** de P98, P110 y P84 (solo se anotan solapes); (4) **solo FE**.

## Problema

El módulo de pagos creció por fases (P119, P123, P124) y cada una cerró con su propio criterio de «se entiende». El brief 962 ya pulió registrar pago, estado de cuenta y «sin dato» tras una revisión como usuario nuevo, pero fue un barrido puntual de tres pantallas. No hay una vara común que diga cuándo una pantalla del módulo está «obvia, simple y eficiente», ni una vista completa de todos los flujos juntos. Sin esa vara, «mejorar la UI» no tiene fin.

## Objetivo y cómo se mide

Al cerrar, cada flujo del módulo pasa la **rúbrica** de abajo, con evidencia reproducible, y la comparación contra la medición inicial (F1) demuestra la mejora. «Obvio, ordenado, limpio, simple y eficiente» se traduce a estos criterios:

| # | Criterio | Qué se comprueba | Cómo se observa |
|---|----------|------------------|-----------------|
| R1 | **Eficiencia** | Clics y pantallas hasta completar la tarea principal del flujo | Conteo en vivo, mismo recorrido antes y después |
| R2 | **Obviedad** | Un usuario que no conoce la pantalla identifica qué hacer sin leer ayuda: título claro, **una** acción primaria visible | Primer vistazo con un recorrido sin guía |
| R3 | **Estados completos** | Vacío, cargando, error y éxito existen y dicen qué hacer; el éxito ofrece el siguiente paso | Forzar cada estado en local |
| R4 | **Orden y limpieza** | Jerarquía visual, agrupación, densidad razonable, sin desplazamiento horizontal ni elementos que compitan | Revisión visual a escritorio y móvil |
| R5 | **Lenguaje** | Ningún término interno (códigos `INV-*`, nombres de campo, jerga técnica); mensajes en el vocabulario de quien usa la pantalla | Lectura de todos los textos del flujo |
| R6 | **Móvil** | Usable a 375 px; en el rol Estudiante es prioridad (entrarán desde el celular) | Iframe de 375 px tras login |
| R7 | **Accesibilidad básica** | Teclado, foco visible, contraste, etiquetas (según `reference/a11y.md`) | Recorrido con teclado + revisión |
| R8 | **Consistencia** | Mismos componentes, tokens y patrones del sistema de diseño en todo el módulo | Contra `reference/design-system.md` y `edu-ui` |

**Severidad de un hallazgo**: 🔴 Crítico (impide o confunde la tarea principal, o muestra algo incorrecto), 🟠 Alto (obliga a adivinar o a pasos de más), 🟡 Medio (fricción menor), ⚪ Bajo (estético).

**Criterio de cierre del plan**: 0 🔴 y 0 🟠 abiertos en los flujos del alcance, R1 sin empeorar en ningún flujo y mejorada en los que F2 marque como críticos, y los 🟡/⚪ restantes anotados con su razón.

## Alcance — flujos y roles

Lista **cerrada** como hipótesis de partida; F1 la confirma contra las pantallas reales y F2 la fija con el usuario.

| Rol con acceso | Cómo accede | Flujos |
|----------------|-------------|--------|
| **Estudiante** | Capability propia de «Mis pagos» (solo su cuenta, `INV-PG17`/`INV-PG18`) | E1 Consultar mi estado de cuenta (deuda, cuotas, pagos) |
| **Asistente Administrativo** | Capability de pagos asignada **por usuario** | Operación diaria: A1–A5 |
| **Director** | Capability de pagos **por rol** | Operación diaria A1–A5 y configuración C1–C3 |
| **Administrador** | Capability de pagos **por rol** | Operación diaria A1–A5 y configuración C1–C3 |

| Id | Flujo | Pantallas que intervienen (por nombre de uso) |
|----|-------|-----------------------------------------------|
| E1 | Consultar mi estado de cuenta | «Mis pagos» del estudiante |
| A1 | Registrar un pago (individual o de familia) y dejarlo respaldado | Registrar pago, reparto entre hermanos, constancia, voucher |
| A2 | Consultar el estado de cuenta de un alumno y corregir (anular) | Estado de cuenta, anulación, constancia y voucher por pago |
| A3 | Saber quién debe y cuánto se cobró | Panel de cobranza, quiénes deben, foto a una fecha |
| A4 | Ver los meses pagados por salón | Meses pagados (matriz, exportación a Excel) |
| A5 | Resolver lo que está en revisión | «Sin dato», consistencia |
| C1 | Configurar un año (parámetros, montos, cronograma) y generar cargos | Configurar año |
| C2 | Importar datos | Importación |
| C3 | Definir la oferta de matrícula | Oferta de matrícula |

Quedan **fuera de los roles**: Profesor y Apoderado no tienen acceso al módulo (no hay portal de apoderado, `INV-PG18`).

## Decisiones

| Decisión | Elección | Por qué |
|----------|----------|---------|
| Forma del plan | **Auditar → alinear con el usuario → ejecutar por flujo → re-medir** | Arreglar «lo que parece mal» sin medir deja el plan sin cierre y sin prueba de mejora |
| Orden de ejecución | **Por severidad del hallazgo**, no por pantalla ni por rol | El flujo con más 🔴 se arregla primero. Hipótesis a contrastar en F1: Estudiante (móvil, usuarios sin entrenamiento) y A1/A2 (uso diario) pesan más |
| Qué NO cambia | Lo que cada rol puede ver u operar. El pulido toca **cómo se ve y se recorre**, nunca las reglas de dinero ni la visibilidad por rol | Respeta `INV-PG17` («sin dato» se ve «En revisión», sin monto), `INV-PG18` e `INV-EX01` (cero diferencias con el estado de cuenta del colegio) |
| Entorno de las pruebas | Local contra BBDD de TEST (`UseTestEnv: true`); la URL pública de prod es solo lectura | Regla del proyecto (`browsing.md`); mutar en prod es inaceptable |
| Propuestas de mejora | **Por página, en un artifact, y nada entra sin aprobación del usuario** | El usuario decide qué cambia en su producto; el pulido es subjetivo hasta que él lo valida. Ver «Propuesta por página» |
| Si un hallazgo exige BE | Se **registra** como hallazgo de BE fuera del plan, con su evidencia; no se resuelve aquí | Decisión «solo FE»; si hiciera falta se abre brief aparte o P125 cross-repo |
| Relación con P98, P110, P84 | Independiente; F1 anota solapes y no duplica trabajo ya cerrado | Decisión del usuario (opción a) |
| Brief 962 | Su trabajo se audita como parte de F1, **no se asume correcto** | Está en `awaiting-prod/`; el plan parte del estado desplegado |

## Propuesta por página — aprobación del usuario (regla obligatoria)

Por **cada página** del alcance, quien ejecuta F1 debe **sugerir mejoras** y presentarlas en un **artifact** (una página publicada por pantalla, privada) antes de cambiar nada. Después **espera** a que el usuario apruebe cuáles entran.

Cada artifact contiene, por página:
- **Cómo está hoy**: captura o descripción del recorrido, con la medición base de R1 y los criterios R1-R8 que falla.
- **Mejoras propuestas**, cada una con: id estable (por ejemplo `A1-03`), el criterio que mejora, severidad, el cambio concreto y su efecto esperado (clics, texto, orden), y **una alternativa** con su costo cuando exista más de una forma razonable.
- **Cómo quedaría**: maqueta o descripción visual de la propuesta (escritorio y 375 px).
- **Una casilla de decisión por mejora**: aprobar, descartar o dejar para después. Solo las **aprobadas** pasan a F3…Fn.

Reglas:
- **Sin aprobación explícita no entra.** Ninguna mejora se implementa por estar en el artifact. La decisión del usuario se anota en el plan con fecha (aprobada, descartada o diferida, con su razón).
- Las propuestas **no pueden cambiar lo que un rol ve u opera** (ver «Qué NO cambia»); si una mejora lo rozara, se marca y se pide decisión aparte.
- Un artifact por página, no uno gigante: el usuario aprueba página a página y el trabajo aprobado puede arrancar sin esperar a las demás.
- Los artifacts son material de decisión, no documentación: la fuente de verdad de lo aprobado es este plan (tabla de decisiones), no la página publicada.

## Fases funcionales

### F1 — Auditoría con rúbrica (investigación, sin cambios de código)
`depends_on: []` · brief 975 · modo `/investigate`

Recorrer cada flujo del alcance en local con BBDD de TEST, con un recorrido de usuario nuevo, aplicando R1-R8. Para cada flujo: medición **base** de clics (R1), estados forzados (R3), revisión en móvil (R6) y con teclado (R7). Resultado: un documento de hallazgos con severidad, evidencia (captura o paso reproducible) y la **medición inicial** que F-cierre usará de comparación; los solapes con P98/P110/P84 anotados; la confirmación o corrección de la lista de flujos; y, **por cada página, un artifact de propuesta de mejoras** (ver «Propuesta por página»). Verificar primero qué quedó del brief 962 y que 971 esté desplegado, para auditar lo que ve hoy el usuario.
Cierre: toda pantalla del alcance tiene su fila en la tabla de hallazgos (aunque sea «sin hallazgos»), cada flujo tiene su medición base de R1 y cada página tiene su artifact de propuesta publicado. **F1 no implementa nada**; las propuestas esperan a F2.

### F2 — Alineación y priorización (conversación con el usuario, sin código)
`depends_on: [F1]` · brief 976 · modo `/design`

Contrastar la lectura de F1 con la visión del usuario y de las personas que operan el módulo (qué molesta de verdad, qué hacen a diario). Revisar con el usuario los artifacts de propuesta, página por página, y registrar su decisión sobre cada mejora (aprobada, descartada o diferida, con razón y fecha). Solo las **aprobadas** entran. Resultado: la lista definitiva de fases de ejecución F3…Fn en este archivo, construida únicamente con lo aprobado, y un brief por fase.
Cierre: toda mejora propuesta tiene decisión del usuario registrada, y la lista de fases de ejecución está fijada, con su orden, aprobada por él.

### F3…Fn — Ejecución por flujo (se materializan en F2)
`depends_on: [F2]` · modo `/design` si hay decisiones de diseño y luego `/execute` · un brief por fase (los genera el brief 976, tras la aprobación del usuario)

Una fase por flujo (o grupo de flujos afines) con hallazgos 🔴/🟠, ordenadas por severidad. Cada fase se verifica en vivo en local contra TEST, en escritorio y a 375 px, repitiendo la parte de la rúbrica que corrige y registrando el antes y el después. Los componentes compartidos se corrigen **una vez** en el sistema de diseño (fuente única en `educa-web`, no en `educa-libs`) y no se duplican por pantalla.
Cierre de cada fase: sus hallazgos 🔴/🟠 resueltos y verificados con la misma observación que los detectó.

### Fcierre — Re-medición y cierre del plan
`depends_on: [F3…Fn]` · modo `/validate`

Repetir la rúbrica completa sobre todos los flujos con el mismo recorrido de F1. Resultado: tabla antes/después por flujo y por criterio, hallazgos 🟡/⚪ restantes con su razón, guía de usuario del módulo actualizada si cambió algún recorrido, y verificación contra producción (`/verify-prod`) de las fases ya desplegadas.
Cierre: se cumple el criterio de cierre del plan, con la evidencia anexa.

## Fuera de alcance

- **Código de BE, contratos y reglas de dinero** (recargo, mínimo, reparto, anulación, corte): no se tocan.
- **Funcionalidad nueva** (portal de apoderados, pago en línea, correos de cobranza, notificaciones): no es pulido.
- **Otros módulos** de la intranet (asistencia, calificaciones, horarios): este plan es solo pagos. Si la rúbrica resulta útil, replicarla es un plan aparte.
- **Motion**: ya cubierto por F10 y F11.
- **Operativa de puesta en marcha de «Mis pagos»** (contraste con el colegio, consulta al contador, apertura): es el brief 972 de P124. Si 972 destapa un defecto de pantalla, entra a F1 como hallazgo o como brief aparte, no se corrige en 972.

## Riesgos

| Riesgo | Mitigación |
|--------|------------|
| «Pulido» sin fin | El cierre es un criterio medible (0 🔴/🟠, R1 no empeora), no «se ve mejor» |
| Cambiar lo que un rol ve al reordenar la pantalla | Regla de «qué NO cambia»; cada fase verifica con el rol afectado, y Estudiante con dos hermanos con pago de familia |
| Auditar un estado viejo (962 y 971 aún sin verificar en prod) | F1 empieza confirmando lo desplegado |
| Mutar datos reales al probar | Solo local + TEST; confirmar `UseTestEnv: true` antes de cada paso |
| Conflicto con trabajo en curso sobre las mismas pantallas (P124 F9, P123) | `touches[]` por brief y un archivo, un agente; coordinar por brief |

## Referencias

- `reference/design-system.md`, `reference/a11y.md`, `reference/eduui.md`, `reference/skeletons.md`, `reference/templates.md`.
- Invariantes de pagos: `educa-coord/invariants/pagos.md` (`INV-PG17`, `INV-PG18`, `INV-PG19`, `INV-EX01`).
- Antecedentes: brief 962 (pulido de usabilidad de pagos), brief 971 (Mis pagos), P98, P110, P84.
