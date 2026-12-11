# F12-bis — Densidad y legibilidad del módulo de pagos (administrador)

> **Estado (2026-12-11)**: F1-F5 hechas; sin verificar en producción. Las correcciones de la re-medición están hechas: F5-02 (brief 1030) y F5-01 (brief 1029). Continuación del plan `pulido-ux-pagos.md`, que cerró en 0 🔴 / 0 🟠 pero dejó pantallas densas para el rol Administrador.
> **Creado**: 2026-12-07 · **Scope**: solo FE (`educa-web`). Sin cambios de BE ni de contratos.
> **Origen**: pedido del usuario (2026-12-07): auditar la facilidad de uso y la legibilidad visual de Pagos («que no esté demasiado concentrado donde no es necesario, no demasiadas cosas juntas»). Auditoría hecha en local como Administrador con la BBDD de prueba; opciones comparadas en un artifact con maquetas.
> **Decisiones del usuario (2026-12-07)**: Panel = C (barra de situación + antigüedad), Navegación = C (menú lateral), Tabla = C (fila expandible), Configurar año = C (acordeón). El menú lateral es un patrón nuevo, aceptado como excepción: hoy Pagos es el único módulo de admin con este problema y, si otro módulo lo necesita, tendrá este precedente.

## Problema

La auditoría encontró cuatro concentraciones que el plan anterior no midió porque cada pantalla, sola, pasaba su rúbrica:

- **Panel de cobranza**: unos 15 bloques en una página; varios repiten el mismo dato (los «Pagaron (al día)» son los «Al día»; cobranza por dinero e índice de morosidad son complementarios; matriculados es con cargos más sin cargos) y uno (asistencia) no es de cobranza.
- **Navegación del módulo**: aviso, encabezado y la tira de pestañas en dos grupos consumen la mitad de una ventana baja antes del contenido.
- **Tabla de deudores**: un botón y hasta dos enlaces por fila, encabezados ambiguos («Cuotas», «Atraso (D)») y una acción que aparece solo en algunas filas.
- **Configurar año**: cuatro pasos apilados en una sola página muy larga; el paso pendiente queda lejos de donde se entra.

## Opciones consideradas

Para cada tema se compararon tres opciones (dejarlo, una variante barata, una variante estructural) con maqueta interactiva. El usuario eligió la estructural en los cuatro. Alternativas descartadas, para no reabrirlas sin dato nuevo:

- **Navegación en una fila con menú «Configuración»**: era la más barata y ganaba menos alto. Se descartó porque el usuario prefiere liberar el alto completo y asume el costo de un patrón nuevo.
- **Panel con tres números y detalle plegado**: quita bloques pero conserva las tarjetas; no resuelve la lectura de proporciones.
- **Tabla con botón principal + menú ⋯**: más simple, pero deja dos acciones a dos clics sin dar el detalle de la fila.
- **Configurar año como asistente de un paso a la vez**: oculta el resumen de los otros pasos.

## Recomendación

Ejecutar las cuatro elecciones tal cual, en fases independientes por pantalla, con la navegación al final: así las otras tres se construyen y miden en el contenedor actual y la re-medición se hace una sola vez sobre el contenedor definitivo.

## Decisiones

