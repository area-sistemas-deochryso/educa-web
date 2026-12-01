---
exclusive: false
isolation: worktree
touches:
  - src/app/data/models/pagos-carga-inicial.models.ts
  - src/app/features/intranet/pages/admin/pagos/matricula-oferta/**
  - .claude/plan/pulido-ux-pagos.md
hot-paths: []
---

> **Origen**: Educa.API chat 992 (BE-03) · commit `7f17187c` (en `main` de `Educa.API`, **sin pushear ni desplegar**) al 2026-11-27 · 2026-11-27
> **Repo destino**: `educa-web` (frontend, branch `main`). **Solo FE**: el contrato ya está registrado en `educa-coord/contracts/api-catalog.md`.
> **Plan**: [`plan/pulido-ux-pagos.md`](../../plan/pulido-ux-pagos.md) · mejora **C3-P04** «Ver cuánto se va a cobrar antes de generar» (aprobada 2026-11-27, opción A; salió del plan F12 por exigir BE → BE-03) · **Creado**: 2026-11-27 · **Estado**: ✅ hecho en código (2026-12-01).
> **Validación prod**: ⏳ pendiente desde 2026-12-01 (requiere BE-03 desplegado antes que el FE).
> **MODO SUGERIDO**: /design → /execute → /validate (el diseño es chico: cómo se muestra el importe por concepto en la oferta de matrícula).
> **modules**: `payments`, `ui`
> **depends_on**: brief 989 (F15 · C3 oferta de matrícula: toca los mismos archivos, **cerrarlo antes**) · **BE-03 desplegado** (ver «Bloqueo de despliegue»)
> **Worktree**: sí (`/wt-new`, con junction de `node_modules`).

---

# C3-P04 · Mostrar el importe por concepto en la vista previa de la oferta de matrícula

## CONTEXTO DEL CAMBIO

El administrador debe ver **cuánto se va a cobrar** antes de pulsar «Generar». El BE entregó el dato (brief 992): cada elemento de `porConcepto[]` de la vista previa trae ahora `importeBase` y `vencimiento`, calculados por el mismo código que luego genera los cargos (`INV-EX01`: lo que se muestra es lo que se crea). El FE **no calcula nada**: solo presenta.

Contrato (`POST /api/pagos/cargos/generar/alumno/vista-previa`, y también la vista previa general `.../generar/vista-previa`):

```
porConcepto[{ concepto, aCrear, yaExisten, importeBase?: number | null, vencimiento?: string | null }]
```

Semántica a respetar:

- `importeBase` es el **monto base**: sin recargo ni ajustes (`INV-PG07`). No decir «total» ni «a pagar»; decir «importe» o «monto base».
- Se informa también para lo que `yaExisten` (es el importe vigente del año y nivel).
- `null` si: varía por nivel o por cuota, no hay monto del año (`SIN_MONTO`, ya viene en `omitidos[]`), o no hay dato. **Nunca mostrar 0 ni «S/ 0.00» por un `null`**: mostrar nada o un texto de apoyo.
- `vencimiento` es **siempre `null` para matrícula e inscripción** (no tienen cuota, `INV-PG05`). En la oferta por alumno no hay vencimiento que mostrar: no inventar «sin vencimiento» como si fuera un dato del colegio, salvo que `/design` decida un texto de apoyo.
- Sin parámetros del año no hay `porConcepto` (el diálogo ya muestra el motivo en `omitidos[]`).
- Cambio **aditivo**: `aCrear`, `yaExisten` y `crearEsperados` no cambian; la idempotencia y el `409` de vista previa desactualizada siguen igual.

## IMPACTO EN ESTE REPO

- Ampliar el modelo del concepto de la vista previa en `pagos-carga-inicial.models.ts` con `importeBase` y `vencimiento` **opcionales** (el FE debe tolerar un BE que aún no los envía: `undefined` = no mostrar).
- Mostrar el importe junto a cada concepto en la vista previa de `matricula-oferta/**` (componente y facade), con formato de moneda del proyecto (S/), sin romper las dos puertas de matrícula ni el resumen.
- Decidir en `/design`: dónde va el importe (en la fila del concepto vs. en el resumen), qué texto cuando es `null`, y si se suma un total estimado (solo si todos los conceptos a crear traen importe; si no, no sumar).
- Cumplir R1-R8 y a11y (contraste, nombre accesible) como el resto de F12; verificar a 375 px.
- Tests nuevos: modelo/facade (importe presente, `null`, ausente por BE viejo) y render del componente.

## Pre-work

1. Leer `plan/pulido-ux-pagos.md`: fila C3-P04 en «Decisiones de mejoras» y BE-03 en «Pedidos de BE» (pasar BE-03 a «Entregado» y C3-P04 a «Hecha» al cerrar).
2. Leer el cierre del brief 989 (F15) para no pisar sus decisiones de jerarquía y textos (C3-P08).
3. `educa-coord/invariants/pagos.md` (`INV-PG07`, `INV-PG14`, `INV-EX01`), `reference/design-system.md`, `reference/a11y.md`.
4. Entorno: local contra BBDD de TEST (`UseTestEnv: true`). La API pública de prod es de solo lectura.

## Bloqueo de despliegue

El commit `7f17187c` de BE-03 está en `main` de `Educa.API` pero **no está pusheado ni desplegado**. Hasta entonces el campo no llega y el FE debe verse igual que hoy (sin importes). Para verificar en local, correr el BE con ese cambio (`dotnet run --launch-profile https`). **No** mergear el FE a producción antes del deploy del BE (deploy = cadena completa: primero BE, después FE).

## Out of scope

- Mostrar recargos, descuentos o el total «a pagar»; reglas de dinero; cambios de BE o de contrato.
- Pensión y la vista previa por año de `configurar-anio` (`generar-cargos.*`): el importe por concepto puede venir `null` si varía por nivel; solo se toca si `/design` lo decide, sin ampliar alcance.

## Regla de parada

Si hace falta otro campo (p. ej. importe por nivel, o recargo) que el endpoint no trae, **no se calcula en el FE**: se registra como pedido de BE nuevo y se avisa al usuario.

## Criterio de cierre

- [x] Importe por concepto visible en la vista previa de la oferta de matrícula, con `null`/ausente tratado sin mostrar «S/ 0.00».
- [x] Verificado en vivo (BE local con BE-03, BBDD de TEST) a escritorio y a 375 px: el importe mostrado coincide con el `montoBase` del cargo realmente generado.
- [x] Con un BE que aún no envía los campos, la pantalla se ve y funciona como antes.
- [x] `lint`, `build` y tests en verde; tests nuevos.
- [x] Plan actualizado (BE-03 entregado, C3-P04 resuelta).

---

## Ejecución (2026-12-01)

**Decisiones (usuario)**: sin total; importe solo en lo que «se crea» (en lo que «ya existe» el monto vigente puede no ser el del cargo creado). `null`/ausente no muestra nada. Nota «Importe base, sin recargos ni descuentos» solo si hay algún importe. `vencimiento` se modela y no se muestra.

**Cambios**: `ConteoConcepto` (+`importeBase?`, `vencimiento?`), `importeVisible`/`hayImportes` en `matricula-oferta.logic.ts`, columna en el componente, tests.

**Validación**: lint 0 errores, build OK, 520 archivos de test en verde.

**En vivo** (BE local `main` con BE-03, `UseTestEnv: true`): vista previa 320.50 / 155.00 = `montoBase` de los cargos 124 y 125 generados (alumno TEST id 282). A 375 px (iframe de ese ancho) sin desbordes. Puerta probada: pestaña de estudiantes del salón; el alta de usuario usa el mismo componente y no se recorrió. «Ya existe» y BE sin los campos: cubiertos por tests, no en vivo.

**Datos de TEST que quedaron**: en INICIAL 3 AÑOS A 2027 (Sede Principal) los alumnos «PUERTA B TEST-F9» (con 2 cargos) y «ALTA PRUEBA TEST-F8» (sin cargos).

**Pendiente**: desplegar BE-03 antes de publicar el FE.
