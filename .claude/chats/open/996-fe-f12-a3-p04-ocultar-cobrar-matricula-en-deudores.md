# 996 — FE F12 A3-P04: «Cobrar matrícula» en «¿Quiénes deben?» solo cuando se puede cobrar

> **Origen**: Educa.API chat 993 · commit en `main` de Educa.API · 2026-11-27
> **Plan**: `.claude/plan/pulido-ux-pagos.md` (A3-P04; BE-04 entregado)
> **MODO SUGERIDO**: `/execute`

## CONTEXTO DEL CAMBIO
`GET /api/pagos/deben` ahora trae en cada fila `estadoMatricula: "Cobrable" | "Cobrada" | "NoAplica"` (aditivo). `Cobrable` = hay cargo de matrícula sin pagar (incluye «sin dato»); misma regla que `matriculaPendiente` del estado de cuenta. Contrato en `educa-coord/contracts/api-catalog.md`.

## IMPACTO EN ESTE REPO
- Agregar `estadoMatricula` al modelo de fila de deudores y mostrar «Cobrar matrícula» (`quienes-deben-table.component.html:73`) solo si es `Cobrable`.
- Marcar BE-04 como entregado en la tabla de pedidos de BE del plan.
- Tolerar la ausencia del campo (BE viejo): tratar como no `Cobrable` solo tras desplegar el BE.
