# F12 — Pulido de UX del módulo de pagos (todos los roles)

> **Estado (2026-12-01)**: re-medición de cierre (brief 990) ✅ en local: 0 🔴 / 0 🟠, R1 no peor en ningún flujo. Falta `/verify-prod` de las fases desplegadas y `/end`. Ver `pulido-ux-pagos-hallazgos.md` §10.
> **Creado**: 2026-11-26 · **Scope**: solo FE (`educa-web`). Sin cambios de BE ni de contratos.
> **Origen**: pedido del usuario (2026-11-26) — «mejorar aún más la interfaz: al terminar todo el plan la UI debe parecer obvia, fácil, ordenado, limpio, simple, sencillo, eficiente para los distintos flujos para los que fue planeada».
> **Decisiones de F2 (2026-11-27)**: las 90 propuestas por página aprobadas (87 en fases; 3 salen como pedidos de BE) y 5 transversales aprobados; el orden de las fases F3…F15 aprobado (F5 propuesta al elegir T-05 opción B); ninguna mejora repite trabajo de P98/P110/P84. Ver «Decisiones de mejoras».
> **Decisiones del usuario (2026-11-26)**: (1) el cierre se mide con una **rúbrica por flujo**, no con opinión; (2) alcance = **todo el módulo de pagos, todos los roles con acceso, de Estudiante a Administrador**; (3) **independiente** de P98, P110 y P84 (solo se anotan solapes); (4) **solo FE**.

## Problema

El módulo de pagos creció por fases (P119, P123, P124) y cada una cerró con su propio criterio de «se entiende». El brief 962 ya pulió registrar pago, estado de cuenta y «sin dato» tras una revisión como usuario nuevo, pero fue un barrido puntual de tres pantallas. No hay una vara común que diga cuándo una pantalla del módulo está «obvia, simple y eficiente», ni una vista completa de todos los flujos juntos. Sin esa vara, «mejorar la UI» no tiene fin.

## Objetivo y cómo se mide

Al cerrar, cada flujo del módulo pasa la **rúbrica** de abajo, con evidencia reproducible, y la comparación contra la medición inicial (F1) demuestra la mejora. «Obvio, ordenado, limpio, simple y eficiente» se traduce a estos criterios:

| # | Criterio | Qué se comprueba | Cómo se observa |
|---|----------|------------------|-----------------|
| R1 | **Eficiencia** | Clics y pantallas hasta completar la tarea principal del flujo | Conteo en vivo, mismo recorrido antes y después |
| R2 | **Obviedad** | Un usuario que no conoce la pantalla identifica qué hacer sin leer ayuda: título claro, **una** acción primaria visible | Primer vistazo con un recorrido sin guía |
| R3 | **Estados completos** | Vacío, cargando, error y éxito existen y dicen qué hacer; el éxito ofrece el siguiente paso | Forzar cada estado en local |
| R4 | **Orden y limpieza** | Jerarquía visual, agrupación, densidad razonable, sin desplazamiento horizontal ni elementos que compitan | Revisión visual a escritorio y móvil |
| R5 | **Lenguaje** | Ningún término interno (códigos `INV-*`, nombres de campo, jerga técnica); mensajes en el vocabulario de quien usa la pantalla | Lectura de todos los textos del flujo |
| R6 | **Móvil** | Usable a 375 px; en el rol Estudiante es prioridad (entrarán desde el celular) | Iframe de 375 px tras login |
| R7 | **Accesibilidad básica** | Teclado, foco visible, contraste, etiquetas (según `reference/a11y.md`) | Recorrido con teclado + revisión |
| R8 | **Consistencia** | Mismos componentes, tokens y patrones del sistema de diseño en todo el módulo | Contra `reference/design-system.md` y `edu-ui` |

**Severidad de un hallazgo**: 🔴 Crítico (impide o confunde la tarea principal, o muestra algo incorrecto), 🟠 Alto (obliga a adivinar o a pasos de más), 🟡 Medio (fricción menor), ⚪ Bajo (estético).

**Criterio de cierre del plan**: 0 🔴 y 0 🟠 abiertos en los flujos del alcance, R1 sin empeorar en ningún flujo y mejorada en los que F2 marque como críticos, y los 🟡/⚪ restantes anotados con su razón.

## Alcance — flujos y roles

Lista **cerrada** como hipótesis de partida; F1 la confirma contra las pantallas reales y F2 la fija con el usuario.

| Rol con acceso | Cómo accede | Flujos |
|----------------|-------------|--------|
| **Estudiante** | Capability propia de «Mis pagos» (solo su cuenta, `INV-PG17`/`INV-PG18`) | E1 Consultar mi estado de cuenta (deuda, cuotas, pagos) |
| **Asistente Administrativo** | Capability de pagos asignada **por usuario** | Operación diaria: A1–A5 |
| **Director** | Capability de pagos **por rol** | Operación diaria A1–A5 y configuración C1–C3 |
| **Administrador** | Capability de pagos **por rol** | Operación diaria A1–A5 y configuración C1–C3 |

| Id | Flujo | Pantallas que intervienen (por nombre de uso) |
|----|-------|-----------------------------------------------|
| E1 | Consultar mi estado de cuenta | «Mis pagos» del estudiante |
| A1 | Registrar un pago (individual o de familia) y dejarlo respaldado | Registrar pago, reparto entre hermanos, constancia, voucher |
| A2 | Consultar el estado de cuenta de un alumno y corregir (anular) | Estado de cuenta, anulación, constancia y voucher por pago |
| A3 | Saber quién debe y cuánto se cobró | Panel de cobranza, quiénes deben, foto a una fecha |
| A4 | Ver los meses pagados por salón | Meses pagados (matriz, exportación a Excel) |
| A5 | Resolver lo que está en revisión | «Sin dato», consistencia |
| C1 | Configurar un año (parámetros, montos, cronograma) y generar cargos | Configurar año |
| C2 | Importar datos | Importación |
| C3 | Definir la oferta de matrícula | Oferta de matrícula |

Quedan **fuera de los roles**: Profesor y Apoderado no tienen acceso al módulo (no hay portal de apoderado, `INV-PG18`).

## Decisiones

