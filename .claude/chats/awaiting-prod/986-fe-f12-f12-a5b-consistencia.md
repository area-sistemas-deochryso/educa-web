---
exclusive: false
isolation: worktree
touches:
  - src/app/features/intranet/pages/admin/pagos/consistencia/**
  - .claude/plan/pulido-ux-pagos.md
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend, branch `main`). **Solo FE**: sin cambios de BE ni de contratos.
> **Plan**: [`plan/pulido-ux-pagos.md`](../../plan/pulido-ux-pagos.md) (F12) · **Fase**: F12 — A5b · Consistencia · **Creado**: 2026-11-27 · **Estado**: ✅ implementado 2026-11-30.
> **Validación prod**: ⏳ pendiente desde 2026-11-30 (verificar en prod con un rol administrativo: a 375 px cada alumno es una tarjeta sin scroll horizontal en las dos listas, «Actualizando…» al recargar, el error dice qué hacer y «Reintentar» consulta, «Quitar filtros» en vacío).
> **MODO SUGERIDO**: /design → /execute → /validate — `/design` primero porque hay decisiones de diseño por mejora; luego `/execute` y `/validate`.
> **modules**: `payments`, `ui`
> **depends_on**: F3, F4, F5, F7 (verificar que esas fases estén cerradas antes de arrancar)
> **Worktree**: sí (`/wt-new`, con junction de `node_modules`). Levantar FE/BE para verificar en vivo no se hace en el checkout principal.

---

# F12 · F12 — A5b · Consistencia

## Objetivo

Que las dos listas de consistencia se lean y se resuelvan desde el móvil: cada alumno como tarjeta con su salón y su botón «Estado de cuenta», estado accesible en las dos listas, recarga que lo dice y totales que no engañan.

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

- **A5b-P01** — En el móvil, cada alumno como tarjeta con su salón y su botón «Estado de cuenta»
- **A5b-P03** — Las dos listas con el estado marcado para lectores de pantalla y con su cantidad a la vista
- **A5b-P04** — Al recargar, decirlo: «Actualizando…», sin filas ni totales que ya no corresponden
- **A5b-P05** — Error que dice qué hacer y totales que no engañan
- **A5b-P06** — Sin resultados: «Quitar filtros»
- **A5b-P09** — Paginador y selectores con nombre, objetivos de 44 px y la acción junto al alumno

**Hallazgos 🟠 que esta fase debe cerrar**: A5b-01.

### Notas de F2 para esta fase
- A5b-P07 («Descargar lista») **no está en esta fase**: exige un endpoint de exportación del BE (BE-02), se registra como pedido aparte.
- A5b-P03 y A5b-P09 tocan componentes compartidos ya corregidos en F4: aquí solo va lo específico de la pantalla.
- A5b-P02 (contraste) y A5b-P08 (tildes) ya se resolvieron en F4 y F3.

## Out of scope

- Cualquier mejora que no esté en la lista de arriba (aunque aparezca en el artifact): sin aprobación explícita no entra.
- Cambios de BE, contratos y reglas de dinero (recargo, mínimo, reparto, anulación, corte).
- Mejoras aprobadas de **otras fases** (si se cruzan, coordinar por brief; un archivo, un agente).
- Los pedidos de BE (BE-02, BE-03, BE-04): están fuera del plan.

## Regla de parada

Si una mejora de esta fase exige BE o un contrato, **no se implementa**: se registra como pedido de BE en «Decisiones de mejoras» y se avisa al usuario. Si una propuesta rozara lo que un rol ve u opera más allá de lo ya decidido, parar y preguntar.

## Criterio de cierre

- [ ] Cada mejora de la lista implementada, o con su razón registrada si se descartó al investigar.
- [ ] El 🟠 A5b-01 resuelto a 375 px, sin desplazamiento lateral de la página.
- [ ] Verificado en vivo con la misma observación que detectó el hallazgo, a escritorio y a 375 px, con antes y después.
- [ ] `lint`, `build` y tests en verde; tests nuevos para la lógica que cambió.
- [ ] Sin cambios fuera del alcance; `Qué NO cambia` respetado (verificado con el rol afectado).
- [ ] Plan y maestro actualizados al cerrar (estado de la fase).

## Siguiente

La fase siguiente del plan según su `depends_on` (ver tabla de fases) y, al final, Fcierre (990).

---

## Diseño (/design, 2026-11-30) — el *cómo* descubierto (ADR-0006: vive aquí, no en el plan)

> Worktree: `WT/educa-web/986-fe-f12-a5b-consistencia` · rama `chat/986-fe-f12-a5b-consistencia` (desde `0f491b1b`). Dependencias F3, F4, F5, F7 cerradas en local (977 `closed/`; 978, 979, 981 `awaiting-prod/`). Referencia directa: F11 (985), misma estructura de pantalla.

### Estado de hoy (código leído)
- `ConsistenciaComponent`: dos tablas (`sin-cargo`: alumno · salón · acción; `sin-matricula`: alumno · cargos · detalle · acción) dentro de `.consistencia__wrap` con scroll lateral. `etiquetaConcepto` ya da la tilde (**A5b-P08 ya lo resolvió F3**); el contraste lo resolvió F4 (**P02**).
- `ConsistenciaFacade`: dos señales de datos (`sinCargo`, `sinMatricula`) que **sobreviven al error y al cambio de lista**; `cargada()` es la de la vista activa. Con la lista de la otra pestaña ya cargada, al cambiar de lista se ven sus filas viejas (de otro filtro) hasta que llega la respuesta: es la trampa de A5b-04. La búsqueda usa `distinctUntilChanged` (no se puede volver a escribir lo mismo tras limpiar); no existe `limpiarFiltros`.
- `td.acciones` es `display: flex`: saca la celda del layout de tabla y por eso el resaltado de la fila no la cubre (A5b-13); el enlace queda a ~830 px del nombre.
- `edu-select-button` (compartido, `shared/edu-ui/lib/select-button`) **no emite `aria-pressed`** (la «activa» solo es una clase). F4 no lo tocó (no es de ninguna de sus 16 mejoras). Sin spec propio.
- Paginador: nombres accesibles ya resueltos por F4 (`aria-label` en los 4 botones y «Filas por página»). Sus botones miden 32 px (`min-width: 2rem`) y el diseño de F11 lo dejó fuera: **igual aquí** (compartido, «aquí solo va lo específico»).
- Selector «Salón» ya con nombre accesible (`aria-label` en `QuienesDebenFiltersComponent`, lo dejó F11). **Nada que hacer**.
- Reutilizable (F11): `app-record-card(-list)`, `injectIsMobile('(max-width: 640px)')`, `app-error-state [announce] [focusRetry]`, `filtros.focusBuscar()/estaEscribiendo()`, patrón «Quitar filtros»/«Actualizando…» de `SinDatoComponent`.
- El servicio de consistencia **no lleva `X-Skip-Error-Toast`**. El hallazgo (A5b-05) **no observó aviso duplicado** aquí, así que no se toca el servicio (menos superficie; sale del alcance de `touches`).

### Decisiones
| Decisión | Elegido | Por qué |
|---|---|---|
| Tabla ↔ tarjetas (P01) | `injectIsMobile(CORTE)`, DOM distinto; un componente presentacional `consistencia-tarjetas` con las dos listas | Mismo corte y patrón que F7-F11; un archivo por responsabilidad |
| Tarjeta «sin cargo» | título = alumno; datos «Salón»; acción «Estado de cuenta» a 44 px | Lo aprobado |
| Tarjeta «sin matrícula» | título = alumno; dato «Cargos»; el detalle por cargo en lista que **sí parte la línea** (la tabla usa `nowrap`); misma acción | No hay salón en esa lista (por definición no tienen matrícula) |
| Estado accesible (P03) | `[attr.aria-pressed]` en cada botón de `edu-select-button` (cambio **aditivo** en el componente compartido). La cantidad de la lista activa ya está a la vista en los totales («Alumnos sin cargo» / «Alumnos · Cargos»); la cantidad **en las etiquetas** (opción B) no se aprobó → sin petición extra | Aprobada la opción A. Arreglar el control compartido corrige también a sus ~10 usuarios sin cambiar su aspecto; la alternativa (botones propios como `importacion`) duplicaría el control |
| «Actualizando…» (P04) | Texto visible + región `role="status"` siempre presente; totales atenuados; tabla/tarjetas con `pointer-events: none` mientras `loading()` | Patrón F11 / A4-P07 |
| Filas que ya no corresponden (P04) | Al cambiar de **lista**, la señal de la lista de destino se pone en `null` antes de pedir: sale el esqueleto en vez de filas de otro filtro. Al cambiar búsqueda/salón/página dentro de la misma lista: filas atenuadas + «Actualizando…» + sin acciones | Es el caso exacto que reportó A5b-04 («zzz» + cambio de lista) |
| Error (P05) | `app-error-state [announce] [focusRetry]` salvo que se esté escribiendo; texto «No se pudo cargar la lista. Revisa tu conexión y pulsa Reintentar; si sigue, avisa a sistemas.»; totales ocultos con error + nota «Los totales no están disponibles hasta que cargue la lista.» | Patrón F11 |
| Vacío (P06) | «Quitar filtros» (oculto mientras recarga) + `limpiarFiltros()` + foco al buscador; la línea base del debounce pasa a comparar con `buscar()` | Patrón F11/F9; «sin filtro» conserva sus textos útiles |
| La acción junto al alumno (P09) | Columna «Estado de cuenta» **inmediatamente después de «Alumno»** (antes de «Salón»/«Cargos»); la columna «Alumno» se ajusta a su contenido; `td` deja de ser `display:flex` (el resaltado de fila cubre toda la fila); objetivo de 44 px (`min-height: 2.75rem`) | A5b-13/12. Si en vivo el nombre largo rompe el layout, plan B: el enlace debajo del nombre, como el DNI de F11 |
| Selector «Salón» / paginador | Nada (F11 / F4) | Evitar duplicar trabajo compartido |
| Foco de las dos listas a 44 px | `min-height: 2.75rem` sobre `.edu-select-button__option` desde el estilo de la pantalla vía la clase `.consistencia__vista` (sin tocar el SCSS compartido) si el encapsulado lo permite; si no, se registra como observación | A5b-12 pide 41→44 px; no justifica `::ng-deep` |

### Trampas
- `edu-select-button` lo usan ~10 pantallas: el único cambio compartido es `aria-pressed` (no cambia clases ni eventos). Verificar que ningún spec ajeno busque el botón por un rol que cambie.
- `QuienesDebenFiltersComponent` ya tiene `mostrarSalon`: no tocarlo.
- Cambiar de lista con `null` en la señal destino: `cargada()` pasa a `null` → esqueleto; `anio()` toma la otra lista (sigue disponible) para el banner.
- El filtro de salón sobrevive al cambio de lista pero está oculto en «sin matrícula»; `limpiarFiltros()` limpia ambos.

### Contract checklist
- [ ] A 375 px cada alumno es una tarjeta (nombre, salón/cargos, detalle, «Estado de cuenta» de 44 px), sin desplazamiento lateral de la página (cierra 🟠 A5b-01), en las dos listas.
- [ ] `aria-pressed` correcto en los dos botones de lista; la cantidad de la lista activa sigue visible.
- [ ] «Actualizando…» visible y anunciado; totales atenuados; sin acciones sobre filas viejas; al cambiar de lista no se ven filas de otro filtro.
- [ ] Error: mensaje que dice qué hacer, totales ocultos con nota, foco en «Reintentar» salvo que se esté escribiendo.
- [ ] Sin resultados con filtro: «Quitar filtros» + foco al buscador; volver a escribir lo mismo consulta.
- [ ] La acción queda junto al alumno; el resaltado de fila cubre la acción; objetivo de 44 px.
- [ ] `INV-PG17/18`, `INV-EX01` intactas: no se agregan importes ni datos nuevos.
- [ ] Tests nuevos: `limpiarFiltros` (+ línea base), vaciado al cambiar de lista, totales ocultos con error, tarjetas ↔ tabla, `aria-pressed`.

## Resultado de /execute (2026-11-30)

### Verificación en vivo (BE `Development` con `UseTestEnv: true` en :5139, FE del worktree en :4201, cuenta Administrador del switcher)
Misma observación que detectó el hallazgo: iframe de 375 px + `fetch` parchado para forzar estados.

| Criterio | Resultado |
|---|---|
| 🟠 A5b-01 a 375 px | **Cerrado.** Sin tabla, 20 tarjetas (una por alumno) con salón y «Estado de cuenta» (44 px de alto); `scrollWidth` 361 = `clientWidth` 361 (sin desplazamiento lateral). Antes: tabla de 502 px en 323. «Cargos sin matrícula»: 2 tarjetas con «Matrícula · base S/ 320.00» e «Inscripción · base S/ 150.00» (con tilde), también sin desplazamiento. |
| Acción junto al alumno (P09) | Escritorio: el enlace pasó de x=867 a x=378 (nombre en x=49); 44 px de alto (antes 19). La celda ya no es `display:flex`, así que el resaltado de fila la cubre. |
| Estado accesible (P03) | `aria-pressed` `true/false` en los dos botones y cambia al elegir la otra lista. Cantidad de la lista activa visible: «Alumnos sin cargo 234» / «Alumnos 2 · Cargos 3». |
| Recarga (P04) | Con datos en pantalla: «Actualizando…» visible y anunciado (`role=status`), totales atenuados, tabla con `pointer-events: none`. Al pasar a la otra lista con respuesta lenta (6 s): esqueleto, **0 filas viejas** (antes se veían las del filtro anterior). |
| Error 500 (P05) | Mensaje «No se pudo cargar la lista. Revisa tu conexión y pulsa Reintentar; si sigue, avisa a sistemas.», foco en «Reintentar», totales ocultos con nota; «Reintentar» consulta de verdad y vuelve a mostrar totales. |
| Sin resultados (P06) | «Sin resultados para el filtro aplicado.» + «Quitar filtros»: limpia el buscador, el foco va al buscador y vuelven las 20 tarjetas. |

### Desviaciones y observaciones (no cierran nada, no estaban en el plan)
- **Rate limit del BE (429)** al encadenar muchas consultas de la prueba (política `reports`): se esperó y se repitió solo «vacío → Quitar filtros». «Volver a escribir lo mismo tras Quitar filtros consulta» queda cubierto por el test del facade, no por el navegador.
- **Aviso emergente en 500**: al forzar un 500 se contó 1 elemento tipo toast; no se pudo distinguir del 429 de la misma sesión. El servicio de consistencia sigue **sin** `X-Skip-Error-Toast` (el hallazgo A5b-05 no observó duplicado). Si aparece, es un cambio de una línea en `PagosApiService` (candidato a Fcierre).
- **Botones de las dos listas** miden 41 px (A5b-12, ⚪) y los del **paginador** 32 px: son de `edu-ui` compartido, no se tocó el SCSS (mismo criterio que F11). No aprobado como cierre de P09 en esta fase.
- `edu-select-button` (compartido) ahora emite `aria-pressed`: beneficia a ~10 pantallas, sin cambio visual; spec nuevo propio.

### Validación
- vitest: 1344 tests verdes en `pagos` + `shared/edu-ui` + `shared/components`, y 515 en `estudiante/cursos` + `profesor/cursos` (otros usuarios de `edu-select-button`).
- eslint limpio en `pagos/consistencia`; `ng build` exit 0 (solo avisos previos: `EduTag` sin usar, presupuesto inicial +2 kB).
- BE y FE detenidos al terminar; puertos 4201 y 5139 libres.

### Archivos tocados
`pagos/consistencia/**` (facade, componente, tarjetas nuevas, specs) · `shared/edu-ui/lib/select-button/edu-select-button.ts` (+ spec nuevo). Pendiente de `/end`: estado de F12 en `plan/pulido-ux-pagos.md` y `plan/maestro.md`.
