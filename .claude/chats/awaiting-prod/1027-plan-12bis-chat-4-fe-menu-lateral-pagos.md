---
exclusive: false
isolation: worktree
touches:
  - src/app/features/intranet/pages/admin/pagos/pagos-shell/**
  - src/app/features/intranet/pages/admin/pagos/pagos.routes.ts
  - src/app/features/intranet/pages/admin/pagos/configurar-anio/configurar-anio.component.spec.ts
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend, branch `main`). Abrir el chat nuevo en este repo.
> **Plan**: F12-bis (`.claude/plan/pulido-ux-pagos-2-densidad.md`) · **Chat**: 4 · **Fase**: F4 · **Creado**: 2026-12-10 · **Estado**: ✅ implementado.
> **Validación prod**: ⏳ pendiente desde 2026-12-10. En un teléfono real: abrir el menú de Pagos, elegir una pantalla y, con el menú abierto, tocar «atrás». En escritorio: revisar el menú lateral y la tabla de deudores.

---

# F12-bis F4 — Navegación: menú lateral de Pagos

## PLAN FILE
`.claude/plan/pulido-ux-pagos-2-densidad.md`: «Fases funcionales → F4», «Decisiones» (las tres filas «Navegación»), «Reglas e invariantes aplicables», «Observaciones y riesgos» (puntos de la tira de pestañas) y «Pendiente de confirmar». El plan fija intención y decisiones; no sigas rutas ni formas de código de él. Investiga el código actual.

## OBJETIVO
Que las nueve pantallas de Pagos se alcancen desde un menú lateral con los grupos «Operación» y «Configuración», liberando el alto de la página. A 640 px o menos, un menú de dos niveles (grupo y luego pantalla) con la pantalla actual siempre visible en su botón. Mismas rutas, mismos permisos, mismas migas de pan.

## MODO SUGERIDO
`/design` → `/execute` → `/validate`. Razón: patrón nuevo (excepción aceptada a la regla de pestañas), cambia el contenedor de todas las pantallas y quedan dos decisiones de forma sin resolver.

## PRE-WORK OBLIGATORIO
- Leer el plan (secciones de arriba).
- Leer `.claude/reference/design-system.md` B12 (tabs vs. segmented control), la sección de tarjeta móvil de registro (corte móvil de Pagos) y la de barra fija de cambios.
- Leer `.claude/reference/eduui.md` y `.claude/reference/a11y.md`; mirar `EduDrawer` y `EduMenu` en `@edu-ui`, y qué navegación por teclado da hoy `edu-tabs`.
- Leer `.claude/reference/dialogs-sync.md` si el móvil usa un cajón (nunca dentro de un `@if`).
- Trabajar en worktree/rama `chat/*` (junction de `node_modules`, sin reinstalar). Push a `main` despliega a producción.

## ALCANCE
- `pagos-shell/` (componente, plantilla, estilos, spec): reemplazar la tira de pestañas por el menú lateral y el menú móvil de dos niveles.
- Specs que dependen del DOM de las pestañas: `pagos-shell.component.spec.ts` y el caso de cambios sin guardar en `configurar-anio.component.spec.ts`.
- `pagos.routes.ts` solo si hace falta ajustar metadatos; las rutas no cambian.

## DECIDIR EN /design
- Segundo nivel en móvil: en el mismo menú o en un cajón; cómo volver al primer nivel con el teclado.
- Semántica: hoy es una `tablist`. Un menú lateral con rutas reales apunta a `nav` + enlaces con `aria-current="page"`; confirmar y definir qué navegación por teclado se conserva.
- Qué pasa entre 641 px y un portátil chico: el menú resta ancho a las pantallas (ver riesgos).

## TESTS MÍNIMOS
- Las 9 pantallas se alcanzan desde el menú, agrupadas igual y con los mismos nombres.
- La entrada marcada sigue a la ruta, incluidas las hijas (`estado-cuenta/:estudianteId`, `fichas/:id`).
- Con cambios sin guardar (Configurar año, ficha), elegir otra pantalla pregunta; con «Quedarme» no navega y la marca vuelve a la actual.
- A 640 px o menos: el botón muestra la pantalla actual; grupo → pantalla; se puede volver y cerrar con teclado.
- A 375 px: sin scroll horizontal, objetivos táctiles ≥ 44 px, nada cortado.

## REGLAS OBLIGATORIAS
- Standalone + OnPush, `inject()`, signals; alias del proyecto; logger del core; `takeUntilDestroyed` en suscripciones.
- Archivos ≤ 300 líneas (`pagos-shell.component.ts` tiene 188 con estilos y textos inline: si crece, separar).
- `INV-PG17` / `INV-PG18`: qué ve cada rol no cambia; los permisos viven en la ruta padre.
- Una sola verdad por concepto: el encabezado vive en el shell; solo cambian sus textos.
- Solo Pagos: no tocar otros módulos ni la capa `@edu-ui`.
- Sin cambios de BE, contratos ni permisos.
- Commits en inglés, Conventional Commits, **sin `Co-Authored-By`**.

## IMPLEMENTATION DETAIL (ADR-0006)
Estado leído el 2026-12-10, sin editar:
- `pagos-shell.component.ts`: constantes `OPERACION` (panel, registrar, meses-pagados, estado-cuenta, sin-dato, fichas) y `CONFIGURACION` (consistencia, configurar-anio, importar), cada una con `value`, `label`, `icon`; `HEADERS` por pestaña para `app-page-header`.
- **Marca activa**: `routeTab` (`toSignal` de `NavigationEnd`, toma `route.firstChild.snapshot.url[0].path`) + `activeTab = linkedSignal(() => routeTab())`. `onTabChange` adelanta la marca, navega y la revierte si la navegación se cancela o falla. El menú nuevo debe conservar ese comportamiento (con `routerLinkActive` saldría gratis la marca por ruta: verificarlo con el guard).
- La plantilla usa un truco de proyección (`ngProjectAs="edu-tab"` para rótulos y líneas) y estilos `::ng-deep` sobre `.edu-tabs__list`; todo eso desaparece con el menú propio.
- El comentario del shell dice que el teclado «recorre las 8»; hoy son 9.
- `pagos.routes.ts`: `canDeactivate: [pendingChangesGuard]` en `configurar-anio` y `fichas/:id`.
- Specs que consultan el DOM actual: `.edu-tab--active`, `edu-tab button`, `.edu-tabs__list` (en `pagos-shell.component.spec.ts` y `configurar-anio.component.spec.ts`).

**Riesgos a comprobar** (inferidos, no verificados):
- El menú lateral resta ancho: revisar Meses pagados y la tabla de deudores entre 641 y ~1100 px.
- La barra fija de cambios de Configurar año usa `position: sticky` (`pagos.sticky-actions`) y reserva el hueco del FAB; el layout de dos columnas no debe romper el sticky.
- El panel tiene un salto móvil «Ir a ¿Quiénes deben?».

## APRENDIZAJES TRANSFERIBLES (chat 1026)
- **Verificación en vivo que funcionó**: BE con `dotnet run --launch-profile http` desde `WD/Educa.API/Educa.API` (`Development` → `UseTestEnv: true`, puerto 5139); FE con `node --max_old_space_size=2048 ./node_modules/@angular/cli/bin/ng.js serve --port=4201 --watch=false --hmr=false`. Medir RAM antes (con 3,2 GB libres alcanzó, justo) y matar ambos al terminar. La sesión de admin de prueba ya estaba iniciada en Chrome.
- **375 px**: iframe de 375 px en la misma pestaña con `src` = la pantalla; medir `scrollWidth` contra `clientWidth` dentro del iframe.
- No recargar ni navegar con `navigate` si hay cambios sin guardar: `beforeunload` abre un diálogo nativo que bloquea la automatización.
- **Tests**: `bunx vitest run <carpeta> --maxWorkers=2`. Con `--maxWorkers=1` salen fallos falsos («Cannot set base providers because it has already been called»).
- **Los tests no tipan las plantillas**: correr `ng build` siempre (en 1026 pasaron los tests y falló el build). Al correrlo en background, escribir el exit code dentro del log; un `echo` final tapa el fallo.
- El brief nace sin trackear en `main`: al cerrar con `/end`, copiarlo a `awaiting-prod/` dentro del worktree, commitearlo en la rama y borrar el original de `running/` en `main`.
- Commit con `git commit -F <archivo>`.

## ESTADO DEL PLAN AL CREAR ESTE BRIEF
- F1 (1016), F2 (1025) y F3 (1026) mergeadas en `main` **local, sin push** (junto con el loader lote 2). Los tres briefs siguen en `awaiting-prod/`.
- F3 se verificó en vivo en local el 2026-12-10 (escritorio y 375 px, todo OK), pero **no quedó anotado**: el plan y el brief 1026 todavía dicen «pendiente». Se puede anotar en el commit de este chat.
- Detalle visual de F3 sin decidir: al abrir un paso el título se ve dos veces (encabezado del acordeón y `h3` interno). No es de F4.

## FUERA DE ALCANCE
- F5 (re-medición y registro del patrón en la guía de diseño).
- El contenido de las pantallas de Pagos, salvo ajustes de ancho que el menú obligue.
- Otros módulos de admin; el menú no se generaliza.
- La franja de «Salud de sede».

## VALIDACIÓN FINAL
- `bun run lint`; tests de `pagos/` y la suite completa (`--maxWorkers=2`); `ng build` con heap acotado.
- Verificación en vivo, local con BBDD de prueba, como Administrador: las 9 pantallas desde el menú, teclado, cambios sin guardar con «Quedarme», escritorio, ancho intermedio y 375 px.

## CRITERIOS DE CIERRE
- [x] Validación final pasa (lint, build, 550/550 archivos de spec, 6028 tests por lotes).
- [x] 9 pantallas alcanzables desde el menú lateral y desde el menú de dos niveles (por debajo de 1024 px, no 640: decisión del usuario), con las mismas rutas, permisos y migas.
- [x] La marca activa se queda en la actual si la navegación se cancela.
- [x] Plan: F4 marcada ✅ con el desvío si lo hubo.
- [x] Brief movido a `awaiting-prod/` (o `closed/`) en el mismo commit que el código.

## COMMIT MESSAGE sugerido
`feat(pagos): move the module navigation into a side menu`

## CIERRE
Pedir al usuario que revise el menú en escritorio y a 375 px, y que confirme la forma del segundo nivel en móvil.

## DISEÑO ACORDADO (2026-12-10)

Decidido por el usuario:
- **Corte del menú**: botón + cajón hasta 1023 px; menú lateral desde 1024 px. Cambia el «≤ 640 px» del plan **solo para el menú**; el corte móvil del contenido (tarjetas) sigue en 640 px.
- **Segundo nivel**: dentro de un `edu-drawer` (desde abajo), con «Volver» en el nivel 2.

Resuelto por el código:
- `nav` + listas de enlaces `routerLink` con `aria-current="page"`; teclado Tab/Enter (se pierden las flechas de la `tablist`).
- La marca sale solo de la ruta; se eliminan `linkedSignal` y `onTabChange`.
- El cajón se cierra cuando la navegación **termina o se cancela**, no al hacer clic: si se cerrara antes, al terminar su transición devolvería el foco al botón y se lo quitaría al diálogo de cambios sin guardar.
- Cabecera propia dentro del cajón (la de `edu-drawer` tiene el botón cerrar de 32 px, bajo el mínimo táctil de 44).
- Encabezado de página dentro de la columna de contenido.

## RESULTADO (2026-12-10)

**Cambia respecto al diseño de arriba**: el cajón ya no se cierra al terminar la navegación. Los enlaces del cajón no usan `routerLink`: cierran el cajón, esperan a que salga del DOM y recién entonces navegan.

**Por qué (hallazgo en vivo)**: dentro de un iframe a 375 px, navegar con el `edu-drawer` todavía montado colgaba el renderer (100 % reproducible; sin cajón o sin view transitions, no). jsdom no lo detecta. En la ventana real (ancho de escritorio, botón forzado visible) no se reprodujo. «Atrás» del navegador con el cajón abierto sigue colgando **en el iframe** y funciona en la ventana real. **Probar en un teléfono real**: elegir pantalla desde el menú, y «atrás» con el menú abierto.

**Ajuste de ancho**: encabezados de la tabla de deudores en dos líneas (`quienes-deben-table.component.scss`). Sin desplazamiento lateral desde ~1180 px; entre 1024 y 1180 se desplaza, con «Registrar pago» fijo.

**Pendiente fuera de alcance**:
- Textos que aún dicen «pestaña»: `generar-cargos.component.ts` (2) e `importacion.component.html` (1).
- `design-system.md` B12 sigue poniendo `PagosShellComponent` como ejemplo de pestañas agrupadas (lo cubre F5).

Deuda registrada: `debt/debt-educa-web-drawer-navegacion-cuelga-pestana.md`.

## ⚠️ Docs flagged for review (skipped)
<!-- doc-watch-skipped -->

| Doc | Disparado por | Nota |
|---|---|---|
| `.claude/reference/design-system.md` (B12) | `pagos-shell.component.html`, `*.scss` de Pagos | Desactualizado: pone `PagosShellComponent` como ejemplo de pestañas agrupadas. Se corrige en F5, que registra el menú lateral. |

Los otros matches (`context/domain.md`, `reference/a11y.md`, `reference/testing.md`) son por globs amplios: no cambió ninguna convención que describan.