| Decisión | Elección | Por qué |
|----------|----------|---------|
| Forma del plan | **Auditar → alinear con el usuario → ejecutar por flujo → re-medir** | Arreglar «lo que parece mal» sin medir deja el plan sin cierre y sin prueba de mejora |
| Orden de ejecución | **Por severidad del hallazgo**, no por pantalla ni por rol | El flujo con más 🔴 se arregla primero. Hipótesis a contrastar en F1: Estudiante (móvil, usuarios sin entrenamiento) y A1/A2 (uso diario) pesan más |
| Qué NO cambia | Lo que cada rol puede ver u operar. El pulido toca **cómo se ve y se recorre**, nunca las reglas de dinero ni la visibilidad por rol | Respeta `INV-PG17` («sin dato» se ve «En revisión», sin monto), `INV-PG18` e `INV-EX01` (cero diferencias con el estado de cuenta del colegio) |
| Entorno de las pruebas | Local contra BBDD de TEST (`UseTestEnv: true`); la URL pública de prod es solo lectura | Regla del proyecto (`browsing.md`); mutar en prod es inaceptable |
| Propuestas de mejora | **Por página, en un artifact, y nada entra sin aprobación del usuario** | El usuario decide qué cambia en su producto; el pulido es subjetivo hasta que él lo valida. Ver «Propuesta por página» |
| Si un hallazgo exige BE | Se **registra** como hallazgo de BE fuera del plan, con su evidencia; no se resuelve aquí | Decisión «solo FE»; si hiciera falta se abre brief aparte o P125 cross-repo |
| Relación con P98, P110, P84 | Independiente; F1 anota solapes y no duplica trabajo ya cerrado | Decisión del usuario (opción a) |
| Brief 962 | Su trabajo se audita como parte de F1, **no se asume correcto** | Está en `awaiting-prod/`; el plan parte del estado desplegado |

## Propuesta por página — aprobación del usuario (regla obligatoria)

Por **cada página** del alcance, quien ejecuta F1 debe **sugerir mejoras** y presentarlas en un **artifact** (una página publicada por pantalla, privada) antes de cambiar nada. Después **espera** a que el usuario apruebe cuáles entran.

Cada artifact contiene, por página:
- **Cómo está hoy**: captura o descripción del recorrido, con la medición base de R1 y los criterios R1-R8 que falla.
- **Mejoras propuestas**, cada una con: id estable (por ejemplo `A1-03`), el criterio que mejora, severidad, el cambio concreto y su efecto esperado (clics, texto, orden), y **una alternativa** con su costo cuando exista más de una forma razonable.
- **Cómo quedaría**: maqueta o descripción visual de la propuesta (escritorio y 375 px).
- **Una casilla de decisión por mejora**: aprobar, descartar o dejar para después. Solo las **aprobadas** pasan a F3…Fn.

Reglas:
- **Sin aprobación explícita no entra.** Ninguna mejora se implementa por estar en el artifact. La decisión del usuario se anota en el plan con fecha (aprobada, descartada o diferida, con su razón).
- Las propuestas **no pueden cambiar lo que un rol ve u opera** (ver «Qué NO cambia»); si una mejora lo rozara, se marca y se pide decisión aparte.
- Un artifact por página, no uno gigante: el usuario aprueba página a página y el trabajo aprobado puede arrancar sin esperar a las demás.
- Los artifacts son material de decisión, no documentación: la fuente de verdad de lo aprobado es este plan (tabla de decisiones), no la página publicada.

## Decisiones de mejoras

> **Fuente de verdad de lo aprobado** (F2, brief 976, 2026-11-27). Los artifacts son material de decisión, no documentación. Las 90 decisiones de las propuestas por página se recibieron durante F1 y están copiadas tal cual del documento de hallazgos (§8); las 5 de los transversales T-01…T-05 se tomaron en F2. **Toda mejora propuesta tiene decisión**: 92 aprobadas (87 en fases, 5 transversales), 3 aprobadas pero fuera del plan por exigir BE, 0 descartadas, 0 diferidas.

