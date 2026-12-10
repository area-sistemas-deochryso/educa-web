---
exclusive: false
isolation: worktree
touches:
  - src/app/features/intranet/pages/admin/pagos/quienes-deben/
  - src/app/features/intranet/pages/admin/pagos/sin-dato/
  - .claude/plan/pulido-ux-pagos-hallazgos.md
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend, branch `main`). Abrir el chat nuevo en este repo.
> **Plan**: F12-bis (`.claude/plan/pulido-ux-pagos-2-densidad.md`) · **Chat**: 7 · **Hallazgos**: F5-02 🟠, F5-03 🟡 · **Creado**: 2026-12-10 · **Estado**: ✅ implementado y validado en local.
> **Validación prod**: ⏳ pendiente desde 2026-12-10

---

# F12-bis F5-02 — Tablas de Pagos que no caben entre 1024 y 1150 px

## OBJETIVO
Que junto al menú lateral, entre 1024 y ~1150 px:
- En «¿Quiénes deben?» se lea **«Deuda vencida»** sin desplazar de lado (F5-02).
- En «Sin dato» se llegue a **«Estado de cuenta»** sin desplazar de lado (F5-03).

## MODO SUGERIDO
`/design` (hay varias salidas posibles: qué columna se compacta, se oculta o pasa al detalle; o subir el corte del menú lateral) → `/execute` → `/validate`. Si la salida cambia qué se ve en la fila o el corte de 1024 px, preguntar al usuario: ambos fueron decisiones suyas.

## PRE-WORK OBLIGATORIO
- `.claude/plan/pulido-ux-pagos-hallazgos.md` §11.4.
- `.claude/reference/design-system.md` B16 (tabla de 8 columnas o más en escritorio) y B18.

## MEDIDAS (2026-12-10, iframe de 1025 px)
| Pantalla | Ancho de la tabla | Hueco disponible | Qué queda fuera |
|---|---|---|---|
| Panel · «¿Quiénes deben?» (`.table-wrap`) | 854 px | 727 px | «Deuda vencida» tapada por la columna fija de «Registrar pago»; «Días de atraso» cortada |
| Sin dato (`.sin-dato__wrap`) | 811 px | 727 px | enlace «Estado de cuenta» (columna no fija) |

A 1178 px las dos caben (879 de 879 en deudores). Los umbrales ~1150 y ~1110 px salen de estas medidas, no se probaron anchos intermedios. La matriz de Meses pagados se desplaza por diseño: no es parte de esto.

## TESTS MÍNIMOS
- A 1025, 1100 y 1178 px: `scrollWidth <= clientWidth` en las dos tablas, o lo que falte no es la deuda ni la acción.
- A 375 px nada cambia (ahí se usan tarjetas).
- Cada fila de deudores sigue con una sola acción principal.

## REGLAS OBLIGATORIAS
- Standalone + OnPush, signals, alias del proyecto. No tocar `@edu-ui`.
- Sin cambios de BE, contratos ni permisos. `INV-PG10`, `INV-PG14`, `INV-PG19`.
- Commits en inglés, Conventional Commits, **sin `Co-Authored-By`**.

## APRENDIZAJES TRANSFERIBLES
- Con el escalado de Windows, un iframe de 1024 px no activa el corte: usar 1025 (o más).
- Servidores: BE con `dotnet run --launch-profile http` desde `WD/Educa.API/Educa.API`; FE con `ng serve --port=4201 --watch=false --hmr=false` y `--max_old_space_size=2048`. Medir RAM antes y matarlos al terminar.

## FUERA DE ALCANCE
- El cajón móvil (brief 1029).

## CRITERIOS DE CIERRE
- [x] F5-02 resuelto y medido en los tres anchos.
- [x] F5-03 resuelto, o anotado con su razón.
- [x] Suite de `pagos/`, lint y build en verde.
- [x] Hallazgos §11.4 actualizados.

## COMMIT MESSAGE sugerido
`fix(pagos): keep debt and actions visible next to the side menu`

## EJECUCIÓN (2026-12-10)
- Worktree `WT/educa-web/1030-fe-tablas-pagos-ancho`, rama `chat/1030-fe-tablas-pagos-ancho`.
- `@container` en `quienes-deben-table.component.scss` (≤54rem) y `sin-dato.component.scss` (≤52rem). Docs: hallazgos §11.6 y design-system B18.
- Validado: pagos 1350/1350, lint 0 errores, build OK, medidas a 375/1025/1100/1178 px.
- Aparte: `Educa.API` no compila (NU1903, `Microsoft.AspNetCore.Mvc.NewtonsoftJson` 10.0.0); se usó `dotnet run --no-build`.

## CÓMO VERIFICAR EN PROD
Ventana de escritorio entre 1024 y 1150 px, como Administrador (solo lectura):
1. Pagos → Panel de cobranza → «¿Quiénes deben?»: se leen «Deuda vencida» y «Registrar pago» sin desplazar de lado.
2. Pagos → Sin dato: se ve «Estado de cuenta» entero en cada fila.