| Decisión | Elección | Por qué |
|---|---|---|
| Panel: qué queda arriba | Una barra de situación de los alumnos con cargos, un gráfico de antigüedad de la deuda y una cifra de saldo vencido; lo «sin dato» y lo «sin cargos» quedan fuera de la barra, como notas con enlace | Responde «quién debe y desde cuándo» sin repetir; respeta que lo «sin dato» nunca cuenta como deuda y va aparte (`INV-PG14`) |
| Panel: indicadores que salen de la vista principal | «Pagaron (al día)» como porcentaje aparte, el índice de morosidad como tarjeta propia y el recuadro «Cómo se calcula» pasa a ayuda contextual | Repiten o complementan otro dato visible; los números no cambian, solo dónde se muestran (`INV-PG10`) |
| Panel: asistencia | Se mantiene en el panel (decidido por el usuario, 2026-12-07); su lugar y tamaño dentro del nuevo orden se resuelve en F2 | No se discutió quitarla y el usuario quiere conservarla; deja de competir con la cobranza, no desaparece |
| Navegación: patrón | Menú lateral con los mismos dos grupos «Operación» y «Configuración» ya decididos en el plan anterior; mismo reparto, mismos nombres | El usuario ya fijó nombre y reparto el 2026-11-27; esto cambia solo la forma, no el contenido |
| Navegación: alcance | Solo Pagos; no se toca ningún otro módulo | Es el único módulo de admin con este problema |
| Navegación: móvil | Por debajo de 1024 px el menú lateral se reemplaza por un menú «paso a paso» de dos niveles en un cajón: un botón que muestra la pantalla actual, primero se elige el grupo («Operación» o «Configuración») y luego la pantalla (decidido por el usuario, 2026-12-07; corte subido de 640 a 1024 px el 2026-12-10). Desde el 2026-12-11 el cajón abre en el grupo de la pantalla actual y «Volver» lleva a los grupos | Libera el alto como el lateral y evita que una tira de pestañas se corte a 375 px. Entre 641 y 1023 px el lateral dejaba las tablas apretadas. El corte móvil del contenido (tarjetas) sigue en 640 px |
| Tabla: patrón | Fila expandible en escritorio; en móvil se mantienen las tarjetas aprobadas. La fila ya se abre hoy para mostrar sus cuotas; el cambio es llevar a ese detalle las acciones secundarias y el último pago | Las tarjetas móviles ya resuelven el problema a 640 px o menos, y el mecanismo de apertura ya existe |
| Tabla: encabezados | «Cuotas vencidas» y «Días de atraso» en lugar de «Cuotas» y «Atraso (D)» | Dicen qué cuentan sin pedir que se conozca la abreviatura |
| Configurar año: patrón | Acordeón: los pasos «Listo» se pliegan con su resumen y queda abierto el pendiente | Mantiene una sola página y lleva la vista al paso que falta |

## Fases funcionales

### F1 — Tabla de deudores: fila expandible
`depends_on: []`
> ✅ **2026-12-07 (brief 1016, `awaiting-prod/`)**. Desvíos: «Días de atraso» muestra el atraso máximo y se deja con ese nombre por decisión del usuario; «Último pago» pasó al detalle; la flecha anuncia «detalle» en vez de «cuotas».

Que la tabla de «¿Quiénes deben?» muestre solo lo esencial por fila (alumno, salón, situación, atraso, deuda y la acción principal) y que el detalle y las acciones secundarias aparezcan al abrir la fila, con encabezados que digan lo que cuentan. Que «Cobrar matrícula» siga apareciendo solo cuando se puede cobrar. Orden: primero porque es la pieza más acotada y la que más se repite en otras pantallas.

### F2 — Panel de cobranza: barra de situación y antigüedad
`depends_on: []`
> ✅ **2026-12-07 (brief 1025, `awaiting-prod/`)**. Desvíos: «Pagaron (al día)» y el índice de morosidad viven solo en la ayuda «Cómo se calcula» (con su cifra); la asistencia pasó a una fila secundaria junto a «Al día por nivel» y «Recaudación oportuna»; verificación en vivo pendiente.

Que el panel abra con la barra de situación, la antigüedad de la deuda como gráfico y la cifra de saldo vencido, sin repetir datos, con lo «sin dato» y lo «sin cargos» como notas aparte que enlazan a su lista, y con el cálculo explicado en una ayuda a un clic. Que cada cifra al corte coincida con la de la matriz de meses pagados.