| Id | Página | Mejora | Decisión | Razón | Fecha | Fase |
|---|---|---|---|---|---|---|
| E1-P01 | E1 | Dar acceso a «Mis pagos» desde el inicio del Estudiante | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A); rozaba lo que un rol ve u opera y se decidió aparte. | 2026-11-26 | F10 |
| E1-P02 | E1 | Que el botón flotante no tape los importes al final de la página | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-26 | F10 |
| E1-P03 | E1 | Escribir con tilde los nombres de concepto | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-26 | F3 |
| E1-P04 | E1 | No mostrar «Comprobante» cuando no hay número | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-26 | F10 |
| E1-P05 | E1 | Estado vacío sin repetir el título de la página | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-26 | F10 |
| E1-P06 | E1 | Ordenar la jerarquía de cada pago registrado | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-26 | F10 |
| E1-P07 | E1 | Que el título de la página sea un encabezado principal (`h1`) | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-26 | F4 |
| E1-P08 | E1 | Enlace «Saltar al contenido» al inicio de la intranet | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-26 | F4 |
| A1-P01 | A1 | Mostrar lo que debe el alumno en cuanto se lo elige | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A); rozaba lo que un rol ve u opera y se decidió aparte. | 2026-11-26 | F6 |
| A1-P02 | A1 | Que «Registrar otro pago» no arrastre los datos del pago anterior | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A); rozaba lo que un rol ve u opera y se decidió aparte. | 2026-11-26 | F6 |
| A1-P03 | A1 | Una pantalla de éxito que diga qué se registró | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-26 | F6 |
| A1-P04 | A1 | Un solo formato para los importes | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-26 | F3 |
| A1-P05 | A1 | Explicar que los hermanos van marcados, o marcar solo al alumno | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A); rozaba lo que un rol ve u opera y se decidió aparte. | 2026-11-26 | F6 |
| A1-P06 | A1 | Comprobante: que «S/N» no se duplique al escribir | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-26 | F6 |
| A1-P07 | A1 | Formulario cómodo a 375 px: sin botón encima y con el error a la vista | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-26 | F6 |
| A1-P08 | A1 | Concepto con tilde también en el reparto: «Pensión» | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-26 | F3 |
| A1-P09 | A1 | Marcar los campos obligatorios para lectores de pantalla | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-26 | F6 |
| A1-P10 | A1 | No repetir el nombre del alumno cuando paga uno solo | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-26 | F6 |
| A1-P11 | A1 | Proponer el reparto solo, sin un clic obligatorio | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A); rozaba lo que un rol ve u opera y se decidió aparte. | 2026-11-26 | F6 |
| A2-P01 | A2 | Que el botón «Registrar un pago» no tape el nombre del alumno en el móvil | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F7 |
| A2-P02 | A2 | En el móvil, cada cargo y cada pago como tarjeta, con su acción a la vista | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F7 |
| A2-P03 | A2 | Cargos: lo vencido primero y los «Sin dato» recogidos en una sola fila | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A); rozaba lo que un rol ve u opera y se decidió aparte. | 2026-11-27 | F7 |
| A2-P04 | A2 | «Cobrar matrícula» solo cuando se puede cobrar | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A); rozaba lo que un rol ve u opera y se decidió aparte. | 2026-11-27 | F7 |
| A2-P05 | A2 | Alumno sin cargos: «Sin cargos», no «Al día», y una sola caja vacía | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F7 |
| A2-P06 | A2 | Error y carga que se anuncian y dicen de qué alumno hablan | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F7 |
| A2-P07 | A2 | Aplicar aquí las tildes y el formato de importe ya aprobados | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F3 |
| A2-P08 | A2 | Botones de las tablas con tamaño táctil en el móvil | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F7 |
| A2-P09 | A2 | El buscador conserva el nombre elegido y las fechas se leen igual | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F7 |
| A2-P10 | A2 | Diálogo «Registrar ajuste»: foco en el primer campo y campos con aire | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F7 |
| A3-P01 | A3 | Que la frase de las tarjetas se lea: contraste suficiente, también en la tarjeta seleccionada | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F4 |
| A3-P02 | A3 | En «¿Quiénes deben?», las acciones a la vista en escritorio | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F9 |
| A3-P03 | A3 | En el móvil, cada deudor como tarjeta con su deuda y sus acciones | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F9 |
| A3-P04 | A3 | «Cobrar matrícula» en la lista de deudores solo cuando se puede cobrar | ✅ Hecha en código (brief 994, 2026-12-01; falta desplegar BE-02) | Con lista vacía el botón se deshabilita y se explica al lado (elegido por el usuario). Aprobada, pero **sale del plan**: «Cobrar matrícula» en «¿Quiénes deben?» exige el estado de la matrícula por alumno; `/api/pagos/deben` no lo trae (`DeudorDto` sin ese campo) y pedirlo alumno por alumno dispararía el rate limit. Se registra como pedido de BE (BE-04). | 2026-11-27 | BE-04 → brief 996 |
| A3-P05 | A3 | En el móvil, llegar rápido a «¿Quiénes deben?» y no abrir con 1190 px de tarjetas | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A); rozaba lo que un rol ve u opera y se decidió aparte. | 2026-11-27 | F9 |
| A3-P06 | A3 | Tarjetas e indicadores repartidos sin huecos, y «Antigüedad de la deuda» sin cortes | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F9 |
| A3-P07 | A3 | Error que dice qué hacer, sin avisos duplicados, y totales que no engañan si la lista falla | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F9 |
| A3-P08 | A3 | Filtro sin resultados: «Quitar filtros» y sin exportar un Excel vacío | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F9 |
| A3-P09 | A3 | Detalle de cuotas: concepto con tilde una sola vez y «el saldo incluye el recargo» | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F9 |
| A3-P10 | A3 | «Al corte / A hoy» y «filas por página» que un lector de pantalla entienda | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F4 |
| A4-P01 | A4 | El total «Meses pagados» junto al nombre del alumno, no tras 10 columnas de cuotas | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F8 |
| A4-P02 | A4 | En el móvil, cada alumno como tarjeta con su total y solo las cuotas que importan | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F8 |
| A4-P03 | A4 | Desde la fila de un alumno, ir a su estado de cuenta y a «Registrar pago» | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A); rozaba lo que un rol ve u opera y se decidió aparte. | 2026-11-27 | F8 |
| A4-P04 | A4 | «Sin cargo» y «No aplica» discretos, para que lo que importa se vea | ✅ Aprobada (B) | Aprobada por el usuario sobre el artifact de la página (opción B, solo contraste). | 2026-11-27 | F4 |
| A4-P05 | A4 | Encabezado de meses y totales que no se pierden en salones grandes | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F8 |
| A4-P06 | A4 | Error que dice qué hacer y un solo aviso | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F8 |
| A4-P07 | A4 | Al recargar, decirlo: «Actualizando…» y sin mensajes viejos | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F8 |
| A4-P08 | A4 | Sin resultados: «Quitar búsqueda», sin leyenda de relleno y sin exportar un Excel vacío | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F8 |
| A4-P09 | A4 | Iconos de estado con contraste suficiente | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F4 |
| A4-P10 | A4 | Pie que se lea («0 de 5»), selector de salón agrupado y controles de 44 px en móvil | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F8 |
| A5a-P01 | A5a | En el móvil, cada alumno como tarjeta con sus cargos y su botón «Estado de cuenta» | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F11 |
| A5a-P02 | A5a | La acción principal, «Confirmar en bloque…», que se lea | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F4 |
| A5a-P03 | A5a | «Confirmar en bloque…» que parta del salón ya filtrado | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A); rozaba lo que un rol ve u opera y se decidió aparte. | 2026-11-27 | F11 |
| A5a-P04 | A5a | Textos secundarios con contraste suficiente | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F4 |
| A5a-P05 | A5a | Al recargar, decirlo: «Actualizando…», con la tabla y los totales sin engañar | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A); llegó sin decidir y se decidió después. | 2026-11-27 | F11 |
| A5a-P06 | A5a | Error que dice qué hacer, un solo aviso y totales que no engañan | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F11 |
| A5a-P07 | A5a | Sin resultados: «Quitar filtros» | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F11 |
| A5a-P08 | A5a | Conceptos con tilde: «Pensión», «Matrícula», «Inscripción» | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F3 |
| A5a-P09 | A5a | Detalle resumido por concepto, con el total base del alumno | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F11 |
| A5a-P10 | A5a | Paginador y selector con nombre, objetivos de 44 px, pie fijo en el diálogo y DNI en la fila | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). **Parte «DNI en la fila» → pedido de BE-05** (el DTO no trae DNI; F11 entrega el resto). | 2026-11-27 | F11 |
| A5b-P01 | A5b | En el móvil, cada alumno como tarjeta con su salón y su botón «Estado de cuenta» | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F12 |
| A5b-P02 | A5b | Textos secundarios con contraste suficiente | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F4 |
| A5b-P03 | A5b | Las dos listas con el estado marcado para lectores de pantalla y con su cantidad a la vista | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F12 |
| A5b-P04 | A5b | Al recargar, decirlo: «Actualizando…», sin filas ni totales que ya no corresponden | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F12 |
| A5b-P05 | A5b | Error que dice qué hacer y totales que no engañan | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F12 |
| A5b-P06 | A5b | Sin resultados: «Quitar filtros» | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F12 |
| A5b-P07 | A5b | Poder llevarse la lista, o al menos saber cuál es el paso siguiente | ✅ Hecha en código (brief 994, 2026-12-01; falta desplegar BE-02) | Con lista vacía el botón se deshabilita y se explica al lado (elegido por el usuario). Aprobada, pero **sale del plan**: «Descargar lista» de Consistencia: el usuario eligió pedir un endpoint de exportación al BE (una sola petición, como «Quiénes deben» y «Meses pagados»); la alternativa solo-front (3 páginas de 100) no se eligió. Se registra como pedido de BE (BE-02). | 2026-11-27 | BE-02 → brief 994 |
| A5b-P08 | A5b | Conceptos con tilde: «Matrícula» e «Inscripción» | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F3 |
| A5b-P09 | A5b | Paginador y selectores con nombre, objetivos de 44 px y la acción junto al alumno | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F12 |
| C1-P01 | C1 | Una barra fija con los cambios sin guardar: «Revisar cambios» y «Descartar» siempre a mano | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F14 |
| C1-P02 | C1 | Parámetros: decir por qué no se puede guardar y no corregir en silencio | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F14 |
| C1-P03 | C1 | Textos de ayuda, encabezados y el botón «Generar N cargos» con contraste suficiente | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F4 |
| C1-P04 | C1 | En la vista previa, explicar qué son los cargos que «nacen sin dato» | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F14 |
| C1-P05 | C1 | Cifras con el mismo formato: «S/ 320.00» en todas partes y «2,604» con separador de miles | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F3 |
| C1-P06 | C1 | Si falla la carga, un solo «Volver a cargar todo» y el paso 4 sigue bloqueado | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F14 |
| C1-P07 | C1 | Selector de fecha con nombre y objetivos táctiles de 44 px | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F4 |
| C2-P01 | C2 | En el móvil, cada fila del archivo como tarjeta con su estado, su detalle y sus acciones | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F13 |
| C2-P02 | C2 | Error de la vista previa: qué hacer y un botón «Reintentar» | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F13 |
| C2-P03 | C2 | Mostrar el archivo elegido, no «Ningún archivo seleccionado» | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F13 |
| C2-P04 | C2 | Filas sin resolver que no tienen a quién elegir: decirlo, poder deshacer y explicar el «0» | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F13 |
| C2-P05 | C2 | Textos secundarios y botones pequeños con contraste suficiente | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F4 |
| C2-P06 | C2 | Paginador y selector de año con nombre, y objetivos de 44 px | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F13 |
| C2-P07 | C2 | Conceptos con tilde: «Matrícula» y «Pensión» | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F3 |
| C3-P01 | C3 | En el móvil, «Generar» siempre a la vista y casilla de 44 px | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F15 |
| C3-P02 | C3 | Error de la vista previa: qué hacer y un botón «Reintentar» | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F15 |
| C3-P03 | C3 | Después de generar, omitir o cerrar: decir qué sigue y llevar ahí | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F15 |
| C3-P04 | C3 | Ver cuánto se va a cobrar antes de generar | ✅ Hecha en código (brief 995, 2026-12-01; falta desplegar BE-03) | Importe base en la fila de cada concepto que «se crea», sin total y sin importe en lo que «ya existe» (elegido por el usuario). El importe lo calcula el servidor (BE-03). | 2026-11-27 | BE-03 → brief 995 |
| C3-P05 | C3 | No perder el foco al aparecer la oferta y dejar el buscador limpio | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F15 |
| C3-P06 | C3 | Usuarios: secciones distinguibles y avisar de que asignar salón abre la oferta | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F15 |
| C3-P07 | C3 | Mensajes y textos de apoyo con contraste suficiente | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F4 |
| C3-P08 | C3 | Jerarquía y textos: el resumen no pesa más que el título, «Cerrar» cuando no hay nada que crear, mismo nombre en las dos puertas | ✅ Aprobada (A) | Aprobada por el usuario sobre el artifact de la página (opción A). | 2026-11-27 | F15 |
| T-01 | Transversal | Mensaje global de error con tildes («aplicación», «página») | ✅ Aprobada | Decidida en F2 sobre la propuesta de F2; afecta a toda la intranet. | 2026-11-27 | F4 |
| T-02 | Transversal | Migas de pan y botón «Menú» con objetivo táctil de 44 px en el móvil | ✅ Aprobada | Decidida en F2; afecta a toda la intranet. | 2026-11-27 | F4 |
| T-03 | Transversal | Anillo de foco visible en el botón del avatar | ✅ Aprobada | Decidida en F2; afecta a toda la intranet. | 2026-11-27 | F4 |
| T-04 | Transversal | Migas de pan con el nombre real de la pestaña (Meses pagados, Consistencia, Configurar año, Importar) | ✅ Aprobada | Decidida en F2; solo cambia el texto de la miga, sin tocar el menú ni qué ve cada rol. | 2026-11-27 | F5 |
| T-05 | Transversal | Las 8 pestañas de pagos no caben: reagrupar en dos grupos «Operación» y «Configuración» | ✅ Aprobada (B) | Decidida en F2: eligió la opción B (dos grupos) en lugar de desplazar a la pestaña activa; exige fase propia y re-medir R1. | 2026-11-27 | F5 |

