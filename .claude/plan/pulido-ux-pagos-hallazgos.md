# F12 · F1 — Hallazgos de la auditoría del módulo de pagos

> **Brief**: 975 · **Plan**: [`pulido-ux-pagos.md`](pulido-ux-pagos.md) · **Iniciado**: 2026-11-26 · **Estado**: 🟡 en curso (4 de 10 páginas auditadas: E1, A1, A2 y A3).
> **Regla**: este documento mide y registra. **No** decide qué mejoras entran (eso es F2 y del usuario) y **no** cambia código de producto.

## 1. Punto de partida (qué se audita)

| Dato | Valor |
|---|---|
| Commit de código auditado | `b1cffdbd` (merge de 971, «Mis pagos»), igual a `origin/main` al 2026-11-26. `889f10f6` solo agrega documentos. |
| Brief 962 (pulido de pagos) y 971 («Mis pagos») | **Mergeados, no verificados en prod**: ambos siguen en `educa-coord/chats/awaiting-prod/`. Se auditan como están en `main`. |
| Entorno | FE `localhost:4201` desde el worktree `975-auditoria-rubrica-pagos`; BE `Educa.API` `58e44882` en `localhost:5139`, perfil Development (`UseTestEnv: true`, BBDD de TEST). La URL pública de prod no se tocó. |
| Datos de prueba | Estudiantes TEST970: «Uno Prueba Hermana» (283) con pago de familia, «Dos Prueba Hermano» (284), «Ajeno» (285). Sesión admin guardada en el switcher. |

## 2. Lista de páginas y flujos (corrección a la hipótesis del plan)

La hipótesis del plan listaba «Quiénes deben», «Foto a una fecha» y «Oferta de matrícula» como pantallas. **Contra el código y las pantallas reales**:

| Elemento | Qué es en realidad | Cómo se accede |
|---|---|---|
| Panel de cobranza | Página (pestaña del shell, ruta `panel`) | Rol por capability `PAGOS_API_MANAGE` |
| **Quiénes deben** | **Sección dentro del Panel de cobranza** (`app-quienes-deben`), no página | Se ve en el panel |
| **Foto a una fecha** | **Selector dentro del Panel de cobranza** (`app-foto-fecha-selector`), no página | Se ve en el panel |
| Registrar pago, Meses pagados, Estado de cuenta (buscador y detalle `:estudianteId`), Sin dato, Consistencia, Configurar año, Importar | Páginas (pestañas del shell) | `PAGOS_API_MANAGE` |
| **Oferta de matrícula** | **Componente embebido fuera del módulo de pagos**: en el formulario de usuarios y en la pestaña de estudiantes de salones | Entra por «Usuarios» y por «Salones», no por «Pagos» |
| Mis pagos | Página propia, ruta `estudiante/mis-pagos` | Capability `PAGOS_ESTUDIANTE_PAGE_API_VIEW`, solo Estudiante |

Total: **8 pestañas de pagos + «Mis pagos» + 1 componente embebido en otras dos pantallas**. Esto corrige la tabla de alcance del plan (se aplica en F2).

## 3. Tabla de páginas

