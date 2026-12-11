---
exclusive: false
isolation: worktree
touches:
  - src/app/features/intranet/pages/admin/pagos/pagos-shell/pagos-nav.component.ts
  - src/app/features/intranet/pages/admin/pagos/pagos-shell/pagos-nav.component.html
  - src/app/features/intranet/pages/admin/pagos/pagos-shell/pagos-shell.component.spec.ts
  - .claude/reference/design-system.md
  - .claude/plan/pulido-ux-pagos-hallazgos.md
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend, branch `main`). Abrir el chat nuevo en este repo.
> **Plan**: F12-bis (`.claude/plan/pulido-ux-pagos-2-densidad.md`) · **Chat**: 6 · **Hallazgo**: F5-01 🟠 · **Creado**: 2026-12-10 · **Estado**: ✅ implementado 2026-12-11.
> **Validación prod**: ⏳ pendiente desde 2026-12-11

---

# F12-bis F5-01 — El cajón de Pagos abre en el grupo de la pantalla actual

## OBJETIVO
Por debajo de 1024 px, que al tocar el botón del menú el cajón muestre directamente las pantallas del grupo en que se está. «Volver» lleva a la lista de grupos.

## DECISIÓN YA TOMADA (usuario, 2026-12-10)
- Elegida: abrir en el grupo actual. **2 toques** dentro del grupo, **4** para saltar al otro (hoy son 3 siempre). El costo de los 4 se mostró y se aceptó.
- Descartadas, no reabrir sin dato nuevo: lista única con las 9 pantallas (2 toques siempre) y dejar los 3 toques.

## MODO SUGERIDO
`/execute` → `/validate`.

## PRE-WORK OBLIGATORIO
- `.claude/plan/pulido-ux-pagos-hallazgos.md` §11.2 a §11.4.
- `.claude/reference/design-system.md` B18.
- `debt/debt-educa-web-drawer-navegacion-cuelga-pestana.md`.

## IMPLEMENTATION DETAIL (ADR-0006)
Estado al 2026-12-10 (rama de 1028).
- `openDrawer()` en `pagos-nav.component.ts` pone `selectedGroup` en `null`; ese es el punto a cambiar (`currentGroup()` ya existe).
- Foco inicial: hoy `cdkFocusInitial` está en el botón del grupo actual (nivel 1). Al abrir en nivel 2 hay que decidir dónde cae; lo natural es el enlace con `aria-current="page"`.
- `showGroups()` ya devuelve el foco al botón del grupo del que se vino.
- Specs que asumen que abre por los grupos: `pagos-shell.component.spec.ts`, bloque «menú de dos niveles en pantallas angostas» (en especial «primero se elige el grupo…» y «Escape cierra el cajón y al reabrirlo vuelve a empezar por los grupos»).
- B18 dice «primero grupo, luego pantalla» y «3 toques»: actualizar ambos.

## TESTS MÍNIMOS
- Al abrir se ven las pantallas del grupo actual, desde cada uno de los dos grupos.
- «Volver» muestra los dos grupos y desde ahí se llega a una pantalla del otro.
- Cerrar y reabrir vuelve al grupo de la pantalla vigente, no al último explorado.
- Teclado: el foco inicial queda dentro del cajón y `Escape` lo devuelve al botón.

## REGLAS OBLIGATORIAS
- Los enlaces del cajón siguen sin `routerLink` (cerrar, esperar a que salga del DOM, navegar).
- No tocar `@edu-ui`. Sin cambios de BE, contratos ni permisos. `INV-PG17`, `INV-PG18`.
- Commits en inglés, Conventional Commits, **sin `Co-Authored-By`**.

## APRENDIZAJES TRANSFERIBLES
- Servidores: BE con `dotnet run --launch-profile http` desde `WD/Educa.API/Educa.API` (puerto 5139, BBDD de prueba); FE con `node --max_old_space_size=2048 ./node_modules/@angular/cli/bin/ng.js serve --port=4201 --watch=false --hmr=false`. Medir RAM antes y matarlos al terminar.
- 375 px: iframe sobre la pestaña con sesión. Nunca `history.back()` con el cajón abierto (congela la pestaña).
- Tests de `pagos/` en lotes de 40 archivos con `--maxWorkers=2` (85 archivos, 1350 tests al 2026-12-10).

### Del chat 1030 (2026-12-10, ya en `main` @ `fcc951b8`)
- El error NU1903 que impedía compilar el BE se corrigió en `Educa.API` (`1d9e94b5`, brief 1031): arrancarlo normal con `dotnet run --launch-profile http`. Confirmar en el log «using TestConnection».
- Con `--watch=false`, cada cambio exige reiniciar el `ng serve`.
- En el navegador: `javascript_tool` corta a los 45 s. Lanzar las cargas de iframe sin esperar el resultado y consultarlo en otra llamada. Tras varias recargas seguidas la lista de deudores falló una vez (causa no identificada); «Reintentar» la recuperó.
- La suite de `pagos/` entera corrió de una vez con `--maxWorkers=3` en 40 s, con ~2,8 GB libres.
- **Limpieza del worktree**: los permisos deniegan `node_modules`, así que el agente no puede quitar el junction. Pedir al usuario: `! pwsh -NoProfile -Command "[System.IO.Directory]::Delete('<ruta-del-worktree>\node_modules')"` y recién después `git worktree remove`.
- Al cerrar: la línea de F12-bis en `maestro.md` todavía dice «pendiente `/wt-merge`» para el 1030; ya está mergeado.

## FUERA DE ALCANCE
- El menú lateral de escritorio. Las tablas a 1024-1150 px (brief 1030).

## CRITERIOS DE CIERRE
- [x] El cajón abre en el grupo actual, verificado a 375 px.
- [x] Specs actualizados; suite de `pagos/`, lint y build en verde.
- [x] B18 y el hallazgo F5-01 actualizados.

## RESULTADO (2026-12-11)
- `openDrawer()` abre en `currentGroup()`; `cdkFocusInitial` pasó del botón de grupo al enlace de la pantalla vigente.
- Suite completa en 14 lotes: 550 archivos, 6030 tests, 0 fallos. Lint 0 errores; build OK.
- jsdom da el `<a>` como no enfocable (sin geometría): el spec comprueba la marca `cdkFocusInitial` y el foco real se verificó en el navegador.
- La suite entera de una vez volvió a cortarse con exit 0 (`debt/debt-educa-web-vitest-suite-truncada.md`).

## VALIDACIÓN POST-DEPLOY
- En un teléfono real, desde una pantalla de «Operación»: el botón abre el cajón en ese grupo; elegir otra pantalla navega sin colgarse; «Volver» → «Configuración» → una pantalla funciona.

## COMMIT MESSAGE sugerido
`fix(pagos): open the screen drawer on the current group`