### Pedidos de BE (fuera del plan, regla de parada)

Aprobadas por el usuario pero que **no entran a ninguna fase** porque exigen backend o un contrato. Se registran aparte y el plan sigue sin ellas:

| Pedido | Mejora | Qué necesita el BE | Estado |
|---|---|---|---|
| BE-02 | A5b-P07 «Descargar lista» de Consistencia | Un endpoint de exportación a Excel con el filtro actual (como `deben/excel` y `meses-pagados/excel`). El usuario eligió esta vía (2026-11-27). | Entregado en código: brief 991 cerrado, commit `05ae6ff3` en `main` de `Educa.API`, **sin pushear ni desplegar** al 2026-12-01 · FE: brief 994 hecho en código y verificado en local; no publicar antes que el BE |
| BE-03 | C3-P04 ver cuánto se va a cobrar antes de generar | Importe y vencimiento por concepto en la vista previa por alumno. El usuario eligió esta vía (2026-11-27). | Entregado en código: brief 992 cerrado, commit `7f17187c` en `main` de `Educa.API`, **sin pushear ni desplegar** al 2026-11-27 · FE: brief 995 hecho en código (2026-12-01), verificado en local contra BBDD de TEST; desplegar el BE antes que el FE |
| BE-04 | A3-P04 «Cobrar matrícula» solo cuando se puede cobrar, en «¿Quiénes deben?» | El estado de la matrícula de cada alumno en la lista de deudores. | Entregado en código: brief 993 cerrado, commit `702d61cf` en `main` de `Educa.API`, **sin pushear ni desplegar** al 2026-11-27 · FE: ✅ entregado en brief 996 (2026-11-30, `chat/996-cobrar-matricula-deudores`, pendiente `/wt-merge`): «Cobrar matrícula» se oculta en tabla y tarjeta móvil solo si `estadoMatricula` llega y no es `Cobrable`; con el campo ausente se ve como antes (el FE puede publicarse antes que el BE) |
| BE-05 | A5a-P10 (parte «DNI en la fila» de «Sin dato») | El DNI de cada alumno en la fila de `GET /api/pagos/sin-dato` (`AlumnoSinDatoDto` hoy trae `EstudianteId, Estudiante, SalonId, Salon, Cargos, Detalle`, sin DNI). Hallado en F11 (brief 985, 2026-11-30): sin ese campo el FE no puede distinguir homónimos. El resto de A5a-P10 (selector «Salón» con nombre, objetivos de 44 px, pie fijo del diálogo) sí se entregó en F11. | Entregado en código: brief 997 cerrado, commit `57774e4c` en `main` de `Educa.API`, **sin pushear ni desplegar** al 2026-11-30 (`dni` de 8 dígitos o `null` en cada fila; además la búsqueda «Nombre o DNI» ahora busca de verdad por DNI, en «Sin dato» y en «¿Quiénes deben?») · FE: brief 998 (`open/`): mostrar el DNI bajo el nombre; el FE ya quedó preparado en F11 |

El BE entregó los tres pedidos en código el 2026-11-27 (briefs 991-993 cerrados en `educa-coord`). Su parte FE vuelve como briefs propios, fuera de las fases F3…F15: 996 (A3-P04, tras F9), 994 (A5b-P07, tras F12) y 995 (C3-P04, tras F15). Fcierre espera a que cierren y re-mide sus pantallas (aceptado por el usuario el 2026-11-27).

### Transversales y solapes

