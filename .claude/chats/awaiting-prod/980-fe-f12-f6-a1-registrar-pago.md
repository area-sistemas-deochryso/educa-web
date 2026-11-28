---
exclusive: false
isolation: worktree
touches:
  - src/app/features/intranet/pages/admin/pagos/registrar-pago/**
  - src/app/features/intranet/pages/admin/pagos/styles/_pagos.scss
  - src/app/shared/edu-ui/lib/input-number/**
  - src/app/shared/edu-ui/lib/datepicker/**
  - .claude/reference/eduui.md
  - .claude/plan/pulido-ux-pagos.md
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend, branch `main`). **Solo FE**: sin cambios de BE ni de contratos.
> **Plan**: [`plan/pulido-ux-pagos.md`](../../plan/pulido-ux-pagos.md) (F12) · **Fase**: F6 — A1 · Registrar pago · **Creado**: 2026-11-27 · **Estado**: ✅ cerrado 2026-11-28 (ship en `chat/980-fe-f12-f6-a1-registrar-pago`).
> **Validación prod**: ⏳ pendiente desde 2026-11-28 — FAB vs pie fijo a 375 px en dispositivo real; selección de «S/N» con ratón y táctil; frase P05 con una familia real de ≥2 alumnos; lectura de lector de pantalla de «Medio» y de los campos marcados.
> **MODO SUGERIDO**: /design → /execute → /validate — `/design` primero porque hay decisiones de diseño por mejora; luego `/execute` y `/validate`.
> **modules**: `payments`, `ui`
> **depends_on**: F3, F4, F5 (verificar que esas fases estén cerradas antes de arrancar)
> **Worktree**: sí (`/wt-new`, con junction de `node_modules`). Levantar FE/BE para verificar en vivo no se hace en el checkout principal.

---

# F12 · F6 — A1 · Registrar pago

## Objetivo

Que registrar un pago sea obvio y seguro para el cajero: ver lo que debe el alumno en cuanto se lo elige, que «Registrar otro pago» no arrastre los datos del anterior, una pantalla de éxito que diga qué se registró, el reparto entre hermanos explicado o propuesto solo, y el formulario cómodo a 375 px.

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

- **A1-P01** — Mostrar lo que debe el alumno en cuanto se lo elige
- **A1-P02** — Que «Registrar otro pago» no arrastre los datos del pago anterior
- **A1-P03** — Una pantalla de éxito que diga qué se registró
- **A1-P05** — Explicar que los hermanos van marcados, o marcar solo al alumno
- **A1-P06** — Comprobante: que «S/N» no se duplique al escribir
- **A1-P07** — Formulario cómodo a 375 px: sin botón encima y con el error a la vista
- **A1-P09** — Marcar los campos obligatorios para lectores de pantalla
- **A1-P10** — No repetir el nombre del alumno cuando paga uno solo
- **A1-P11** — Proponer el reparto solo, sin un clic obligatorio

**Hallazgos 🟠 que esta fase debe cerrar**: A1-01, A1-02.

### Notas de F2 para esta fase
- A1-P01, A1-P02, A1-P05 y A1-P11 **tocan cómo cobra el cajero** («decidir aparte»): el usuario eligió la opción A en las cuatro (2026-11-26).
- A1-P02 se aprobó, por lo que el arrastre de datos del pago anterior se considera no intencional.
- A1-P07 comparte patrón (pie fijo, objetivos de 44 px) con A2-P02/P08: esta fase lo define y la siguiente lo reutiliza.
- No cambia las reglas de dinero (recargo, mínimo, reparto): solo cómo se muestran y se recorren.

## Out of scope

- Cualquier mejora que no esté en la lista de arriba (aunque aparezca en el artifact): sin aprobación explícita no entra.
- Cambios de BE, contratos y reglas de dinero (recargo, mínimo, reparto, anulación, corte).
- Mejoras aprobadas de **otras fases** (si se cruzan, coordinar por brief; un archivo, un agente).
- Los pedidos de BE (BE-02, BE-03, BE-04): están fuera del plan.

## Regla de parada

Si una mejora de esta fase exige BE o un contrato, **no se implementa**: se registra como pedido de BE en «Decisiones de mejoras» y se avisa al usuario. Si una propuesta rozara lo que un rol ve u opera más allá de lo ya decidido, parar y preguntar.

## Criterio de cierre

- [ ] Cada mejora de la lista implementada, o con su razón registrada si se descartó al investigar.
- [ ] Los 🟠 A1-01 y A1-02 resueltos y verificados con el mismo recorrido de F1; R1 de «registrar un pago» no empeora; estados forzados (vacío, cargando, error, éxito) revisados a escritorio y a 375 px.
- [ ] Verificado en vivo con la misma observación que detectó el hallazgo, a escritorio y a 375 px, con antes y después.
- [ ] `lint`, `build` y tests en verde; tests nuevos para la lógica que cambió.
- [ ] Sin cambios fuera del alcance; `Qué NO cambia` respetado (verificado con el rol afectado).
- [ ] Plan y maestro actualizados al cerrar (estado de la fase).

## Siguiente

La fase siguiente del plan según su `depends_on` (ver tabla de fases) y, al final, Fcierre (990).

---

# Diseño (chat 980, 2026-11-27) — descubierto contra el código de hoy

> Por ADR-0006 el *cómo* vive acá, no en el plan. El artifact de A1 no se abrió con esta cuenta (404), pero el usuario pegó su contenido completo en el chat (2026-11-27): **el texto de la «opción A» de cada mejora es el de ese artifact** y las decisiones de abajo ya lo reflejan (sin supuestos pendientes). P07: además de la opción A (espacio inferior de 80 px + controles de 44 px + desplazar hasta el error), el usuario pidió **mantener el pie fijo** del brief (2026-11-27, respuesta «piefijo»).

## Hechos del código (hoy)

- **A1-01**: el estado de cuenta solo se lee dentro del cobro rápido (`?concepto=`). Por buscador o por enlace sin concepto no se lee nada. La facade ya guarda los cargos de la cuenta y la API ya trae `deudaVencida`, `pendienteTotal` y `cargos` con `datoConfirmado`.
- **A1-02**: `nuevoPago()` de la facade solo limpia reparto y `pagoRegistrado`; el componente no llama a `limpiarDatosDelPago()` (sí lo hace `siguienteAlumno()`). Por eso quedan monto, operación, banco, hora y observaciones.
- **P06**: `comprobanteSugerido` pone «S/N» como *valor* real del input; la persona escribe a continuación y queda «S/NS/N».
- **P11**: «Registrar pago» exige `reparto().length > 0`, que solo se llena pulsando «Proponer reparto». `proponer()` no cancela respuestas anteriores (no hay `switchMap`): si el reparto se pide solo, una respuesta vieja puede pisar a la nueva.
- **Tamaño**: facade 340 ln y HTML 328 ln ya superan el tope de ~300; agregar sin partir empeora.
- **P07**: el botón «+» es el FAB global del shell (`fixed`, esquina inferior derecha, z-index 997). No se toca; la pantalla debe dejar espacio para que nada importante quede debajo.

## Opciones (decisión estructural: dónde vive el estado de cuenta del alumno)

- **A — Ampliar la facade existente**: menos archivos, pero la facade pasa de 340 a ~450 ln y mezcla búsqueda, reparto, registro y cuenta.
- **B — Estado de «cuenta del alumno» aparte (misma carpeta); la facade de registro lo consume**: una sola lectura compartida por P01 (resumen), el cobro rápido (precarga) y P03 (saldo tras pagar). Más archivos, cada uno <300 ln. ✅
- **C — Reusar el servicio de estado de cuenta de A2**: descartada; A2 es otra fase (F7) y acoplaría fases.

## Decisiones

| Decisión | Elección | Por qué |
|---|---|---|
| Lectura del estado de cuenta | **Una sola** lectura al elegir alumno; la precarga del cobro rápido y el resumen usan el mismo resultado | Evita 2 GET por alumno (rate limit del BE) |
| P01 resumen (A) | Bloque en la sección 2: «Debe S/ 650.00 · 2 cuotas vencidas (Sept., Oct.)» **del alumno que paga**, leído de `deudaVencida` y los cargos vencidos; botón «Usar este monto» que llena el monto (y, por P11, dispara el reparto). El cajero puede escribir otro monto. Sin deuda vencida: se muestra el pendiente total sin botón. Cargos «sin dato» como «En revisión» **sin monto** (INV-PG17). Si la lectura falla: aviso suave, **no bloquea** registrar | Cierra A1-01; no cambia ninguna regla |
| P01 enlace | «Ver estado de cuenta» visible desde que hay alumno, no solo tras registrar | Complemento barato del mismo hallazgo |
| P02 (A) | «Registrar otro pago» limpia monto, hora, banco, N.º de operación y observaciones, **conserva solo el medio** (igual que «Siguiente alumno») y el comprobante vuelve al sugerido del medio; mismo alumno | Un solo camino de limpieza; cierra A1-02 |
| P03 (A) | Línea 1: «S/ 100.00 · Efectivo · Comprobante S/N». Línea 2: «Cubrió: Pensión Septiembre (parcial). Saldo de Valeria: S/ 550.00» (el saldo sale de una lectura posterior del estado de cuenta; si falla, se omite esa parte). «Siguiente alumno» = botón principal; «Descargar constancia» y «Registrar otro pago» secundarios; «Ver estado de cuenta» como botón de texto. El bloque de voucher no cambia | R4: una sola acción primaria |
| P05 (A) | Con ≥2 miembros, bajo los chips: «Se reparte entre los alumnos marcados. Quita la marca para cobrar solo a uno.» Los hermanos siguen marcados por defecto | No altera lo que cobra el cajero |
| P06 (A) | Al enfocar «Comprobante», el texto sugerido queda **seleccionado** para que lo escrito lo reemplace. La ayuda pasa a «Máximo 50 caracteres.» cuando el medio es efectivo (en otros medios conserva «S/N» solo en efectivo) | Trampa a verificar en vivo: el clic del ratón puede quitar la selección tras el foco |
| P10 (A) | Con un solo alumno en el grupo: sin chip, solo «Alumno que paga: X». Con hermanos se muestran los chips | Cierra A1-10 |
| P11 (A) | Con alumno, monto>0 y fecha válidos, el reparto se propone solo, **esperando a que deje de escribir** y descartando la respuesta anterior (`switchMap`). El botón pasa a «Volver a proponer». Añadido de seguridad compatible con A: si el cajero **editó el reparto a mano**, cambiar monto/fecha/alumnos no lo pisa en silencio: avisa y deja «Volver a proponer» | Quita el clic obligatorio sin perder ediciones manuales ni disparar un POST por tecla |
| P07 (A + pie fijo) | En ≤640 px: espacio inferior de 80 px, campos y botón del calendario de 44 px, y al fallar el registro se desplaza la pantalla hasta el aviso (sigue con `role="alert"`, con margen para que el pie no lo tape). **Pie fijo** (decisión del usuario): las acciones de «3. Datos del pago» («Volver a proponer», «Registrar pago» y el motivo de bloqueo) quedan pegadas abajo mientras se ve el formulario, con fondo propio, **reservando la zona del FAB** a la derecha y el área segura inferior (Capacitor). Pie fijo y objetivos de 44 px quedan como mixins en los estilos compartidos de pagos | Esta fase define el patrón y F7 (A2-P02/P08) lo reutiliza; el espacio de 80 px de E1-P02 es de F10 y aún no existe |
| P09 (A) | `aria-required` en monto, fecha, medio y comprobante (y en banco/hora cuando pasan a obligatorios, misma regla) y `aria-invalid` en el campo que falla (faltante tras tocarlo o señalado por el error del servidor). Sin cambio visual | Cierra el 0 `aria-invalid` de A1-09 |
| Partición | Extraer componentes presentacionales de la misma carpeta: resumen de cuenta, pantalla de éxito y reparto | Cada archivo <300 ln |

## Fases funcionales (dentro de este chat; orden por riesgo)

1. **Limpieza y comprobante (P02, P06)** · `depends_on: []` — cierra el 🟠 A1-02, es lo de menor riesgo y queda como red de seguridad para las demás.
2. **Cuenta del alumno (P01)** · `depends_on: [1]` — introduce la lectura única de la cuenta; cierra el 🟠 A1-01. El cobro rápido pasa a usarla.
3. **Grupo y reparto (P05, P10, P11)** · `depends_on: [2]` — lo que cambia el recorrido del cajero; va cuando la cuenta ya es fiable. Incluye cancelar respuestas viejas.
4. **Éxito (P03)** · `depends_on: [2]` — necesita la lectura posterior del saldo; independiente de 3 (se hacen en secuencia por ser un solo chat).
5. **Móvil y accesibilidad (P07, P09)** · `depends_on: [3, 4]` — toca layout y marcado de todo lo anterior; al final para no rehacer.

## Done-when

Cada mejora implementada (o descartada con razón); A1-01 y A1-02 cerrados con el mismo recorrido de F1; estados vacío/cargando/error/éxito revisados a escritorio y 375 px; `lint`, `build` y tests en verde con tests nuevos para la lógica que cambió; plan y maestro actualizados.

## Fuera de alcance

Mejoras no listadas; BE y contratos; reglas de dinero (recargo, mínimo, reparto, anulación, corte); el FAB y el shell; `h1`/«Saltar al contenido» (F4); formato de importes y tildes (F3, ya cerradas).

## Reglas e invariantes que aplican

`INV-PG17` (sin dato = «En revisión», sin monto), `INV-PG18` (solo su cuenta), `INV-PG19`, `INV-EX01` (cero diferencias con el estado de cuenta), `INV-PG03` (banco y hora obligatorios sin N.º de operación), idempotencia del registro (un intento = una clave; si cambian los datos, es otro intento), `a11y.md`, `eduui.md`, `design-system.md`, `templates.md`, tope ~300 ln, código en inglés / UI en español.

### Worktree strategy
- **Isolation**: worktree (ya creado).
- **Exclusive**: false — solo FE.
- **Touches**: carpeta de registrar pago, el plan y los estilos compartidos de pagos (solo mixins nuevos, aditivos: ninguna otra página cambia).
- **Parallel risk**: ninguno activo sobre estos archivos (el manifest solo tiene worktrees de cobertura que no tocan pagos).

## Contract checklist

- [ ] Al elegir un alumno (buscador o enlace sin concepto) se muestra «Debe S/ … · N cuotas vencidas» con «Usar este monto»; los cargos «sin dato» salen «En revisión» sin monto.
- [ ] «Ver estado de cuenta» es visible desde que hay alumno elegido.
- [ ] «Registrar otro pago» deja vacíos monto, N.º de operación, banco, hora y observaciones, conserva el medio y deja el comprobante en el valor sugerido.
- [ ] Al enfocar «Comprobante» con el «S/N» sugerido, el texto queda seleccionado; la ayuda dice «Máximo 50 caracteres.» en efectivo.
- [ ] Con un solo alumno en el grupo no hay chip ni nombre repetido; con ≥2 aparece «Se reparte entre los alumnos marcados. Quita la marca para cobrar solo a uno.»
- [ ] Con monto, fecha y alumnos válidos el reparto se pide solo, con espera, y una respuesta vieja nunca pisa a una nueva (test).
- [ ] Un reparto editado a mano no se reemplaza sin aviso al cambiar monto, fecha o alumnos.
- [ ] La pantalla de éxito muestra N.º, alumno(s), monto, medio, cargos cubiertos y lo que queda por pagar (omitido si no se pudo leer), con una sola acción primaria.
- [ ] Los obligatorios llevan `aria-required`; un campo faltante o señalado por el servidor lleva `aria-invalid`.
- [ ] A 375 px no hay desplazamiento horizontal, los controles miden ≥44 px, las acciones quedan en un pie fijo que el FAB (en su posición por defecto) no tapa, el error queda a la vista junto a «Registrar pago» y el FAB no tapa la «Fecha del pago».

---

# Especificación de implementación (/execute, 2026-11-27)

> Contrato para los agentes de implementación. Hechos con evidencia (`path:line`) en `C:/Users/ASUSRY~1/AppData/Local/Temp/educa-980-facts/` (`edui.md`, `domain.md`, `tooling.md`, `conventions.md`, `redteam.md`), producidos por el workflow de relevamiento. Cada fase nombra las trampas `T##` de `redteam.md` que debe leer antes de tocar código (buscar `## T05 ` etc.).

## Reglas para todas las fases

- Trabajar solo en este worktree. **No commitear**, no tocar `package-lock.json`, no instalar paquetes. Editar solo dentro de `touches`.
- Comandos (desde la raíz del worktree): tests de la página `bunx vitest run src/app/features/intranet/pages/admin/pagos/registrar-pago/` (línea base 89/89); un spec `bunx vitest run <archivo>`; edu-ui `bunx vitest run src/app/shared/edu-ui/lib/<componente>/`; lint `bunx eslint src/app/features/intranet/pages/admin/pagos/registrar-pago/` (edu-ui está ignorado por ESLint; SCSS no se lintea). El ruido `Could not parse CSS stylesheet` de jsdom no es un fallo.
- Nombres: archivos, clases y funciones **nuevos en inglés**; miembros nuevos **dentro de clases existentes** (`RegistrarPagoFacade`, `RegistrarPagoComponent`) siguen el estilo español de esa clase; UI en español; clases CSS nuevas dentro de plantillas existentes siguen el estilo del archivo; mixins nuevos en inglés. No renombrar lo existente.
- Tope: ESLint `max-lines` 300 (sin blancos ni comentarios) en `.ts` no-spec; HTML/SCSS ~300 orientativo. Partir antes que usar el escape `eslint-disable`.
- Comentarios: estilo del archivo (español, `#region`). `logger`, nunca `console`. Sin `subscribe()` desnudo en servicios root.
- Conservar los data-testids existentes (lista en T23) salvo donde esta especificación diga otra cosa.
- No debilitar asserts para que pasen: si una expectativa cambia por esta especificación, actualizar el test y decirlo.
- Al cerrar cada fase: tests de la carpeta y eslint de la carpeta en verde, y una entrada en «Bitácora de implementación» (al final de este brief) con archivos creados/cambiados, API pública nueva y desvíos.

## Decisiones de implementación (resuelven el red team)

| Tema | Decisión |
|---|---|
| Vocabulario «sin dato» | En esta página (admin) se dice «sin dato», como A2; «En revisión» es la regla del rol Estudiante (INV-PG17). Nunca se muestra un monto de un cargo sin confirmar |
| Cifra tras pagar (P03) | «Deuda vencida de Valeria: S/ 550.00», no «Saldo»: `pendienteTotal` incluye cuotas futuras y «Saldo» no coincidiría con ninguna cifra rotulada del estado de cuenta (INV-EX01) |
| «(parcial)» (P03) | El modelo no trae el saldo del cargo: tras el éxito se relee la cuenta de cada alumno cubierto; parcial = el cargo no quedó `Pagado` |
| «Usar este monto» con hermanos | Se mantiene como lo aprobó A (la línea «Alumno que paga: X» justo encima aclara de quién es la deuda); oculto en cobro rápido; no se cambia el orden de ids que va al servidor (desempate del reparto = regla de dinero) |
| Orden de ids | Estable: orden de `familia()` filtrado por `seleccionados()` (el caso por defecto no cambia) |
| Reparto automático | Debounce 600 ms dentro de `switchMap`, clave de entrada, dedupe, cancelación explícita; suprimido mientras `guardando`, `pagoRegistrado`, `loadingFamilia`, reparto editado o resultado desconocido (`reusarClave`/`pagoEnCurso`) |
| «Volver a proponer» | Vive junto a la tabla del reparto (actúa sobre ella); el pie fijo lleva solo el motivo y «Registrar pago» (con los dos botones el pie ocupaba ~¼ de la pantalla a 375 px) |
| Pie fijo y teclado | Se despega mientras un campo de la tarjeta tiene foco y en alturas ≤500 px |
| Elegir otro alumno | Limpia los datos del pago como «Siguiente alumno» (conserva el medio): un monto escrito nunca salta a otro alumno |
| Durante `guardando` | Buscador, chips, reparto y formulario deshabilitados |
| P09 en monto y fecha | Entradas aditivas `ariaRequired`/`ariaInvalid` en `EduInputNumber` y `EduDatePicker` (sin atributo por defecto: ninguna otra pantalla cambia) |
| Toast global en errores de lectura/reparto | Fuera de alcance (tocaría `services/`, que comparte A2); se anota como seguimiento |

## Fases de implementación (en secuencia; todas tocan los mismos archivos)

### I1 — Base segura (P02, P06 y guardas) · leer T05, T08, T09, T20, T21, T29

1. «Registrar otro pago»: el componente llama a `limpiarDatosDelPago()` además de `constancia.limpiarError()` y `facade.nuevoPago()`; `facade.nuevoPago()` también limpia `precarga` y `errorPrecarga` (T08). Se conserva el medio; el comprobante vuelve al sugerido del medio; mismo alumno.
2. Elegir otro alumno (buscador o cambio de `?estudianteId=`) limpia los datos del pago igual que «Siguiente alumno». `iniciar()` pone `familia([])` y `seleccionados(new Set())` antes de cargar y aplica la respuesta de familia solo si `estudiante()?.id` sigue siendo el pedido (T05).
3. `idsSeleccionados` en orden estable (orden de `familia()` filtrado por `seleccionados()`).
4. Guardas de igualdad: `cambiarMonto` no escribe ni descarta el error si los centavos no cambiaron; un `cambiarFecha()` reemplaza `fecha.set($event)` y no escribe si `isoLocal` es igual (T20).
5. Con `guardando()`: buscador, chips, inputs del reparto y del formulario deshabilitados (o no-op en la facade donde el control no tenga `disabled`) (T09).
6. P06: al enfocar «Comprobante» con el «S/N» sugerido, seleccionar el texto (`setTimeout` + `setSelectionRange`) y anular una sola vez el `mouseup` siguiente (T21). Ayuda: «Máximo 50 caracteres.» en efectivo; «Máximo 50 caracteres. «S/N» solo en efectivo.» en los demás medios.
- Tests: «Registrar otro pago» limpia monto/hora/banco/operación/observaciones, conserva medio, comprobante sugerido y sin precarga; elegir otro alumno limpia datos; respuesta de familia vieja descartada; orden estable de ids; un blur de monto/fecha sin cambio no borra el error de registro; foco en comprobante deja seleccionado 0..3 y escribir lo reemplaza.

### I2 — Cuenta del alumno (P01) · leer T05, T11, T12, T13, T14, T22, T25, T28

1. Facade nueva con alcance de componente para la cuenta del pagador (sugerido `student-account.facade.ts` / `StudentAccountFacade`): `account`, `loading`, `error`, `stale`; `load(studentId)` con cancelación (switchMap por id) y guarda de llegada (`estudianteId`); `refresh()`; `clear()`. Proveerla en el componente y en todos los TestBed afectados; mocks de `estadoCuenta` con la forma completa de `EstadoCuenta` (T22).
2. `iniciar()` dispara una sola lectura. El cobro rápido calcula la precarga con `precargarCobro` sobre esa misma lectura (sin segundo GET); `alternarInscripcion` recalcula sobre la cuenta cargada (sin GET). `cargosCuenta` se reemplaza por la cuenta compartida.
3. Lógica pura nueva (sugerido `student-account.logic.ts`): resumen de la cuenta (deuda vencida, etiquetas de cuotas con `estado === 'Vencida'`, pendiente total, cargos sin dato con la misma fuente que A2), sin leer nunca `montoBase`/`saldo` de cargos sin confirmar (T13); abreviatura de meses (12 nombres en español sin tilde ni mayúsculas, incluido «setiembre» → «Ene.», «Feb.», «Mar.», «Abr.», «May.», «Jun.», «Jul.», «Ago.», «Sept.»/«Set.», «Oct.», «Nov.», «Dic.»; otra etiqueta queda tal cual); nombre de pila desde «Apellidos, Nombres» (primera palabra tras la coma, en tipo título; sin coma, primera palabra; vacío, sin nombre), reusando un helper existente si lo hay (`domain.md` B5).
4. Componente presentacional nuevo (sugerido `account-summary/`) en la sección 2, justo bajo «Alumno que paga: X»:
   - deuda vencida > 0: «Debe S/ 650.00 · 2 cuotas vencidas (Sept., Oct.)» (singular «1 cuota vencida»; meses solo si son ≤3) + botón «Usar este monto»;
   - sin vencida y pendiente > 0: «Sin deuda vencida · Pendiente total S/ 1,190.00», sin botón;
   - ambos en 0: «Sin deuda pendiente.»;
   - cargos sin dato > 0: «· N cargo(s) sin dato», sin montos;
   - «Ver estado de cuenta» siempre visible, en otra pestaña y avisándolo (T25), con `data-testid="ver-estado-cuenta-resumen"` (`ver-estado-cuenta` queda para la pantalla de éxito);
   - cargando: «Leyendo el estado de cuenta…» (`role="status"`); error: «No se pudo leer lo que debe el alumno. Puedes registrar el pago igual.» sin `edu-message` (que es `role="alert"`, T28); nunca bloquea registrar;
   - «Usar este monto» llena el monto con la deuda vencida (vía `cambiarMonto`); oculto con precarga activa (T12); deshabilitado con `guardando` o cuenta `stale`. La petición inmediata del reparto la conecta I3.
- Tests: lógica (cargo sin dato con `montoBase` 320 no aparece en ningún texto; `Pendiente` no cuenta como vencida; meses; singular/plural; nombre de pila); facade (una lectura por alumno; cobro rápido sin segundo GET; `alternarInscripcion` sin GET; respuesta vieja descartada); componente (bloque visible al elegir por buscador y por `?estudianteId=` sin concepto; «Usar este monto» llena el monto; oculto en cobro rápido; error suave no bloquea).

### I3 — Reparto automático y grupo (P11, P05, P10) · leer T01, T02, T03, T04, T06, T07, T17, T24, T30, T33 y «Tests likely to break»

1. Un único stream de pedidos de reparto (puede vivir en una facade nueva si la de registro supera las 300 líneas; conservar la API que usan plantilla y specs o actualizarlos): debounce **dentro** de `switchMap`, `catchError` interno, `null` = cancelar; `ALLOCATION_DEBOUNCE_MS = 600` exportada; camino inmediato con `of(p)` (T01, T03, T24).
2. Clave de entrada = centavos del monto | fecha ISO local | ids ordenados; se guarda la clave del reparto aplicado. Dedupe: un disparo automático con la clave del reparto en pantalla o del pedido en vuelo no hace nada; memo reiniciado en `limpiarReparto` (T02).
3. Disparo automático: efecto del componente que lee solo las entradas (monto, fecha, ids, estudiante) y llama a la facade en `untracked`. No pide con monto ≤ 0, fecha nula, sin ids, `loadingFamilia`, `guardando`, `pagoRegistrado`, reparto editado, `reusarClave` o `pagoEnCurso` (T06). Forzado (sin dedupe): «Volver a proponer». Inmediato con dedupe: blur o Enter en «Monto» y «Usar este monto».
4. El cobro rápido deja de llamar a `proponer` (T04); `repartoCoincideConPrecarga` corre en cada respuesta mientras hay precarga, con el monto del pedido.
5. `limpiarRegistro()` solo al arrancar un pedido de clave nueva o uno forzado (T02e). Todo camino que limpia el reparto (`iniciar`, `toggleMiembro`, `alternarInscripcion`, `cobrarInscripcion`, `nuevoPago`, `siguienteAlumno`) cancela el stream.
6. Editado a mano (`editarAplicacion` cancela lo pendiente y marca editado): sin re-propuesta automática; si cambia solo el monto, alcanza la línea de diferencia; si cambian fecha o alumnos, bloquear con «El reparto se calculó para otra fecha u otros alumnos: pulsa «Volver a proponer».» (T07). Cambiar los alumnos marcados limpia y vuelve a pedir; si estaba editado, avisar «Cambiaron los alumnos marcados: el reparto se volvió a calcular.». Bloquear si alguna aplicación es de un alumno no marcado.
7. `puedeRegistrar` exige reparto vigente para la entrada actual y sin pedido pendiente. `motivoBloqueo` cubre todos los casos (T17): faltantes (texto actual), «Cargando grupo familiar…», «Marca al menos un alumno.», «Calculando el reparto…», «No se pudo calcular el reparto: pulsa «Volver a proponer».», «Los alumnos marcados no tienen cargos pendientes.» (T30), reparto desactualizado (punto 6), «El reparto no cuadra con el monto: faltan S/ X.» / «…: sobran S/ X.». Con `sobrante > 0` en una propuesta no editada, la línea de diferencia no dice «Faltan»: «El monto supera en S/ X lo que deben los alumnos marcados.».
8. «Proponer reparto» pasa a «Volver a proponer» y se muda a la zona del reparto en la tarjeta 1 (junto a la tabla y la línea de diferencia; visible también con error de reparto o reparto desactualizado); `errorReparto` se muestra ahí. La tarjeta 3 queda con el motivo y «Registrar pago». data-testids `volver-a-proponer` y `registrar-pago`.
9. Extraer la tabla del reparto (estilos y edición de importes incluidos) a un componente presentacional (sugerido `allocation-table/`), conservando clases, caption, aria-labels y data-testids.
10. P05: con ≥2 miembros, bajo los chips: «Se reparte entre los alumnos marcados. Quita la marca para cobrar solo a uno.». P10: con 1 miembro, sin chip; queda «Alumno que paga: X». Si la familia no se pudo cargar: «No se pudo cargar el grupo familiar: el pago cubre solo a X.» (T33).
- Tests: reescribir con fake timers los specs que pulsan «Proponer reparto»; nuevos: un solo pedido por cobro rápido; `alternarInscripcion` agrega exactamente uno; respuesta vieja descartada (Subject con la primera demorada); cambiar solo la fecha deja «Registrar pago» bloqueado hasta la respuesta nueva; reparto editado no se pisa; tras status 0, re-ejecutar el efecto no cambia el reparto y el reenvío reusa la clave; sin pedidos con datos incompletos.

### I4 — Pantalla de éxito (P03) · leer T08, T10, T14, T27, T32

1. Instantánea al enviar: payload + etiquetas de display (medio; concepto + cuota + alumno por aplicación) + id y nombre del pagador; se confirma en el `next` de ese pedido (T10).
2. Tras el éxito: cuenta del pagador `stale` («Actualizando el estado de cuenta…», `role="status"`), un refresco con el id capturado, cancelado en `siguienteAlumno`/`iniciar`; si falla, se borran las cifras y queda el aviso suave (nunca las cifras previas al pago) (T14). Para «(parcial)» se relee en paralelo la cuenta de cada alumno cubierto, con el fallo de cada uno aislado.
3. Componente presentacional nuevo (sugerido `payment-receipt/`): «Pago N.º 20 registrado.» · «S/ 100.00 · Efectivo · Comprobante S/N» · «Cubrió: Pensión Septiembre (parcial).» (con varios alumnos, nombre de pila antes de cada grupo) · «Deuda vencida de Valeria: S/ 550.00» o «Valeria no tiene deuda vencida.». Acciones: «Siguiente alumno» primaria (icono a la derecha); «Descargar constancia», «Registrar otro pago» y «Cobrar inscripción» secundarias (`outlined`; «Cobrar inscripción» deshabilitada mientras la cuenta está `stale`, T32); «Ver estado de cuenta» como botón de texto (enlace, misma pestaña) con `data-testid="ver-estado-cuenta"`. Voucher (`adjuntos-registro`) y error de constancia sin cambios.
- Tests: resumen completo (monto, medio, comprobante, cubrió, parcial con cuenta refrescada, deuda vencida o sin deuda; sin esa línea si el refresco falla); jerarquía de acciones; testids conservados; la instantánea no cambia si el formulario cambia durante `guardando`.

### I5 — Móvil y accesibilidad (P07, P09) · leer T15, T16, T17, T18, T19, T31

1. Mixins nuevos en `_pagos.scss` (sin tocar los existentes, T31): pie fijo de acciones y objetivos táctiles.
2. ≤640 px: espacio inferior de 80 px en la página; `--eduui-form-field-padding-y: 0.5625rem` en un ancestro (edu-ui a 44 px sin `::ng-deep`); inputs nativos e importes con `min-height: 2.75rem` y `font-size: 1rem` (evita el zoom de iOS); chips ≥44 px; glifo del calendario más grande con `font-size` en el host (el área táctil de 44 px ya existe desde F4).
3. Pie fijo (≤640 px): motivo (máx. 2 líneas) + «Registrar pago»; `position: sticky; bottom: 0`; z-index entre 1 y 99; fondo con el token de superficie de la tarjeta; `padding-right ≥ calc(4.5rem + env(safe-area-inset-right, 0px))` (zona del FAB por defecto) y `padding-bottom: calc(0.75rem + env(safe-area-inset-bottom, 0px))`; `position: static` con un campo de la tarjeta enfocado y en alturas ≤500 px (T18). El FAB es arrastrable: solo se reserva su zona por defecto.
4. Error de registro en el flujo justo encima del pie; al aparecer, `scrollIntoView?.({ block: 'center' })` tras render (respetando `prefers-reduced-motion`), con `scroll-margin-top`/`-bottom` para cabecera y pie; sin mover el foco (T19). En specs, stub de `scrollIntoView`.
5. P09: `aria-required` en monto, fecha, medio y comprobante (y banco/hora cuando son obligatorios); `aria-invalid` cuando el campo falta tras tocarlo (`focusout` en el `label.campo`) o cuando el `errorCode` del servidor lo señala (mapeo puro en un archivo de lógica nuevo; la facade guarda el `errorCode` junto a `errorRegistro` y lo limpia a la vez). Los tocados se reinician en `nuevoPago`/`siguienteAlumno`/`iniciar`.
   - Nativos: `[attr.aria-required]`/`[attr.aria-invalid]` (null quita).
   - «Medio» (`edu-select`): `[pt]` con `aria-labelledby` (id en el rótulo; hoy no tiene nombre accesible), `aria-required` y `aria-invalid`; **no** `[invalid]` (sacude el campo).
   - «Monto» y «Fecha»: entradas aditivas `ariaRequired`/`ariaInvalid` en `EduInputNumber` y `EduDatePicker`, aplicadas al input interno; en el datepicker, `aria-invalid` = error propio o `ariaInvalid`. Specs en edu-ui; documentarlas en `reference/eduui.md` si ese doc lista entradas.
- Tests: aria-required/aria-invalid por campo; mapeo `errorCode` → campos; scroll al error (stub); edu-ui (atributo presente y ausente).

## Bitácora de implementación

<!-- Cada fase agrega aquí: fase, archivos creados/cambiados, API pública nueva, tests (antes → después), desvíos. -->

### I1 — Base segura (P02, P06 y guardas) · 2026-11-27

- **Archivos cambiados** (ninguno creado), todos en `registrar-pago/`: `registrar-pago.component.ts`, `.component.html`, `.component.scss`, `registrar-pago.facade.ts`, `registrar-pago.logic.ts` y los tres specs.
- **Hecho**:
  - P02: `nuevoPago()` del componente llama a `limpiarDatosDelPago()` (mismo camino que «Siguiente alumno»); `facade.nuevoPago()` limpia además `precarga` y `errorPrecarga` (T08).
  - Elegir alumno (buscador y `?estudianteId=`) pasa por un único `fijarAlumno()`; `iniciar()` vacía `familia`/`seleccionados` antes del GET y descarta respuestas (éxito o error) de un pedido anterior (T05).
  - `idsSeleccionados` va en el orden de `familia()` filtrado por `seleccionados()`.
  - T20: `cambiarMonto` no escribe ni descarta el error si los centavos no cambian; `cambiarFecha()` reemplaza a `fecha.set($event)` y no escribe si el día (`isoLocal`) es el mismo.
  - T09: con `guardando()` quedan deshabilitados el buscador, la casilla de inscripción, los chips, los importes del reparto, los 4 controles edu-ui y los 5 nativos del formulario, y «Proponer reparto» (`puedeProponer`).
  - P06/T21: al enfocar «Comprobante» con «S/N» se selecciona (`setTimeout` + `setSelectionRange`) y se anula un solo `mouseup`. La ayuda dice «Máximo 50 caracteres.» en efectivo y conserva el texto anterior en los demás medios (también sin medio elegido).
- **API nueva**:
  - `mismoImporte(a, b)` en logic: igualdad al centavo; `null` solo es igual a `null`.
  - Componente (protegidos, los usa la plantilla): `cambiarFecha(valor)`, `enfocarComprobante(evento)`, `soltarEnComprobante(evento)` y `salirDeComprobante()`. `hoy` pasa a `signal<Date>` (la plantilla lee `hoy()`).
  - Facade: sin métodos nuevos (`pedidoFamilia` es privado).
  - Spec del componente: `crearComponente(…, ruta$)` admite un `Observable<ParamMap>` como 6.º parámetro, y `EstadoFormulario` expone `observaciones`, `hoy`, `cambiarMonto` y `cambiarFecha`.
- **Tests**:
  - Carpeta: 89 → 118 (+16 del componente, +6 de la facade, +7 de logic). Ninguna expectativa existente cambió.
  - `pagos/`: 708 → 737.
  - ESLint de la carpeta limpio. `tsc` de app sin errores y sin errores de spec en registrar-pago. `bun run build` OK, solo con el aviso de presupuesto inicial (1.36 kB) que ya estaba en HEAD.
  - Los tests nuevos se vieron fallar contra el código anterior antes de implementar.
- **Decisiones y desvíos**:
  1. **T29 (fecha)**: «Registrar otro pago» y «Siguiente alumno» **conservan la fecha**. Es lo que ya hacía `limpiarDatosDelPago()`, y A1-02 pide igualar a «Siguiente alumno». Reiniciarla cambiaría en silencio con qué fecha se calcula el recargo del pago siguiente, y eso no está aprobado. Para que una pantalla abierta de un día para otro admita hoy, `hoy` se recalcula en `limpiarDatosDelPago()`.
  2. **Cuándo se limpia al elegir alumno**: se limpia si el alumno es otro **o** si ya hay un pago registrado. Elegir de nuevo al mismo alumno tras el éxito era otro camino al arrastre de A1-02. Elegir al mismo alumno antes de registrar no borra lo escrito, y la primera elección no tiene nada que limpiar. También se limpia el error de constancia, como en «Siguiente alumno».
  3. **Guarda del grupo familiar por número de pedido**, no por id. Equivale a «`estudiante()?.id` sigue siendo el pedido» y además cubre dos casos: el mismo alumno pedido dos veces con distinto `soloAlumno`, y «Siguiente alumno» con la carga en vuelo (que ahora también pone `loadingFamilia(false)`).
  4. **T09 sin no-op en la facade**: los cuatro controles edu-ui tienen `disabled`, igual que los nativos y los chips. El único camino sin control, un cambio de `?estudianteId=` durante `guardando`, se ignora en `fijarAlumno()`. En SCSS, los nativos deshabilitados usan los tokens `--eduui-form-field-disabled-*` y los chips bajan a opacidad 0.6.
  5. **Queda para I2/I3 (resto de T05)**: la respuesta del estado de cuenta (`cargarPrecarga`) y la del reparto (`proponer`) aún no tienen guarda de llegada. Las cubren la facade de cuenta (I2) y el stream de reparto (I3).
  6. **Formato**: los archivos en HEAD no siguen Prettier (printWidth 100), así que no se reformatearon; las líneas nuevas siguen el ancho de cada archivo.
  7. **Sin verificar en vivo**: la selección de «S/N» falta probarla en un dispositivo táctil real (T21), dentro de la verificación en vivo de la fase.

### I2 — Cuenta del alumno (P01) · 2026-11-27

- **Archivos creados** (en `registrar-pago/`): `student-account.service.ts`, `student-account.logic.ts` (con sus specs) y `account-summary/account-summary.component.ts` + `.scss`.
- **Archivos cambiados**: `registrar-pago.facade.ts`, `registrar-pago.component.ts`, `.component.html` y los specs de facade y componente.
- **Hecho**:
  - Una sola lectura del estado de cuenta por alumno elegido (`iniciar()` → `load`), con `switchMap` y guarda de llegada por `estudianteId`: una respuesta de otro alumno cuenta como lectura fallida (T05). El cobro rápido y `alternarInscripcion` calculan sobre esa lectura, sin segundo GET. Se quitan `cargosCuenta` y `loadingPrecarga`: el «Leyendo el estado de cuenta…» de la tarjeta 1 pasa al bloque P01.
  - Bloque P01 (`app-account-summary`) justo bajo «Alumno que paga: X», con los textos de la especificación. Incluye «Usar este monto» (vía `cambiarMonto`, oculto con precarga, deshabilitado con `guardando`) y «Ver estado de cuenta (se abre en otra pestaña)» (`ver-estado-cuenta-resumen`, `_blank` + `noopener`). Una sola región `role="status"`, sin `edu-message` (T28). Un cargo «sin dato» solo se cuenta.
  - T14: tras registrar, la cuenta se relee (`refresh()`). Mientras llega queda `stale`; si falla, se borran las cifras. «Cobrar inscripción» espera esa relectura.
- **API nueva**:
  - `StudentAccountService` (alcance de componente): `account`, `loading`, `error` (boolean), `stale` (solo lectura); `load(studentId)`; `refresh()` (sin alumno no hace nada, T22); `clear()`; `whenReady(callback)`, que corre con la cuenta al día o al llegar la lectura en vuelo y nunca lee por su cuenta.
  - `student-account.logic.ts`: `summarizeAccount(cuenta)` → `{ overdueDebt, text, missingParameters }`; `abbreviateMonth(label)`; `firstName(fullName)`. `firstName` aún no tiene consumidor: lo usará I4.
  - `AccountSummaryComponent` (`app-account-summary`): entradas `studentId`, `account`, `loading`, `stale`, `failed`, `offerAmount` y `disabled`; salida `useAmount(monto)`.
  - Componente: `cuenta` (protegido, el servicio). Facade: sin métodos públicos nuevos; `loadingPrecarga` se eliminó (solo lo leía la plantilla).
  - Spec del componente: `crearComponente(…, estadoCuenta)` admite el mock de la lectura como 7.º parámetro.
- **Tests**:
  - Carpeta: 118 → 182 (+27 lógica nueva, +16 servicio, +10 facade, +11 componente). `pagos/`: 737 → 801.
  - Ninguna expectativa existente cambió. Los mocks de `estadoCuenta` pasan a la forma completa de `EstadoCuenta` (T22) y todo TestBed de la facade provee el servicio.
  - ESLint de la carpeta limpio. `tsc` de app sin errores y sin errores de spec en pagos. `bun run build` OK, solo con el aviso de presupuesto inicial (1.36 kB) que ya estaba.
  - Mutaciones comprobadas: quitar la guarda de llegada, la relectura tras el pago, el `stale` del bloque o `offerAmount` hace fallar al menos un test.
- **Decisiones y desvíos**:
  1. **`StudentAccountService`, no `StudentAccountFacade`**: la regla ESLint `facade-no-cross-facade` (G9, en error) prohíbe que `registrar-pago.facade.ts` importe cualquier `*.facade`, y ni el brief ni el red team la contemplaban. Se mantuvo el diseño (lectura compartida con alcance de componente, consumida por `RegistrarPagoFacade`) como servicio «Ephemeral / Scoped» de architecture.md. Precedente: `AttendanceViewController`. Es correcto porque el servicio no decide nada del pago: solo es la fuente de la cuenta. Descartadas: orquestar desde el componente (movía el cobro rápido y la oferta de inscripción al componente) y store + IO en la facade (la facade superaba las 300 líneas).
  2. **Cuenta `stale`**: el bloque no muestra cifras ni «Usar este monto», solo «Actualizando el estado de cuenta…». La especificación pedía el botón deshabilitado; ocultar es más estricto, porque así nunca se leen las cifras de antes del pago.
  3. **Relectura tras el pago adelantada de I4.2**: sin ella, «Registrar otro pago» mostraba la deuda previa con «Usar este monto» activo (T14). I4 la reutiliza en la pantalla de éxito y suma las relecturas de los hermanos.
  4. **`cobrarInscripcion`**: limpia la precarga anterior mientras espera la cuenta releída (antes se veía «Se cobrará: Matrícula» durante la lectura). Si la relectura falló, el clic la pide de nuevo; es un reintento a mano, nunca automático (política de reintentos).
  5. **`anioSinParametros` (T13)**: el bloque agrega el mismo aviso que A2 para que «Sin deuda pendiente.» no contradiga al estado de cuenta.
  6. **Lectura fallida en un cobro rápido**: se conservan los dos avisos, el del cobro rápido (pide proponer a mano) y la línea suave del bloque.
  7. **Etiqueta de una cuota vencida**: la abreviatura sale de la etiqueta de la cuota (`cuota`, texto libre) y no de la fecha de vencimiento; una cuota sin etiqueta se nombra por su concepto.
  8. **Para I3**: si el grupo familiar llega después que la cuenta, el cobro rápido propone sin `ids` y no pide nada. Es la misma carrera de antes de I2; la resuelve el disparo automático de I3, que espera `!loadingFamilia`.
  9. **Sin verificar en vivo**: el bloque a escritorio y a 375 px (P07 lo ajusta) y el toast global que `estadoCuenta` sigue mostrando al fallar (fuera de alcance, ya anotado).

### I3 — Reparto automático y grupo (P11, P05, P10) · 2026-11-27

- **Archivos creados** (en `registrar-pago/`): `allocation.logic.ts` y `allocation-proposal.service.ts` (con sus specs), y `allocation-table/allocation-table.component.ts` + `.scss`.
- **Archivos cambiados**: `registrar-pago.facade.ts`, `registrar-pago.component.ts`, `.component.html`, `.component.scss` y los specs de facade y componente.
- **Hecho**:
  - P11: un solo stream de pedidos en `AllocationProposalService`. El debounce (600 ms) va dentro del `switchMap`: cada pedido nuevo, o `null`, cancela a la vez la espera y la respuesta en vuelo (T01). `catchError` interno y `of(p)` en el camino inmediato (T24). Cada propuesta guarda la entrada con que se calculó: centavos, fecha ISO e ids en el orden del grupo. No se pide lo que está en pantalla, lo ya pedido ni lo que acaba de fallar: nunca hay reintento automático (T02, T03). Si la entrada vuelve a una de esas, se cancela lo que esperaba para otra.
  - Disparo automático: un efecto del componente lee solo monto, `fechaPago` (string), ids y alumno, y llama `solicitarReparto(…, 'auto')` en `untracked`. Inmediato con dedupe: Enter y `onBlur` de «Monto», y «Usar este monto». Forzado: «Volver a proponer».
  - Cuándo no se pide: la facade no pide con datos incompletos (y cancela lo pendiente), con `guardando`, con `pagoRegistrado` ni con `loadingFamilia`. El pedido automático tampoco sale con el reparto editado, `reusarClave` o `pagoEnCurso` (T06, T07). `limpiarRegistro()` corre solo cuando arranca un pedido (T02e).
  - T04: el cobro rápido, `alternarInscripcion` y `cobrarInscripcion` ya no proponen ni reciben la fecha: el monto precargado llega al efecto como cualquier cambio. `errorReparto` compara la propuesta del servidor (no lo editado) con la precarga, usando el monto de ese pedido.
  - T07, reparto editado: editar cancela lo pendiente y marca el reparto como editado. Si cambia solo el monto, lo dice la línea de diferencia. Si cambian la fecha o los alumnos, o hay una aplicación de un alumno no marcado, bloquea con el motivo de la especificación. Cambiar los marcados limpia y vuelve a pedir; si estaba editado, avisa «Cambiaron los alumnos marcados: el reparto se volvió a calcular.».
  - `puedeRegistrar(monto, fecha)` exige el estado `ready`: reparto vigente, sin pedido pendiente y que cuadra. `motivoBloqueo` cubre todos los casos de la especificación (T17, T30).
  - Ubicación de los botones: «Volver a proponer» (`volver-a-proponer`) pasa a la zona del reparto de la tarjeta 1, con la tabla, la línea de diferencia y los avisos de fallo y de precarga. La tarjeta 3 queda con «Registrar pago» (`registrar-pago`) y el motivo.
  - Tabla extraída a `app-allocation-table`, con las mismas clases, caption, aria-labels y estilos móviles.
  - P05/P10/T33: con un solo alumno no hay chips. Con hermanos se muestra «Se reparte entre los alumnos marcados.», y «Quita la marca para cobrar solo a uno.» solo con 2 o más marcados. Si el grupo no carga: «No se pudo cargar el grupo familiar: el pago cubre solo a X.».
- **API nueva**:
  - `allocation.logic.ts`: `ALLOCATION_DEBOUNCE_MS`, `AllocationInput`, `allocationInput()`, `allocationKey()`, `AllocationTrigger` (`auto`/`now`/`forced`), `AppliedAllocation`, `AllocationEdit`/`AllocationField`, `AllocationStatus` + `allocationStatus()`, `allocationBlockReason()`, `allocationLine()` y `ALLOCATION_FAILED_MESSAGE`.
  - `AllocationProposalService` (alcance de componente). Señales: `applications`, `applied`, `surplus`, `pending`, `failed`, `edited` y `editsDiscarded`. Métodos: `request(input, trigger)` (devuelve si arrancó), `cancel()`, `clear(noticeIfEdited)`, `edit(cambio)` y `status(current, marked)`.
  - `AllocationTableComponent` (`app-allocation-table`): entradas `applications` y `disabled`; salida `edit`.
  - Facade, nuevo: `solicitarReparto(monto, fechaPago, disparo)`, `estadoReparto(monto, fechaPago)`, `errorFamilia`, `hayPropuesta` y `repartoRecalculado`.
  - Facade, cambios: `puedeRegistrar(monto, fechaPago)` recibe la fecha y `editarAplicacion(cambio: AllocationEdit)` recibe un objeto. `reparto`, `sobrante` y `loadingReparto` pasan a solo lectura (vienen del servicio) y `errorReparto` pasa a computed. Se quitan `proponer()`, `diferencia()` y el parámetro `fechaPago` de `precargar`, `alternarInscripcion` y `cobrarInscripcion`.
  - Componente, nuevo (protegido): `fechaPago`, `estadoReparto`, `lineaReparto`, `zonaReparto`, `proponerAhora()`, `usarMonto()` y `volverAProponer()`. Se quitan `proponer()`, `diferencia()`, `fechaIso()`, `alternarInscripcion()` (la plantilla llama a la facade) y los miembros de la tabla.
  - Spec del componente: `crearComponente(…, proponerReparto)` admite el mock como 8.º parámetro, y `EstadoFormulario` expone `facade`. Helpers nuevos: `esperarReparto` (fake timers) y `terminarMonto` (Enter).
- **Tests**:
  - Carpeta: 182 → 263 (+19 lógica, +24 servicio, +17 facade, +21 componente). `pagos/`: 801 → 882.
  - ESLint de la carpeta limpio. `tsc` de app sin errores y sin errores de spec en pagos. `bun run build` OK, solo con el aviso de presupuesto inicial (1.36 kB) que ya estaba.
  - Mutaciones comprobadas: cada una de estas hace fallar al menos un test.
    - Servicio: debounce fuera del `switchMap`; no cancelar al volver a la entrada en pantalla o a la que falló; sin dedupe de lo fallido.
    - Facade: sin las guardas T06 y T07.
    - Componente: sin el efecto; sin `(onBlur)`.
  - Los tests que pulsaban «Proponer reparto» usan fake timers. El helper `registrarUnPago` usa Enter en «Monto» (camino inmediato) para seguir sirviendo en los tests con `whenStable` o que solo fingen la fecha.
- **Expectativas que cambiaron** (por la especificación):
  - El motivo «Propón el reparto antes de registrar.» pasa a «Calculando el reparto…» (dos tests del componente).
  - `precargar` y la lectura de la cuenta ya no llaman a `proponerReparto` (T04): tres tests de la facade lo piden ahora con `solicitarReparto`, como hace la página.
  - El aviso de cuenta no leída en el cobro rápido pasa a «… Escribe el monto a mano o inténtalo de nuevo.» (T26: «Propón el reparto a mano» nombraba un botón que ya no existe).
  - T09 usa un grupo de dos alumnos (`[true, true]`): por P10, con uno solo ya no hay chips que bloquear.
  - Los `facade.reparto.set(…)` de los specs pasan a ser propuestas reales, porque el reparto ya es de solo lectura.
- **Decisiones y desvíos**:
  1. **`AllocationProposalService`, no una facade**: mismo motivo que I2 (`facade-no-cross-facade`). `estadoReparto` delega en `status()` del servicio para dejar margen en la facade (279 de 300 líneas efectivas).
  2. **«Volver a proponer» tras un resultado desconocido** (status 0 o 409 en curso): queda habilitado, como dice la especificación. Solo se suprime el pedido automático. Queda el riesgo residual de T06: con los mismos datos, si el primer intento llegó, el servidor propone otro reparto y el reenvío lleva otra clave. Pasa a seguimiento.
  3. **Sobrante en una propuesta sin editar**: el motivo del pie también dice «El monto supera en S/ X lo que deben los alumnos marcados.», no «faltan». Extiende la regla de la línea de diferencia por coherencia.
  4. **Motivo para el caso que la lista no cubría**: datos completos, sin propuesta y sin nada que se pida solo (por ejemplo, cambiar los marcados tras un resultado desconocido). Dice «Pulsa «Volver a proponer» para calcular el reparto.».
  5. **Mientras se recalcula**, la línea bajo la tabla dice «Calculando el reparto…» en vez de la diferencia con el reparto anterior, que diría «Faltan» por algo ya pedido.
  6. **Clave con los ids en el orden en que se envían** (el estable del grupo), no ordenados: con orden estable es la misma identidad, y es más exacta porque el servidor desempata por ese orden. El orden enviado no cambió.
  7. **Monto enviado a `proponerReparto`**: va redondeado al centavo, igual que el del payload. Antes iba crudo. No cambia ninguna regla.
  8. **Tras un fallo**, el reparto anterior queda a la vista pero bloqueado para esa entrada; editarlo a mano levanta el bloqueo (el cajero lo toma). «Volver a proponer» queda deshabilitado mientras hay un pedido pendiente, como el botón anterior durante la carga.
  9. **Zona del reparto**: antes del primer reparto no se ofrece «Volver a proponer» (el motivo dice «Calculando el reparto…»). Aparece con una propuesta, tras un fallo o cuando nada se pide solo. El aviso de alumnos cambiados se ve junto a la tabla recalculada y se va al editar, al volver a proponer o al limpiar.
  10. **Sin verificar en vivo**:
      - contar los POST de `reparto/proponer` por pago con los límites sin bypass (T03, objetivo ≤2);
      - el Enter del teclado móvil;
      - la zona del reparto a 375 px (I5);
      - el toast global de `proponerReparto` al fallar, duplicado con el aviso en línea (fuera de alcance, ya anotado).

### I4 — Pantalla de éxito (P03) · 2026-11-27

- **Archivos creados** (en `registrar-pago/`): `payment-receipt.logic.ts` y `payment-receipt.service.ts` (con sus specs), y `payment-receipt/payment-receipt.component.ts` + `.scss`.
- **Archivos cambiados**: `registrar-pago.facade.ts`, `registrar-pago.component.ts`, `.component.html` y los specs de facade y componente.
- **Hecho**:
  - T10: `registrar()` toma la instantánea al enviar: el payload tal cual, la etiqueta del medio, alumno + concepto + cuota de cada cargo y el pagador. Se confirma solo en el `next` de ese pedido; un envío rechazado no deja recibo.
  - Pantalla de éxito en `app-payment-receipt`, con los textos de la especificación:
    - «Pago N.º 5 registrado.»;
    - «S/ 100.00 · Efectivo · Comprobante S/N»;
    - «Cubrió: Pensión Marzo (parcial).»;
    - «Deuda vencida de Ana: S/ 550.00» o «Ana no tiene deuda vencida.».
  - Mientras llega la relectura del pagador, la línea de deuda dice «Actualizando el estado de cuenta…» (`role="status"`). Si falla, la línea no está; nunca muestra las cifras de antes del pago (T14).
  - «(parcial)» = el cargo no quedó `Pagado` en la cuenta releída. La del pagador es la relectura de `StudentAccountService` (la de I2, sin un GET más). Cada hermano cubierto se relee aparte, en paralelo, con su fallo aislado. Cerrar el recibo cancela esas lecturas; «Siguiente alumno» y elegir a otro cancelan también la del pagador.
  - Acciones (T32):
    - «Siguiente alumno» es la única principal (`success`, icono a la derecha).
    - «Descargar constancia», «Registrar otro pago» y «Cobrar inscripción» van contorneadas. «Cobrar inscripción» queda deshabilitada mientras se relee la cuenta.
    - «Ver estado de cuenta» es un `<a [routerLink]>` con `.edu-button-link--text`, en la misma pestaña y con el color del edu-button `text` (el del gemelo no llega a 4.5:1).
  - El aviso de la constancia y el voucher se proyectan sin cambios entre el resumen y las acciones, con `error-constancia`, `adjuntos-registro`, `constancia-pago` y `ver-estado-cuenta`.
- **API nueva**:
  - `payment-receipt.logic.ts`:
    - `PAYMENT_METHODS` (antes `MEDIOS` del componente) y `paymentMethodLabel(medio)`;
    - tipos `ReceiptCharge`, `ReceiptSnapshot`, `PaymentReceipt` y `ReceiptAccounts`, y la constante `RECEIPT_REFRESHING`;
    - `receiptSnapshot(payload, aplicaciones, payer)`, `receiptAmountLine(recibo)`, `receiptCoveredLine(recibo, cuentas)` y `receiptDebtLine(recibo, cuentas)`.
  - `PaymentReceiptService` (alcance de componente): `receipt`, `accounts` (ausente = leyendo, `null` = falló), `open(instantanea, paymentId)` y `clear()`.
  - `PaymentReceiptComponent` (`app-payment-receipt`):
    - entradas `paymentId` (requerida), `receipt`, `accounts`, `downloading`, `offerEnrollment` y `accountPending`;
    - salidas `nextStudent`, `download`, `anotherPayment` y `chargeEnrollment`;
    - contenido proyectado: el aviso de la constancia y el voucher.
  - data-testids nuevos: `pago-registrado`, `resumen-pago`, `deuda-tras-pago`, `siguiente-alumno` y `cobrar-inscripcion`.
  - Componente: `recibo` (protegido). Facade: sin métodos públicos nuevos (`recibo` y `reiniciarCobro` son privados).
- **Tests**:
  - Carpeta: 263 → 307 (+19 lógica, +9 servicio, +7 facade, +9 componente). `pagos/`: 882 → 926.
  - ESLint de la carpeta limpio, sin avisos. `tsc` de app sin errores y sin errores de spec en pagos.
  - `bun run build` OK, solo con el aviso de presupuesto inicial (1.36 kB) que ya estaba. Ese build encontró que `edu-select` pide `options` mutable: el componente le pasa una copia de `PAYMENT_METHODS`.
  - Mutaciones comprobadas, cada una hace fallar al menos un test: usar la cuenta del pagador mientras se relee, no cerrar el recibo, «(parcial)» siempre falso, «Cobrar inscripción» sin `disabled`, un fallo de hermano sin aislar, no abrir el recibo y no filtrar los cargos en 0.
- **Expectativas que cambiaron** (por el texto de la especificación):
  - «Pago registrado (N.º 5)» pasa a «Pago N.º 5 registrado.» (3 tests).
  - Los dos `not.toContain('Pago registrado')` pasan a `'Pago N.º 5 registrado'`: con el texto nuevo habrían pasado sin comprobar nada.
  - El enlace de cierre dice «Ver estado de cuenta» (antes «… de Ana Pérez») y el test comprueba además que abre en la misma pestaña.
  - El TestBed de la facade provee `PaymentReceiptService` (T22).
- **Decisiones y desvíos**:
  1. **`PaymentReceiptService`, no una facade**, por el mismo motivo que I2 e I3 (`facade-no-cross-facade`). La facade queda en 280 de 300 líneas efectivas, el componente en 272. `reiniciarCobro()` reúne la limpieza que repetían `iniciar`, `cobrarInscripcion`, `siguienteAlumno` y `nuevoPago`; con `recibo.clear()` era un bloque de 5 sentencias repetido (`no-repeated-blocks`).
  2. **Con varios alumnos**: «Cubrió: Valeria: Pensión Septiembre (parcial); Luis: Pensión Octubre.».
     - El nombre también va si el único alumno cubierto no es el que paga.
     - Dos hermanos con el mismo nombre de pila van con el nombre completo.
     - El cargo se nombra «Concepto Cuota», como el ejemplo, y no aparece si recibió 0 en el payload.
  3. **«(parcial)» solo cuando se sabe**: sin la cuenta releída (en vuelo o fallida), o sin el cargo en ella, no se marca. No se calcula con el saldo de antes del pago: se mide a hoy, y un pago con fecha anterior al recargo parecería parcial.
  4. **T27, nombre de la línea de deuda**: sale primero de `estudiante` de la cuenta releída (formato del servidor) y, si no lo trae, del nombre con que se eligió al alumno. T27 proponía el orden inverso, pero el `nombre` de la ruta puede venir en cualquier formato. Sin ninguno: «Deuda vencida: S/ …» o «Sin deuda vencida.».
  5. **Título**: sigue siendo el `edu-message` de éxito (`role="alert"`, como antes); solo cambia el texto. La región cortés es la línea de deuda.
  6. **«Cobrar inscripción»**: se ofrece con la cuenta aún desactualizada, deshabilitada, como pide T32. Si la relectura muestra que el pago ya la cubrió, desaparece. El host anula el clic mientras está deshabilitada.
  7. **`registrar()` sin alumno**: no envía. No se puede llegar ahí: `puedeRegistrar` ya exige alumnos marcados.
  8. **Sin verificar en vivo**:
     - la pantalla de éxito a escritorio y a 375 px (I5 la ajusta);
     - qué anuncia el lector de pantalla (alerta del título y región de la deuda);
     - contar los GET por pago con los límites sin bypass: 1 del pagador + 1 por hermano cubierto.

### I5 — Móvil y accesibilidad (P07, P09) · 2026-11-28

- **Archivos creados**: `registrar-pago/payment-fields.logic.ts` (con su spec) y `edu-ui/lib/input-number/edu-input-number.aria.spec.ts`.
- **Archivos cambiados**:
  - En `registrar-pago/`: `registrar-pago.component.ts`, `.html` y `.scss`; `registrar-pago.facade.ts`; `registrar-pago.logic.ts`; `allocation-table/allocation-table.component.scss`; los specs del componente, la facade y la lógica.
  - Fuera de la carpeta: `pagos/styles/_pagos.scss` (solo mixins nuevos), `edu-input-number.ts`, `edu-datepicker.ts` (+ spec) y `.claude/reference/eduui.md`.
- **Hecho**:
  - P07, en ≤640 px:
    - la página deja 80 px abajo;
    - `--eduui-form-field-padding-y: 0.5625rem` en `.registrar` lleva a 44 px los campos y botones edu-ui, también los de los hijos (resumen, tabla, recibo);
    - los nativos y los importes del reparto miden 44 px con texto de 16 px (sin zoom de iOS);
    - los chips miden ≥44 px y el glifo del calendario sube a 1.25rem desde el host.
  - Pie fijo (`.pie`, `data-testid="pie-registro"`) con «Registrar pago» y el motivo (máx. 2 líneas):
    - `sticky; bottom: 0`, z-index 10, hasta los bordes de la tarjeta;
    - reserva la zona del FAB (`4.5rem` + área segura derecha) y el área segura inferior;
    - se despega con un campo de la grilla enfocado (`.grilla:focus-within ~ .pie`) y en alturas ≤500 px.
  - Aviso del rechazo envuelto en `.aviso-registro` (`data-testid="aviso-registro"`), justo encima del pie, con `scroll-margin` para el encabezado y el pie. Al aparecer se centra con `scrollIntoView?.({ block: 'center' })` tras el render (`afterNextRender` en `untracked`); sin animación con `prefers-reduced-motion`, sin mover el foco.
  - P09:
    - `aria-required` en monto, fecha, medio y comprobante, y en hora/banco cuando INV-PG03 los vuelve obligatorios;
    - `aria-invalid` en el obligatorio vacío tras salir de él (`focusout` en el `label.campo`) o en el campo que nombra el `errorCode` del rechazo;
    - «Medio» recibe por `pt` `aria-labelledby` (rótulo con id `registrar-pago-medio`), `aria-required` y `aria-invalid`, sin `[invalid]`;
    - los tocados se reinician en `limpiarDatosDelPago()` (otro pago, siguiente alumno, cambiar de alumno, cobrar inscripción).
- **API nueva**:
  - `EduInputNumber` y `EduDatePicker`: entradas `ariaRequired` y `ariaInvalid` (booleanas, `false` = sin atributo), en el `<input>` interno. En el datepicker, `aria-invalid` = error propio **o** `ariaInvalid`; `aria-describedby` sigue siendo solo del error propio.
  - `registrar-pago.logic.ts`: tipos `CampoPago` y `CampoObligatorio`, y `camposObligatoriosFaltantes(datos)`. `camposFaltantes` ahora se arma desde ella, con los mismos textos y el mismo orden.
  - `payment-fields.logic.ts`: `fieldsFlaggedByServer(errorCode)`, `InvalidFieldsInput` e `invalidFields({ missing, touched, errorCode })`.
  - Facade: `codigoErrorRegistro`, que se fija y se limpia junto con `errorRegistro`. `registrar()` limpia con `limpiarRegistro()`.
  - Componente (protegidos): `invalidos` y `tocar(campo)`.
  - Mixins de `_pagos.scss`: `touch-input`, `touch-targets` y `sticky-actions($bleed)`, para F7.
- **Tests**:
  - Carpeta: 307 → 341 (+17 `payment-fields.logic`, +3 lógica, +2 facade, +12 componente). `pagos/`: 926 → 960.
  - edu-ui: input-number 3 → 6, datepicker 21 → 24.
  - ESLint de la carpeta limpio. `tsc` de app y spec sin errores. `bun run build` OK.
  - El aviso de presupuesto inicial pasa de 1.36 kB a 1.72 kB, por las entradas nuevas de edu-ui.
  - Mutaciones comprobadas: sin el reinicio de tocados, o sin el desplazamiento, fallan 3 tests.
  - El spec del componente pone un stub de `Element.prototype.scrollIntoView` en todos sus tests y lo restaura después (T19).
  - Ninguna expectativa existente cambió.
- **Decisiones y desvíos**:
  1. **Fondo del pie**: `--intranet-background-color`, como pide T16. La tarjeta no tiene fondo propio (B1), así que su «superficie» es el fondo de la página. `--surface-card` habría sido la isla blanca que B1 prohíbe.
  2. **Mapeo `errorCode` → campos**:
     - `MINIMO_NO_ALCANZADO` señala el monto;
     - `IDENTIFICACION_INCOMPLETA` señala hora y banco;
     - `OPERACION_DUPLICADA` señala banco y N.º de operación (por eso `CampoPago` incluye `operacion`, que nunca es obligatorio);
     - los códigos del reparto, de idempotencia y de configuración no señalan ningún campo.
  3. **Despegar el pie** con `.grilla:focus-within ~ .pie`, no con `:has(input:focus)`: el `input` interno de edu-ui no lo alcanza un selector con el encapsulado de la página. Enfocar «Medio» (sin teclado) también lo despega; es un costo menor.
  4. **El aviso también se centra en escritorio**: es la misma regla, y ahí casi siempre ya está a la vista.
  5. **Sin verificar en vivo**:
     - a 375 px: el alto real del pie, el FAB dentro de la banda del pie, la ausencia de scroll horizontal y el zoom de iOS;
     - el teclado de Android/iOS con el pie despegado;
     - qué anuncia el lector de pantalla en «Medio» y en los campos marcados;
     - un FAB arrastrado puede tapar el pie (fuera de alcance).

### Fix post-validate (hallazgos 1-3) · 2026-11-28

- **Archivos creados**: `registrar-pago/suggested-text-selection.ts` (P06 extraído del componente para quedar bajo `max-lines`).
- **Archivos cambiados**: `edu-datepicker.ts` (+ spec); en `registrar-pago/`: `registrar-pago.component.ts` y `.html`, `registrar-pago.facade.ts`, `registrar-pago.logic.ts` (recibe `isoLocal`, antes local del componente), `payment-receipt.logic.ts` y los specs de componente, facade y `payment-receipt.logic`.
- **Hecho**:
  1. **Fecha escrita sin aplicar**: `EduDatePicker` gana la salida aditiva `invalidDraftChange: output<boolean>()`. Emite `true` al rechazar un texto (no se entiende o fuera de min/max) y `false` cuando ese borrador se aplica, se vacía o se reemplaza con un clic; solo emite al cambiar. Seguir tecleando oculta el mensaje (como antes) pero no da el borrador por válido. En la página, `fechaBorradorInvalido` (`linkedSignal` que vuelve a `false` cuando el formulario se va) deshabilita «Registrar pago», no deja salir el pedido automático ni el inmediato del reparto, pone el motivo «Corrige la fecha del pago: no es válida.» y suma `aria-invalid` a la fecha.
  2. **Resultado desconocido (T06)**: `reusarClave` pasa a señal y la facade expone `resultadoIncierto` (= `reusarClave || pagoEnCurso`). Mientras dure:
     - `limpiarRegistro()` no borra el aviso: no lo descarta ningún pedido de reparto ni cambio de datos;
     - `solicitarReparto` no pide nada, ni forzado; «Volver a proponer» queda deshabilitado, y `editarAplicacion` no edita (la tabla queda deshabilitada);
     - bajo el aviso: el enlace al estado de cuenta (ahora también con status 0), «El pago anterior puede haberse registrado. Revisa el estado de cuenta antes de cambiar el reparto.» (`aviso-pago-incierto`; también es el motivo del pie cuando el reparto bloquea) y «Ya lo revisé: el pago no está» (`confirmar-pago-no-registrado`);
     - volver a elegir al mismo alumno (buscador, ruta o cobro rápido) no hace nada.
     - `confirmarPagoNoRegistrado()` olvida el intento (clave nueva en el próximo envío) y quita el aviso; la página pide el reparto (`now`) para retomar el flujo. Otro alumno o «Siguiente alumno» olvidan el intento antes de limpiar.
  3. **Recibo sin el nombre del pagador**: con un solo alumno cubierto, el que paga, y su cuenta aún releyéndose o fallida (o sin nombre en la línea de deuda), la línea dice «Cubrió a Valeria: Pensión Septiembre.». Con la línea de deuda nombrándolo queda igual.
- **Tests**: carpeta 341 → 358 (+10 componente, +5 facade, +2 lógica del recibo). Datepicker 24 → 30. ESLint de la carpeta limpio (componente 300 y facade 293 líneas efectivas). `tsc -p tsconfig.spec.json` sin errores en estos archivos.
- **Expectativas que cambiaron** (por el pedido):
  - Facade: «tras status 0 … solo «Volver a proponer» recalcula» ahora espera que el forzado **no** pida y que pida tras confirmar.
  - Recibo: con la cuenta en vuelo o fallida, «Cubrió: …» pasa a «Cubrió a Valeria/Ana: …» (2 en la lógica, 1 en el componente); el test «no repite su nombre» pasa a usar una cuenta releída.
- **Mutaciones comprobadas**: sin el binding de `invalidDraftChange`, con `limpiarRegistro` incondicional, sin la guarda del mismo alumno, sin la guarda de `solicitarReparto`/`puedeProponer` o con la línea del recibo sin nombre fallan entre 2 y 5 tests.
- **Desvíos y riesgo residual**:
  1. La tabla del reparto también queda deshabilitada con resultado desconocido: editarla cambia el reparto con otra clave, el mismo riesgo que «Volver a proponer».
  2. Sigue abierto: cambiar medio, comprobante u observaciones tras un resultado desconocido cambia la huella y el reenvío lleva otra clave (`claveParaEnvio`). El aviso queda a la vista, pero no se bloquea.
  3. `writeValue` del datepicker no limpia un borrador rechazado (sin cambio para otras pantallas); en esta página no hace falta, porque la fecha solo se escribe desde el propio campo.

### /validate · 2026-11-28

- **Estático**: `bun run lint` 0 errores (12 warnings, todos fuera de esta rama); `bun run build` exit 0 (budget inicial 1.36 → 1.72 kB sobre el límite, aviso preexistente); `bun run test` 5416/5419, los 3 fallos son los preexistentes del brief 978 (salones-admin ×2, crosschex-sync-banner).
- **Contract checklist**: 5 ✅, 4 ⚠️ desvíos ya decididos («sin dato», «Deuda vencida de X», frase P05 según marcados, «Volver a proponer» junto a la tabla), 1 ⚠️ en vivo (resuelto abajo salvo el FAB).
- **Revisión dinero/idempotencia**: 2 hallazgos preexistentes (fecha inválida a medio escribir; T06 tras resultado desconocido) + hueco del recibo sin nombre → corregidos (entrada anterior).
- **En vivo** (local, BE con `UseTestEnv: true` y `BypassLimits: false`, FE del worktree en :4201, admin de TEST):
  - A1-01 ✅: alumno 280 muestra «Debe S/ 800.00 · 3 cuotas vencidas (Ago., Sept., Oct.) · 1 cargo sin dato»; «Usar este monto» llena 800.00 y el reparto se propone solo y cuadra. Alumno 284: «Sin deuda vencida · Pendiente total S/ 240.00».
  - A1-02 ✅: tras el pago N.º 21 (TEST, S/ 240.00, efectivo), «Registrar otro pago» deja monto vacío, conserva Efectivo y «S/N», y la cuenta ya dice «Sin deuda pendiente.».
  - P03 ✅: «Pago N.º 21 registrado.» · «S/ 240.00 · Efectivo · Comprobante S/N» · «Cubrió: Matrícula, Inscripción.» · «Test970 no tiene deuda vencida.»; única primaria «Siguiente alumno».
  - P06 ✅ (foco por teclado): «S/N» seleccionado 0..3; ayuda «Máximo 50 caracteres.». Selección con clic de ratón y en táctil: sin verificar.
  - P09 ✅: `aria-required` en monto, fecha, medio y comprobante; «Medio» con `aria-labelledby`.
  - P10 ✅: alumno solo, sin chip. P05: sin datos de TEST con familia ≥2 (cubierto por specs).
  - P11 ✅: **1 POST `/reparto/proponer` por pago** en los 3 escenarios (meta ≤2); 1 GET de estado de cuenta tras el éxito.
  - P07 a 375 px (iframe): sin scroll horizontal (365 ≤ 375); controles edu-ui medían 43,2 px con `0.5625rem` → **corregido a `0.625rem`** en el mixin `touch-targets` (ahora 45,2 px; fecha 47,2; nativos 44 a 16 px); 80 px inferiores; pie `sticky` abajo con `padding-right` 72 px y fondo; error forzado (500 en `POST /api/pagos`) desplaza hasta el aviso, visible sobre el pie (A1-12 ✅). **FAB no renderiza dentro del iframe**: su superposición con el pie queda sin medir.
  - Errores del FE (`POST /api/sistema/errors`): solo el 500 forzado y un aviso de petición lenta; ninguna excepción de Angular.
