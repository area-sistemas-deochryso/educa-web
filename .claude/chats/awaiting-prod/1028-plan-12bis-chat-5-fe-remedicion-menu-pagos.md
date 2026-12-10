---
exclusive: false
isolation: worktree
touches:
  - .claude/plan/pulido-ux-pagos-2-densidad.md
  - .claude/plan/pulido-ux-pagos-hallazgos.md
  - .claude/reference/design-system.md
  - src/app/features/intranet/pages/admin/pagos/configurar-anio/generar-cargos.component.ts
  - src/app/features/intranet/pages/admin/pagos/importacion/importacion.component.html
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend, branch `main`). Abrir el chat nuevo en este repo.
> **Plan**: F12-bis (`.claude/plan/pulido-ux-pagos-2-densidad.md`) · **Chat**: 5 · **Fase**: F5 · **Creado**: 2026-12-10 · **Estado**: ✅ cerrado localmente 2026-12-10.
> **Validación prod**: ⏳ pendiente desde 2026-12-10 — los textos de Importar y de «Generar cargos» dicen «pantalla»; probar en un teléfono real el menú y «atrás» con el cajón abierto.

---

# F12-bis F5 — Cierre: re-medición y registro del menú lateral

## PLAN FILE
`.claude/plan/pulido-ux-pagos-2-densidad.md`: «Fases funcionales → F5» y «Done-when». El plan fija intención y decisiones; investiga el código actual.

## OBJETIVO
Volver a medir el módulo de Pagos con la rúbrica del plan anterior, a escritorio y a 375 px, y registrar en la guía de diseño el menú lateral como excepción deliberada a la regla de pestañas, con el criterio de cuándo usarlo.

## MODO SUGERIDO
`/investigate` (re-medir) → `/execute` (guía y textos) → `/validate`. Razón: primero hay que medir; lo que se corrija depende de lo que salga.

## PRE-WORK OBLIGATORIO
- Rúbrica R1-R8, severidades y flujos: `.claude/plan/pulido-ux-pagos.md`, «Objetivo y cómo se mide» y «Alcance».
- Medición contra la que se compara: `.claude/plan/pulido-ux-pagos-hallazgos.md` §10 (tabla antes/después y abiertos). Método: §7.
- `.claude/reference/design-system.md` B12, B16 y B17.
- `.claude/rules/browsing.md`: solo local con BBDD de prueba.

## ALCANCE
1. Re-medición por flujo. Dejar el resultado como sección nueva en `pulido-ux-pagos-hallazgos.md`.
2. `design-system.md`: B12 todavía pone `PagosShellComponent` como ejemplo de pestañas agrupadas. Corregirlo y registrar el menú lateral (cuándo usarlo y cuándo no).
3. Tres textos visibles que aún dicen «pestaña» (venían del meta-refresh de 1027):
   - `configurar-anio/generar-cargos.component.ts:152` («en la pestaña «Sin dato»»)
   - `configurar-anio/generar-cargos.component.ts:210` («en la pestaña correspondiente»)
   - `importacion/importacion.component.html:6` («pestaña «Configurar año»»)

## DECIDIR CON EL USUARIO
**El menú de dos niveles parece empeorar R1 por debajo de 1024 px.** Antes, a 375 px, las pestañas estaban todas a la vista (1 toque para cambiar de pantalla). Ahora son 3: botón → grupo → pantalla. El «Done-when» del plan pide no empeorar ningún criterio en ningún flujo. Es una inferencia a partir del diseño: medirlo por flujo y, si se confirma, preguntar si se acepta y se anota, o si se acorta (por ejemplo, abriendo el cajón directo en el grupo actual).

## TESTS MÍNIMOS
- R1 por flujo no empeora contra §10.1, en escritorio y a 375 px (ver el punto anterior).
- R6: las 9 pantallas a 375 px sin scroll horizontal. Ya medido en 1027 (0 px en las 9, botón de 44 px); falta objetivos táctiles dentro de cada pantalla.
- R7: recorrido con teclado del menú lateral y del cajón.
- Si se tocan los textos, la suite de `pagos/` sigue en verde.

## REGLAS OBLIGATORIAS
- Standalone + OnPush, `inject()`, signals, alias del proyecto, logger de `@core/helpers`.
- Solo Pagos; no tocar `@edu-ui`. Sin cambios de BE, contratos ni permisos.
- `INV-PG10`, `INV-PG14`, `INV-PG17`, `INV-PG18`, `INV-PG19`.
- Commits en inglés, Conventional Commits, **sin `Co-Authored-By`**.

## IMPLEMENTATION DETAIL (ADR-0006)
Estado al 2026-12-10, `main` @ `aaf72b44` (11 commits sin push).

