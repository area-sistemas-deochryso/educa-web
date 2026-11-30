---
exclusive: false
isolation: worktree
touches:
  - src/app/features/intranet/pages/admin/pagos/sin-dato/**
  - .claude/plan/pulido-ux-pagos.md
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend, branch `main`). **Solo FE**: sin cambios de BE ni de contratos.
> **Plan**: [`plan/pulido-ux-pagos.md`](../../plan/pulido-ux-pagos.md) (F12) · **Fase**: F11 — A5a · Sin dato · **Creado**: 2026-11-27 · **Estado**: ✅ implementado 2026-11-30.
> **Validación prod**: ⏳ pendiente desde 2026-11-30 (verificar en prod con un rol administrativo: a 375 px cada alumno es una tarjeta sin scroll horizontal, «Confirmar en bloque…» abre con el salón filtrado, el error muestra «Reintentar» y reintenta de verdad; y en «¿Quiénes deben?» y demás pantallas con `app-error-state` que «Reintentar» vuelve a consultar). El DNI en la fila queda para el brief 998 (el BE-05 ya está en `main` de `Educa.API`, sin pushear ni desplegar).
> **MODO SUGERIDO**: /design → /execute → /validate — `/design` primero porque hay decisiones de diseño por mejora; luego `/execute` y `/validate`.
> **modules**: `payments`, `ui`
> **depends_on**: F3, F4, F5, F7 (verificar que esas fases estén cerradas antes de arrancar)
> **Worktree**: sí (`/wt-new`, con junction de `node_modules`). Levantar FE/BE para verificar en vivo no se hace en el checkout principal.

---

# F12 · F11 — A5a · Sin dato

## Objetivo

Que resolver lo «sin dato» sea rápido: en el móvil cada alumno como tarjeta con sus cargos y su botón «Estado de cuenta», «Confirmar en bloque…» que arranque en el salón ya filtrado, detalle resumido por concepto y estados de recarga y error que no engañan.

## Pre-work

1. **Leer** el plan `plan/pulido-ux-pagos.md`: la rúbrica R1-R8, «Qué NO cambia», la fase correspondiente y las filas de esta fase en «Decisiones de mejoras» (esa tabla es la fuente de verdad de lo aprobado).
2. **Leer los hallazgos y el artifact de la página** en `plan/pulido-ux-pagos-hallazgos.md` (§4 hallazgos, §3 enlace al artifact, §8 decisión y alternativa elegida por mejora). El artifact es el detalle de «cómo quedaría»; si no abre o difiere del documento, el documento manda.
3. **ADR-0006 — plan como contrato, no como plano**: el plan fija *qué* y *por qué*. Investigar el código **de hoy** antes de implementar y dejar el *cómo* descubierto en este brief, no en el plan.
4. **Invariantes que el pulido no puede romper**: `educa-coord/invariants/pagos.md` (`INV-PG17` «sin dato» se ve «En revisión» y sin monto, `INV-PG18` solo su propia cuenta, `INV-PG19`, `INV-EX01` cero diferencias con el estado de cuenta del colegio). El pulido toca **cómo se ve y se recorre**, nunca las reglas de dinero ni lo que cada rol puede ver u operar.
5. **Referencias de diseño**: `reference/design-system.md`, `reference/a11y.md`, `reference/eduui.md` (fuente única en `educa-web`, no en `educa-libs`), `reference/templates.md`, `reference/testing.md`.
6. **Entorno**: local contra BBDD de TEST (`UseTestEnv: true`, confirmar antes de mutar); la URL pública de prod es solo lectura (`rules/browsing.md`). No recorrer todas las opciones de un selector en el navegador: dispara el rate limit del BE.
7. **Verificación en vivo**: cada hallazgo se verifica con la **misma observación que lo detectó** (§7 del documento de hallazgos: iframe de 375 px, estados forzados parchando `fetch`), a escritorio y a 375 px, con el antes y el después. Las excepciones de Angular no salen en consola en dev: se ven interceptando `POST /api/sistema/errors`.

## Scope

Solo las mejoras **aprobadas** de esta fase. Cada una trae su decisión y la alternativa elegida en el §8 del documento de hallazgos.

- **A5a-P01** — En el móvil, cada alumno como tarjeta con sus cargos y su botón «Estado de cuenta»
- **A5a-P03** — «Confirmar en bloque…» que parta del salón ya filtrado
- **A5a-P05** — Al recargar, decirlo: «Actualizando…», con la tabla y los totales sin engañar
- **A5a-P06** — Error que dice qué hacer, un solo aviso y totales que no engañan
- **A5a-P07** — Sin resultados: «Quitar filtros»
- **A5a-P09** — Detalle resumido por concepto, con el total base del alumno
- **A5a-P10** — Paginador y selector con nombre, objetivos de 44 px, pie fijo en el diálogo y DNI en la fila

**Hallazgos 🟠 que esta fase debe cerrar**: A5a-01.

### Notas de F2 para esta fase
- A5a-P03 **toca qué opera el administrador** («decidir aparte»): aprobada con la opción A (el diálogo arranca en el salón filtrado, 7→5 clics); no necesita BE.
- A5a-P05 llegó primero sin decidir y se aprobó después con la opción A (mismo patrón que A4-P07 y A5b-P04).
- `INV-PG17`: el detalle resumido no puede mostrar importes que hoy no se muestran.

## Out of scope

- Cualquier mejora que no esté en la lista de arriba (aunque aparezca en el artifact): sin aprobación explícita no entra.
- Cambios de BE, contratos y reglas de dinero (recargo, mínimo, reparto, anulación, corte).
- Mejoras aprobadas de **otras fases** (si se cruzan, coordinar por brief; un archivo, un agente).
- Los pedidos de BE (BE-02, BE-03, BE-04): están fuera del plan.

## Regla de parada

Si una mejora de esta fase exige BE o un contrato, **no se implementa**: se registra como pedido de BE en «Decisiones de mejoras» y se avisa al usuario. Si una propuesta rozara lo que un rol ve u opera más allá de lo ya decidido, parar y preguntar.

## Criterio de cierre

- [ ] Cada mejora de la lista implementada, o con su razón registrada si se descartó al investigar.
- [ ] El 🟠 A5a-01 resuelto a 375 px; R1 de «confirmar en bloque» baja de 7 a 5 clics; ningún cargo «sin dato» muestra monto al rol que no debe verlo.
- [ ] Verificado en vivo con la misma observación que detectó el hallazgo, a escritorio y a 375 px, con antes y después.
- [ ] `lint`, `build` y tests en verde; tests nuevos para la lógica que cambió.
- [ ] Sin cambios fuera del alcance; `Qué NO cambia` respetado (verificado con el rol afectado).
- [ ] Plan y maestro actualizados al cerrar (estado de la fase).

## Siguiente

La fase siguiente del plan según su `depends_on` (ver tabla de fases) y, al final, Fcierre (990).

---

## Diseño (/design, 2026-11-30) — el *cómo* descubierto (ADR-0006: vive aquí, no en el plan)

> Worktree: `WT/educa-web/985-fe-f12-f11-a5a-sin-dato` · rama `chat/985-fe-f12-f11-a5a-sin-dato` (desde `f05dadb2`). Verificado: el artifact de la página abre y coincide con el documento de hallazgos.

### Estado de hoy (código leído)
- `SinDatoComponent`: tabla de 5 columnas (alumno, salón, cargos, detalle, acciones) en `.sin-dato__wrap` con scroll lateral; el detalle es un `<ul>` con **una línea por cargo** (`etiquetaConcepto` ya da la tilde: **A5a-P08 ya lo resolvió F3**, y el contraste del botón/textos lo resolvió F4: P02/P04 no son de esta fase).
- `SinDatoFacade`: `error` y `loading` son señales; `data()` **sobrevive al error** (totales viejos); la búsqueda usa `distinctUntilChanged` (misma trampa del debounce que F8/F9 resolvieron); no existe `limpiarFiltros`.
- `PagosApiService.sinDato()` **no lleva `X-Skip-Error-Toast`** (de ahí el aviso duplicado «Error del servidor»); `deben()`/`panel()`/`mesesPagados()` sí (`SIN_TOAST`).
- `ConfirmarLoteDialogComponent.open()` reinicia `salonId` a `null`; los botones «Cancelar»/«Confirmar N cargos» están **dentro del cuerpo**, no en `<ng-template #footer>`; «Calcular vista previa» apagado sin decir por qué.
- Reutilizable (F7/F8/F9): `app-record-card(-list)` + `injectIsMobile('(max-width: 640px)')`; `app-error-state [announce] [focusRetry]`; `QuienesDebenFiltersComponent.focusBuscar()/estaEscribiendo()`; patrón «Quitar filtros» y `limpiarFiltros()` de `QuienesDebenFacade`; «Actualizando…» de `MesesPagadosComponent`.
- Paginador: los nombres accesibles («Primera página», «Filas por página»…) y los 44 px **ya los dejó F4** en `edu-paginator` (compartido). Queda por decidir si se oculta con ≤ 1 página (no aprobado → **no se toca**).

### 🛑 Regla de parada — A5a-P10, parte «DNI en la fila»
`AlumnoSinDatoDto(EstudianteId, Estudiante, SalonId, Salon, Cargos, Detalle)` y `SinDatoFila` (FE) **no traen DNI**. Mostrarlo exige un campo nuevo en el contrato (pedido de BE, fuera del plan). **No se implementa**: se registra como pedido de BE y se avisa al usuario. El resto de P10 sí entra (selector «Salón» con nombre accesible, objetivos de 44 px del enlace/botones, pie fijo del diálogo).

### Decisiones
| Decisión | Elegido | Por qué |
|---|---|---|
| Tabla ↔ tarjetas | `injectIsMobile('(max-width: 640px)')`, DOM distinto | Mismo corte y patrón que F7/F8/F9 |
| Tarjeta móvil | `app-record-card`: título = alumno, datos Salón / Cargos / Total base, detalle resumido, acción «Estado de cuenta» a 44 px | Patrón F7; sin control de orden (el servidor no ordena) |
| Detalle resumido (P09) | Una línea por concepto: «Pensión · 6 cuotas (Marzo–Agosto) · S/ 1,920.00» + «Total base S/ …»; `<details>` «Ver las N líneas» con el detalle actual (vencimiento incluido) | Lo aprobado (A). Solo suma `montoBase` que **hoy ya se muestra** (INV-PG17: sin importes nuevos) |
| Rango de cuotas | Ordenado por `vencimiento`; «primera–última» solo si todas tienen `cuota`; si falta, solo el conteo | No inventar un rango que el dato no sostiene |
| Lógica del resumen | Función pura en `sin-dato.logic.ts` (testeable), sin tocar `carga-inicial.logic` | Un archivo, un dueño; evita el choque con otras fases |
| «Actualizando…» (P05) | Texto visible + región `role="status"` siempre presente; totales atenuados; filas con `pointer-events: none` mientras `loading()` | Mismo patrón que A4-P07 |
| Error (P06) | `app-error-state [announce] [focusRetry]` salvo que se esté escribiendo; texto «No se pudo cargar la lista. Revisa tu conexión y pulsa Reintentar; si sigue, avisa a sistemas.»; totales → no se muestran con error (nota «Los totales no están disponibles hasta que cargue la lista.»); `X-Skip-Error-Toast` en `sinDato()` | Mismo patrón que A3-P07; se pierde el aviso 429/503 en esta lectura (acepta F8/F9) |
| Vacío (P07) | «Quitar filtros» (oculto mientras recarga) + `limpiarFiltros()` + foco al buscador + línea base del debounce reiniciada. «Confirmar en bloque…» **no** se apaga | Lo aprobado; el diálogo tiene filtros propios |
| Diálogo desde el salón (P03) | `open(salonId)`: arranca con el salón de la lista; concepto y cuotas siguen vacíos; **el desenlace sigue sin valor por defecto**; sin salón en la lista → igual que hoy («Todos»). Una búsqueda por texto **no** se traduce a filtro (el diálogo no filtra por alumno) | 7 → 5 clics; no cambia qué se puede confirmar |
| Pie fijo (P10) | Botones en `<ng-template #footer>` de `edu-dialog` (regla CRÍTICA de `eduui.md`); «Calcular vista previa» con el motivo visible cuando está apagado | El cuerpo del diálogo ya hace scroll y el pie queda fijo |
| Selector «Salón» sin nombre (P10/A5a-11) | `aria-label` en el `edu-select` de `QuienesDebenFiltersComponent`, vía input **opcional** | La usan F9 y esta pantalla: no cambia su comportamiento |

### Trampas
- `QuienesDebenFiltersComponent` lo comparten F9 y «Sin dato»: toda API nueva, opcional.
- El `?buscar=` que llega desde «Estado de cuenta» debe seguir filtrando al abrir (test existente) y «Quitar filtros» lo limpia también.
- Tras `limpiarFiltros()` volver a escribir el mismo texto debe consultar (cambiar `distinctUntilChanged` por comparar con `buscar()`, como F9).
- No tocar `_pagos.scss` compartido ni `edu-paginator`.

### Contract checklist
- [ ] A 375 px cada alumno es una tarjeta (nombre, salón, cargos, total base, resumen por concepto, «Estado de cuenta» de 44 px), sin scroll horizontal (cierra 🟠 A5a-01).
- [ ] El resumen por concepto suma exactamente los `montoBase` del detalle; el total base = suma de todos; ningún importe nuevo (INV-PG17).
- [ ] Con la lista filtrada por un salón, «Confirmar en bloque…» abre con ese salón; calcular + desenlace (2) + confirmar = **5 clics**; sin desenlace por defecto.
- [ ] «Actualizando…» visible y anunciado al recargar; totales atenuados; sin acciones sobre filas viejas.
- [ ] Error: un solo aviso, mensaje que dice qué hacer, totales ocultos; foco en «Reintentar» salvo que se esté escribiendo.
- [ ] Sin resultados con filtro: «Quitar filtros»; «Confirmar en bloque…» sigue activo.
- [ ] Pie del diálogo siempre visible; el motivo de «Calcular» apagado visible; selector «Salón» con nombre.
- [ ] Pedido de BE registrado (DNI en la fila) y avisado.
- [ ] Tests nuevos: resumen por concepto, `limpiarFiltros` (+ línea base), totales ocultos en error, prefill del salón, tabla↔tarjetas.

## Resultado de /execute (2026-11-30)

### Verificación en vivo (BE `Development` con `UseTestEnv: true` en :5139, FE del worktree en :4201, cuenta Administrador del switcher)
Misma observación que detectó el hallazgo: iframe de 375 px con `fetch` parchado para forzar estados.

| Criterio | Resultado |
|---|---|
| 🟠 A5a-01 a 375 px | **Cerrado.** Sin tabla, 10 tarjetas (una por alumno), contenido 361 px dentro de 371 px (sin scroll horizontal). Antes: tabla de 936 px en un viewport de 323. |
| «Estado de cuenta» / «Ver las N líneas» | 44 px de alto (tarjeta y tabla). |
| Resumen por concepto (P09) | «Pensión · 4 cuotas (Mayo–Agosto) S/ 1,120.00 · Total base S/ 1,120.00»; en escritorio también en la tabla («Pensión · 6 cuotas… S/ 1,920.00 · Matrícula S/ 320.00 · Total base S/ 2,240.00»). |
| Vacío con filtro (P07) | «Sin resultados para el filtro aplicado. Quitar filtros»; «Confirmar en bloque…» activo. |
| Error 500 (P06) | Un solo mensaje que dice qué hacer, anunciado (`role="alert"`), sin aviso emergente duplicado, totales ocultos con nota. |
| Carga lenta de 6 s (P05) | «Actualizando…» visible y anunciado, totales y contenido atenuados (opacidad .6, sin puntero); desaparece al terminar. |
| «Confirmar en bloque…» desde el salón (P03) | Con la lista filtrada por «3RO SECUNDARIA A» el diálogo abre con ese salón; **5 clics**: Confirmar en bloque → Calcular → abrir desenlace → elegirlo → Confirmar. Pie fijo dentro de la ventana; «Confirmar N cargos» apagado hasta elegir desenlace. **No se confirmó nada** (solo vista previa y «Cancelar»). |
| Selector «Salón» | Nombre accesible «Salón». |

### Hallazgo durante la verificación en vivo (no estaba en el plan)
**«Reintentar» no hacía nada en ninguna pantalla.** `app-error-state` escuchaba `(onClick)` sobre `edu-button`, que no tiene esa salida (solo un `<button>` nativo). Los tests del facade no lo veían. Se detectó porque la petición nunca salía ni con clic real de ratón.
- Corrección: una línea, `(onClick)` → `(click)` en `shared/components/error-state/error-state.component.ts`. Lo usan 18 pantallas; ninguna dependía del comportamiento roto.
- Prueba nueva de cableado en el DOM: `error-state.component.spec.ts`. F9 ya había documentado la trampa en `quienes-deben.component.spec.ts`.
- Repetida la comprobación en vivo con clic real: una petición, la alerta desaparece, vuelven los totales.

### Desviaciones y lo que NO se hizo
- **DNI en la fila (parte de A5a-P10): no implementado.** El DTO no lo trae. Registrado como **BE-05** en el plan; falta brief de BE en `educa-coord`.
- **Paginador**: los botones de `edu-paginator` miden 32 px y su selector de filas por página tiene nombre accesible «20». Es de `edu-ui`; el diseño lo dejó fuera («No tocar `edu-paginator`»). Queda como observación, no como cierre de P10.
- Captura de pantalla: `Page.captureScreenshot` dio timeout 4 veces seguidas en la pestaña; la verificación se hizo por medidas del DOM y clics reales, no por imagen.
- Nota de la prueba: tres 5xx seguidos en 30 s fuerzan el modo «offline» de la app (interceptor de conectividad); las pruebas forzadas se espaciaron para no tropezar con él.

### Validación
- vitest: 93 archivos / 1197 tests verdes (`pagos` + `shared/components`).
- eslint limpio en `pagos` y `error-state`; `ng build` exit 0 (solo avisos previos: `EduTag` sin usar, presupuesto inicial +2 kB).
