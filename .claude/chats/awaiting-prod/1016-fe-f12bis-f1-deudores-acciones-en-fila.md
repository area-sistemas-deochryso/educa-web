---
exclusive: false
isolation: worktree
touches: [src/app/features/intranet/pages/admin/pagos/quienes-deben/**]
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend, branch `main`). Abrir el chat nuevo en este repo.
> **Plan**: `.claude/plan/pulido-ux-pagos-2-densidad.md` · **Chat**: 1 · **Fase**: F1 · **Creado**: 2026-12-07 · **Estado**: ✅ cerrado localmente 2026-12-07 (rama `chat/1016-fe-f12bis-f1-deudores-acciones-en-fila`, sin push).
> **Validación prod**: ⏳ pendiente desde 2026-12-07 — el usuario revisa la tabla cerrada y abierta en escritorio tras el deploy.

---

# F12-bis F1 — Tabla de deudores: acciones dentro de la fila

## PLAN FILE
`.claude/plan/pulido-ux-pagos-2-densidad.md`, sección «Fases funcionales → F1». El plan fija intención y decisiones; no sigas rutas ni formas de código de él como instrucciones. Investiga el código actual.

## OBJETIVO
Que la tabla de «¿Quiénes deben?» (panel de cobranza, escritorio) muestre por fila solo lo esencial y una acción principal; que las acciones secundarias y el último pago aparezcan al abrir la fila. A 640 px o menos no cambia nada: siguen las tarjetas móviles ya aprobadas.

## MODO SUGERIDO
`/design` corto → `/execute` → `/validate`. Razón: toca 3+ archivos de una misma carpeta y hay una decisión de forma (qué queda en la fila y qué pasa al detalle) que conviene dejar escrita antes de editar. El diseño de fondo ya está acordado; falta bajarlo a esta pantalla.

## PRE-WORK OBLIGATORIO
- Leer el plan (F1, decisiones, observaciones) y `.claude/reference/design-system.md` (B16, tarjeta móvil de registro; corte móvil de Pagos).
- Leer `.claude/plan/pulido-ux-pagos.md`, mejoras A3-P03 y A3-P05 (panel y tarjetas móviles aprobadas): no deben cambiar.
- Trabajar en worktree/rama `chat/*` (junction para `node_modules`, sin reinstalar). Push a `main` despliega a producción.

## ALCANCE
En `src/app/features/intranet/pages/admin/pagos/quienes-deben/`:
- Plantilla y estilos de la tabla de escritorio.
- La fila ya se abre con una flecha (estado anunciado) y su detalle ya muestra las cuotas. Cambio: el detalle pasa a llevar también las acciones secundarias («Estado de cuenta», «Cobrar matrícula») y el último pago; la fila queda con alumno, salón, situación, cuotas vencidas, atraso, deuda y la acción principal «Registrar pago».
- «Cobrar matrícula» sigue apareciendo solo cuando hoy se puede cobrar (la condición ya existe en el componente; no cambiarla).
- Encabezados: hoy son abreviaturas de ancho («Cuotas», «Atraso (d)») con la etiqueta completa solo para lector de pantalla. Decidir en `/design` si se muestran completas («Cuotas vencidas», «Días de atraso») o si se deja una ayuda visible; el plan prefiere que se entiendan sin conocer la abreviatura.

## TESTS MÍNIMOS
- Fila cerrada, escritorio: se ve una sola acción («Registrar pago»); «Estado de cuenta» y «Cobrar matrícula» no están en la fila.
- Fila abierta: aparecen las cuotas, el último pago y las acciones secundarias; «Cobrar matrícula» solo en una fila donde se puede cobrar, ausente en otra donde no.
- Alumno sin pagos: el detalle dice «Sin pagos», no queda vacío.
- Teclado: la flecha abre y cierra con Enter/Espacio, `aria-expanded` cambia, y los enlaces del detalle se alcanzan con Tab solo cuando la fila está abierta.
- A 640 px o menos: sigue el listado de tarjetas con las acciones de siempre; ningún cambio.
- Ordenar y paginar con una fila abierta no deja filas abiertas fantasma (verificar el comportamiento actual antes de tocarlo).
- Los specs existentes de la tabla, las tarjetas y el panel siguen verdes.

## REGLAS OBLIGATORIAS
- Standalone + OnPush, `inject()`, signals; archivos ≤ 300 líneas; alias del proyecto; logger del core.
- `INV-PG14`: lo «sin dato» no aparece aquí ni se cuenta como deuda. `INV-PG10`: las cifras no cambian, solo dónde se muestran.
- `INV-PG17`/`INV-PG18`: qué rol ve qué no cambia; los permisos viven en la ruta padre.
- Sin cambios de BE ni de contratos.
- Commits en inglés, Conventional Commits, sin `Co-Authored-By`.

## IMPLEMENTATION DETAIL (ADR-0006)
- **Estado actual (leído el 2026-12-07)**: la tabla de escritorio es una `<table>` propia, no la tabla compartida de `@edu-ui`. Cada fila tiene hoy: botón de flecha con `aria-expanded`, avatar y nombre, salón, etiqueta de categoría, cuotas vencidas, atraso máximo, deuda vencida, último pago (fecha y monto, o «Sin pagos»), y una columna de acciones con tres enlaces (registrar pago como principal, estado de cuenta, cobrar matrícula condicional). La fila abierta muestra una segunda fila con las cuotas.
- **Qué vio la auditoría**: filas de alto desigual porque «Cobrar matrícula» no aparece en todas, y tres enlaces apilados junto a un botón. La auditoría creyó que no existía fila expandible; sí existe, solo con las cuotas.
- **Decisiones ya tomadas por el usuario**: fila expandible en escritorio, tarjetas móviles intactas (2026-12-07).
- **Pendiente de decidir en `/design`**: si el «Último pago» sale de las columnas o se queda; y cómo se mide con filas abiertas.

## DISEÑO (`/design`, 2026-12-07, worktree `WT/educa-web/1016-fe-f12bis-f1-deudores-acciones-en-fila`)
- **Fila cerrada** (7 columnas): alumno, salón, situación, cuotas vencidas, días de atraso, deuda vencida, acción. La acción es solo «Registrar pago». Sale la columna «Último pago» (queda en el detalle).
- **Encabezados**: se quita `corto`; se muestran completos («Cuotas vencidas», «Días de atraso», «Deuda vencida»). Con 7 columnas en lugar de 8 hay ancho; se verifica en vivo a 1179 px. Se elimina el doble `aria-hidden`/`sr-only` que ya no hace falta. Nota: la celda es el atraso **máximo**; el plan fija «Días de atraso», se sigue el plan y se avisa en el cierre.
- **Fila abierta**: el detalle (misma `<tr class="detail-row">`) gana una franja encima de las cuotas: «Último pago: fecha · monto» o «Sin pagos», y a la derecha «Estado de cuenta» y «Cobrar matrícula» (solo si `puedeCobrarMatricula(fila)`). El componente de cuotas no se toca (lo comparte la tarjeta móvil). La fila abierta solo se pinta con `@if (open)`, así que los enlaces del detalle no existen en el orden de Tab hasta que se abre.
- **Filas abiertas fantasma**: hoy `expanded` es un `Set<id>` que sobrevive a paginar; volver a la página reabre filas. Se verifica con un spec antes y, si se confirma, `expanded` pasa a `linkedSignal` sobre `filas()` que poda ids ausentes (ordenar conserva las abiertas; paginar/filtrar las suelta).
- **Tarjetas móviles**: sin cambios. Specs: se actualizan los que asumen tres acciones en la fila cerrada o `.ultimo-pago` visible sin abrir.

## APRENDIZAJES TRANSFERIBLES
- Esta tabla ya tiene variantes móviles (tarjetas) con su propio componente; no las dupliques ni cambies sus acciones.
- Ya hay un salto móvil «Ir a ¿Quiénes deben?» en el panel. F2 (panel) cambiará el orden de arriba; no dependas de la posición de esta lista.
- Las maquetas del artifact de opciones eran aproximaciones; manda el código real.

## FUERA DE ALCANCE
- Panel (F2), Configurar año (F3), navegación (F4), cierre (F5).
- La tabla compartida de la capa de UI.
- Meses pagados, Registrar pago y Estado de cuenta.
- Cualquier cambio de BE o de permisos.

## VALIDACIÓN FINAL
- `bun run lint` y `bun run test` (specs de la carpeta y del panel).
- Verificación en vivo en el worktree, local con BBDD de prueba, como Administrador: escritorio (fila cerrada y abierta, con y sin «Cobrar matrícula», alumno sin pagos) y 375 px por iframe tras login.
- Revisar que la fila abierta no salga de pantalla ni genere scroll horizontal.

## CRITERIOS DE CIERRE
- [x] Validación final pasa. Lint 0 errores (12 warnings preexistentes ajenos); tests 548 archivos / 5995 pasan; `ng build` OK; `tsc` OK. En vivo (local, BBDD de prueba, Administrador): escritorio cerrada/abierta, con y sin «Cobrar matrícula», alumno «Sin pagos», sin scroll horizontal; 375 px por iframe.
- [x] Fila cerrada = una acción; fila abierta = cuotas, último pago y acciones secundarias; «Cobrar matrícula» sigue condicionada.
- [x] A 640 px o menos, sin cambios.
- [x] Plan `pulido-ux-pagos-2-densidad.md`: F1 marcada ✅ con el desvío si lo hubo.
- [x] Brief movido a `awaiting-prod/` en el mismo commit que el código.

## RESULTADO (cierre)
- **Decisiones del usuario al cerrar**: «Días de atraso» se deja así (la celda es el atraso máximo; el plan fija ese nombre). «Último pago» se queda en el detalle, fuera de la fila cerrada.
- **Desvíos**: la flecha ahora anuncia «Ver/Ocultar detalle de …» (antes «cuotas de …») porque abre más que cuotas. `expanded` pasó a `linkedSignal` que poda ids ausentes al paginar/filtrar (ordenar conserva las abiertas).
- **No verificado en vivo** (solo specs): Tab real, fantasmas al paginar en navegador, detalle abierto dentro de una tarjeta a 375 px.
- **Ruta**: «¿Quiénes deben?» no tiene ruta propia; vive en `/intranet/admin/pagos/panel`.

## COMMIT MESSAGE sugerido
`feat(pagos): move secondary debtor actions into the expandable row`

## CIERRE
Pedir al usuario revisar la tabla abierta y cerrada en escritorio; preguntar si el último pago debe seguir visible en la fila cerrada.
