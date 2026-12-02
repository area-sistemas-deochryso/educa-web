---
exclusive: false
isolation: worktree
touches:
  - .claude/plan/pulido-ux-pagos.md
  - .claude/plan/pulido-ux-pagos-hallazgos.md
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend, branch `main`). Sin código de producto: re-medición, documentación y cierre.
> **Plan**: [`plan/pulido-ux-pagos.md`](../../plan/pulido-ux-pagos.md) (F12) · **Fase**: Fcierre — re-medición y cierre del plan · **Creado**: 2026-11-27 · **Estado**: ✅ re-medición completa en local 2026-12-02 (0 🔴 / 0 🟠, R1 sin empeorar; ver `plan/pulido-ux-pagos-hallazgos.md` §9-§10).
> **Validación prod**: ⏳ pendiente desde 2026-12-02 — `/verify-prod` de las fases desplegadas (incluye INV-PG18 inverso con dos sesiones de Estudiante y los 🟡 anotados en §10.3).
> **MODO SUGERIDO**: `/validate` — repetir la medición, no corregir; lo que falle vuelve como brief de corrección.
> **modules**: `payments`, `ui`
> **depends_on**: F3, F4, F5, F6, F7, F8, F9, F10, F11, F12, F13, F14, F15 (briefs 977-989) y los briefs 994 (A5b-P07), 995 (C3-P04) y 996 (A3-P04), que cambian pantallas que esta fase re-mide. Todos cerrados en local; los que sigan en `awaiting-prod/` se verifican contra producción en el §5.
> **Worktree**: sí (`/wt-new`).

---

# F12 · Fcierre — Re-medición con la rúbrica y cierre del plan

## Objetivo

Demostrar con evidencia que el módulo de pagos cumple el criterio de cierre del plan: **0 🔴 y 0 🟠 abiertos**, **R1 sin empeorar en ningún flujo** y mejorada en los que F2 marcó como críticos, y los 🟡/⚪ restantes anotados con su razón.

## Pre-work

1. Leer el plan completo, la rúbrica R1-R8 y la tabla «Decisiones de mejoras» (lo aprobado es lo que se debía entregar).
2. Leer el documento de hallazgos: §4 (hallazgos con su observación), §7 (notas de método) y las mediciones base de R1 por flujo de F1. **La re-medición repite exactamente el mismo recorrido**.
3. Confirmar que las fases F3…F15 y los briefs 994-996 están cerrados y desplegados; si alguna está en `awaiting-prod/`, la verificación contra producción va en `/verify-prod`.
4. Entorno: local contra BBDD de TEST para mutar; la URL pública de prod es solo lectura.

## Scope

### 1. Re-medir las 10 páginas con la rúbrica completa
Mismo recorrido de F1 en cada página (E1, A1, A2, A3, A4, A5a, A5b, C1, C2, C3): R1 (clics y pantallas), R2-R5, R8 (estados forzados), R6 (375 px) y R7 (teclado, foco, contraste). Registrar el antes y el después.

### 2. Tabla antes/después
Por flujo y por criterio. Un 🟠 que reaparezca o un R1 que empeore **no se cierra aquí**: se abre brief de corrección.

### 3. Hallazgos que quedan
Los 🟡/⚪ sin resolver con su razón; los transversales T-01…T-05 con su estado final; A5b-P07, C3-P04 y A3-P04 (briefs 994, 995 y 996, tras BE-02, BE-03 y BE-04) re-medidos en su pantalla, con el estado de despliegue de su BE.

### 4. Guía de usuario
Actualizar la guía del módulo si cambió algún recorrido (en particular la navegación en dos grupos de F5 y el acceso del Estudiante de F10).

### 5. Verificación contra producción
`/verify-prod` de las fases ya desplegadas.

## Out of scope

- Implementar correcciones (si la re-medición encuentra fallas, vuelven como briefs).
- Implementar A5b-P07, C3-P04 o A3-P04 (son los briefs 994-996; aquí solo se re-miden).

## Criterio de cierre

- [ ] 0 🔴 y 0 🟠 abiertos en los flujos del alcance, con la misma observación que los detectó.
- [ ] R1 sin empeorar en ningún flujo; mejorada en los críticos.
- [ ] Tabla antes/después anexa al documento de hallazgos.
- [ ] 🟡/⚪ restantes anotados con su razón; 994-996 re-medidos y el estado de despliegue de BE-02, BE-03 y BE-04 anotado.
- [ ] Guía de usuario actualizada si cambió algún recorrido.
- [ ] Plan y maestro marcados como cerrados.

## Siguiente

Cierre del plan P-F12. BE-02, BE-03 y BE-04 se entregaron en código el 2026-11-27 (briefs 991-993); su parte FE son los briefs 994-996.
