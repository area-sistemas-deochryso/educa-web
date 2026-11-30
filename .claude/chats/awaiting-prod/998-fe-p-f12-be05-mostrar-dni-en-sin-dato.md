# 998 — P-F12 FE: mostrar el DNI bajo el nombre en «Sin dato»

> **Origen**: educa-coord chat 997 (BE-05) · commit `57774e4c` en `chat/997-dni-sin-dato` de `Educa.API` · 2026-11-30
> **Repos afectados**: `educa-web` (este brief). El BE ya está hecho en código; **requiere el deploy de `Educa.API` con el commit `57774e4c` antes de ver el DNI en producción**.
> **Creado**: 2026-11-30 · **Estado**: ✅ código listo · ⏳ validación prod pendiente.
> **Validación prod**: ⏳ pendiente desde 2026-11-30
> **MODO SUGERIDO**: `/execute`
> **exclusive**: `false`
> **modules**: `payments`
> **depends_on**: brief 985 (F11, pantalla «Sin dato») y deploy del BE de 997.
> **touches**:
>   - `educa-web`: pantalla «Sin dato» de pagos (fila del alumno), su modelo de respuesta y sus tests.

## CONTEXTO DEL CAMBIO

`GET /api/pagos/sin-dato` ahora trae `dni` en cada fila de `filas.data[]` (contrato en `educa-coord/contracts/api-catalog.md`):

- Tipo `string | null`: los **8 dígitos completos** (`INV-D01`). `null` si el alumno no tiene DNI legible.
- Aditivo: el front actual sigue funcionando sin cambios.
- La caja de búsqueda «Nombre o DNI» **ya funciona de verdad**: un texto de 8 dígitos busca por DNI (también en «¿Quiénes deben?» y su Excel). Antes devolvía «Sin resultados» sin avisar.

## IMPACTO EN ESTE REPO

- Mostrar el DNI **bajo el nombre** del alumno en cada fila de «Sin dato». Si `dni` es `null`, no mostrar nada (sin guion ni «sin DNI»).
- Verificar que el texto de ayuda de la búsqueda («Nombre o DNI») sea cierto también en «¿Quiénes deben?».
- Un homónimo del mismo salón o de otro salón debe quedar distinguible a simple vista.

## Pre-work

- Leer el contrato de `sin-dato` y `deben` en `educa-coord/contracts/api-catalog.md`.
- Brief 985 (F11) dejó la pantalla preparada para este campo.

## Criterio de cierre

- [x] El DNI se ve bajo el nombre; con `dni = null` no se muestra nada. (En vivo: 10 filas con DNI; el caso `null` solo por test unitario, TEST no tiene alumnos sin DNI.)
- [x] Buscar un DNI de 8 dígitos encuentra al alumno en «Sin dato» y en «¿Quiénes deben?». (En vivo contra TEST con `78231838`: 1 resultado en cada lista.)
- [ ] Verificado en vivo contra TEST con dos alumnos homónimos. **Pendiente**: los 10 alumnos de «Sin dato» en TEST tienen nombres distintos; verificar en `/verify` cuando haya un homónimo.

## Hallazgos del chat

- `SinDatoFila.dni: string | null`; las interfaces «Sin dato» se movieron a `data/models/pagos-sin-dato.models.ts` porque `pagos.models.ts` estaba en el límite de `max-lines` (300).
- Tabla: DNI bajo el nombre (`.alumno__texto` / `.alumno__dni`); tarjetas móviles: campo «DNI» solo si hay valor.
- Validación: lint 0 errores, build OK, `pagos/` 1097/1097. Suite completa: 3 tests fallan en `attendances/crosschex-sync-banner` y `classrooms/salones-admin`; **ya fallaban en el checkout principal sin estos cambios** (no relacionados).
- Requiere el deploy de `Educa.API` con `57774e4c` para ver el DNI en producción.
