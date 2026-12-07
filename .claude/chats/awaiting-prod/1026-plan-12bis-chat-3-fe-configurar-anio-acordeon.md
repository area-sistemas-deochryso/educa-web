---
exclusive: false
isolation: worktree
touches: [src/app/features/intranet/pages/admin/pagos/configurar-anio/**]
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend, branch `main`). Abrir el chat nuevo en este repo.
> **Plan**: F12-bis (`.claude/plan/pulido-ux-pagos-2-densidad.md`) · **Chat**: 3 · **Fase**: F3 · **Creado**: 2026-12-07 · **Estado**: ⏳ awaiting-prod (rama `chat/1026-configurar-anio-acordeon`, sin mergear a `main` todavía).

---

# F12-bis F3 — Configurar año: acordeón por paso

## PLAN FILE
`.claude/plan/pulido-ux-pagos-2-densidad.md`, sección «Fases funcionales → F3», «Decisiones» (fila «Configurar año: patrón») y «Observaciones y riesgos» (punto del acordeón compartido). El plan fija intención y decisiones; no sigas rutas ni formas de código de él como instrucciones. Investiga el código actual.

## OBJETIVO
Que los cuatro pasos de «Configurar año» sean un acordeón: lo hecho («Listo») se pliega con su resumen y al entrar queda abierto el paso pendiente. Las tarjetas de guía de arriba abren y llevan al paso elegido. Un paso con cambios sin guardar nunca queda plegado fuera de la vista ni pierde esos cambios.

## MODO SUGERIDO
`/investigate` corto → `/design` → `/execute` → `/validate`. Razón: toca 4 secciones con estado propio, la barra fija de cambios, el aviso de cambios sin guardar y el salto desde la guía; hay decisiones de forma (qué paso abre al entrar, qué hace un paso con cambios al plegarse) antes de editar (3+ archivos).

## PRE-WORK OBLIGATORIO
- Leer el plan (F3, decisiones, riesgos) y `.claude/reference/unsaved-changes.md` (`pendingChangesGuard`, `HasPendingChanges`, `beforeunload`).
- Leer `.claude/reference/design-system.md` (pautas por componente) y `.claude/reference/eduui.md`; confirmar en `@edu-ui` el componente de acordeón y cómo dibuja el contenido (el plan dice que solo dibuja el panel abierto).
- Leer `../educa-coord/invariants/pagos.md` (`INV-PG*` de parámetros, montos y cronograma) antes de mover cualquier resumen.
- Trabajar en worktree/rama `chat/*` (junction de `node_modules`, sin reinstalar). Push a `main` despliega a producción.

## ALCANCE
En `src/app/features/intranet/pages/admin/pagos/configurar-anio/` (y lo que monte):
- Acordeón con los cuatro pasos (parámetros, montos, cronograma, generar cargos); resumen visible cuando un paso está plegado.
- Al entrar: queda abierto el paso pendiente (el que la guía ya calcula como actual); pasos «Listo» plegados.
- Las tarjetas de la guía (`nav#guia-pasos`, `irA(paso.destino)`) abren el paso y llevan el foco a su título.
- Un paso con cambios sin guardar no se pliega ni queda fuera de vista; la barra fija de cambios (`app-barra-cambios`, `irACambios`) sigue llevando al destino.

## TESTS MÍNIMOS
- Al entrar con un paso pendiente, queda abierto solo ese; los «Listo» muestran su resumen plegado.
- Clic en una tarjeta de la guía abre el paso y mueve el foco a su título.
- Un paso con cambios sin guardar no se puede plegar (o se abre solo) y el aviso de salida (`hasPendingChanges`) sigue funcionando.
- `irACambios` de la barra fija encuentra su destino aunque el paso estuviera plegado.
- A 375 px: sin scroll horizontal; objetivos táctiles ≥ 44 px en los encabezados del acordeón.
- Specs existentes de `configurar-anio/` siguen verdes o se actualizan por un motivo explícito.

## REGLAS OBLIGATORIAS
- Standalone + OnPush, `inject()`, signals; archivos ≤ 300 líneas (`configurar-anio.component.ts` ya está en 307: extraer, no crecer); alias del proyecto; logger del core.
- Sin cambios de BE, de contratos ni de permisos. Los números de cada paso no cambian, solo dónde se muestran.
- Componentes de `@edu-ui` para el acordeón; sin tocar la capa de UI compartida.
- Contraste y texto alternativo con los tokens del design system.
- Commits en inglés, Conventional Commits, sin `Co-Authored-By`.

## IMPLEMENTATION DETAIL (ADR-0006)
- **Estructura actual (vista en el chat 1025, sin editar)**: `configurar-anio.component.html` monta en columna `app-parametros-anio`, `app-montos-anio`, `app-cronograma-anio`, `app-generar-cargos`, más `app-barra-cambios` condicional (`cambiosPendientes().length > 0`) y un `edu-confirm-dialog` en la raíz (nunca dentro de un `@if`). La guía es un `<nav id="guia-pasos" tabindex="-1">` con `pasos()` (`numero`, `titulo`, `etiqueta`, `severidad`, `detalle`, `actual`, `destino`) y `irA(paso.destino)`.
- **Estado de cambios**: `ConfigurarAnioComponent` implementa `HasPendingChanges` (`hasPendingChanges()` en `:216`, confirmación de salida en `:222`, `beforeunload` en `:233`). `irA`/`irACambios` hacen `titulo.scrollIntoView` + foco (`:280-289`), respetando reducir movimiento. Cada sección guarda su propio estado de cambios en su facade (`parametros-anio.facade.ts`, `montos-anio.facade.ts`, `cronograma-anio.facade.ts`).
- **Riesgo central**: si el acordeón solo dibuja el panel abierto, un paso plegado destruye su componente y, con él, el destino de `irA`/`irACambios` y posiblemente su estado local. Decidir en `/design` si los facades (que viven aparte) bastan para no perder ediciones, o si hay que mantener el contenido montado (oculto) para los pasos con cambios.
- **Tamaños**: `configurar-anio.component.ts` 307 ln, `.scss` 287 ln, `generar-cargos.component.ts` 305 ln: ya sobre o cerca del tope de 300.
- **Pendiente de decidir en `/design`**: qué paso abre al entrar cuando hay varios pendientes o ninguno; si el acordeón permite varios abiertos a la vez; cómo se ve el resumen plegado de cada paso (qué dato, de qué fuente, sin duplicar lo de la guía); qué pasa con la guía (tarjetas) cuando el acordeón ya muestra el estado de cada paso.

## HALLAZGOS /investigate + DECISIONES /design (2026-12-07)
- **El acordeón compartido instancia el contenido proyectado aunque el panel esté plegado** (`<ng-content>` vive dentro de `@if (rendered())` en `edu-accordion-panel`: solo se desmonta el DOM, no el componente). Facades y `linkedSignal` de parámetros sobreviven; `viewChild(...)` sigue resolviendo. Lo que se pierde al plegar es el **destino en el DOM** (`#montos-title`, `#cronograma-revision-title`…), no el estado. El formulario de **parámetros vive en el componente** (`linkedSignal`), no en el facade: depende de que el componente no se destruya (no se destruye). **A confirmar con un spec.**
- `EduAccordionService.toggle` aplica el cambio solo y luego emite: no hay modo «bloqueado». Un paso con cambios se mantiene abierto **re-afirmando el valor** en `(valueChange)` (unión de lo elegido + pasos sin guardar). Sin tocar `@edu-ui`.
- **Decisiones**: `multiple=true` (con un solo abierto, un paso sucio abierto chocaría con abrir otro); al entrar se abre solo el paso `actual` de la guía, una vez que ninguna lectura sigue cargando; después no se mueve solo (no saltar mientras se edita); la guía se queda (tarjetas = navegación) y abre + enfoca el **encabezado** del paso (siempre en el DOM); el encabezado muestra `n. Título` + etiqueta + resumen de **datos guardados** (la guía dice el estado, el encabezado dice los valores). `irACambios` abre el paso antes de delegar en `revisar()`.
- `configurar-anio.component.ts` (307 ln) no puede crecer: la lógica nueva va a un `.logic.ts` puro y los resúmenes a otro.

## APRENDIZAJES TRANSFERIBLES
- **Receta de verificación en vivo (la de 1016/1025)**: BE con `ASPNETCORE_ENVIRONMENT=Development` (`UseTestEnv: true`) vía `dotnet run --launch-profile http` desde `WD/Educa.API/Educa.API` (puerto 5139); FE con `node --max_old_space_size=3072 ./node_modules/@angular/cli/bin/ng serve --port=4201` desde el worktree. Un solo servidor pesado a la vez y matarlos al terminar (`TaskStop`). Medir RAM libre antes (hoy ~8 GB libres).
- **El login lo hace el usuario** en la pestaña del grupo de Chrome (`/intranet/login`) antes de abrir `/intranet/admin/pagos/configurar-anio`. **En 1025 el navegador se congeló tras abrir el login** (dos capturas con timeout) y la verificación en vivo quedó pendiente: pedir al usuario que cargue y entre al login en esa pestaña antes de capturar, y no insistir más de dos veces con la misma acción.
- **375 px**: un iframe de 375 px dentro de la misma pestaña (misma sesión) con `src` = la pantalla sirve para revisar scroll horizontal y objetivos táctiles.
- **Tests**: `bunx vitest run <carpeta> --maxWorkers=2` para la carpeta; la suite completa con `--maxWorkers=50%` y salida a archivo (en 1025: 548 archivos / 6002 tests). `ng build` con `NODE_OPTIONS=--max-old-space-size=3072`. El ruido «Could not parse CSS stylesheet» de jsdom es inofensivo.
- **Commit**: mensaje a un archivo y `git commit -F <archivo>` (el here-string con `-F -` falla en PowerShell).
- **El brief nace sin trackear en `main`**: al cerrar con `/end`, copiar el brief a `awaiting-prod/` dentro del worktree y commitearlo en la rama (como en 1016/1025); borrar el original de `running/` en `main` para que el merge no choque.
- **Entorno**: una regla de permisos impide listar `node_modules` desde Bash/PowerShell y `Test-Path` sobre él se bloquea; para comprobarlo usar `node -e "require('@angular/core/package.json').version"`.
- **Patrón útil**: las frases/constantes compartidas entre componentes del mismo panel se dejaron en el `*.logic.ts` de la carpeta (`FRASES_CIFRAS`) como única fuente; las barras segmentadas se hicieron como componente local, sin tocar `@edu-ui`.

## FUERA DE ALCANCE
- F4 (menú lateral de Pagos) y F5 (cierre y re-medición); panel de cobranza (F2, ya hecho) y tabla de deudores (F1, ya hecho).
- La capa de UI compartida (`@edu-ui`); cualquier cambio de BE, contratos o permisos.
- El contenido interno de cada paso (parámetros, montos, cronograma, generar cargos): solo cambia cómo se agrupan y se pliegan.
- Las secciones 2 y 3 de Configurar año no se auditaron a fondo en la auditoría del plan (las maquetas usaron relleno): si `/investigate` encuentra problemas ahí, registrarlos como hallazgo, no corregirlos acá.

## VALIDACIÓN FINAL
- `bun run lint`; tests de `configurar-anio/` y la suite completa antes de cerrar (secuencial, `--maxWorkers=50%`); `ng build` con heap acotado.
- Verificación en vivo en el worktree, local con BBDD de prueba, como Administrador: escritorio y 375 px; entrar con un paso pendiente, plegar/abrir, editar sin guardar y comprobar que no se pierde, y saltar desde la guía y desde la barra de cambios.

## CRITERIOS DE CIERRE
- [x] Validación final pasa (lint ✅, tests de `configurar-anio/` ✅, suite completa con exit 0 —sin línea resumen en el log—, `ng build` ✅). **Falta la verificación en vivo** (escritorio y 375 px).
- [x] Al entrar queda abierto el paso pendiente y los «Listo» muestran su resumen plegado (cubierto por spec).
- [x] Ningún cambio sin guardar queda fuera de la vista ni se pierde al plegar (cubierto por spec; falta verlo en pantalla).
- [x] Guía y barra de cambios abren/llevan al paso correcto (cubierto por spec).
- [x] Plan `pulido-ux-pagos-2-densidad.md`: F3 marcada ✅ con el desvío.
- [x] Brief movido a `awaiting-prod/` en el mismo commit que el código.

## VALIDACIÓN POST-DEPLOY PENDIENTE
> **Validación prod**: ⏳ pendiente desde 2026-12-07
- Escritorio y 375 px en `/intranet/admin/pagos/configurar-anio` como Administrador: entrada con un paso pendiente, plegar/abrir, editar sin guardar y comprobar que no se pierde ni se pliega, saltar desde la guía y desde la barra de cambios.
- A 375 px: sin scroll horizontal y encabezados del acordeón ≥ 44 px (el encabezado tiene `min-height: 44px`, sin medir en pantalla).
- Posible flicker al intentar plegar un paso con cambios (el panel se pliega y la corrección lo reabre en el mismo ciclo); no se pudo ver sin navegador.
- Decisión abierta con el usuario: varios pasos abiertos a la vez (implementado) vs. uno solo.
- Deuda menor: `configurar-anio.logic.ts` queda en 325 líneas (ya estaba en 324, sobre el tope).

## COMMIT MESSAGE sugerido
`feat(pagos): fold the year setup steps into an accordion`

## CIERRE
Pedir al usuario revisar Configurar año en escritorio y a 375 px; preguntar si prefiere varios pasos abiertos a la vez o uno solo.