- **T-01…T-05** estaban anotados sin propuesta; se decidieron en F2 (2026-11-27): T-01, T-02 y T-03 entran a F4; T-04 y T-05 a F5.
- **P98, P110 y P84**: F1 no pudo contrastar su alcance porque sus planes ya no están en `plan/` ni en el archivo. El usuario confirmó el 2026-11-27 que **ninguna mejora repite trabajo cerrado por ellos**.

## Fases funcionales

### F1 — Auditoría con rúbrica (investigación, sin cambios de código)
`depends_on: []` · brief 975 · modo `/investigate`

Recorrer cada flujo del alcance en local con BBDD de TEST, con un recorrido de usuario nuevo, aplicando R1-R8. Para cada flujo: medición **base** de clics (R1), estados forzados (R3), revisión en móvil (R6) y con teclado (R7). Resultado: un documento de hallazgos con severidad, evidencia (captura o paso reproducible) y la **medición inicial** que F-cierre usará de comparación; los solapes con P98/P110/P84 anotados; la confirmación o corrección de la lista de flujos; y, **por cada página, un artifact de propuesta de mejoras** (ver «Propuesta por página»). Verificar primero qué quedó del brief 962 y que 971 esté desplegado, para auditar lo que ve hoy el usuario.
Cierre: toda pantalla del alcance tiene su fila en la tabla de hallazgos (aunque sea «sin hallazgos»), cada flujo tiene su medición base de R1 y cada página tiene su artifact de propuesta publicado. **F1 no implementa nada**; las propuestas esperan a F2.

### F2 — Alineación y priorización (conversación con el usuario, sin código) · ✅ definidas las fases el 2026-11-27
`depends_on: [F1]` · brief 976 · modo `/design`

Contrastar la lectura de F1 con la visión del usuario y de las personas que operan el módulo (qué molesta de verdad, qué hacen a diario). Revisar con el usuario los artifacts de propuesta, página por página, y registrar su decisión sobre cada mejora (aprobada, descartada o diferida, con razón y fecha). Solo las **aprobadas** entran. Resultado: la lista definitiva de fases de ejecución F3…Fn en este archivo, construida únicamente con lo aprobado, y un brief por fase.
Cierre: toda mejora propuesta tiene decisión del usuario registrada, y la lista de fases de ejecución está fijada, con su orden, aprobada por él.

### Fases de ejecución F3…F15 (definidas en F2, 2026-11-27)

Construidas **solo con lo aprobado**, ordenadas por severidad y por dependencias, y con el orden **aprobado por el usuario el 2026-11-27** (la posición de F5, navegación en dos grupos, la propuso quien ejecutó F2 al elegir el usuario la opción B de T-05: va tras los componentes compartidos y antes de las pantallas). Una fase = un brief = un chat. Cada una se verifica en vivo en local contra TEST, a escritorio y a 375 px, repitiendo la parte de la rúbrica que corrige. Los componentes compartidos se corrigen **una vez** en el sistema de diseño (fuente única en `educa-web`, no en `educa-libs`).

**Por qué este orden**: primero lo que todas las pantallas comparten (F3 lenguaje y formato, F4 componentes y contraste, F5 navegación), para que las pantallas no repitan correcciones ni se verifiquen con una navegación que va a cambiar; después las pantallas por severidad y por dependencias. El patrón de tarjeta móvil lo crea F7 (Estado de cuenta) y lo reutilizan F8, F9, F11, F12 y F13. Los 14 hallazgos 🟠 quedan repartidos: F4 (2), F6 (2), F7 (2), F8 (3), F9 (1), F10 (1), F11 (1), F12 (1), F13 (1).

| Fase | Contenido | Mejoras | 🟠 | depends_on | Brief |
|---|---|---:|---:|---|---|
| F3 | Lenguaje y formato comunes del módulo | 8 | 0 | F2 | 977 ✅ 2026-11-27 |
| F4 | Componentes, contraste y accesibilidad compartidos | 16 | 2 | F2 | 978 |
| F5 | Navegación del módulo en dos grupos | 2 | 0 | F4 | 979 |
| F6 | A1 · Registrar pago | 9 | 2 | F3, F4, F5 | 980 |
| F7 | A2 · Estado de cuenta (crea el patrón de tarjeta móvil) | 9 | 2 | F3, F4, F5, F6 | 981 |
| F8 | A4 · Meses pagados | 8 | 3 | F3, F4, F5, F7 | 982 |
| F9 | A3 · Panel de cobranza | 7 | 1 | F3, F4, F5, F7 | 983 |
| F10 | E1 · Mis pagos (Estudiante) | 5 | 1 | F3, F4, F5 | 984 ✅ 2026-11-30 |
| F11 | A5a · Sin dato | 7 | 1 | F3, F4, F5, F7 | 985 ✅ 2026-11-30 |
| F12 | A5b · Consistencia | 6 | 1 | F3, F4, F5, F7 | 986 ✅ 2026-11-30 |
| F13 | C2 · Importar | 5 | 1 | F3, F4, F5, F7 | 987 |
| F14 | C1 · Configurar año | 4 | 0 | F3, F4, F5 | 988 |
| F15 | C3 · Oferta de matrícula | 6 | 0 | F3, F4, F5 | 989 ✅ 2026-12-01 |
| Fcierre | Re-medición y cierre del plan | — | — | F3…F15 | 990 |

### F3 — Lenguaje y formato comunes del módulo
`depends_on: [F2]` · brief 977 · modo `/design → /execute → /validate`

Una sola utilidad para escribir los conceptos con tilde (Matrícula, Inscripción, Pensión, Útiles) y una sola para dar formato a importes y cantidades («S/ 320.00», «2,604»), aplicadas en las 10 pantallas del módulo. La etiqueta del concepto se resuelve en el front (el origen en BE, BE-01, no se eligió). Es la base de las demás fases: ninguna pantalla debe volver a inventar su propio formato.
Mejoras (8): E1-P03, A1-P04, A1-P08, A2-P07, A5a-P08, A5b-P08, C2-P07, C1-P05. Sin hallazgos 🟠 propios (resuelve 🟡/⚪). 
Cierre: Ninguna pantalla del módulo muestra un concepto sin tilde ni un importe con otro formato; las dos utilidades tienen tests; verificado en vivo, a escritorio y a 375 px, en las pantallas donde cambia el texto.

### F4 — Componentes, contraste y accesibilidad compartidos
`depends_on: [F2]` · brief 978 · modo `/design → /execute → /validate` · ✅ cerrado 2026-11-27 (commit `9f126ef8` en `chat/978-…`, pendiente `/wt-merge`; en `awaiting-prod/`)

