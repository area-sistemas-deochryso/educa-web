---
exclusive: false
isolation: worktree
touches:
  - src/app/data/models/pagos.models.ts
  - src/app/features/intranet/pages/admin/pagos/quienes-deben/**
  - .claude/plan/pulido-ux-pagos.md
hot-paths: []
---

# 996 — FE F12 A3-P04: «Cobrar matrícula» en «¿Quiénes deben?» solo cuando se puede cobrar

> **Origen**: Educa.API chat 993 (BE-04) · commit `702d61cf` en `main` de `Educa.API` (**sin pushear ni desplegar** al 2026-11-27, según la referencia remota local) · 2026-11-27
> **Repo destino**: `educa-web` (frontend, branch `main`). **Solo FE**: el contrato ya está registrado en `educa-coord/contracts/api-catalog.md`.
> **Plan**: `.claude/plan/pulido-ux-pagos.md` (A3-P04; BE-04 entregado en código) · **Creado**: 2026-11-27 · **Estado**: ✅ implementado y validado 2026-11-30.
> **Validación prod**: ⏳ pendiente desde 2026-11-30 — con BE-04 desplegado, comprobar que `Cobrada`/`NoAplica` ocultan «Cobrar matrícula»; con el BE actual el botón se ve como siempre.
> **MODO SUGERIDO**: `/execute`
> **modules**: `payments`, `ui`
> **depends_on**: brief 983 (F9 · A3 Panel de cobranza: A3-P02 y A3-P03 rehacen las acciones de `quienes-deben-table` en escritorio y en la tarjeta móvil, mismos archivos; **cerrarlo antes** y aplicar la condición en las dos vistas)
> **Worktree**: sí (`/wt-new`, con junction de `node_modules`).

## CONTEXTO DEL CAMBIO
`GET /api/pagos/deben` ahora trae en cada fila `estadoMatricula: "Cobrable" | "Cobrada" | "NoAplica"` (aditivo). `Cobrable` = hay cargo de matrícula sin pagar (incluye «sin dato»); misma regla que `matriculaPendiente` del estado de cuenta. Contrato en `educa-coord/contracts/api-catalog.md`.

## IMPACTO EN ESTE REPO
- Agregar `estadoMatricula` al modelo de fila de deudores y mostrar «Cobrar matrícula» (`quienes-deben-table.component.html:73`) solo si es `Cobrable`.
- Al cerrar, actualizar la fila BE-04 de «Pedidos de BE» del plan (FE entregado y estado de despliegue del BE).
- Tolerar la ausencia del campo (BE sin desplegar): si `estadoMatricula` no llega, mostrar «Cobrar matrícula» como hoy; ocultarlo solo cuando el campo llega y no es `Cobrable`. Así el FE puede publicarse antes que BE-04 sin quitarle el botón a nadie (mismo criterio que 995).

## Criterio de cierre

- [x] Con `estadoMatricula` = `Cobrable` se ve «Cobrar matrícula»; con `Cobrada` o `NoAplica`, no. Se cumple en escritorio y en la tarjeta móvil de F9.
- [x] Con un BE sin BE-04 (campo ausente), «¿Quiénes deben?» se ve y funciona como hoy.
- [x] Tests de componente para los tres valores y para el campo ausente; `lint` y `build` en verde, sin fallos nuevos en la suite.

## Resultado de /execute
- `QuienDebeFila.estadoMatricula?: 'Cobrable' | 'Cobrada' | 'NoAplica' | null` (opcional; tipo inline porque `pagos.models.ts` está en el tope de `max-lines`).
- `puedeCobrarMatricula()` en `quienes-deben.view.ts`: visible si el campo falta/`null` o es `Cobrable`. Usado por la tabla y la tarjeta móvil.
- 9 tests nuevos en `quienes-deben-table.component.spec.ts` (3 valores × 2 vistas + campo ausente/`null`).
- Validación: eslint ✅ · tsc ✅ · build ✅ · suite 5536/5539; los 3 fallos (`crosschex-sync-banner` QUEUED, 2 de `salones-admin`) ya fallaban en `main` sin estos cambios.
- Doc-watch (`data-conventions`, `domain`, `a11y`): descartado, sin cambio de convención.