| Id | Página / flujo | Estado de la auditoría | Hallazgos (🔴/🟠/🟡/⚪) | Artifact de propuesta |
|---|---|---|---|---|
| E1 | Mis pagos (Estudiante) | ✅ auditado (escritorio, 375 px, teclado, estados) | 0 / 1 / 4 / 3 | [Publicado 2026-11-26](https://claude.ai/artifact/2pAKi6WfruMqwan7pMwh8n) · 8 mejoras (E1-P01…P08), **8 aprobadas (opción A)**, 0 descartadas, 0 para después (ver §8) |
| A1 | Registrar pago | ✅ auditado (escritorio, 375 px, estados forzados) | 0 / 2 / 7 / 3 | [Publicado 2026-11-26](https://claude.ai/artifact/XgKPezf6cFqgnWdRqBpS5W) · 11 mejoras (A1-P01…P11), **11 aprobadas (opción A)**, 0 descartadas, 0 para después (ver §8) |
| A2 | Estado de cuenta (buscador y detalle) | ✅ auditado (escritorio, 375 px, teclado, estados forzados) | 0 / 2 / 7 / 4 | [Publicado 2026-11-27](https://claude.ai/artifact/A6Y2kQoHog9Rovmep11hHT) · 10 mejoras (A2-P01…P10), **10 aprobadas (opción A)**, 0 descartadas, 0 para después (ver §8); «decidir aparte» aprobadas: P03, P04 |
| A3 | Panel de cobranza (incluye Quiénes deben y Foto a una fecha) | ✅ auditado (escritorio, 375 px, teclado, estados forzados) | 0 / 2 / 9 / 5 | [Publicado 2026-11-27](https://claude.ai/artifact/7S7jDoRYWDgcMRJcuYKyHM) · 10 mejoras (A3-P01…P10), **10 aprobadas (opción A)**, 0 descartadas, 0 para después (ver §8); «decidir aparte» aprobadas: P04, P05 |
| A4 | Meses pagados | ✅ auditado (escritorio, 375 px, teclado, estados forzados) | 0 / 3 / 6 / 5 | [Publicado 2026-11-27](https://claude.ai/artifact/MLrT5DkKEWav33zbkQB3XU) · 10 mejoras (A4-P01…P10), **10 aprobadas (9 opción A, P04 opción B)**, 0 descartadas, 0 para después (ver §8); «decidir aparte» aprobada: P03 |
| A5a | Sin dato | ✅ auditado (escritorio, 375 px, teclado, diálogo, estados forzados) | 0 / 2 / 8 / 5 | [Publicado 2026-11-27](https://claude.ai/artifact/HxSzFn22MnkJk4e7r4XhiX) · 10 mejoras (A5a-P01…P10): **10 aprobadas (todas opción A)**, 0 descartadas, 0 para después (ver §8); «decidir aparte» aprobada: P03 |
| A5b | Consistencia | ✅ auditado (escritorio, 375 px, teclado, estados forzados) | 0 / 1 / 8 / 4 | [Publicado 2026-11-27](https://claude.ai/artifact/3dLFtT9vz9eEr5mtH87DZN) · 9 mejoras (A5b-P01…P09): **9 aprobadas (todas opción A)**, 0 descartadas, 0 para después (ver §8); «decidir aparte» aprobada: P07 |
| C1 | Configurar año | ✅ auditado (escritorio, 375 px, teclado, edición/descarte, vista previa, estados forzados) | 0 / 0 / 5 / 4 | [Publicado 2026-11-27](https://claude.ai/artifact/WcnzAVpBVzTo8cBjNw1soW) · 7 mejoras (C1-P01…P07): **7 aprobadas (todas opción A)**, 0 descartadas, 0 para después (ver §8); ninguna «decidir aparte» |
| C2 | Importar | ✅ auditado (escritorio, 375 px, teclado, archivo de prueba, estados forzados) | 0 / 1 / 5 / 3 | [Publicado 2026-11-27](https://claude.ai/artifact/CVrMKeqCERFWcKXz1C7faz) · 7 mejoras (C2-P01…P07) aprobadas todas con la opción A (2026-11-27); ninguna «decidir aparte» |
| C3 | Oferta de matrícula (en Usuarios y en Salones) | ✅ auditado (escritorio, 375 px, teclado, estados forzados; altas simuladas) | 0 / 0 / 7 / 5 | [Publicado 2026-11-27](https://claude.ai/artifact/CXdV8G1FVo3tkDuF7LCdwg) · 8 mejoras (C3-P01…P08) aprobadas todas con la opción A (2026-11-27); ninguna «decidir aparte»; P04 puede exigir BE (BE-03) |

## 4. Hallazgos

### E1 — Mis pagos (Estudiante)

| Id | Sev. | Criterio | Hallazgo | Evidencia reproducible |
|---|---|---|---|---|
| E1-01 | 🟠 | R1, R2 | **El inicio del Estudiante no tiene ningún acceso a pagos** y llegar exige abrir el cajón de menú, expandir un grupo colapsado y desplazarse. | Login → `/intranet`. La barra superior solo muestra «Inicio». Clic «Inicio» → clic en grupo «ESTUDIANTE (11)» (colapsado) → desplazar → «Mis Pagos» (al fondo de «Mi Seguimiento»). **3 clics + 1 scroll.** |
| E1-02 | 🟡 | R6, R4 | En 375 px el botón flotante «+» **tapa los importes de la última tarjeta** de «Mis pagos registrados» al llegar al final del scroll (el `main` solo deja 16 px de relleno inferior). | Iframe 375×560 → scroll al máximo (485 px): importes `S/ 320.00` y `S/ 150.00` quedan bajo el botón. |
| E1-03 | 🟡 | R5 | **Nombres de concepto sin tilde** en todas las tarjetas: «Matricula», «Inscripcion», «Pension», «Utiles». Vienen tal cual del BE (`concepto`) y el FE los imprime sin etiqueta propia. | Respuesta de `GET /api/mis-pagos/estado-cuenta`: `"concepto":"Matricula"`. El FE ya traduce `medio` y `estado` con tablas (`mis-pagos.logic.ts`) pero no `concepto`. |
| E1-04 | 🟡 | R5 | Un pago sin número de comprobante muestra **«Efectivo · Comprobante»** (la palabra suelta, sin número). *Condicional*: depende de que el BE entregue `comprobante` vacío; verificar con dato real en F2. | Respuesta con `comprobante:''` → la fila muestra «Efectivo · Comprobante». |
| E1-05 | 🟡 | R4, R2 | **El estado vacío repite el encabezado de página**: «Mis pagos» aparece dos veces (cabecera y título del bloque vacío, ambos con el mismo ícono) más una frase suelta. | `estudiante-mis-pagos.component.html:1` y `:21-26` (`app-empty-state title="Mis pagos"`). Se observa con respuesta de cuenta sin cuotas ni pagos. |
| E1-06 | 🟡 | R7 | **No hay `h1`** en la página: el título «Mis pagos» es un `h2`. | DOM: `h1` = 0; `H2: Mis pagos`, `H2: Mis cuotas`, `H2: Mis pagos registrados`. A confirmar si es del componente `app-page-header` en todo el módulo (ver «Transversales»). |
| E1-07 | ⚪ | R4 | En «Mis pagos registrados» la descripción («Efectivo · Comprobante …») usa **un cuerpo más grande y más claro que la fecha**, y compite con el importe; la jerarquía queda invertida. | Captura desktop y 375 px. |
| E1-08 | ⚪ | R5 | La etiqueta «Registrado» para un pago vigente es vaga frente a «Anulado» (¿registrado ≠ confirmado?). | Pago `vigente:true` → etiqueta «Registrado». |
| E1-09 | ⚪ | R7 | Sin enlace «saltar al contenido»; el primer `Tab` cae en «Mensajes» y el contenido principal no tiene controles (solo lectura), por lo que el foco nunca entra en la página. | Recorrido con 14 `Tab`: cabecera (7) → botón flotante. |

**Estados (R3), forzados y observados**: cargando ✅ (esqueleto de 3 bloques), error ✅ (500 forzado → «No pudimos cargar tus pagos / Inténtalo de nuevo en unos minutos» + botón «Reintentar»), vacío ✅ (ver E1-05), éxito ✅, «en revisión» ✅ (cuota sin importes, aviso «consulta en secretaría», cumple `INV-PG17`), pago anulado ✅ (gris, importe tachado). **Lo que está bien y no debe perderse**: el mensaje de error, el rojo solo para deuda vencida, el aviso de «en revisión» sin monto.

**Medición base R1 (E1)** — tarea «Ver cuánto debo y qué pagué»:
- Recorrido exacto: iniciar sesión (switcher) → `/intranet` → clic «Inicio» → clic «ESTUDIANTE (11)» → scroll del cajón → clic «Mis Pagos».
- **Base: 3 clics + 1 scroll** hasta la pantalla; **0 clics adicionales** para ver deuda y pagos (todo visible).

**Verificado a 375 px**: sin desplazamiento horizontal (`scrollWidth 365 < 375`), texto mínimo 13 px, 1 columna. Objetivos táctiles <44 px: todos del shell (ver «Transversales»).

### A1 — Registrar pago (Administrador)

> Auditado con la sesión «ADMINISTRADOR FRANCO», BBDD de TEST. Se registró **un pago de prueba (N.º 20, S/ 100, Efectivo, «Blanco Chuquin, Valeria»)** para observar la pantalla de éxito; es dato de TEST, no de prod.

| Id | Sev. | Criterio | Hallazgo | Evidencia reproducible |
|---|---|---|---|---|
| A1-01 | 🟠 | R2, R3 | **Al buscar un alumno no se ve qué debe ni qué se cobrará.** El resumen «Se cobrará: …» solo aparece si se llega con enlace de cobro rápido; por el buscador el cajero escribe el monto sin ver la deuda. El enlace «Ver estado de cuenta» solo aparece **después** de registrar o tras un error. | Buscar «Blanco Chuquin» (2 cuotas vencidas, S/ 650 en el Panel) → el bloque no muestra deuda. Código: `precargar()` solo se llama desde `queryParamMap` (`registrar-pago.component.ts:92`). |
| A1-02 | 🟠 | R3, R5 | **«Registrar otro pago» deja el monto, el comprobante y el medio del pago anterior.** Riesgo de registrar dos veces lo mismo (mismo alumno, mismo monto, mismo «S/N»). «Siguiente alumno» sí limpia. | Tras el pago N.º 20, clic «Registrar otro pago»: monto `100,00`, Efectivo, `S/N` siguen cargados. Código: `nuevoPago()` no llama a `limpiarDatosDelPago()` (`registrar-pago.component.ts:214` vs `:207`). **Verificar con el usuario si es intencional.** |
| A1-03 | 🟡 | R4, R3 | La pantalla de éxito es pobre: «Pago registrado (N.º 20).» sin **quién, cuánto, qué cuotas cubrió ni cuánto queda debiendo**. Cuatro acciones con el mismo peso visual y el enlace al estado de cuenta es el más pequeño. | Captura del éxito. |
| A1-04 | 🟡 | R5 | **Formato de importes inconsistente**: el monto escrito sale `100,00` (coma), el marcador dice `0.00` (punto), el Panel usa `S/ 5,345.00` y la tabla de reparto muestra `100` y `0` sin decimales. | Capturas de «Datos del pago» y «Reparto propuesto». |
| A1-05 | 🟡 | R5 | Nombre de concepto sin tilde en el reparto: «Pension · cuota Septiembre» (mismo origen que E1-03 / BE-01). | Tabla «Reparto propuesto». |
| A1-06 | 🟡 | R4, R3 | **Los hermanos vienen marcados por defecto** como «Alumnos que cubre este pago» (chips con check), sin una frase que explique que se pueden quitar. Cobrar a un solo hijo exige notarlo. | «Blanco Chuquin, Valeria» → aparece marcada «Galeska, Blanco Chuquin». |
| A1-07 | 🟡 | R2, R5 | **Al elegir «Efectivo» el comprobante se autocompleta con `S/N`** y, si el cajero escribe el número, queda `S/NS/N`. Además la ayuda ««S/N» solo en efectivo» repite lo que ya hizo el sistema. | Elegir Efectivo, escribir `S/N` en Comprobante → `S/NS/N`. |
| A1-08 | 🟡 | R6 | **A 375 px**: el botón flotante «+» tapa el icono de calendario de «Fecha del pago»; campos de 37–41 px de alto (<44), botón del calendario de 13 px, texto mínimo 10,8 px, y el buscador queda en el borde inferior de la primera pantalla (cabecera + aviso + título). Sin desplazamiento horizontal (`361 = 361`). | Iframe 375×560. |
| A1-09 | 🟡 | R7 | **Sin `h1`** (el título es `h2`; transversal, ver E1-06) y los campos obligatorios no tienen `aria-required`/`aria-invalid` (0 `aria-invalid` tras un error). | DOM: `h1`=0; `main [aria-invalid]`=0. |
| A1-10 | ⚪ | R4 | En la sección 2, con un solo alumno aparecen «Alumno que paga: X» **y** un chip con X: repetido. | Captura con «Uno Prueba, TEST970 Hermana». |
| A1-11 | ⚪ | R1 | «Proponer reparto» es un paso obligatorio para habilitar «Registrar pago», aunque el monto ya cuadre con una sola cuota. | «Registrar pago» queda apagado hasta pulsar «Proponer reparto». |
| A1-12 | ⚪ | R3 | El error de registro queda al final del formulario (fuera de pantalla en 375 px); sí lleva `role="alert"` y conserva los datos. | 500 forzado en `POST /api/pagos` → «No se pudo registrar el pago. Revisa los datos e inténtalo de nuevo.» |

**Estados (R3)**: vacío ✅ (sin alumno: «Busca al alumno que paga, o elígelo desde «Quiénes deben».»), éxito ✅, error de registro ✅ (forzado, `role="alert"`, datos conservados), «Falta completar: el monto, el medio de pago, el comprobante.» ✅. **Leídos en código, no forzados**: carga de precarga («Leyendo el estado de cuenta…»), error de precarga, error de búsqueda, error de reparto.

**Lo que está bien y no debe perderse**: la frase «Falta completar: …» bajo el botón, el rojo solo para el error, la conservación de datos tras fallar, el reparto «cuadrado con el monto», que «Siguiente alumno» limpie el formulario.

**Medición base R1 (A1)** — tarea «Un padre viene a pagar en efectivo: registrar el pago»:
- Recorrido: `/intranet` → clic «Inicio» → clic «ADMINISTRADOR (42)» → scroll del cajón hasta «Pagos» → clic «Registrar pago» → clic buscador + escribir nombre → clic resultado → clic monto + escribir → clic Medio → clic «Efectivo» → clic «Proponer reparto» → clic «Registrar pago».
- **Base: 10 clics + 1 scroll + 2 campos escritos** desde el inicio; **7 clics dentro de la página**. Con el buscador global (`Ctrl+K`) la entrada baja a 1 atajo + escribir + Enter.
- Para el 2.º cobro seguido: «Siguiente alumno» + los mismos pasos (7 clics), sin volver a entrar.

### A2 — Estado de cuenta (Administrador)

Auditado el 2026-11-27 en `/intranet/admin/pagos/estado-cuenta` y `/:estudianteId` (alumno 81, «Blanco Chuquin, Valeria», con deuda y 8 cargos sin dato; alumno 82, «De la Cruz, Angel Manuel», sin cargos). Escritorio 1178 px, 375 px (iframe del mismo origen), teclado en el diálogo «Registrar ajuste», estados forzados (error 500 y carga lenta con `window.fetch` parcheado) y estado vacío. No se mutó nada.

| Id | Sev. | Criterio | Hallazgo | Evidencia |
|---|---|---|---|---|
| A2-01 | 🟠 | R6 | A 375 px el botón «Registrar un pago» se monta sobre el nombre y el salón del alumno: se lee «BLANCO CHUQUIN V…» y «1R…». | iframe 375 px, alumno 81: botón en x=198, y=325 (125×55) sobre el bloque del nombre (x=182, y=276, alto 90). |
| A2-02 | 🟠 | R6, R2 | A 375 px las tres tablas muestran ~30 % de sus columnas: Cargos 320 de 1074 px, Pagos 320 de 840, Ajustes 320 de 660. Saldo, Estado y las acciones (Ajustar, Constancia, Voucher, Anular) quedan tras un scroll horizontal sin pista visible. | `.tabla__wrap` `clientWidth/scrollWidth` = 320/1074, 320/840, 320/660. |
| A2-03 | 🟡 | R2, R5 | «Cobrar matrícula» se ofrece aunque el cargo «Matrícula» esté «Sin dato»: el clic lleva a «Registrar pago» y recién ahí avisa que no se puede cobrar. | Alumno 81 → «Cobrar matrícula» → `/registrar?estudianteId=81&concepto=MATRICULA` con aviso «tiene datos sin confirmar». |
| A2-04 | 🟡 | R3 | Conceptos sin tilde: «Matricula», «Inscripcion», «Pension» en Cargos y «Cubrió: Pension · Septiembre» en Pagos. Se solapa con E1-P03 y A1-P08. | Capturas de escritorio, alumno 81. |
| A2-05 | 🟡 | R3 | Los importes se ven «S/ 1,190.00» (punto decimal); en «Registrar pago» conviven `100,00`, `0.00` y `100` (A1-04). Falta un solo formato en todo el módulo. | Alumno 81 vs. A1. |
| A2-06 | 🟡 | R2, R4 | 8 de 12 cargos son «Sin dato» (filas con guiones) y van primero por fecha; la deuda real (Septiembre y Octubre, «Vencida») queda en las filas 9 y 10. No hay orden por estado, ni filtro, ni resumen de qué está vencido. | Tabla Cargos del alumno 81. |
| A2-07 | 🟡 | R4 | Un alumno sin ningún cargo aparece como «Al día», con `S/ 0.00` en verde: afirma algo que no se sabe. Además, tres cajas vacías apiladas («El alumno no tiene cargos.», «Sin pagos registrados.», «Sin ajustes.»). | Alumno 82. |
| A2-08 | 🟡 | R4, R7 | Error: el contenedor tiene `role="status"` (no `alert`), el foco no se mueve y el texto «No se pudo cargar el estado de cuenta.» no dice de qué alumno ni por qué. Carga: solo el texto «Cargando la cuenta…», sin esqueleto. | Forzado con `fetch` → 500 y con `fetch` pendiente. |
| A2-09 | 🟡 | R5, R6 | Los botones de texto de las tablas miden 27–34 px de alto (Ajustar, Constancia, Voucher, Anular), por debajo de los 44 px táctiles. | Medido en iframe 375 px. |
| A2-10 | ⚪ | R2 | Tras elegir un alumno el campo de búsqueda se vacía y vuelve el placeholder; quien mira solo el campo no sabe a quién corresponde la cuenta (el nombre está debajo). | Capturas alumno 81. |
| A2-11 | ⚪ | R3 | En Pagos, el pago vigente muestra «jue 26/11/2026» sin hora y los anulados «mié 25/11/2026 10:30». En escritorio «Vence» parte la fecha en dos líneas («mar / 31/03/2026»). | Capturas alumno 81. |
| A2-12 | ⚪ | R7 | Diálogo «Registrar ajuste»: el foco inicial cae en «Cerrar», no en el primer campo, y los campos van sin separación vertical. Bien: `role="dialog"`, `aria-modal`, Esc cierra y el foco vuelve al botón «Ajustar». | `activeElement` = «Cerrar»; tras Esc = botón «Ajustar en Pension · Septiembre». |
| A2-13 | ⚪ | R7 | Sin `h1` (el título es `h2`). Transversal: lo cubre E1-P07. | `querySelectorAll('h1').length = 0`. |

**Lo que está bien:** cada tabla lleva `<caption>`, columnas con `aria-sort`, textos ocultos para lector de pantalla en cada botón de acción («en Pension · Septiembre»), filas anuladas tachadas con quién y por qué las anuló, detalle «Cubrió: …» por pago, estado de error con «Reintentar», enlace «Confirmar los de …» hacia «Sin dato» ya filtrado, y la URL `/estado-cuenta/:id` es compartible.

**R1 base (medida desde la pantalla «Estado de cuenta»):** ver la cuenta de un alumno = 2 clics (campo, resultado) + 1 campo tecleado (mínimo 2 letras). No se midió la entrada desde el inicio: es el mismo recorrido de A1 (menú «Pagos» → pestaña).

### A3 — Panel de cobranza (Administrador, incluye «¿Quiénes deben?» y «Foto a una fecha»)

Auditado el 2026-11-27 en `/intranet/admin/pagos/panel`. Escritorio 1179 px, 375 px (iframe del mismo origen), teclado en la tabla de deudores, «A hoy» y «Al corte» (corte de octubre), estados forzados (carga lenta y error 500 con `window.fetch` parcheado en `/api/pagos/panel` y `/api/pagos/deben`), filtro sin resultados. No se mutó nada (no se guardó ningún corte).

| Id | Sev. | Criterio | Hallazgo | Evidencia |
|---|---|---|---|---|
| A3-01 | 🟠 | R7 | En la tarjeta seleccionada «Con cargos» (azul) la frase explicativa se lee casi nada: gris pizarra sobre azul, contraste 1,41:1 (mínimo 4,5:1). | Texto `rgb(100,116,139)` sobre `rgb(29,78,216)`, 12 px. |
| A3-02 | 🟠 | R4, R6 | La tabla «¿Quiénes deben?» mide 1365 px: a 1179 px «Último pago» y «Acciones» (Estado de cuenta, Registrar pago, Cobrar matrícula) quedan fuera de pantalla; a 375 px se ve ~23 % (casilla, avatar, nombre y el inicio del salón) y la categoría, la deuda y las acciones quedan tras un scroll horizontal sin pista. Es la tabla que sirve para actuar. | `.table-wrap` 1103/1365 en escritorio; 320/1365 a 375 px. Acciones en x=1259. |
| A3-03 | 🟡 | R4 | Las tarjetas de situación se reparten sin orden: «Con deuda» queda sola en una segunda fila con un hueco a la derecha, y en la fila de indicadores «Índice de morosidad» queda huérfano en otra fila. | Capturas a 1179 px. |
| A3-04 | 🟡 | R6, R2 | A 375 px el panel mide 4667 px: seis tarjetas de conteo ocupan hasta los 1190 px antes del primer indicador y «¿Quiénes deben?» (lo accionable) empieza a los 3247 px. No hay salto directo a la lista. | iframe 375 px: conteos y=603, indicadores y=1193, «Cómo se calcula» y=2874, deudores y=3247. |
| A3-05 | 🟡 | R4, R6 | «Antigüedad de la deuda» mide 436 px dentro de una tarjeta más estrecha: la 4.ª columna («Alumnos») queda cortada a 1179 px y a 375 px se ve «Cuotas» a medias. | `.table-wrap` 320/436 a 375 px; columna cortada en captura de 1179 px. |
| A3-06 | 🟡 | R7, R2 | En «Al corte / A hoy» la opción elegida solo se distingue por el color: los botones no llevan `aria-pressed` ni equivalente. | `button` sin `aria-pressed`; contenedor `role="group"` sin etiqueta. Componente compartido (`edu-select-button`). |
| A3-07 | 🟡 | R2, R5 | «Cobrar matrícula» aparece en las 7 filas de la lista de deudores, incluso en quien pagó ayer, sin saber si hay matrícula por cobrar. Se solapa con A2-P04. | 7 de 7 filas; la plantilla no tiene condición (`quienes-deben-table.component.html:68-74`). |
| A3-08 | 🟡 | R3, R7 | Error del panel: texto genérico «No se pudo cargar el panel de cobranza.» sin decir qué hacer, el foco se queda en «Al corte», y además sale un aviso emergente «Error del servidor» que repite lo mismo. Mismo patrón en la lista («No se pudo cargar la lista de deudores.»). | Forzado con `fetch` → 500. `.error-box` con `role="alert"` (bien), foco en el botón «Al corte». |
| A3-09 | 🟡 | R3 | Si la lista falla tras cambiar el filtro, los totales de arriba («7 alumnos, 18 cuotas, S/ 5,245.00») siguen visibles como si fueran del filtro nuevo. | Buscar «an» con `/api/pagos/deben` → 500: error en la lista, totales intactos. |
| A3-10 | 🟡 | R2, R3 | Filtro sin resultados: solo dice «Sin resultados para el filtro aplicado.», sin «Quitar filtros», y «Exportar a Excel» sigue activo con 0 alumnos. | Buscar «zzzzq». |
| A3-11 | 🟡 | R5, R3 | En el detalle de cuotas «Pension» sin tilde y repetida en las 8 filas; cada cuota muestra «Saldo S/ 325.00» y «Recargo S/ 5.00» sin decir que el saldo ya incluye el recargo (320 + 5 = 325; 8 × 325 = 2,600 = «Deuda vencida»). Se solapa con E1-P03/A1-P08. | Fila «REVISION, ESTUDIANTE-PRUEBA» expandida; 8 × 325 = 2,600. |
| A3-12 | ⚪ | R7 | Las frases de las demás tarjetas (12 px) llegan a 4,1–4,4:1, algo por debajo de 4,5:1. | Contraste calculado en «Pago parcial», «Con datos sin confirmar», «Sin cargos». |
| A3-13 | ⚪ | R7 | El selector de filas por página («20») no tiene nombre accesible. | `select` sin `label` ni `aria-label`. |
| A3-14 | ⚪ | R2 | Columnas mal repartidas: «Detalle» ocupa 68 px, los nombres parten en tres líneas en 178 px y hay un hueco amplio entre «Categoría» y «Cuotas vencidas». Las acciones son enlaces de 107×19 px apilados. | Anchos medidos de `th`; enlaces 107×19. |
| A3-15 | ⚪ | R6 | «Cómo se calcula» va siempre desplegado entre los indicadores y la lista (≈370 px a 375 px). | y=2874 → 3247 a 375 px. |
| A3-16 | ⚪ | R7 | Sin `h1` (título `h2`). Transversal: lo cubre E1-P07. | `querySelectorAll('h1').length = 0`. |

**Lo que está bien:** «A hoy» y «Al corte» con la fecha explícita («Foto al vie 27/11/2026 (hoy)»), aviso de qué cambia al editar un corte, esqueleto de carga con `role="status"` y etiqueta, error del panel con `role="alert"` y «Reintentar», barras de progreso con nombre («Al día en Inicial: 50.0 %»), cabeceras ordenables con `aria-sort` y foco visible, botones de detalle con `aria-expanded` y nombre del alumno, enlaces de acción con nombre completo («Ver el estado de cuenta de …»), pie «Mostrando 1 a 7 de 7 alumnos», totales «de todo el conjunto filtrado».

**R1 base (no medida de punta a punta):** cobrar a un deudor desde la lista = 1 clic en «Registrar pago» de su fila (precarga alumno), más el desplazamiento horizontal para llegar al enlace (A3-02); entrar al panel desde el inicio = menú «Pagos» → pestaña (igual que A1).

### A4 — Meses pagados (Administrador)

Auditado el 2026-11-27 en `/intranet/admin/pagos/meses-pagados`, salón «INICIAL 3 AÑOS A · Sede Principal» (5 alumnos, 13 columnas). Escritorio 1179 px, 375 px (iframe del mismo origen), teclado (`Tab` hasta la matriz y flechas), estados forzados con `window.fetch` parcheado en `/api/pagos/meses-pagados` (siete estados mezclados, nombre largo, vacío, carga lenta de 8 s y 500). Un error real de carga (rate limit del BE local, causado por mi propio barrido del selector de salón) sirvió además como captura del estado de error. No se mutó nada.

| Id | Sev. | Criterio | Hallazgo | Evidencia |
|---|---|---|---|---|
| A4-01 | 🟠 | R2, R4 | La columna que responde la pregunta de la pantalla, «Meses pagados» (el total por alumno), queda fuera de pantalla: va después de las 10 columnas de cuotas. A 1179 px empieza en x=1324 y hay que desplazar la matriz para verla; el pie «Pagaron la cuota» también. | `.matriz` 1103 px visibles de 1781; `th` «Meses pagados» en x=1324 (ventana 1178). |
| A4-02 | 🟠 | R6 | A 375 px la matriz muestra el alumno (120 px fijos) y unos 2,5 meses a la vez dentro de 324 px; los filtros ocupan 278 px antes de la matriz (empieza en y=750) y el total queda en x=1208. Para leer un alumno completo hay que desplazar 5 veces. | iframe 375 px: tabla 1677, región 324, `th.col-alumno` 120, 5 filas ocupan 547 px. |
| A4-03 | 🟠 | R1, R2 | Desde la matriz no se puede actuar sobre un alumno: el nombre y las celdas no son enlaces ni botones (0 en la tabla). Para cobrar a quien aparece «Vencida» hay que cambiar de pestaña y volver a buscarlo (≥4 acciones). | `app-meses-pagados-tabla a, button` = 0; cursor `auto` en las filas. |
| A4-04 | 🟡 | R4 | Con pocos cargos la matriz es puro ruido: 57 de 65 celdas son «Sin cargo» (recuadro gris con icono y texto) y casi no se distinguen de «No aplica»; los 4 «Pendiente» y los 2 «Pagado» se pierden. | Conteo por `aria-label`; captura a 1179 px. |
| A4-05 | 🟡 | R7 | El texto de «Sin cargo» y «No aplica» (12 px, gris pizarra sobre gris claro) llega a 4,1:1 (mínimo 4,5:1). Son las celdas más abundantes. | `rgb(100,116,139)` sobre `rgb(238,238,238)`. Los otros cinco estados: 7,5–8,0:1. |
| A4-06 | 🟡 | R2, R4 | El encabezado de meses no se queda fijo al bajar: solo la columna del alumno es fija (`sticky`). Con 30 alumnos se pierde qué mes es cada columna y el total del pie queda lejos. | Con scroll de página el `th` queda en y=−120 (verificado con 5 filas). |
| A4-07 | 🟡 | R3 | Error de carga: «No se pudo cargar la matriz de meses pagados.» sin decir qué hacer y además sale el aviso emergente «Error del servidor». «Reintentar» sí funciona (recuperó con 1 clic). Mismo patrón que A3-08. | `fetch` → 500; `.error-box` con `role="alert"` (bien) más aviso duplicado. |
| A4-08 | 🟡 | R3 | Al recargar (buscar, cambiar corte o salón) la matriz queda al 60 % y sin clics, pero sin ningún texto ni indicador; si antes no había resultados, el mensaje «Ningún alumno coincide con la búsqueda.» sigue visible mientras carga. | Carga forzada de 8 s: `opacity .6`, `pointer-events none`, sin spinner ni `aria-busy`. |
| A4-09 | 🟡 | R2, R3 | Sin resultados: «Ningún alumno coincide con la búsqueda.» sin «Quitar búsqueda», la leyenda sigue ocupando la pantalla y «Exportar a Excel» sigue activo con 0 alumnos. Mismo patrón que A3-10. | Respuesta forzada con `filas: []`. |
| A4-10 | ⚪ | R7 | Los iconos de estado tienen 1,8–2,9:1 (mínimo 3:1 para elementos gráficos); el texto los refuerza, por eso solo ⚪. «Pagado» es el más bajo (1,77:1). | Contraste calculado del icono sobre el fondo mezclado de la celda. |
| A4-11 | ⚪ | R5 | El pie dice «Pagaron la cuota (5 alumnos)» y debajo cifras sueltas («0», «0»…): se lee como si 5 alumnos pagaron. Debería ser «0 de 5». | Pie con `Pagaron la cuota ({{ alumnos }} alumnos)`. |
| A4-12 | ⚪ | R2 | El selector de salón es una lista plana de 31 opciones («INICIAL 3 AÑOS A · Sede Principal», «… · Sede Prue…») sin agrupar por nivel o sede. | `select` con 31 `option`. |
| A4-13 | ⚪ | R7 | Sin `h1` (título `h2`). Transversal: lo cubre E1-P07. | `querySelectorAll('h1').length = 0`. |
| A4-14 | ⚪ | R6 | A 375 px el selector de salón y «Exportar a Excel» miden 34 px de alto y «Al corte»/«A hoy» 41 px (<44 px). | Medido en el iframe. |

**Lo que está bien:** los siete estados llevan icono, texto y saldo (el color solo refuerza), cada celda tiene `aria-label` completo («Matrícula: Pendiente, falta S/ 320.00»), la leyenda «Cómo leer la matriz» usa las mismas celdas, la matriz es una región con `Tab`, foco visible y desplazamiento con flechas, la columna del alumno es fija al desplazar, el nombre largo parte bien en varias líneas, la agrupación «Pensiones / Informativas (no suman)» está clara, hay mensajes distintos para «sin alumnos», «sin cronograma» y «sin parámetros», y «Reintentar» recupera.

**R1 base (medida):** ver qué cuotas debe un alumno concreto = 2 acciones sobre el selector de salón (abrir y elegir) + localizar la fila + leer 10 cuotas con desplazamiento horizontal; cobrarle desde ahí = no existe ruta directa (A4-03): pestaña «Registrar pago» (1 clic) + teclear 2 letras + 1 clic = ≥4 acciones.

### A5a — Sin dato (Administrador)

Auditado el 2026-11-27 en `/intranet/admin/pagos/sin-dato` (10 alumnos, 62 cargos sin dato; INICIAL 5 AÑOS A, 1RO PRIMARIA A…). Escritorio 1179 px, 375 px (iframe del mismo origen), teclado, diálogo «Confirmar en bloque…» (abierto en escritorio y en 375 px; solo se calculó la vista previa, **no se confirmó nada**) y estados forzados con `window.fetch` parcheado en `/api/pagos/sin-dato` (vacío con filtro, 500, carga lenta de 6 s). La carga inicial con esqueleto se verificó en el código (`app-table-skeleton`), no se forzó.

| Id | Sev. | Criterio | Hallazgo | Evidencia |
|---|---|---|---|---|
| A5a-01 | 🟠 | R6, R4 | A 375 px la tabla mide 936 px dentro de 323: solo se ven «Alumno» y «Salón»; «Cargos» (x=328), «Detalle» (x=417) y el enlace «Estado de cuenta» (x=814) quedan fuera, sin pista de que hay más a la derecha. Antes de la tabla hay ~1000 px (banner 109, totales apilados 181, filtros) y cada fila mide 169 px. | iframe 375 px: `.sin-dato__wrap` 323/936, `th` en x=21/199/328/417/798, tabla en y=1003. |
| A5a-02 | 🟠 | R7 | El botón principal de la pantalla, «Confirmar en bloque…», es verde claro sobre fondo claro: 2,19:1 (mínimo 4,5:1 para texto de 14 px). Es la única acción de la página. | Contraste calculado del texto del botón; captura. |
| A5a-03 | 🟡 | R1, R2 | Confirmar es solo en bloque y no aprovecha lo que ya se filtró: el diálogo siempre arranca en «Todos los salones» (`open()` reinicia salón y concepto), no hay filtro por alumno y no existe «confirmar» en la fila. Para un salón: abrir (1) + salón (2) + calcular (1) + desenlace (2) + confirmar (1) = **7 clics**; para un solo alumno no hay camino directo. Toca qué opera el rol: «decidir aparte». | Código `confirmar-lote-dialog.component.ts` (`open()`); recorrido real hasta la vista previa («52 cargos de 9 alumnos»). |
| A5a-04 | 🟡 | R7 | Los textos secundarios llegan a 3,5–4,2:1: banner 3,54, encabezados de tabla (12,8 px) 3,71, líneas de «Detalle» (13 px) 4,15, enlace «Estado de cuenta» 4,06, etiquetas de los totales 4,10. | Contraste calculado con fondo mezclado. |
| A5a-05 | 🟡 | R3 | Al recargar (buscar, salón, página) la tabla queda al 60 % con `aria-busy`, pero sin ningún texto ni indicador; los enlaces siguen activos sobre filas viejas y los totales («10 alumnos, 62 cargos») no cambian hasta que llega la respuesta. | Carga forzada de 6 s: `opacity .6`, `pointer-events auto`, sin spinner, `role=status` vacío. |
| A5a-06 | 🟡 | R3 | Error de carga: «No se pudo cargar la lista de cargos sin dato.» sin decir qué hacer y además sale el aviso emergente «Error del servidor» (repite). Los totales de arriba siguen mostrando el resultado anterior. Mismo patrón que A3-08/A3-09/A4-07. | `fetch` → 500. `app-error-state` con «Reintentar» (bien). |
| A5a-07 | 🟡 | R2, R3 | Filtro sin resultados: solo «Sin resultados para el filtro aplicado.», sin «Quitar filtros». (Aquí «Confirmar en bloque…» **no** debe apagarse: el diálogo tiene sus propios filtros.) Mismo patrón que A3-10/A4-09. | Búsqueda «zzz» con respuesta forzada vacía. |
| A5a-08 | 🟡 | R5, R8 | Los conceptos salen sin tilde: «Pension», «Matricula», «Inscripcion» en las 62 líneas del detalle, mientras el diálogo dice «Pensión». Se solapa con E1-P03. | 62 `li`; conceptos únicos: Pension, Matricula, Inscripcion. |
| A5a-09 | 🟡 | R4 | El «Detalle» repite una línea por cargo («Pension · Mayo · vence vie 29/05/2026 · base S/ 280.00» ×6…): 8 líneas por alumno, filas de 169 px y 10 alumnos ocupan 1584 px. La columna «Cargos» solo repite el conteo. No hay total por alumno. | `tr` de 88–169 px; tabla 1584 px de alto para 10 filas. |
| A5a-10 | 🟡 | R7 | El paginador no tiene nombres accesibles: 4 botones de icono y el «1» sin `aria-label`, y el selector de filas por página se llama «20» (su valor). Se muestra aunque haya 10 alumnos. Componente compartido (`edu-paginator`); se solapa con A3-13/A3-P10. | `button` sin `aria-label`; `select` sin `label`. |
| A5a-11 | ⚪ | R7 | El selector «Salón» (`role=combobox`) no tiene nombre accesible (su nombre es el valor «Todos los salones»); el buscador sí tiene etiqueta. | `aria-label`/`aria-labelledby` nulos. |
| A5a-12 | ⚪ | R7 | Sin `h1` (título `h2`). Transversal: lo cubre E1-P07. | `querySelectorAll('h1').length = 0`. |
| A5a-13 | ⚪ | R6, R7 | Objetivos pequeños: el enlace «Estado de cuenta» mide 126×19 px también en escritorio; el botón «Confirmar en bloque…» 34 px, el cierre del diálogo 32 px y los botones del paginador 32 px. | Medido en escritorio y en iframe. |
| A5a-14 | ⚪ | R2 | En el diálogo, el pie («Cancelar» y «Confirmar N cargos») no es fijo: a 1179×620 queda bajo el pliegue y tras la vista previa hay que desplazar para llegar a «Confirmar»; «Calcular vista previa» está apagado sin decir por qué (solo la nota de arriba). | Captura del diálogo a 620 px de alto; 506 px de alto a 375 px. |
| A5a-15 | ⚪ | R2 | La fila no muestra DNI aunque el buscador acepta «Nombre o DNI»: dos homónimos no se distinguen (y el salón es el único dato extra). | Texto de la tabla sin dígitos de 8. |

**Lo que está bien:** el banner explica qué es «sin dato» (no es deuda, sin saldo ni recargo, sin pagos), el diálogo pide al menos un filtro además del año, muestra «N cargos de M alumnos» y desglose por concepto antes de confirmar y **no trae desenlace por defecto** (no se confirma «Saldado» por descuido), los enlaces de fila tienen nombre completo («Ver el estado de cuenta de …»), la tabla tiene `caption` y encabezados con `scope`, totales «del conjunto filtrado completo», error con «Reintentar» y `role=alert`, foco visible en enlaces, buscador y selector, el diálogo es modal con título y en 375 px se adapta a la pantalla.

**R1 base (medida):** ver el estado de cuenta de un alumno sin dato = 1 clic en su fila en escritorio (A5a-01: a 375 px, desplazar la tabla + 1 clic); confirmar los «sin dato» de un salón = 7 clics y 0 teclas (A5a-03); confirmar los de un solo alumno = no hay ruta directa.

### A5b — Consistencia (Administrador)

Auditada el 2026-11-27 en local (BBDD de TEST, commit `b1cffdbd`), año 2026: 234 matriculados sin cargo y 2 alumnos con 3 cargos sin matrícula. Escritorio 1179 px, iframe de 375 px, teclado y estados forzados (error 500, vacío, carga lenta de 7 s; nada se mutó). Rutas: `/intranet/admin/pagos/consistencia` (dos listas internas: «Matriculados sin cargo» y «Cargos sin matrícula»). Artefacto: https://claude.ai/artifact/3dLFtT9vz9eEr5mtH87DZN (9 propuestas A5b-P01…P09).

| Id | Sev. | Criterio | Hallazgo | Evidencia |
|---|---|---|---|---|
| A5b-01 | 🟠 | R6, R4 | A 375 px la tabla mide 502 px dentro de 323: «Salón» queda a medias y el enlace «Estado de cuenta» (x=381) fuera de la pantalla, sin pista; la página se desplaza 7 px de lado (`scrollWidth` 382). Antes de la tabla hay 985 px (banner, pestañas del módulo, texto, listas, totales y filtros) y cada fila mide 110 px. | iframe 375 px: tabla 502/323, `th` en x=21/280/365, enlace en x=381, tabla en y=985, `tr` 110 px. |
| A5b-02 | 🟡 | R7 | Textos secundarios entre 3,5 y 4,2 : 1: banner 3,54, encabezados (12,8 px) 3,71, detalle (13 px) 4,15, enlace 4,06, etiqueta de totales y pie del paginador 4,10. | Contraste calculado con fondo mezclado. |
| A5b-03 | 🟡 | R7, R2 | Las dos listas internas son `button` dentro de un grupo; la activa solo se distingue por una clase de color (sin `aria-pressed` ni `aria-checked`). Tampoco se ve cuántos hay en la otra lista sin entrar. Control compartido `edu-select-button` (solapa con A3-P10). | `className` con `--selected`; atributos aria nulos. |
| A5b-04 | 🟡 | R3 | Al recargar la tabla queda al 60 % con `aria-busy`, sin texto; enlaces activos (`pointer-events: auto`) y totales sin cambiar. Con carga lenta (7 s) y «zzz» escrito, al pasar a «Cargos sin matrícula» se vieron las filas de antes, que no cumplen el filtro, hasta que terminó la carga. Solapa con A5a-05. | `consistencia__tabla--loading`, `opacity .6`, sin `role=status`. |
| A5b-05 | 🟡 | R3 | Error de carga: «No se pudo cargar el reporte de consistencia.» sin decir qué hacer; los totales de arriba siguen con el resultado anterior («Alumnos 2 · Cargos 3»). «Reintentar» sí está. No se observó aviso emergente duplicado a los 3 s. Solapa con A5a-06. | `fetch` → 500 sobre `/api/pagos/consistencia/cargos-sin-matricula`. |
| A5b-06 | 🟡 | R2, R3 | Filtro sin resultados: «Sin resultados para el filtro aplicado.» sin «Quitar filtros». Sin filtro, los vacíos están bien («Todos los matriculados tienen al menos un cargo.»). Solapa con A5a-07. | Respuesta vacía forzada; búsqueda «zzz». |
| A5b-07 | 🟡 | R1, R2 | La pantalla es solo informativa: con 234 alumnos sin cargo lo único posible es abrir el «Estado de cuenta» de uno en uno; no hay descarga de la lista ni se dice cómo corregirlo. **Candidata a «decidir aparte»** (descargar lista puede necesitar backend; ver §6). | Recorrido de la pantalla; sin botones de lista. |
| A5b-08 | 🟡 | R5, R8 | «Cargos sin matrícula» muestra «Matricula · base S/ 320.00» e «Inscripcion · base S/ 150.00» sin tilde. Solapa con E1-P03 y A5a-08. | Texto de las filas. |
| A5b-09 | 🟡 | R7 | El paginador no tiene nombres accesibles: 4 botones de icono de 32×32 px sin `aria-label` y el selector de filas por página se llama «20» (su valor). Componente compartido `edu-paginator` (solapa con A5a-10 y A3-13). | `button` sin `aria-label`; `select` sin `label`. |
| A5b-10 | ⚪ | R7 | El selector «Salón» (`role=combobox`) no tiene nombre accesible (su nombre es el valor «Todos los salones»); el buscador sí tiene etiqueta. | `aria-label`/`aria-labelledby` nulos. |
| A5b-11 | ⚪ | R7 | Sin `h1` (el título es `h2`). Transversal: lo cubre E1-P07. | `querySelectorAll('h1').length = 0`. |
| A5b-12 | ⚪ | R6, R7 | Objetivos pequeños: el enlace «Estado de cuenta» mide 126×19 px también en escritorio, los botones del paginador 32 px y las listas internas 41 px de alto. | Medido en escritorio. |
| A5b-13 | ⚪ | R4, R2 | En escritorio el enlace queda a ~830 px del nombre (ALUMNO x=33, SALÓN x=594, ACCIONES x=867) y el resaltado de la fila al pasar el cursor no cubre la celda de la acción. | Captura con el cursor sobre una fila. |

**Lo que está bien y no debe perderse:** el banner explica cada lista y aclara «Solo informa: no bloquea la matrícula ni el cobro»; los vacíos sin filtro dicen algo útil; «Alumnos sin cargo» (234) coincide con el conteo del panel, que enlaza aquí con «Ver quiénes son»; las tablas llevan `caption` y encabezados con `scope`; los enlaces de fila anuncian el alumno completo; los totales son los del conjunto completo; el foco de los enlaces es visible; el detalle marca «sin dato» cuando corresponde.

**Estados (R3), forzados y observados:** error ✅ (500 → mensaje + «Reintentar», totales viejos), vacío ✅ (con y sin filtro), carga lenta ✅ (atenuada sin texto), éxito ✅. El esqueleto inicial (`app-table-skeleton`, 8 filas) solo se verificó en el código.

**R1 base (medida):** estado de cuenta de un alumno sin cargo desde el panel = 2 clics («Ver quiénes son» + «Estado de cuenta»); desde la lista, 1 clic en escritorio (a 375 px, desplazar de lado + 1 clic); buscar a uno por nombre = escribir + esperar (sin tecla de envío); llevarse la lista = no hay forma (A5b-07).

### C1 — Configurar año (Administrador)

Auditada el 2026-11-27 en local (BBDD de TEST, commit `b1cffdbd`), año 2026 configurado; también se vio 2025 (sin configurar) y 2027. Escritorio 1179 px, iframe de 375 px, teclado y estados forzados (error de carga de `/api/pagos/parametros/{año}` y `/api/pagos/configuracion/{año}`, carga lenta). Se editaron parámetros, un monto y una etiqueta del cronograma, se abrió «Revisar cambios» y se **descartaron** los cambios con «Descartar cambios» (nunca se guardó: ningún `PUT`); se calculó la vista previa de generación (2604 a crear) y **no se generó nada**. Todos los valores quedaron como estaban. Ruta: `/intranet/admin/pagos/configurar-anio`. Artefacto: https://claude.ai/artifact/WcnzAVpBVzTo8cBjNw1soW (7 propuestas C1-P01…P07).

| Id | Sev. | Criterio | Hallazgo | Evidencia |
|---|---|---|---|---|
| C1-01 | 🟡 | R7 | Contraste: textos de ayuda 4,10 : 1 (muchos, explican reglas), encabezados de la tabla de la vista previa 3,71 y «Generar 2604 cargos» (blanco sobre verde) 3,77. «Guardar parámetros» apagado 2,28 (exento por estar apagado). | Contraste calculado con fondo mezclado. |
| C1-02 | 🟡 | R3, R8 | Parámetros no valida a la vista: vaciar «Pago mínimo por partes» (obligatorio) apaga «Guardar parámetros» sin mensaje, sin marca roja y sin `aria-invalid`; escribir «-3» en el recargo lo cambia solo a «0,00» sin avisar. El Cronograma sí valida (borde rojo, «Cada cuota necesita una etiqueta, por ejemplo “Marzo”», `aria-invalid` y `aria-describedby`). | Edición local de los campos (sin guardar) y comparación con la etiqueta de la cuota 1. |
| C1-03 | 🟡 | R8, R5 | Formatos distintos: Parámetros «20,00» / «5,00» (coma) frente a Montos «320.00» / «S/ 320.00» (punto); un monto escrito a mano queda «300» (sin decimales); las cantidades de la vista previa sin separador de miles («2604», «1422»). | Valores de los `input` y texto de la vista previa. |
| C1-04 | 🟡 | R2, R5 | La vista previa dice «Nacen “sin dato” 1422» de 2604 (55 %) sin explicar qué significa ni qué se hace después; la explicación solo está junto a «Fecha inicial del sistema» y en la pestaña «Sin dato». | Vista previa de 2026 con «Matrícula» y «Pensión». |
| C1-05 | 🟡 | R2, R6 | «Revisar cambios» está al final de cada sección: ~510 px bajo el monto editado en Montos y ~1270 px bajo la cuota editada en Cronograma; la página mide 3546 px (5975 a 375 px; el cronograma solo ocupa ~2700) y el resumen de pasos no queda a la vista. | `y` de campos y botones; `scrollHeight` en escritorio y en el iframe. |
| C1-06 | ⚪ | R3 | Con error de carga hay 3 botones «Volver a cargar» (uno por sección). Tras reintentar solo Parámetros y Montos, «4. Generar cargos» pasó a «Disponible» con el Cronograma aún en «Error». (Caso forzado; el servidor omite lo que falta, pero la pantalla lo ofrece.) | `fetch` → 500 en GET; estado de los 4 pasos. |
| C1-07 | ⚪ | R7, R6 | Objetivos pequeños: «Limpiar» 20 px y «Abrir calendario» 16 px del selector de fecha; casillas de conceptos 20 px (etiqueta de 28 px). Campos y botones de 41 px. | Medido en escritorio. |
| C1-08 | ⚪ | R7 | El contenedor `role="combobox"` del selector de fecha no tiene nombre accesible (su campo interno sí). | `aria-label`/`aria-labelledby` nulos. |
| C1-09 | ⚪ | R7 | Sin `h1` (el título es `h2`). Transversal: lo cubre E1-P07. | `querySelectorAll('h1').length = 0`. |

**Lo que está bien y no debe perderse:** guía de 4 pasos con estado y motivo de bloqueo («Bloqueado: guarda o descarta los cambios antes», «Error: usa “Volver a cargar”») y salto al título de la sección con el foco; «Revisar cambios» con tabla «antes / ahora» y avisos; «Descartar cambios» con confirmación; año sin configurar con guía en orden; «Es seguro repetirlo» y la vista previa como confirmación con revalidación del servidor (`crearEsperados`, 409); validación del cronograma con mensaje y `aria-invalid`; «Cargando parámetros…» al recargar; sin desborde horizontal a 375 px (364 px de ancho de página).

**Estados (R3), forzados y observados:** cargando ✅ (texto «Cargando parámetros…» y paso «Cargando…»), error ✅ (por sección + estado en el paso), «Sin guardar» ✅, «Bloqueado» ✅, año sin configurar ✅ (2025), éxito de generar ❌ no se ejecutó (solo se leyó el código: «Listo: se crearon N…»).

**R1 base (medida):** cambiar un monto = 1 clic en el campo + teclear + desplazar ~510 px + «Revisar cambios» + «Guardar N monto(s)» (3 clics y un desplazamiento); generar los cargos del año = 2 clics tras elegir conceptos («Calcular vista previa» y «Generar N cargos»); cambiar de paso = 1 clic en el resumen (pero hay que volver a subir para el siguiente).

### C2 — Importar (Administrador)

Auditada el 2026-11-27 en local (BBDD de TEST, commit `b1cffdbd`), año 2026. Escritorio 1179 px, iframe de 375 px, teclado y estados forzados (carga lenta y error 500 de `POST /api/pagos/importacion/vista-previa`). Se subió un Excel de prueba de 4 filas (ejemplos de la plantilla, alumnos inexistentes) inyectado desde la propia página: solo se calculó la vista previa (lectura); **no se confirmó ninguna importación, no se pulsó «Descargar plantilla» y no se cambió ningún dato**. El camino de éxito («3. Resultado», filas fallidas) no se ejecutó: solo se leyó en el código (`importacion.component.html`). Ruta: `/intranet/admin/pagos/importar`. Artefacto: https://claude.ai/artifact/CVrMKeqCERFWcKXz1C7faz (7 propuestas C2-P01…P07).

| Id | Sev. | Criterio | Hallazgo | Evidencia |
|---|---|---|---|---|
| C2-01 | 🟠 | R6 | A 375 px la tabla de la vista previa mide 621 px dentro de 285: se ven «Fila», «Alumno» y parte de «Concepto»; «Estado» (x=437), «Detalle» (x=542), el selector «Elige el alumno» y «Descartar fila» quedan fuera. Filas de ~165 px y la tabla empieza en y=1219. | iframe 375 px: `th` en x=39/101/194/313/437/542, `.tabla-wrap` 285. |
| C2-02 | 🟡 | R3 | Error de la vista previa: «No se pudo calcular la vista previa de la importación.» sin botón «Reintentar» ni qué hacer; solo se reintenta cambiando de año o quitando el archivo y volviéndolo a subir. Sin aviso emergente. Solapa con A5a-06. | `fetch` → 500; botones de la pantalla: «Descargar plantilla» y «Quitar archivo». |
| C2-03 | 🟡 | R2, R3 | Al elegir el archivo, la pantalla limpia el campo (`input.value = ''`), así que el selector sigue diciendo «Ningún archivo seleccionado» aunque ya hay una vista previa; el nombre solo está en el título «2. Vista previa de «…»». | Captura tras subir `imp-prueba.xlsx`. |
| C2-04 | 🟡 | R3, R5 | Filas «Sin resolver» sin candidatos (DNI o nombre inexistente) solo ofrecen «Descartar fila», pero el pie dice «Las filas sin resolver no se importan hasta que elijas el alumno». «Descartar fila» actúa al instante y no se deshace (solo quitando el archivo y subiéndolo otra vez). Con las 4 descartadas queda «Confirmar 0 filas» apagado sin explicación. | 4 filas con «No hay un alumno activo con ese DNI / nombre exacto». |
| C2-05 | 🟡 | R7 | Contraste: banner 3,54 : 1; ayudas, totales, pie del paginador y botones pequeños («Descargar plantilla», «Quitar archivo», «Descartar fila») 4,10; «Confirmar 0 filas» apagado 2,54 (exento). | Contraste calculado con fondo mezclado. |
| C2-06 | 🟡 | R7 | El paginador tiene 4 botones de icono sin `aria-label` (32×32) y se muestra con 4 filas (50 por página); el selector «Año» (`role=combobox`) no tiene nombre accesible (su nombre es «2026»). Solapa con A5a-10 y A5b-09. | `aria-label`/`aria-labelledby` nulos. |
| C2-07 | ⚪ | R7, R6 | Objetivos pequeños: botones «Descargar plantilla», «Quitar archivo» y «Descartar fila» 34 px de alto; chips de estado 30 px; paginador 32 px. | Medido en escritorio. |
| C2-08 | ⚪ | R7 | Sin `h1` (el título es `h2`). Transversal: lo cubre E1-P07. | `querySelectorAll('h1').length = 0`. |
| C2-09 | ⚪ | R5, R8 | La tabla repite el concepto tal como viene del archivo («MATRICULA», «PENSION · cuota 9»), sin tilde y en mayúsculas, distinto del resto del módulo. Solapa con E1-P03. | Texto de las filas de la vista previa. |

**Lo que está bien y no debe perderse:** el banner (requisito previo, «nada se guarda hasta que confirmes», reimportar no duplica); la vista previa automática con «filas leídas / se aplicarán / sin resolver» y chips por estado con `aria-pressed`; cada fila dice por qué no se aplica; el selector de alumno ambiguo con nombre accesible («Elegir el alumno de la fila N»); confirmar exige la vista previa vigente (`filasEsperadas`, recalcula si cambió) y las filas fallidas se listan; durante el cálculo se apagan año, archivo y «Quitar archivo»; foco visible y orden de Tab lógico (año → archivo → «Descargar plantilla» → «Quitar archivo»).

**Estados (R3), forzados y observados:** cargando ✅ («Calculando la vista previa…», controles apagados; texto pequeño de 4,10), error ✅ (sin «Reintentar»), vacío / «sin filas legibles» ❌ no se forzó (mensajes de lectura en `errorLectura`, solo código), éxito ❌ no se ejecutó (código: «3. Resultado» con «Volver a calcular» e «Importar otro archivo»).

**R1 base (medida):** importar un archivo ya listo = 1 selección de archivo + (1 selección por fila ambigua) + 1 clic en «Confirmar N filas» (la vista previa se calcula sola); descargar la plantilla = 1 clic; requisito previo: los cargos del año ya existen («Configurar año»).

### C3 — Oferta de matrícula «Generar matrícula e inscripción» (Administrador; dentro de Usuarios y de Salones)

No tiene ruta propia: es el componente `app-matricula-oferta` (P123 F8), alojado como **paso 2 del alta de un estudiante** (`/intranet/admin/usuarios` → «Nuevo Usuario», pestaña «Asignaciones» con salón → «Guardar») y como bloque de la **pestaña «Estudiantes» de un salón** (`/intranet/admin/salones` → «Ver detalle» → «Estudiantes» → buscar y elegir un alumno sin salón). Solo aparece si el alumno queda en un salón, la persona tiene `PAGOS_API_MANAGE` y hay conexión.

Auditada el 2026-11-27 en local (BBDD de TEST, commit `b1cffdbd`), año 2026. Escritorio 1179 px, iframe de 375 px, teclado y estados forzados. **Nada se escribió**: el alta de usuario (`POST /api/sistema/usuarios/crear`), el «Agregar» al salón (`POST /api/sistema/salones/{id}/estudiantes/{id}`) y «Generar» (`POST /api/pagos/cargos/generar/alumno`) se simularon en el navegador con un parche de `fetch`; solo la vista previa real (`POST …/generar/alumno/vista-previa`, lectura) llegó al servidor, y en los estados «con cargos por crear» y «éxito» su respuesta también se simuló. Como consecuencia, los contadores de Usuarios subieron en pantalla (287 → 288, 252 → 253 estudiantes) hasta recargar; en la base no cambió nada.

| Id | Sev. | Criterio | Hallazgo | Evidencia |
|---|---|---|---|---|
| C3-01 | 🟡 | R6 | A 375 px la oferta llena el diálogo y «Generar 1 cargo» queda en y = 602 dentro de una pantalla de 564 px de alto (el cuerpo del diálogo muestra 427 px de 986); la lista de alumnos empieza en y = 676. La casilla se encoge a 18 × 20 px (la fila de la etiqueta mide 48). Sin desborde lateral (la página mide 365 px). | Iframe 375 px: `section` y = 306, botones y = 602, `edu-dialog-body` 427/986. |
| C3-02 | 🟡 | R3, R2 | Error de la vista previa: «No se pudo calcular la vista previa.» con «Generar» apagado, sin «Reintentar» ni qué hacer; solo se recalcula marcando/desmarcando «Alumno nuevo» o cerrando y abriendo. Solapa con A5a-06 y C2-02. | `fetch` → 500 sobre `…/generar/alumno/vista-previa`. |
| C3-03 | 🟡 | R2, R1, R3 | Tras generar: «Listo: se crearon 2 cargos (0 ya existían).» y solo «Listo»; no dice cuáles ni lleva a verlos. Si se omite y el alumno queda sin cargo, el aviso «Matrícula sin cargo … Puedes generarlo después desde Pagos › Consistencia.» es un aviso emergente que desaparece a los pocos segundos y no trae enlace. En Usuarios, cerrar con la X no consulta ni avisa (solo «Omitir» llama a `quedaSinCargo`; verificado en código). | Respuesta de «Generar» simulada; `matricula-sin-cargo` simulada con `sinCargoMatricula: true`. |
| C3-04 | 🟡 | R2 | La vista previa cuenta cargos («Se creará 1 cargo.», «Matrícula · se crea») pero no muestra importe ni vencimiento: se confirma un cargo de dinero sin ver cuánto. `VistaPreviaGeneracion` solo trae cantidades (`aCrear`, `yaExisten`, `porConcepto[]`). | Modelo `pagos-carga-inicial.models.ts` y pantalla. Ver BE-03. |
| C3-05 | 🟡 | R7, R3 | En Usuarios, al pulsar «Guardar» el formulario se sustituye por el paso 2 y el foco queda en `body` (`document.activeElement` = `BODY`); no se anuncia «Estudiante creado». En Salones el foco queda en el buscador y la oferta aparece sobre la lista sin anunciarse (solo la vista previa interna es `aria-live`). | `document.activeElement` tras el paso 2; árbol de accesibilidad. |
| C3-06 | 🟡 | R2 | Usuarios › «Asignaciones»: la lista «Sección» muestra «A, A, A, A, B, B…» sin sede ni año; elegir la «A» equivocada deja al alumno en otro salón y la oferta le genera cargos ahí. La ayuda «Opcional: Asigne un salón al estudiante» no dice que asignarlo abre la oferta. | Captura del selector con 4 «A» seguidas; `salonId: 25` en la petición de alta simulada. |
| C3-07 | 🟡 | R7 | Contraste sobre el fondo gris (240): éxito 3,14 : 1; mensaje informativo 3,83 : 1; nota, «Calculando vista previa…» y «Omitir» 4,18 : 1; «Generar» apagado 2,54 : 1 (exento). | Contraste calculado con fondo mezclado. |
| C3-08 | ⚪ | R4 | El resumen «Se creará 1 cargo.» mide 20 px / peso 600 y el título de la oferta 16,8 px: el subordinado pesa más que el título. El concepto y «se crea» quedan en extremos de la fila (~750 px a escritorio). | `getComputedStyle`: `.oferta__resumen` 20 px, `h3` 16,8 px. |
| C3-09 | ⚪ | R5 | Con nada por crear la acción principal queda apagada y la única viva se llama «Omitir», que suena a saltarse un paso pendiente; el éxito añade «(0 ya existían)» aunque sea 0. | Estado «No se crea ningún cargo nuevo.» y éxito simulado. |
| C3-10 | ⚪ | R4, R8 | Paso 2 de Usuarios: el título del diálogo sigue «Nuevo Usuario», queda un pie vacío de 33 px y la línea «Estudiante creado» mide 20 px con peso 300. El nombre sale «ALTA PRUEBA, TEST-F8 MATRICULA» (con coma) en Usuarios y «ALTA PRUEBA TEST-F8 MATRICULA» en Salones. Solapa con la inconsistencia de nombre vista en A2. | `edu-dialog-footer` 33 px sin hijos; textos en ambas puertas. |
| C3-11 | ⚪ | R3 | Salones: tras «Listo» u «Omitir» el buscador conserva el nombre del último alumno («ALTA PRUEBA TEST-F8 MATRICULA»); hay que borrarlo a mano para agregar otro. Observado con el «Agregar» simulado: confirmar en F2 con una alta real. | Capturas tras «Listo». |
| C3-12 | ⚪ | R7 | Objetivos: casilla 20 × 20 (18 × 20 a 375 px), botón «Cerrar» del diálogo 32 × 32; «Generar» y «Omitir» 41 px de alto. | Medido en escritorio y en el iframe de 375 px. |

**Lo que está bien y no debe perderse:** es una oferta (nunca automática ni bloqueante; «Omitir» siempre disponible y aviso suave si queda sin cargo); «Es seguro repetirlo: lo que ya existe no se duplica»; la vista previa se calcula sola y se recalcula al marcar «Alumno nuevo» (no se confirma un conteo que nadie vio; 409 → recalcula y conserva el aviso); el motivo cuando no hay nada que crear («El alumno no tiene matrícula activa en un salón de este año.»); casilla y «Generar» apagadas mientras calcula, con «Calculando vista previa…» en `aria-live="polite"`; casilla con nombre accesible; foco visible en «Omitir» y Tab lógico; solo se ofrece con salón, permiso de pagos y conexión.

**Estados (R3), forzados y observados:** cargando ✅ («Calculando vista previa…», 4,18 : 1, sin indicador animado; el bloque cambia de alto al volver la respuesta), error ✅ (sin «Reintentar»), sin cargos por crear ✅ (vista previa real: «No se crea ningún cargo nuevo.» + motivo), con cargos por crear ✅ (respuesta simulada: «Se creará 1 cargo.» / «Se crearán 2 cargos.» con «Alumno nuevo»), éxito ✅ (respuesta simulada: «Listo: se crearon 2 cargos (0 ya existían).» con «Listo»), «Omitir» con aviso de sin cargo ✅ (consulta simulada), error al generar y 409 ❌ no forzados (solo código: `mensajeDeError` y `vistaPreviaDesactualizada`), alta sin conexión / sin permiso ❌ (la oferta no se ofrece; solo código).

**R1 base (medida):** desde que se agrega el alumno: 1 clic en «Alumno nuevo» si corresponde (recalcula solo) + 1 clic en «Generar N cargos» + 1 clic en «Listo» = **3 clics** (2 si es alumno antiguo). «Omitir» = 1 clic.

### Transversales (shell de la intranet, fuera del módulo; solo se anotan)

| Id | Sev. | Criterio | Hallazgo | Evidencia |
|---|---|---|---|---|
| T-01 | 🟡 | R5 | El mensaje global de error sale **sin tildes**: «Error de aplicacion / Ha ocurrido un error inesperado. Por favor, recargue la pagina.» | Aparece al romperse una vista (reproducido con una respuesta de cuenta con un `estado` inexistente; el dato era inválido a propósito, el fallo de la vista no se cuenta como hallazgo). |
| T-02 | ⚪ | R6, R7 | En móvil los enlaces del breadcrumb miden ~18 px de alto y el botón «Menú» 40 px (<44 px). | Medido en el iframe de 375 px. |
| T-03 | ⚪ | R7 | El botón del avatar (usuario) no muestra anillo de foco visible al recibir `Tab` (`outline: none`, sombra transparente). | Recorrido con teclado. |
| T-04 | 🟡 | R8, R2 | Las migas de pan de «Meses pagados» dicen «Administrador › Pagos › Panel de cobranza» (carga directa de la URL, escritorio y 375 px). El menú (`intranet-menu.config.ts:142-145`) solo tiene entrada propia para Panel, Registrar pago, Estado de cuenta y Sin dato (estas sí muestran su nombre; comprobado en «Sin dato»); las otras 4 pestañas (Meses pagados, Consistencia, Configurar año, Importar) caen en la entrada `/intranet/admin/pagos`. Confirmado también en «Consistencia» (navegando desde «Sin dato» por el menú de pestañas: migas «Administrador › Pagos › Panel de cobranza»). Confirmado también en «Configurar año» e «Importar»: las 4 pestañas sin entrada propia en el menú (Meses pagados, Consistencia, Configurar año, Importar) muestran «Panel de cobranza». | Captura de `/intranet/admin/pagos/meses-pagados`; el `h2` dice «Meses pagados». |
| T-05 | 🟡 | R2, R6 | Las 8 pestañas de pagos no caben: la lista mide 1325 px y a 1179 px «Configurar año» queda cortada y «Importar» oculta, con una barra de desplazamiento propia; a 375 px se ven 2 pestañas y la pestaña activa puede quedar fuera de la vista (en «Consistencia» a 375 px está en x=890, sin desplazarse a ella al cargar). Es el `pagos-shell` del propio módulo (candidato para F2, no del shell de la intranet). | `.edu-tabs__list` 1325/1103 px en escritorio y 1325/324 a 375 px; captura en «Sin dato». |

## 5. Solapes con otros planes (se anotan, no se absorben)

| Plan | Solape detectado | Tratamiento |
|---|---|---|
| P98, P110, P84 | Auditadas las 14 páginas: ningún hallazgo (E1, A1–A5b, C1–C3) cita trabajo de esos planes. **No se pudo contrastar su alcance**: sus planes ya no están en `plan/` activo ni en `educa-coord/plans/` (solo aparece P110 F14, bucle de POST `/vista`, sin relación con estas pantallas). | **Confirmado por el usuario el 2026-11-27 (F2): ninguna mejora aprobada repite trabajo cerrado por P98, P110 o P84.** Los transversales T-01…T-05 se decidieron en F2 (ver «Decisiones de mejoras» del plan). No se absorbe nada. |
| P124 F9 (brief 972, operativa de «Mis pagos») | Si destapa un defecto de pantalla entra aquí como hallazgo | — |

## 6. Hallazgos que exigirían BE (fuera del plan)

| Id | Qué | Por qué es BE |
|---|---|---|
| BE-01 | Nombres de concepto con tilde («Matrícula», «Inscripción», «Pensión», «Útiles») | Si se prefiere corregir en origen. Alternativa FE: etiquetar el concepto en `mis-pagos.logic.ts` (E1-03), que sí cabe en el plan. |
| BE-02 | «Descargar lista» de Consistencia (A5b-P07, opción A, **aprobada 2026-11-27**) | La lista es paginada del lado del servidor (234 filas, 20 por página); exportar el conjunto filtrado completo exige un endpoint de exportación o pedir todas las páginas desde el front. **Resuelto en F2 (2026-11-27)**: el usuario eligió pedir el endpoint de exportación al BE; A5b-P07 sale del plan. |
| BE-03 | Importe y vencimiento en la vista previa por alumno de la oferta de matrícula (C3-P04, opción A) | `POST /api/pagos/cargos/generar/alumno/vista-previa` devuelve cantidades (`aCrear`, `yaExisten`, `porConcepto[]`), no importes ni fechas de vencimiento. Mostrarlos exige que el servidor los incluya por concepto (o que el front los calcule con los montos del año, lo que duplica la regla). Se confirma en F2; la opción B (enlace a Configurar año) es solo front. **Resuelto en F2 (2026-11-27)**: el usuario eligió pedir los importes al BE; C3-P04 sale del plan. |
| BE-04 | «Cobrar matrícula» en «¿Quiénes deben?» solo cuando se puede cobrar (A3-P04, opción A) | `GET /api/pagos/deben` no trae el estado de la matrícula (`DeudorDto` sin ese campo); pedirlo alumno por alumno dispararía el rate limit. **Resuelto en F2 (2026-11-27)**: A3-P04 sale del plan como pedido de BE. |

## 8. Decisiones del usuario sobre las propuestas

> Las decisiones las toma el usuario sobre cada artifact. Aquí solo se copian tal cual llegan. F2 (brief 976) las consolida, ordena por severidad y las convierte en fases. Ninguna se implementa en F1.

### E1 — Mis pagos (Estudiante) · recibidas 2026-11-26

| Propuesta | Mejora | Decisión |
|---|---|---|
| E1-P01 | Dar acceso a «Mis pagos» desde el inicio del Estudiante | ✅ Aprobada (opción A) |
| E1-P02 | Que el botón flotante no tape los importes al final de la página | ✅ Aprobada (opción A) |
| E1-P03 | Escribir con tilde los nombres de concepto | ✅ Aprobada (opción A) |
| E1-P04 | No mostrar «Comprobante» cuando no hay número | ✅ Aprobada (opción A) |
| E1-P05 | Estado vacío sin repetir el título de la página | ✅ Aprobada (opción A) |
| E1-P06 | Ordenar la jerarquía de cada pago registrado | ✅ Aprobada (opción A) |
| E1-P07 | Que el título de la página sea un encabezado principal (`h1`) | ✅ Aprobada (opción A) |
| E1-P08 | Enlace «Saltar al contenido» al inicio de la intranet | ✅ Aprobada (opción A) |

Notas para F2:
- E1-P01 tocaba lo que ve un rol (inicio del Estudiante): el usuario eligió la opción A (con cifras). La opción A debe respetar `INV-PG17` (cuota «en revisión» sin importe).
- E1-P07 y E1-P08 son **transversales** (`app-page-header` y shell de la intranet): afectan a todas las páginas, no solo a E1. Se implementan una sola vez.
- E1-P03: la etiqueta de concepto vive en el FE (`mis-pagos.logic.ts`); BE-01 queda como alternativa no elegida.

### A1 — Registrar pago (Administrador) · recibidas 2026-11-26

| Propuesta | Mejora | Decisión |
|---|---|---|
| A1-P01 | Mostrar lo que debe el alumno en cuanto se lo elige | ✅ Aprobada (opción A) |
| A1-P02 | Que «Registrar otro pago» no arrastre los datos del pago anterior | ✅ Aprobada (opción A) |
| A1-P03 | Una pantalla de éxito que diga qué se registró | ✅ Aprobada (opción A) |
| A1-P04 | Un solo formato para los importes | ✅ Aprobada (opción A) |
| A1-P05 | Explicar que los hermanos van marcados, o marcar solo al alumno | ✅ Aprobada (opción A) |
| A1-P06 | Comprobante: que «S/N» no se duplique al escribir | ✅ Aprobada (opción A) |
| A1-P07 | Formulario cómodo a 375 px: sin botón encima y con el error a la vista | ✅ Aprobada (opción A) |
| A1-P08 | Concepto con tilde también en el reparto: «Pensión» | ✅ Aprobada (opción A) |
| A1-P09 | Marcar los campos obligatorios para lectores de pantalla | ✅ Aprobada (opción A) |
| A1-P10 | No repetir el nombre del alumno cuando paga uno solo | ✅ Aprobada (opción A) |
| A1-P11 | Proponer el reparto solo, sin un clic obligatorio | ✅ Aprobada (opción A) |

Notas para F2:
- A1-P01, P02, P05 y P11 tocan cómo cobra el cajero («decidir aparte»): el usuario eligió la opción A en las cuatro.
- A1-P02 se aprobó, por lo que se considera que el arrastre de datos del pago anterior no es intencional.
- A1-P04 y A1-P08 se solapan con E1-P03 (etiqueta de concepto con tilde): conviene una sola utilidad compartida.

### A2 — Estado de cuenta (Administrador) · recibidas 2026-11-27

| Propuesta | Mejora | Decisión |
|---|---|---|
| A2-P01 | Que el botón «Registrar un pago» no tape el nombre del alumno en el móvil | ✅ Aprobada (opción A) |
| A2-P02 | En el móvil, cada cargo y cada pago como tarjeta, con su acción a la vista | ✅ Aprobada (opción A) |
| A2-P03 | Cargos: lo vencido primero y los «Sin dato» recogidos en una sola fila | ✅ Aprobada (opción A) |
| A2-P04 | «Cobrar matrícula» solo cuando se puede cobrar | ✅ Aprobada (opción A) |
| A2-P05 | Alumno sin cargos: «Sin cargos», no «Al día», y una sola caja vacía | ✅ Aprobada (opción A) |
| A2-P06 | Error y carga que se anuncian y dicen de qué alumno hablan | ✅ Aprobada (opción A) |
| A2-P07 | Aplicar aquí las tildes y el formato de importe ya aprobados | ✅ Aprobada (opción A) |
| A2-P08 | Botones de las tablas con tamaño táctil en el móvil | ✅ Aprobada (opción A) |
| A2-P09 | El buscador conserva el nombre elegido y las fechas se leen igual | ✅ Aprobada (opción A) |
| A2-P10 | Diálogo «Registrar ajuste»: foco en el primer campo y campos con aire | ✅ Aprobada (opción A) |

Notas para F2:
- A2-P03 y A2-P04 tocan qué ve y qué opera el cajero («decidir aparte»): el usuario eligió la opción A en ambas.
- A2-P07 no crea nada nuevo: aplica E1-P03, A1-P04 y A1-P08 (una sola utilidad de concepto con tilde y de formato de importe).
- A2-P02 y A2-P08 (tarjetas y tamaño táctil a 375 px) comparten patrón con A1-P07: conviene resolverlos juntos.

### A3 — Panel de cobranza (Administrador) · recibidas 2026-11-27

| Propuesta | Mejora | Decisión |
|---|---|---|
| A3-P01 | Que la frase de las tarjetas se lea: contraste suficiente, también en la tarjeta seleccionada | ✅ Aprobada (opción A) |
| A3-P02 | En «¿Quiénes deben?», las acciones a la vista en escritorio | ✅ Aprobada (opción A) |
| A3-P03 | En el móvil, cada deudor como tarjeta con su deuda y sus acciones | ✅ Aprobada (opción A) |
| A3-P04 | «Cobrar matrícula» en la lista de deudores solo cuando se puede cobrar | ✅ Aprobada (opción A) |
| A3-P05 | En el móvil, llegar rápido a «¿Quiénes deben?» y no abrir con 1190 px de tarjetas | ✅ Aprobada (opción A) |
| A3-P06 | Tarjetas e indicadores repartidos sin huecos, y «Antigüedad de la deuda» sin cortes | ✅ Aprobada (opción A) |
| A3-P07 | Error que dice qué hacer, sin avisos duplicados, y totales que no engañan si la lista falla | ✅ Aprobada (opción A) |
| A3-P08 | Filtro sin resultados: «Quitar filtros» y sin exportar un Excel vacío | ✅ Aprobada (opción A) |
| A3-P09 | Detalle de cuotas: concepto con tilde una sola vez y «el saldo incluye el recargo» | ✅ Aprobada (opción A) |
| A3-P10 | «Al corte / A hoy» y «filas por página» que un lector de pantalla entienda | ✅ Aprobada (opción A) |

Notas para F2:
- A3-P04 y A3-P05 tocan qué ve y cómo opera el cajero («decidir aparte»): el usuario eligió la opción A en ambas.
- A3-P04 aprobada con la opción A puede exigir que la lista `/api/pagos/deben` traiga el estado de la matrícula de cada alumno (hoy no lo trae): confirmar en F2 y, si hace falta, anotarlo en §6 (hallazgos que exigen backend).
- A3-P03 reutiliza el patrón de tarjetas de A2-P02; A3-P09 depende de la utilidad de concepto con tilde de E1-P03.
- A3-P10 toca un componente compartido (`edu-select-button`): afecta a todas las pantallas que lo usan.

### A4 — Meses pagados (Administrador) · recibidas 2026-11-27

| Propuesta | Mejora | Decisión |
|---|---|---|
| A4-P01 | El total «Meses pagados» junto al nombre del alumno, no tras 10 columnas de cuotas | ✅ Aprobada (opción A) |
| A4-P02 | En el móvil, cada alumno como tarjeta con su total y solo las cuotas que importan | ✅ Aprobada (opción A) |
| A4-P03 | Desde la fila de un alumno, ir a su estado de cuenta y a «Registrar pago» | ✅ Aprobada (opción A) |
| A4-P04 | «Sin cargo» y «No aplica» discretos, para que lo que importa se vea | ✅ Aprobada (opción B: solo contraste) |
| A4-P05 | Encabezado de meses y totales que no se pierden en salones grandes | ✅ Aprobada (opción A) |
| A4-P06 | Error que dice qué hacer y un solo aviso | ✅ Aprobada (opción A) |
| A4-P07 | Al recargar, decirlo: «Actualizando…» y sin mensajes viejos | ✅ Aprobada (opción A) |
| A4-P08 | Sin resultados: «Quitar búsqueda», sin leyenda de relleno y sin exportar un Excel vacío | ✅ Aprobada (opción A) |
| A4-P09 | Iconos de estado con contraste suficiente | ✅ Aprobada (opción A) |
| A4-P10 | Pie que se lea («0 de 5»), selector de salón agrupado y controles de 44 px en móvil | ✅ Aprobada (opción A) |

Notas para F2:
- A4-P03 toca qué opera el cajero («decidir aparte»): el usuario eligió la opción A (enlace al estado de cuenta + «Registrar pago»); la pantalla deja de ser solo lectura.
- A4-P04 se aprobó con la opción B (solo contraste, sin pasar a guion tenue): ya no depende de P09 para el aspecto, pero el contraste de texto e iconos (P04 + P09) se resuelve junto.
- A4-P01, A4-P02 y A4-P05 reordenan la misma tabla: conviene implementarlas en un solo cambio.
- A4-P02 reutiliza el patrón de tarjetas de A2-P02 y A3-P03.

### A5a — Sin dato (Administrador) · recibidas 2026-11-27

| Propuesta | Mejora | Decisión |
|---|---|---|
| A5a-P01 | En el móvil, cada alumno como tarjeta con sus cargos y su botón «Estado de cuenta» | ✅ Aprobada (opción A) |
| A5a-P02 | La acción principal, «Confirmar en bloque…», que se lea | ✅ Aprobada (opción A) |
| A5a-P03 | «Confirmar en bloque…» que parta del salón ya filtrado | ✅ Aprobada (opción A) |
| A5a-P04 | Textos secundarios con contraste suficiente | ✅ Aprobada (opción A) |
| A5a-P05 | Al recargar, decirlo: «Actualizando…», con la tabla y los totales sin engañar | ✅ Aprobada (opción A) · decidida después, recibida 2026-11-27 |
| A5a-P06 | Error que dice qué hacer, un solo aviso y totales que no engañan | ✅ Aprobada (opción A) |
| A5a-P07 | Sin resultados: «Quitar filtros» | ✅ Aprobada (opción A) |
| A5a-P08 | Conceptos con tilde: «Pensión», «Matrícula», «Inscripción» | ✅ Aprobada (opción A) |
| A5a-P09 | Detalle resumido por concepto, con el total base del alumno | ✅ Aprobada (opción A) |
| A5a-P10 | Paginador y selector con nombre, objetivos de 44 px, pie fijo en el diálogo y DNI en la fila | ✅ Aprobada (opción A) |

Notas para F2:
- A5a-P03 toca qué opera el administrador («decidir aparte»): aprobada con la opción A (el diálogo arranca en el salón filtrado, 7→5 clics); no necesita backend. La opción B (botón «Confirmar» por fila) no se eligió, así que no hay pedido de backend por este lado.
- A5a-P05 llegó primero «SIN DECIDIR» y después se aprobó con la opción A (mismo patrón que A4-P07 y A5b-P04).
- A5a-P01 reutiliza el patrón de tarjetas de A2-P02, A3-P03 y A4-P02.
- A5a-P08 depende de la utilidad de concepto con tilde de E1-P03.
- A5a-P10 toca el componente compartido `edu-paginator` (solapa con A3-P10).
- A5a-P02 y A5a-P04 (contraste) se resuelven junto con las demás de contraste de A4-P04/P09.

### A5b — Consistencia (Administrador) · recibidas 2026-11-27

| Propuesta | Mejora | Decisión |
|---|---|---|
| A5b-P01 | En el móvil, cada alumno como tarjeta con su salón y su botón «Estado de cuenta» | ✅ Aprobada (opción A) |
| A5b-P02 | Textos secundarios con contraste suficiente | ✅ Aprobada (opción A) |
| A5b-P03 | Las dos listas con el estado marcado para lectores de pantalla y con su cantidad a la vista | ✅ Aprobada (opción A) |
| A5b-P04 | Al recargar, decirlo: «Actualizando…», sin filas ni totales que ya no corresponden | ✅ Aprobada (opción A) |
| A5b-P05 | Error que dice qué hacer y totales que no engañan | ✅ Aprobada (opción A) |
| A5b-P06 | Sin resultados: «Quitar filtros» | ✅ Aprobada (opción A) |
| A5b-P07 | Poder llevarse la lista, o al menos saber cuál es el paso siguiente | ✅ Aprobada (opción A) |
| A5b-P08 | Conceptos con tilde: «Matrícula» e «Inscripción» | ✅ Aprobada (opción A) |
| A5b-P09 | Paginador y selectores con nombre, objetivos de 44 px y la acción junto al alumno | ✅ Aprobada (opción A) |

Notas para F2:
- A5b-P07 («decidir aparte») aprobada con la opción A: botón «Descargar lista» (Excel) con el filtro actual. Es una operación nueva y **puede exigir backend** (lista paginada del lado del servidor): ver BE-02 en §6. La pantalla deja de ser solo informativa.
- A5b-P03 aprobada con la opción A (estado accesible en las dos listas); la cantidad en las etiquetas (opción B) no se eligió, así que no hay petición extra al abrir.
- A5b-P01 reutiliza el patrón de tarjetas de A2-P02, A3-P03, A4-P02 y A5a-P01; A5b-P03 y A5b-P09 tocan componentes compartidos (`edu-select-button`, `edu-paginator`, como A3-P10 y A5a-P10).
- A5b-P02 (contraste), A5b-P04 (recarga), A5b-P05 (error), A5b-P06 (vacío) y A5b-P08 (tildes) repiten los patrones de A5a-P04…P08.

### C1 — Configurar año (Administrador) · recibidas 2026-11-27

| Propuesta | Mejora | Decisión |
|---|---|---|
| C1-P01 | Una barra fija con los cambios sin guardar: «Revisar cambios» y «Descartar» siempre a mano | ✅ Aprobada (opción A) |
| C1-P02 | Parámetros: decir por qué no se puede guardar y no corregir en silencio | ✅ Aprobada (opción A) |
| C1-P03 | Textos de ayuda, encabezados y el botón «Generar N cargos» con contraste suficiente | ✅ Aprobada (opción A) |
| C1-P04 | En la vista previa, explicar qué son los cargos que «nacen sin dato» | ✅ Aprobada (opción A) |
| C1-P05 | Cifras con el mismo formato: «S/ 320.00» en todas partes y «2,604» con separador de miles | ✅ Aprobada (opción A) |
| C1-P06 | Si falla la carga, un solo «Volver a cargar todo» y el paso 4 sigue bloqueado | ✅ Aprobada (opción A) |
| C1-P07 | Selector de fecha con nombre y objetivos táctiles de 44 px | ✅ Aprobada (opción A) |

Notas para F2:
- C1-P05 (formato de cifras) cruza pantallas: conviene una utilidad común de formato de soles y cantidades (relacionada con E1-P03, la utilidad de concepto).
- C1-P07 toca el selector de fecha compartido: el cambio vale para todas las pantallas que lo usan.
- C1-P01 es un componente nuevo (barra fija) que escucha el estado «sin guardar» de las tres secciones.

### C2 — Importar (Administrador) · recibidas 2026-11-27

| Propuesta | Mejora | Decisión |
|---|---|---|
| C2-P01 | En el móvil, cada fila del archivo como tarjeta con su estado, su detalle y sus acciones | ✅ Aprobada (opción A) |
| C2-P02 | Error de la vista previa: qué hacer y un botón «Reintentar» | ✅ Aprobada (opción A) |
| C2-P03 | Mostrar el archivo elegido, no «Ningún archivo seleccionado» | ✅ Aprobada (opción A) |
| C2-P04 | Filas sin resolver que no tienen a quién elegir: decirlo, poder deshacer y explicar el «0» | ✅ Aprobada (opción A) |
| C2-P05 | Textos secundarios y botones pequeños con contraste suficiente | ✅ Aprobada (opción A) |
| C2-P06 | Paginador y selector de año con nombre, y objetivos de 44 px | ✅ Aprobada (opción A) |
| C2-P07 | Conceptos con tilde: «Matrícula» y «Pensión» | ✅ Aprobada (opción A) |

Notas para F2:
- C2-P01 reutiliza el patrón de tarjetas de A2-P02, A3-P03, A4-P02, A5a-P01 y A5b-P01.
- C2-P02 y C2-P05 repiten los patrones de error y contraste de A5a/A5b/C1; C2-P06 toca `edu-paginator` y el selector de año compartidos.
- C2-P07 depende de la utilidad común de concepto (E1-P03) y de BE-01 si los nombres vienen sin tilde desde el archivo/servidor.

### C3 — Oferta de matrícula (Administrador) · recibidas 2026-11-27

| Propuesta | Mejora | Decisión |
|---|---|---|
| C3-P01 | En el móvil, «Generar» siempre a la vista y casilla de 44 px | ✅ Aprobada (opción A) |
| C3-P02 | Error de la vista previa: qué hacer y un botón «Reintentar» | ✅ Aprobada (opción A) |
| C3-P03 | Después de generar, omitir o cerrar: decir qué sigue y llevar ahí | ✅ Aprobada (opción A) |
| C3-P04 | Ver cuánto se va a cobrar antes de generar | ✅ Aprobada (opción A) |
| C3-P05 | No perder el foco al aparecer la oferta y dejar el buscador limpio | ✅ Aprobada (opción A) |
| C3-P06 | Usuarios: secciones distinguibles y avisar de que asignar salón abre la oferta | ✅ Aprobada (opción A) |
| C3-P07 | Mensajes y textos de apoyo con contraste suficiente | ✅ Aprobada (opción A) |
| C3-P08 | Jerarquía y textos: el resumen no pesa más que el título, «Cerrar» cuando no hay nada que crear, mismo nombre en las dos puertas | ✅ Aprobada (opción A) |

Notas para F2:
- **C3-P04 (opción A) puede exigir backend**: la vista previa por alumno devuelve cantidades, no importes (BE-03 en §6). Confirmar en F2 si el servidor los incluye o si el front los calcula con los montos del año; la opción B (enlace a Configurar año) era la alternativa solo front.
- C3-P03 y C3-P01 tocan componentes compartidos (aviso emergente con acción, pie fijo del diálogo); C3-P03 añade un enlace a «Estado de cuenta» y un botón «Ir a Consistencia», visibles solo para quien ya ve la oferta (permiso de pagos).
- C3-P06 y C3-P08 tocan el formulario y el diálogo de Usuarios (fuera de `pagos/`): la oferta vive en dos pantallas, el cambio debe hacerse en las dos puertas a la vez.
- C3-P02 y C3-P07 repiten los patrones de error y contraste de C2-P02/C2-P05; C3-P05 (foco) conviene coordinarlo con la utilidad de foco de otras propuestas.

## 7. Notas de método (para repetir la medición en el cierre)

- Iframe de 375 px sobre la pestaña con sesión: se crea un `<iframe>` de 375 px de ancho dentro de la página tras el login (mismo origen, comparte la sesión de la pestaña).
- Estados forzados parchando `window.fetch` en la pestaña (la app usa `fetch`, no XHR) y navegando dentro de la SPA (`history.pushState` + `popstate`) para que el componente vuelva a pedir el dato.
- La app usa caché (SWR): al revisitar no se ve «cargando». El esqueleto se observa en carga fría o tras un fallo.