Corregir una sola vez, en el sistema de diseño de `educa-web` (no en `educa-libs`), lo que las pantallas comparten: el título de página como encabezado principal, el enlace «Saltar al contenido», los selectores y el paginador con nombre accesible y objetivos de 44 px, el selector de fecha, los tokens de contraste de textos secundarios, iconos y botones, y los transversales del shell (mensaje de error con tildes, migas y «Menú» táctiles, foco del avatar). Las fases de pantalla se apoyan en esto y no repiten nada de lo anterior.
Mejoras (16): E1-P07, E1-P08, A3-P10, C1-P07, A3-P01, A5a-P04, A5b-P02, C1-P03, C2-P05, C3-P07, A4-P09, A4-P04, A5a-P02, T-01, T-02, T-03. Hallazgos 🟠 que cierra: A3-01, A5a-02. 
Cierre: Los 🟠 A3-01 y A5a-02 resueltos con la misma medición que los detectó (contraste calculado); los componentes compartidos verificados dentro y fuera de pagos; ninguna regresión visible en otros módulos.

### F5 — Navegación del módulo en dos grupos
`depends_on: [F4]` · brief 979 · modo `/design → /execute → /validate` · ✅ cerrado 2026-11-27 (commit en `chat/979-…`, pendiente `/wt-merge`; en `awaiting-prod/`). Reparto elegido: Operación = Panel, Registrar pago, Meses pagados, Estado de cuenta, Sin dato; Configuración = Consistencia, Configurar año, Importar. Tira única en dos líneas con rótulo, migas por `data.breadcrumbLabel`.

Que las 8 pestañas de pagos dejen de desbordar reagrupándolas en dos grupos, «Operación» (la gestión diaria) y «Configuración» (año, importación y similares), y que las migas de pan muestren el nombre real de cada pantalla. **Qué pestaña va en cada grupo y cómo se nombran lo decide el usuario en la fase `/design`; no se asume.** Cambia cómo se llega a cada pantalla, no qué ve ni qué opera cada rol: los permisos por pestaña no se tocan.
Mejoras (2): T-04, T-05. Sin hallazgos 🟠 propios (resuelve 🟡/⚪). 
Cierre: Ninguna pestaña queda cortada u oculta a 1179 px ni a 375 px; la pestaña activa siempre a la vista; las migas dicen el nombre real en las 8 pantallas; R1 de acceso no empeora en ninguna pantalla; cada rol sigue viendo exactamente lo mismo que antes.

### F6 — A1 · Registrar pago
`depends_on: [F3, F4, F5]` · brief 980 · modo `/design → /execute → /validate` · ✅ cerrado 2026-11-28 (commit en `chat/980-…`, pendiente `/wt-merge`; en `awaiting-prod/`). Las 9 mejoras implementadas; A1-01 y A1-02 verificados en vivo; 1 POST de reparto por pago. Desvíos de copy: «Deuda vencida de X» en vez de «Saldo», «sin dato» en vez de «En revisión»; «Volver a proponer» junto a la tabla y pie fijo con motivo + «Registrar pago». Pendiente post-deploy: FAB vs pie a 375 px real, selección de «S/N» con ratón/táctil, frase P05 con familia real.

Que registrar un pago sea obvio y seguro para el cajero: ver lo que debe el alumno en cuanto se lo elige, que «Registrar otro pago» no arrastre los datos del anterior, una pantalla de éxito que diga qué se registró, el reparto entre hermanos explicado o propuesto solo, y el formulario cómodo a 375 px.
Mejoras (9): A1-P01, A1-P02, A1-P03, A1-P05, A1-P06, A1-P07, A1-P09, A1-P10, A1-P11. Hallazgos 🟠 que cierra: A1-01, A1-02. 
Cierre: Los 🟠 A1-01 y A1-02 resueltos y verificados con el mismo recorrido de F1; R1 de «registrar un pago» no empeora; estados forzados (vacío, cargando, error, éxito) revisados a escritorio y a 375 px.

### F7 — A2 · Estado de cuenta (crea el patrón de tarjeta móvil)
`depends_on: [F3, F4, F5, F6]` · brief 981 · modo `/design → /execute → /validate` · ✅ cerrado 2026-11-28 (commit en `chat/981-…`, pendiente `/wt-merge`; en `awaiting-prod/`). Las 9 mejoras implementadas; A2-01 y A2-02 verificados en vivo a 375 px (sin tablas ni scroll horizontal, acciones de 46 px). Patrón de tarjeta móvil creado: `@shared/components/record-card` (documentado en `reference/design-system.md` B16) para F8-F13. Desvíos: corte móvil 640 px (no 600); el error nombra al alumno solo si se llegó por el buscador («de este alumno» si se llegó por URL). Pendiente post-deploy: foco inicial del diálogo en táctil real y `:has()` en Safari <15.4.

Que el estado de cuenta se lea y se opere desde el móvil: el botón «Registrar un pago» sin tapar el nombre, cada cargo y cada pago como tarjeta con su acción a la vista, lo vencido primero y los «Sin dato» en una sola fila, «Cobrar matrícula» solo cuando se puede cobrar, y estados de error y carga que se anuncian. **Esta fase crea el patrón de tarjeta móvil compartido** que reutilizan Meses pagados, Panel, Sin dato, Consistencia e Importar.
Mejoras (9): A2-P01, A2-P02, A2-P03, A2-P04, A2-P05, A2-P06, A2-P08, A2-P09, A2-P10. Hallazgos 🟠 que cierra: A2-01, A2-02. 
Cierre: Los 🟠 A2-01 y A2-02 resueltos y verificados a 375 px; el patrón de tarjeta existe como componente reutilizable y documentado para las fases siguientes; R1 de «consultar y corregir un alumno» no empeora.

### F8 — A4 · Meses pagados
`depends_on: [F3, F4, F5, F7]` · brief 982 · modo `/design → /execute → /validate` · ✅ implementado y validado 2026-11-30 (commit en `chat/982-…`, pendiente `/wt-merge`; en `awaiting-prod/`). Las 8 mejoras (P01, P02, P03, P05, P06, P07, P08, P10) con la opción A. Verificado en vivo (local, BBDD de TEST) con la misma observación de F1: «Meses pagados» pasa de x=1324 a x=241 a 1178 px (A4-01); a 375 px cada alumno es una tarjeta con su total y solo las cuotas con cargo, filtros plegados en una línea (A4-02); desde la fila, el nombre lleva al estado de cuenta y «Registrar pago» abre el formulario con el alumno elegido: de ≥4 acciones a 1 (A4-03, R1). Encabezado, columnas «Alumno» y «Meses pagados» y pie fijos al desplazar; error con el salón y el foco en «Reintentar» sin toast duplicado; «Actualizando…» anunciado; vacío con «Quitar búsqueda», leyenda plegada y exportar apagado; selector agrupado por sede; controles de 44 px a 375 px. Desvíos: «Registrar pago» va dentro de la celda fija del alumno (una columna aparte quedaba fuera de pantalla otra vez) y se ofrece con celdas `Vencida` o `Pendiente` (no `EnPlazo` ni `SinDato`); se oscureció el color de los enlaces nuevos porque `--primary-color` (cian claro) no llega a 4,5:1 como texto; `SIN_TOAST` en `mesesPagados()` silencia también el toast de 429/503 de esa petición (el error propio de la pantalla es el único aviso); se tocó `foto-fecha-selector.component.scss` (compartido con el panel, solo bajo 640 px) para los 44 px de «Al corte / A hoy». No verificado en vivo: rol Asistente Administrativo (la autorización es la misma `PAGOS_API_MANAGE` heredada por todas las pestañas) ni un salón de 30+ alumnos (la matriz de prueba tiene 5, con desplazamiento vertical propio comprobado).

