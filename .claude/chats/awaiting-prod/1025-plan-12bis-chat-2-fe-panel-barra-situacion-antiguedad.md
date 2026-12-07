---
exclusive: false
isolation: worktree
touches: [src/app/features/intranet/pages/admin/pagos/panel-cobranza/**]
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend, branch `main`). Abrir el chat nuevo en este repo.
> **Plan**: F12-bis (`.claude/plan/pulido-ux-pagos-2-densidad.md`) · **Chat**: 2 · **Fase**: F2 · **Creado**: 2026-12-07 · **Estado**: ✅ código listo 2026-12-07 · **Validación prod**: ⏳ pendiente desde 2026-12-07 (falta verificación en vivo a escritorio y 375 px).

---

# F12-bis F2 — Panel de cobranza: barra de situación y antigüedad

## PLAN FILE
`.claude/plan/pulido-ux-pagos-2-densidad.md`, sección «Fases funcionales → F2», más «Decisiones» (filas del panel) y «Observaciones y riesgos». El plan fija intención y decisiones; no sigas rutas ni formas de código de él como instrucciones. Investiga el código actual.

## OBJETIVO
Que el panel abra con una barra de situación de los alumnos con cargos, un gráfico de antigüedad de la deuda y una cifra de saldo vencido, sin repetir datos. Lo «sin dato» y lo «sin cargos» pasan a notas aparte que enlazan a su lista, y «Cómo se calcula» pasa a una ayuda a un clic. Cada cifra al corte debe coincidir con la de la matriz de meses pagados.

## MODO SUGERIDO
`/investigate` corto → `/design` → `/execute` → `/validate`. Razón: el panel tiene unos 15 bloques y no hay componente de barra segmentada en la capa de UI; hay que mapear qué dato alimenta cada bloque antes de decidir qué se funde, qué sale y qué componente nuevo hace falta. Decisión de forma de por medio, así que `/design` antes de editar (3+ archivos).

## PRE-WORK OBLIGATORIO
- Leer el plan completo (decisiones del panel, riesgos, `INV-PG10`, `INV-PG14`, `INV-PG19`).
- Leer `../educa-coord/invariants/` para `INV-PG*` (pagos) antes de mover cualquier cifra.
- Leer `.claude/reference/design-system.md` (tokens de color, pautas por componente) y `.claude/plan/pulido-ux-pagos.md` mejora A3-P03/A3-P05 (panel y tarjetas móviles aprobadas: el salto móvil «Ir a ¿Quiénes deben?» y el pliegue de frases largas por CSS deben seguir funcionando).
- Trabajar en worktree/rama `chat/*` (junction para `node_modules`, sin reinstalar). Push a `main` despliega a producción.

## ALCANCE
En `src/app/features/intranet/pages/admin/pagos/panel-cobranza/` (y lo que el panel monte):
- Barra de situación (al día / con deuda / pago parcial… según las categorías reales), gráfico de antigüedad de la deuda y cifra de saldo vencido arriba.
- Sacar de la vista principal los bloques que repiten dato: «Pagaron (al día)» como porcentaje aparte, el índice de morosidad como tarjeta propia, el recuadro «Cómo se calcula» (pasa a ayuda contextual).
- «Sin dato» y «sin cargos» como notas con enlace a su lista, fuera de la barra de deuda.
- Asistencia **se mantiene** en el panel (decisión del usuario 2026-12-07); su lugar y tamaño dentro del nuevo orden se resuelve acá.
- No hay componente de barra segmentada en `@edu-ui`: decidir en `/design` si se hace uno local al panel (preferible, el plan deja fuera de alcance la capa de UI compartida) o se usa barra de progreso compuesta.

## TESTS MÍNIMOS
- La barra de situación suma exactamente los alumnos con cargos; «sin dato» y «sin cargos» no entran (`INV-PG14`).
- Cada cifra del corte (saldo vencido, antigüedad, conteos) coincide con la de meses pagados (`INV-PG19`); las cifras no cambian, solo dónde se muestran (`INV-PG10`).
- «Cómo se calcula» abre y cierra desde un botón con `aria-expanded`/`aria-controls`.
- Las notas de «sin dato» y «sin cargos» enlazan a su vista.
- A 640 px o menos: salto móvil y tarjetas siguen igual; sin scroll horizontal a 375 px.
- Specs existentes del panel (`panel-cobranza*.spec.ts`, `cobranza-*.spec.ts`) y de `quienes-deben/` siguen verdes o se actualizan por un motivo explícito.

## REGLAS OBLIGATORIAS
- Standalone + OnPush, `inject()`, signals; archivos ≤ 300 líneas; alias del proyecto; logger del core.
- `INV-PG14`, `INV-PG10`, `INV-PG19`, `INV-PG17`/`INV-PG18` (el rol que ve qué no cambia; permisos en la ruta padre).
- Gráficos y colores con los tokens del design system y sin depender solo del color (contraste, texto alternativo).
- Sin cambios de BE ni de contratos.
- Commits en inglés, Conventional Commits, sin `Co-Authored-By`.

## IMPLEMENTATION DETAIL (ADR-0006)
- **Estado actual (visto en el chat 1016)**: «¿Quiénes deben?» **no tiene ruta propia**: vive dentro de `/intranet/admin/pagos/panel` (`pagos.routes.ts` no tiene `quienes-deben`; ir a `/intranet/admin/pagos/quienes-deben` redirige al inicio). La tabla `quienes-deben/` ya quedó en F1 (brief 1016, en `main` local `4ef79e40`): una sola acción por fila, último pago y acciones secundarias en el detalle. No la toques acá.
- **Carpeta del panel**: `panel-cobranza/` con `panel-cobranza.component.{ts,html,scss}`, `panel-cobranza.facade.ts`, `panel-cobranza.logic.ts` y subcomponentes `cobranza-{kpis,conteos,desglose,calculo}.component.ts`. La lógica de cifras está en `*.logic.ts` con spec propio.
- **Mapa del panel (investigado 2026-12-07, solo lectura, confianza media-alta)** — `panel-cobranza.component.html` en estado `ok`: toolbar (selector de fecha + `<details>` «Editar fecha de corte», `:2-35`) → `app-cobranza-conteos` (6 chips: «Con cargos», «Al día», «Pago parcial», «Con deuda» y aparte «Con datos sin confirmar», «Sin cargos»; `cobranza-conteos.component.ts:30-57`) → `app-cobranza-kpis` (5 tarjetas: «Matriculados», «Asistieron», «Pagaron (al día)», «Cobranza por dinero», «Índice de morosidad»; `cobranza-kpis.component.ts:16-88`) → `app-cobranza-desglose` («Al día por nivel», «Antigüedad» como tabla, «Recaudación oportuna»; `cobranza-desglose.component.ts:12-75`) → `app-cobranza-calculo` (siempre visible en escritorio, `<details>` en móvil; `cobranza-calculo.component.ts:31-41`) → `app-quienes-deben #lista`. Son ~16 bloques.
- **Datos repetidos**: «Pagaron (al día)» = `alDia / (matriculados − sinCargos)` = el chip «Al día» (`kpis:48-55`); `sinCargos` sale 4 veces (chip, pista de «Matriculados» `kpis:22-24`, nota por nivel `desglose:31-33`, frase del chip); cobranza e índice de morosidad son complementarios y el texto lo dice (`kpis:84-86`).
- **Datos ya listos para F2**: `alDia + pagoParcial + conDeuda = matriculados − sinCargos` ya está en `totalExclusivo` (`panel-cobranza.logic.ts:52-54`); `sinCargos` y `conDatosSinConfirmar` ya se tratan «aparte» (`logic:48-51`, `pagos.models.ts:9-15`); el aging llega del BE como `PagosAgingTramo[]` (`etiqueta`, `desde`, `hasta`, `saldo`, `cuotas`, `alumnos`; último tramo con `hasta: null` = «Más de 90 días`, `pagos.models.ts:44-52`) y hoy se pinta como tabla (`desglose:42-64`) → el gráfico reutiliza esos tramos, sin cortes nuevos; el saldo vencido es `panel.dinero.saldoVencido` (`kpis:84`).
- **Enlaces**: «Sin cargos» ya enlaza a `/intranet/admin/pagos/consistencia` si es > 0 (`conteos:53-55`); «Con datos sin confirmar» no tiene enlace (`conteos:46-49`); la ruta `sin-dato` existe (`pagos.routes.ts:42`).
- **No hay barra segmentada**: cada componente dibuja la suya (`.kpi__track/.kpi__fill` en kpis; `.bar__track` con `role="progressbar"` en desglose, `desglose:21-30`). No encontré una reutilizable en `shared/components` ni en el índice de `@edu-ui`; el plan dice que «barra de progreso» existe: confirmarlo en `/design`. Lo acotado es un componente local al panel.
- **Salto móvil independiente del orden**: `irALista` usa la referencia `#lista` (`panel-cobranza.component.ts:77-78`, `:133-137`) y `focusTitulo()` (`quienes-deben.component.ts:60`); se puede reordenar todo lo de arriba sin tocarlo.
- **Esqueleto de carga**: el de `loading` (`html:46-56`: 5 KPIs + bloques de 6 rem y 12 rem) imita el layout viejo; debe seguir al nuevo.
- **Asistencia**: está en los KPIs con un texto largo (`kpis:28-44`); su nota «solo desde 2.º de Primaria» vive aparte, en «Cómo se calcula» (`calculo:25`) → se mueven juntas.
- **Supuestos sin confirmar (cerrar antes de `/design`)**: (1) que `sum(aging[].saldo) == dinero.saldoVencido`; si no, la cifra grande y el gráfico se contradicen; (2) que `/consistencia` y `/sin-dato` listen exactamente a quienes cuentan los chips; (3) si `@edu-ui` trae una barra reutilizable; (4) qué `data-testid` fijan los specs (`total`, `sin-confirmar`, `sin-cargos`, `ayuda-cifras`, `calculo-plegado`, `ir-a-deben`, `banner-sin-parametros`): se vieron en plantillas, no en specs; (5) dónde queda «Editar fecha de corte» (densidad, no mencionada en el plan).
- **Pendiente de decidir en `/design`**: cuántas categorías de situación hay realmente en la barra y su orden; el corte de tramos de antigüedad (los que ya calcula el BE, sin inventar cortes nuevos); dónde queda asistencia; si el índice de morosidad y «Pagaron (al día)» viven en la ayuda, en una fila secundaria o salen.

## APRENDIZAJES TRANSFERIBLES
- **Verificación en vivo (receta que funcionó en 1016)**: BE con `ASPNETCORE_ENVIRONMENT=Development` (`UseTestEnv: true`) vía `dotnet run --launch-profile http` desde `WD/Educa.API/Educa.API` (puerto 5139); FE con `node --max_old_space_size=3072 ./node_modules/@angular/cli/bin/ng serve --port=4201` desde el worktree (el proxy ya apunta a 5139). Un solo servidor pesado a la vez y matarlos al terminar.
- **Login**: la sesión es por pestaña. El item guardado de Administrador se consumió/expiró en el switcher y no se puede tipear contraseña: pedir al usuario que inicie sesión como Administrador en la pestaña del grupo de Chrome (`/intranet/login`). Una vez dentro, navegar con URL directa a `/intranet/admin/pagos/panel` funciona; una ruta inexistente redirige al inicio.
- **375 px**: un iframe de 375 px dentro de la misma pestaña (misma sesión) con `src` = el panel sirve para revisar las tarjetas y el scroll horizontal; no hace falta redimensionar la ventana.
- **Datos de prueba**: la BBDD de prueba trae 9 deudores en la primera página, uno sin «Cobrar matrícula» y uno con «Sin pagos».
- **Tests**: `bunx vitest run <carpeta> --maxWorkers=2` para la carpeta; la suite completa va con `--maxWorkers=50%` y salida a archivo. El ruido «Could not parse CSS stylesheet» de jsdom es inofensivo.
- **Commit**: en PowerShell un here-string con `git commit -F -` falla; escribir el mensaje a un archivo y usar `-F <archivo>`.
- **Una acción de BE no se arregla en FE**: si una cifra del panel no coincide con la de meses pagados, es un hallazgo (`INV-PG19`), no algo para maquillar en el FE.

## FUERA DE ALCANCE
- Tabla de deudores (F1, ya hecha), Configurar año (F3), navegación (F4), cierre (F5).
- La capa de UI compartida (`@edu-ui`); cualquier cambio de BE o permisos.
- Meses pagados, Registrar pago, Estado de cuenta.
- La franja de «Salud de sede».

## VALIDACIÓN FINAL
- `bun run lint`; tests de `panel-cobranza/` y `quienes-deben/`, y la suite completa antes de cerrar (secuencial, `--maxWorkers=50%`); `ng build` con heap acotado.
- Verificación en vivo en el worktree, local con BBDD de prueba, como Administrador: escritorio y 375 px por iframe tras login; cifras del corte contra la matriz de meses pagados.
- Sin scroll horizontal a 375 px; orden del panel que siga sirviendo al salto móvil.

## CRITERIOS DE CIERRE
- [x] Validación final pasa.
- [x] El panel abre con barra de situación, antigüedad y saldo vencido; sin tarjetas que repitan dato; «Cómo se calcula» a un clic.
- [x] «Sin dato» y «sin cargos» fuera de la barra, como notas con enlace.
- [ ] Ninguna cifra al corte difiere de la de meses pagados. *(Por construcción coincide: `Σ aging.saldo == dinero.saldoVencido` en el BE; falta comprobarlo en vivo.)*
- [x] Plan `pulido-ux-pagos-2-densidad.md`: F2 marcada ✅ con el desvío si lo hubo.
- [x] Brief movido a `closed/` (o `awaiting-prod/`) en el mismo commit que el código.

## COMMIT MESSAGE sugerido
`feat(pagos): rebuild the collections panel around a status bar and debt aging`

## CIERRE
Pedir al usuario revisar el panel en escritorio y a 375 px; preguntar si la asistencia queda donde se la dejó y si el índice de morosidad debe seguir visible fuera de la ayuda.

## RESULTADO (2026-12-07)
- **Nuevo orden del panel**: barra de situación (`cobranza-situacion`, segmentos al día / pago parcial / con deuda, suman `totalExclusivo`) + antigüedad con saldo vencido grande (`cobranza-antiguedad`, tramos del BE sin cortes nuevos) lado a lado → fila secundaria (al día por nivel, recaudación oportuna, asistencia) → «Cómo se calcula» plegado con `aria-expanded`/`aria-controls`.
- **Decisiones del usuario**: asistencia en fila secundaria compacta; «Pagaron (al día)» y el índice de morosidad solo en la ayuda (con su cifra «Hoy»). «Cobranza por dinero» queda junto al saldo vencido.
- **Notas con enlace**: «con datos sin confirmar» → `/sin-dato`; «sin cargos» → `/consistencia` (esa pantalla no preselecciona el filtro «Matriculados sin cargo»: queda fuera de alcance).
- **Salen**: `cobranza-conteos`, `cobranza-kpis` (tarjetas «Matriculados», «Pagaron (al día)», índice de morosidad).
- **Validación**: lint 0 errores · `ng build` ok · suite 548 archivos / 6002 tests ✅.
- **Pendiente**: verificación en vivo (el navegador se congeló antes del login): escritorio, 375 px sin scroll horizontal, salto móvil «Ir a ¿Quiénes deben?», cifras contra meses pagados. Preguntar al usuario si la asistencia queda donde está y si el índice de morosidad debe seguir visible fuera de la ayuda.