- **F1-F4 hechas y mergeadas**; sus briefs (1016, 1025, 1026, 1027) siguen en `awaiting-prod/`.
- **Navegación nueva** en `pages/admin/pagos/pagos-shell/`: `pagos-nav.config.ts` (grupos y encabezados), `pagos-nav.component.*` (lateral desde 1024 px; por debajo, botón `.trigger` y `edu-drawer` desde abajo), `pagos-shell.component.*` (grid de dos columnas, `currentScreen` desde `NavigationEnd`).
- Ya no hay `tablist`: son enlaces con `aria-current="page"`, teclado con Tab y Enter. El criterio T-05 de §10.2 (pestañas visibles) ya no aplica tal cual.
- Son **9** pantallas; §9 y §10 midieron 8 pestañas.
- Los enlaces del cajón no usan `routerLink`: `goFromDrawer` cierra el cajón, espera a que salga del DOM y navega.
- Tabla de deudores: encabezados en dos líneas. Sin scroll lateral desde ~1180 px; entre 1024 y 1180 se desplaza, con «Registrar pago» fijo (revisar contra R4).
- Visto en F3 y sin decidir: al abrir un paso de Configurar año el título sale dos veces (cabecera del acordeón y `h3` interno). Candidato a hallazgo R4.

## APRENDIZAJES TRANSFERIBLES
- **Servidores**: BE con `dotnet run --launch-profile http` desde `WD/Educa.API/Educa.API` (`UseTestEnv: true`, puerto 5139); FE con `node --max_old_space_size=2048 ./node_modules/@angular/cli/bin/ng.js serve --port=4201 --watch=false --hmr=false` desde el worktree. Medir RAM antes y matarlos al terminar.
- **Sesión**: cerrar la pestaña desloguea; se vuelve a entrar con el ícono `->]` de la cuenta de admin de prueba en el switcher.
- **Anchos**: `resize_window` no achica la ventana maximizada (queda en 1178 px). Para 375 px, iframe. Con el escalado de Windows, un iframe de 1024 px no activa el corte: usar 1025.
- **Cuelgue conocido**: dentro del iframe, «atrás» con el cajón abierto congela la pestaña (`debt/debt-educa-web-drawer-navegacion-cuelga-pestana.md`). Para cambiar de pantalla en el iframe, clic en `.side-nav a` (oculto pero funciona) o en el cajón; nunca `history.back()` con el cajón abierto. Si se cuelga: pestaña nueva.
- Un `window.open` angosto queda en `visibility: hidden`: no sirve para probar móvil.
- **Suite completa**: se corta con exit 0 sin correr todo (`debt/debt-educa-web-vitest-suite-truncada.md`). Correr por lotes de 40 archivos con `bunx vitest run <archivos> --maxWorkers=2` y exigir la línea resumen de cada lote (550 archivos, 6028 tests al cierre de 1027). En primer plano: en segundo plano el sistema la mató por memoria.
- `ng build` con `--max_old_space_size=3072`; correrlo siempre, los tests no tipan las plantillas.
- El brief nace sin trackear en `main`: en `/end`, copiarlo a su bucket dentro del worktree, commitearlo en la rama y borrar el original.

## FUERA DE ALCANCE
- Rehacer paneles, tabla o acordeón: F5 mide y registra. Un hallazgo 🔴 o 🟠 abre brief propio.
- Otros módulos; el menú lateral no se generaliza.
- La franja de «Salud de sede» y el paginador de 32 px de `edu-ui` (ya anotado en §10.3).

## VALIDACIÓN FINAL
- `bun run lint`; tests de `pagos/`; `ng build`.
- Verificación en vivo de los textos cambiados, local con BBDD de prueba.

## CRITERIOS DE CIERRE
- [x] Re-medición escrita, con veredicto por flujo y lo no medido declarado.
- [x] La pregunta de R1 en móvil, respondida por el usuario.
- [x] Guía de diseño actualizada.
- [x] Ningún texto del módulo llama «pestaña» a una pantalla de Pagos.
- [x] Plan: F5 marcada ✅.
- [x] Maestro: F12-bis no figura en la cola; agregarlo o anotar su cierre.
- [x] Brief movido a `awaiting-prod/` (o `closed/`) en el mismo commit.

## RESULTADO (2026-12-10)
Lint 0 errores; `pagos/` 85 archivos, 1350 tests; `ng build` OK. Medición en `pulido-ux-pagos-hallazgos.md` §11.

Briefs derivados, en `open/`:
- **1029** — F5-01 🟠: el cajón abre en el grupo de la pantalla actual.
- **1030** — F5-02 🟠 y F5-03 🟡: tablas que no caben entre 1024 y ~1150 px.

## COMMIT MESSAGE sugerido
`docs(pagos): record the side menu pattern and close the density plan`

## CIERRE
Pedir al usuario el resultado de la prueba en teléfono de 1027 (menú y botón «atrás»), si ya hizo push.