### F3 — Configurar año: acordeón por paso
`depends_on: []`
> ✅ **2026-12-07 (brief 1026, `awaiting-prod/`)**. Desvíos: varios pasos pueden estar abiertos a la vez (con uno solo, un paso con cambios sin guardar —que no se puede plegar— chocaría con abrir otro); la guía de arriba se mantiene como navegación; el resumen del encabezado muestra lo **guardado** (no repite el estado de la guía) y se oculta al abrir el paso; un paso con cambios sin guardar nunca se pliega (el clic se corrige y, si el cambio llega con el panel cerrado, se abre solo); el foco de la guía va al encabezado del paso, no al `h3` interno. Verificado en vivo (local, escritorio y 375 px) el 2026-12-10.

Que los cuatro pasos sean un acordeón donde lo hecho se pliega con su resumen y queda abierto lo pendiente, y que las tarjetas de guía de arriba abran y lleven al paso elegido. Que un paso con cambios sin guardar nunca quede plegado fuera de la vista.

### F4 — Navegación: menú lateral de Pagos
`depends_on: [F1, F2, F3]`
> ✅ **2026-12-10 (brief 1027, `awaiting-prod/`)**. Desvíos: el menú de dos niveles se usa por debajo de 1024 px y no de 640 (decidido por el usuario); el segundo nivel se abre en un cajón; el menú es una navegación de enlaces (se pierden las flechas ← → de las pestañas, queda Tab y Enter); la marca ya no se adelanta al elegir, cambia solo cuando la navegación termina; los encabezados de la tabla de deudores se parten en dos líneas para que quepa junto al menú (entre 1024 y ~1180 px todavía se desplaza de lado, con la acción fija). Verificado en vivo (local) en escritorio, 1025 px y 375 px (este último en un iframe). Pendiente de probar en un teléfono real.

Que las nueve pantallas se alcancen desde un menú lateral en dos grupos, que liberan el alto de la página, con la misma ruta, los mismos permisos y las mismas migas de pan, y que por debajo de 1024 px sea un menú de dos niveles (grupo y luego pantalla), con la pantalla actual siempre visible en su botón. Va última para medir contra las pantallas ya rediseñadas y porque es la que toca el contenedor de todas.

### F5 — Cierre: re-medición y registro del patrón
`depends_on: [F4]`
> ✅ **2026-12-10 (brief 1028)**. Re-medición en `pulido-ux-pagos-hallazgos.md` §11; patrón registrado en la guía de diseño (B18). El «Done-when» de abajo **no se cumple por completo**: quedan dos hallazgos 🟠 por corregir (F5-01, cambiar de pantalla por debajo de 1024 px; F5-02, la tabla de deudores tapa «Deuda vencida» entre 1024 y ~1150 px). **F5-02 resuelto el mismo día** (brief 1030, junto con F5-03 en «Sin dato»): las dos tablas se compactan según el ancho disponible. **F5-01 mitigado el 2026-12-11** (brief 1029): el cajón abre en el grupo actual (2 toques dentro del grupo, 4 hacia el otro); sigue por encima del toque único de antes, costo aceptado por el usuario.

Que el módulo vuelva a medirse con la misma rúbrica del plan anterior, a escritorio y a 375 px, y que la guía de diseño del FE registre el menú lateral como excepción deliberada a la regla de pestañas, con el criterio de cuándo usarlo.

## Done-when

- El panel muestra la barra de situación, la antigüedad y el saldo vencido sin tarjetas que repitan el dato, y ninguna cifra al corte difiere de la de la matriz de meses pagados.
- Lo «sin dato» sigue fuera de «quiénes deben» y fuera de la barra de deuda.
- Cada fila de la tabla de deudores muestra una sola acción principal; las demás se abren con la fila, y la acción de cobrar matrícula sigue condicionada.
- En Configurar año, al entrar queda abierto el paso pendiente y los pasos «Listo» muestran su resumen plegado; ningún cambio sin guardar queda fuera de la vista ni se pierde al plegar.
- Las nueve pantallas se alcanzan desde el menú lateral a escritorio y desde un menú de dos niveles por debajo de 1024 px, con las mismas rutas y los mismos permisos; a 375 px la pantalla actual se lee en el botón del menú y nada queda cortado.
- Cada rol ve y opera exactamente lo mismo que antes.
- La re-medición no empeora ningún criterio de la rúbrica del plan anterior en ningún flujo.