Que la matriz responda su pregunta al primer vistazo: el total «Meses pagados» junto al nombre del alumno, en el móvil cada alumno como tarjeta con su total, encabezados que no se pierden en salones grandes, y poder ir desde la fila de un alumno a su estado de cuenta y a «Registrar pago».
Mejoras (8): A4-P01, A4-P02, A4-P03, A4-P05, A4-P06, A4-P07, A4-P08, A4-P10. Hallazgos 🟠 que cierra: A4-01, A4-02, A4-03. 
Cierre: Los 🟠 A4-01, A4-02 y A4-03 resueltos con la misma observación de F1; R1 de «ver un salón y cobrar a quien está vencido» baja respecto de la medición base.

### F9 — A3 · Panel de cobranza
`depends_on: [F3, F4, F5, F7]` · brief 983 · modo `/design → /execute → /validate` · ✅ implementado y validado 2026-11-30 (commit en `chat/983-…`, pendiente `/wt-merge`; en `awaiting-prod/`). Las 7 mejoras (P02, P03, P05, P06, P07, P08, P09) con la opción A. Verificado en vivo (local, BBDD de TEST) con la misma observación de F1: la tabla «¿Quiénes deben?» pasa de 1103/1365 a 1103/1103 a 1178 px y sus tres acciones de x=1259 a x≈1012–1128 (A3-02); a 375 px cada deudor es una tarjeta con las tres acciones de 44 px y el detalle de cuotas dentro; el bloque de conteos baja de ~1190 a 303 px, «Cómo se calcula» de ~370 a 69 px y «Ir a ¿Quiénes deben?» lleva el foco al encabezado de la lista en un toque. Errores con fecha y foco en «Reintentar» sin aviso emergente, totales ocultos si la lista falla, «Quitar filtros» y «Exportar» apagado sin filas. Decisiones: «Cobrar matrícula» se mantiene (quitarla es la opción B de A3-P04, BE-04/brief 996); sin control de orden en las tarjetas móviles; `panel()` y `deben()` pierden el aviso global de 429/503 (como F8). No verificado en vivo: rol Asistente Administrativo ni tema claro.

Que el panel deje de obligar a desplazarse de lado: en «¿Quiénes deben?» las acciones a la vista en escritorio, en el móvil cada deudor como tarjeta con su deuda y sus acciones, llegar rápido a la lista sin abrir con 1190 px de tarjetas, indicadores sin huecos y errores y filtros vacíos que dicen qué hacer.
Mejoras (7): A3-P02, A3-P03, A3-P05, A3-P06, A3-P07, A3-P08, A3-P09. Hallazgos 🟠 que cierra: A3-02. 
Cierre: El 🟠 A3-02 resuelto con la misma medición; ninguna acción de «¿Quiénes deben?» queda fuera de pantalla a 1179 px; verificado a 375 px.

### F10 — E1 · Mis pagos (Estudiante)
`depends_on: [F3, F4, F5]` · brief 984 · modo `/design → /execute → /validate` · ✅ implementado y validado 2026-11-30 (commit en `chat/984-…`, pendiente `/wt-merge`; en `awaiting-prod/`). Las 5 mejoras (P01, P02, P04, P05, P06) con la opción A, sin poder abrir el artifact de la página (el documento de hallazgos manda). Verificado en vivo con el estudiante del brief 970 (local, BBDD de TEST; 375 px y escritorio, `fetch` parchado para los estados): E1-01 de 3 clics + scroll a **1 clic**; el botón flotante ya no tapa importes; sin «Comprobante» vacío; vacío con un solo «Mis pagos»; cifras del inicio = cifras de la pantalla. Sin verificar en vivo: alumno con hermano y pago de familia (`INV-PG18`). El widget toca `home-component` (fuera de los `touches` del brief).

Que el estudiante, desde el celular, llegue a «Mis pagos» sin abrir el cajón de menú, lea sus importes sin que el botón flotante los tape, y vea cada pago con jerarquía clara y sin «Comprobante» vacío.
Mejoras (5): E1-P01, E1-P02, E1-P04, E1-P05, E1-P06. Hallazgos 🟠 que cierra: E1-01. 
Cierre: El 🟠 E1-01 resuelto: el acceso desde el inicio medido en clics y comparado con la base de F1; ningún importe tapado a 375 px; la cuenta de un estudiante nunca muestra datos de otro.

### F11 — A5a · Sin dato
`depends_on: [F3, F4, F5, F7]` · brief 985 · modo `/design → /execute → /validate` · ✅ implementado y validado 2026-11-30 (verificado en vivo a 1179 y 375 px; commit y `awaiting-prod/` al cerrar con `/end`). Seis de las 7 mejoras completas (P01, P03, P05, P06, P07, P09); **P10 parcial**: la parte «DNI en la fila» pasa al pedido de BE-05 (entregado en el BE, `57774e4c`; el FE lo muestra el brief 998). 🟠 A5a-01 cerrado (tabla de 936 px → una tarjeta por alumno, sin scroll horizontal); «Confirmar en bloque…» de 7 a 5 clics. Corrección colateral: «Reintentar» de `app-error-state` no hacía nada en ninguna pantalla (`(onClick)` en un `edu-button` sin esa salida) y ahora sí.

Que resolver lo «sin dato» sea rápido: en el móvil cada alumno como tarjeta con sus cargos y su botón «Estado de cuenta», «Confirmar en bloque…» que arranque en el salón ya filtrado, detalle resumido por concepto y estados de recarga y error que no engañan.
Mejoras (7): A5a-P01, A5a-P03, A5a-P05, A5a-P06, A5a-P07, A5a-P09, A5a-P10. Hallazgos 🟠 que cierra: A5a-01. 
Cierre: El 🟠 A5a-01 resuelto a 375 px; R1 de «confirmar en bloque» baja de 7 a 5 clics; ningún cargo «sin dato» muestra monto al rol que no debe verlo.

### F12 — A5b · Consistencia
`depends_on: [F3, F4, F5, F7]` · brief 986 · modo `/design → /execute → /validate` · ✅ implementado y validado 2026-11-30 (verificado en vivo a 1179 y 375 px; commit y `awaiting-prod/` al cerrar con `/end`). Las 6 mejoras completas (P01, P03, P04, P05, P06, P09); 🟠 A5b-01 cerrado. Observaciones para Fcierre: botones de las listas (41 px) y del paginador (32 px) son de `edu-ui` compartido y no se tocaron; el servicio de consistencia sigue sin `X-Skip-Error-Toast` (no se observó duplicado, por confirmar).