## Dependencias

- `pulido-ux-pagos.md` (rúbrica, patrón de tarjeta móvil, grupos de pestañas de F5).
- Componentes compartidos de la capa de UI: acordeón, tabla, barra de progreso, tag y menú ya existen; no hay componente de barra segmentada.
- Guía de diseño del FE (tabs vs. segmented control, tarjeta móvil de registro).

## Fuera de alcance

- Cualquier cambio de BE, de contratos o de permisos.
- Otros módulos de admin; el menú lateral no se generaliza aquí.
- Meses pagados, Registrar pago, Estado de cuenta, Fichas, Importar, Consistencia y Sin dato (solo cambian por heredar el nuevo contenedor de navegación).
- El rediseño móvil de las pantallas ya aprobado en el plan anterior.
- La franja de «Salud de sede» (aviso de infraestructura): no se verificó si se muestra en producción o solo en local.

## Reglas e invariantes aplicables

- `INV-PG14`: lo «sin dato» nunca es deuda y va en vista aparte.
- `INV-PG10`: las cifras de un corte son una foto histórica; no cambian por rediseñar.
- `INV-PG19`: la cifra de una celda al corte coincide con la del panel.
- `INV-PG17` y `INV-PG18`: qué ve cada rol no cambia; los permisos viven en la ruta padre.
- Corte móvil de Pagos y patrón de tarjeta móvil de registro (guía de diseño del FE).
- Una sola verdad por concepto: el encabezado vive en el shell; solo cambian sus textos.

## Observaciones y riesgos

- La tira de pestañas actual es una sola lista con navegación por teclado entre las ocho pestañas; un menú lateral cambia su semántica y hay que conservar la navegación por teclado y la pestaña marcada.
- La pestaña marcada se adelanta al elegir otra y vuelve a la de la ruta si la navegación se cancela (cambios sin guardar en Configurar año y en las fichas); el menú lateral debe conservar ese comportamiento.
- La guía de diseño reserva las pestañas para vistas del mismo dato filtrado distinto; las de Pagos son pantallas distintas, y por eso el menú lateral no la contradice, pero sí hay que dejarlo escrito (F5).
- El acordeón compartido solo dibuja el contenido de un panel cuando está abierto; las secciones de Configurar año guardan su propio estado de cambios, y la barra fija de cambios y el salto desde las tarjetas de guía dependen de que el destino exista en pantalla.
- La tabla de deudores es una tabla propia de esa pantalla, no la tabla compartida de la capa de UI, y ya abre cada fila con un botón de flecha de estado anunciado para mostrar sus cuotas. F1 reutiliza ese mecanismo; no hace falta una capacidad nueva. (La auditoría lo había tomado por inexistente.)
- Los encabezados «Cuotas» y «Atraso (d)» son abreviaturas deliberadas de ancho; la etiqueta completa existe pero solo para lector de pantalla.
- A 640 px o menos las tarjetas móviles ya cubren la tabla; la fila expandible no debe duplicar esas acciones.
- El panel ya tiene un salto móvil «Ir a ¿Quiénes deben?» y pliega sus frases largas por CSS; el nuevo orden del panel debe seguir sirviendo a ese salto.
- Las maquetas del artifact usaron datos reales del panel pero relleno en los pasos 2 y 3 de Configurar año: esas dos secciones no se auditaron a fondo.

## Pendiente de confirmar

- Nada pendiente de decisión del usuario. El detalle que quedaba de F4 (forma del segundo nivel) se resolvió el 2026-12-10: cajón, con un botón «Volver» alcanzable por teclado.
- Tras la re-medición (2026-12-10) el usuario decidió que el cajón abra directo en el grupo de la pantalla actual (2 toques dentro del grupo, 4 hacia el otro). Implementado el 2026-12-11 (brief 1029).