Que las dos listas de consistencia se lean y se resuelvan desde el móvil: cada alumno como tarjeta con su salón y su botón «Estado de cuenta», estado accesible en las dos listas, recarga que lo dice y totales que no engañan.
Mejoras (6): A5b-P01, A5b-P03, A5b-P04, A5b-P05, A5b-P06, A5b-P09. Hallazgos 🟠 que cierra: A5b-01. 
Cierre: El 🟠 A5b-01 resuelto a 375 px, sin desplazamiento lateral de la página.

### F13 — C2 · Importar
`depends_on: [F3, F4, F5, F7]` · brief 987 · modo `/design → /execute → /validate` · ✅ implementado y validado 2026-12-01 (verificado en vivo a 1179 y 375 px; `awaiting-prod/`, pendiente `/wt-merge`). Las 5 mejoras (C2-P01, P02, P03, P04, P06); 🟠 C2-01 cerrado. Observaciones para Fcierre: el error forzado de la vista previa muestra además el aviso global (la petición no lleva `X-Skip-Error-Toast`); en modo oscuro hay texto en negro heredado en la tabla y los campos de esta pantalla; el botón flotante tapa parte de «Confirmar» a 375 px; los 44 px del paginador se aplicaron solo aquí.

Que importar un archivo sea claro: en el móvil cada fila como tarjeta con su estado y sus acciones, un error de vista previa con «Reintentar», el archivo elegido a la vista, y las filas sin resolver explicadas con la posibilidad de deshacer.
Mejoras (5): C2-P01, C2-P02, C2-P03, C2-P04, C2-P06. Hallazgos 🟠 que cierra: C2-01. 
Cierre: El 🟠 C2-01 resuelto a 375 px: estado, detalle y acciones de cada fila a la vista.

### F14 — C1 · Configurar año
`depends_on: [F3, F4, F5]` · brief 988 · modo `/design → /execute → /validate` · ✅ implementado y validado 2026-12-01 (verificado en vivo a 1179 y 375 px; en `awaiting-prod/`, pendiente `/wt-merge`). Las 4 mejoras (P01, P02, P04, P06). Decisión del usuario: en la barra, Parámetros ofrece «Ir a guardar» y «Descartar» (descarte nuevo, con confirmación). Desvíos: los dos montos de Parámetros pasan a campo de texto («5,5» se leía como 55 y «-3» se cambiaba a 0); «Volver a cargar todo» relee solo lo que falló; el paso 4 se bloquea también si fallan montos o cronograma; a 375 px la barra omite el motivo (lo muestra la sección). Sin abrir el artifact de la página (404).

Que configurar un año no deje cambios a la deriva: una barra fija con los cambios sin guardar («Revisar cambios» y «Descartar» siempre a mano), mensajes que dicen por qué no se puede guardar, una explicación de los cargos que «nacen sin dato» y un solo «Volver a cargar todo» si falla la carga.
Mejoras (4): C1-P01, C1-P02, C1-P04, C1-P06. Sin hallazgos 🟠 propios (resuelve 🟡/⚪). 
Cierre: Ningún cambio sin guardar queda fuera de la vista; cada bloqueo de guardado explica su causa; verificado a escritorio y a 375 px con estados forzados.

### F15 — C3 · Oferta de matrícula
`depends_on: [F3, F4, F5]` · brief 989 · modo `/design → /execute → /validate` · ✅ implementado y validado 2026-12-01 (en `awaiting-prod/`, pendiente `/wt-merge`). Las 6 mejoras. Desvíos: «Sección» en Usuarios pasa a identificar el salón (elegir la segunda «A» seleccionaba la primera); el aviso emergente compartido sube al top layer (quedaba detrás de los diálogos). Sin medir en vivo: paso 2 de Usuarios a 375 px y el rol sin permiso de pagos. Sin abrir el artifact de la página (no encontrado).

Que la oferta de matrícula se entienda desde sus dos puertas (Usuarios y Salones): «Generar» siempre a la vista en el móvil, error con «Reintentar», después de generar decir qué sigue y llevar ahí, foco que no se pierde y jerarquía y textos coherentes.
Mejoras (6): C3-P01, C3-P02, C3-P03, C3-P05, C3-P06, C3-P08. Sin hallazgos 🟠 propios (resuelve 🟡/⚪). 
Cierre: Las dos puertas muestran el mismo flujo y los mismos textos; ningún usuario sin permiso de pagos ve los enlaces nuevos; verificado a 375 px.

### Fcierre — Re-medición y cierre del plan
`depends_on: [F3, F4, F5, F6, F7, F8, F9, F10, F11, F12, F13, F14, F15]` y los briefs 994, 995 y 996 · brief 990 · modo `/validate`

Repetir la rúbrica completa sobre todos los flujos con el mismo recorrido de F1. Resultado: tabla antes/después por flujo y por criterio, hallazgos 🟡/⚪ restantes con su razón, A5b-P07, C3-P04 y A3-P04 (briefs 994-996) re-medidos, con el estado de despliegue de BE-02, BE-03 y BE-04, guía de usuario del módulo actualizada si cambió algún recorrido, y verificación contra producción (`/verify-prod`) de las fases ya desplegadas.
Cierre: se cumple el criterio de cierre del plan, con la evidencia anexa.

## Fuera de alcance

- **Código de BE, contratos y reglas de dinero** (recargo, mínimo, reparto, anulación, corte): no se tocan.
- **Funcionalidad nueva** (portal de apoderados, pago en línea, correos de cobranza, notificaciones): no es pulido.
- **Otros módulos** de la intranet (asistencia, calificaciones, horarios): este plan es solo pagos. Si la rúbrica resulta útil, replicarla es un plan aparte.
- **Motion**: ya cubierto por F10 y F11.
- **Operativa de puesta en marcha de «Mis pagos»** (contraste con el colegio, consulta al contador, apertura): es el brief 972 de P124. Si 972 destapa un defecto de pantalla, entra a F1 como hallazgo o como brief aparte, no se corrige en 972.

## Riesgos

| Riesgo | Mitigación |
|--------|------------|
| «Pulido» sin fin | El cierre es un criterio medible (0 🔴/🟠, R1 no empeora), no «se ve mejor» |
| Cambiar lo que un rol ve al reordenar la pantalla | Regla de «qué NO cambia»; cada fase verifica con el rol afectado, y Estudiante con dos hermanos con pago de familia |
| Auditar un estado viejo (962 y 971 aún sin verificar en prod) | F1 empieza confirmando lo desplegado |
| Mutar datos reales al probar | Solo local + TEST; confirmar `UseTestEnv: true` antes de cada paso |
| Conflicto con trabajo en curso sobre las mismas pantallas (P124 F9, P123) | `touches[]` por brief y un archivo, un agente; coordinar por brief |

## Referencias

- `reference/design-system.md`, `reference/a11y.md`, `reference/eduui.md`, `reference/skeletons.md`, `reference/templates.md`.
- Invariantes de pagos: `educa-coord/invariants/pagos.md` (`INV-PG17`, `INV-PG18`, `INV-PG19`, `INV-EX01`).
- Antecedentes: brief 962 (pulido de usabilidad de pagos), brief 971 (Mis pagos), P98, P110, P84.
