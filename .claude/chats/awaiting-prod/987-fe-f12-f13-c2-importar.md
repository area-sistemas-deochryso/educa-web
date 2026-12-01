---
exclusive: false
isolation: worktree
touches:
  - src/app/features/intranet/pages/admin/pagos/importacion/**
  - .claude/plan/pulido-ux-pagos.md
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend, branch `main`). **Solo FE**: sin cambios de BE ni de contratos.
> **Plan**: [`plan/pulido-ux-pagos.md`](../../plan/pulido-ux-pagos.md) (F12) · **Fase**: F13 — C2 · Importar · **Creado**: 2026-11-27 · **Estado**: ✅ implementado y validado 2026-12-01.
> **Validación prod**: ⏳ pendiente desde 2026-12-01.
> **MODO SUGERIDO**: /design → /execute → /validate — `/design` primero porque hay decisiones de diseño por mejora; luego `/execute` y `/validate`.
> **modules**: `payments`, `ui`
> **depends_on**: F3, F4, F5, F7 (verificar que esas fases estén cerradas antes de arrancar)
> **Worktree**: sí (`/wt-new`, con junction de `node_modules`). Levantar FE/BE para verificar en vivo no se hace en el checkout principal.

---

# F12 · F13 — C2 · Importar

## Objetivo

Que importar un archivo sea claro: en el móvil cada fila como tarjeta con su estado y sus acciones, un error de vista previa con «Reintentar», el archivo elegido a la vista, y las filas sin resolver explicadas con la posibilidad de deshacer.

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

- **C2-P01** — En el móvil, cada fila del archivo como tarjeta con su estado, su detalle y sus acciones
- **C2-P02** — Error de la vista previa: qué hacer y un botón «Reintentar»
- **C2-P03** — Mostrar el archivo elegido, no «Ningún archivo seleccionado»
- **C2-P04** — Filas sin resolver que no tienen a quién elegir: decirlo, poder deshacer y explicar el «0»
- **C2-P06** — Paginador y selector de año con nombre, y objetivos de 44 px

**Hallazgos 🟠 que esta fase debe cerrar**: C2-01.

### Notas de F2 para esta fase
- En la verificación **nunca se confirma una importación** que cambie datos distintos de los de TEST; la vista previa es solo lectura.
- C2-P06 toca el paginador y el selector de año compartidos, ya corregidos en F4.
- C2-P07 (tildes) y C2-P05 (contraste) se resolvieron en F3 y F4.

## Out of scope

- Cualquier mejora que no esté en la lista de arriba (aunque aparezca en el artifact): sin aprobación explícita no entra.
- Cambios de BE, contratos y reglas de dinero (recargo, mínimo, reparto, anulación, corte).
- Mejoras aprobadas de **otras fases** (si se cruzan, coordinar por brief; un archivo, un agente).
- Los pedidos de BE (BE-02, BE-03, BE-04): están fuera del plan.

## Regla de parada

Si una mejora de esta fase exige BE o un contrato, **no se implementa**: se registra como pedido de BE en «Decisiones de mejoras» y se avisa al usuario. Si una propuesta rozara lo que un rol ve u opera más allá de lo ya decidido, parar y preguntar.

## Criterio de cierre

- [x] Cada mejora de la lista implementada, o con su razón registrada si se descartó al investigar.
- [x] El 🟠 C2-01 resuelto a 375 px: estado, detalle y acciones de cada fila a la vista.
- [x] Verificado en vivo con la misma observación que detectó el hallazgo, a escritorio y a 375 px, con antes y después.
- [x] `lint`, `build` y tests en verde; tests nuevos para la lógica que cambió.
- [x] Sin cambios fuera del alcance; `Qué NO cambia` respetado (verificado con el rol afectado).
- [x] Plan y maestro actualizados al cerrar (estado de la fase).

## Siguiente

La fase siguiente del plan según su `depends_on` (ver tabla de fases) y, al final, Fcierre (990).

---

## Notas de ejecución (ADR-0006: el *cómo* descubierto, 2026-12-01)

El artifact de la página no se pudo leer («artifact not found»): manda el documento de hallazgos.

| Mejora | Diseño |
|---|---|
| C2-P01 | ≤ 640 px: `importacion-tarjetas` sobre `app-record-card`; las acciones de fila viven en `importacion-acciones-fila`, compartido con la tabla. |
| C2-P02 | Sin vista previa y con error: `app-error-state` (anunciado, foco en «Reintentar»). Con vista previa vigente (error al confirmar) queda el mensaje de antes. |
| C2-P03 | Input nativo oculto + botón «Elegir archivo» / «Cambiar archivo» + nombre elegido (conservar `input.value` fallaba al cancelar el diálogo). |
| C2-P04 | «Deshacer» (recalcula solo si la vista previa vigente ya no trae la fila), texto en filas sin candidatos, pie que explica las sin resolver y el «0». |
| C2-P06 | Nombre del selector de año por `pt`; 44 px **acotados a esta pantalla** (el paginador compartido no se cambia para el resto de la intranet). |

---

## Notas de ejecución (ADR-0006: el *cómo* descubierto, 2026-12-01)

El artifact de la página no se pudo leer («artifact not found»): manda el documento de hallazgos.

| Mejora | Diseño |
|---|---|
| C2-P01 | ≤ 640 px: `importacion-tarjetas` sobre `app-record-card`; las acciones de fila viven en `importacion-acciones-fila`, compartido con la tabla. |
| C2-P02 | Sin vista previa y con error: `app-error-state` (anunciado, foco en «Reintentar»). Con vista previa vigente (error al confirmar) queda el mensaje de antes. |
| C2-P03 | Input nativo oculto + botón «Elegir archivo» / «Cambiar archivo» + nombre elegido (conservar `input.value` fallaba al cancelar el diálogo). |
| C2-P04 | «Deshacer» (recalcula solo si la vista previa vigente ya no trae la fila), texto en filas sin candidatos, pie que explica las sin resolver y el «0». |
| C2-P06 | Nombre del selector de año por `pt`; 44 px a ≤ 640 px (convención del módulo) y solo en esta pantalla: el paginador compartido no cambia para el resto de la intranet. |

### Validación (2026-12-01)

- `vitest` de `importacion/` 43/43 · `ng lint` 0 errores (sin warnings propios) · `ng build --configuration development` OK.
- En vivo (local `:4202` + BE `:5139`, `UseTestEnv=True`, admin), solo vista previa, nunca se confirmó. Archivo sintético armado en la página (CSV con nombre `.xlsx`).
- 375 px: tarjetas con estado, detalle y acciones; sin scroll lateral; botones 46-49 px, chips 44, paginador 44×44, selector de año 49 con nombre. «Deshacer» conserva el foco. Error 500 forzado → «Reintentar» enfocado → recupera.
- 1179 px: tabla igual que antes, con el texto nuevo de filas sin candidatos y el pie explicado.
- No verificado en vivo: filas con candidatos (selector «Elige el alumno») y «Resultado» (exigiría confirmar).
- La pestaña se congeló una vez durante un script que pulsaba «Reintentar» y esperaba dentro de la propia evaluación; repetida la secuencia paso a paso no se reprodujo. Causa sin determinar.
### Cierre (2026-12-01)

- Suite completa 5604/5604, lint 0 errores, build de producción OK (avisa bundle inicial 2.06 kB sobre el presupuesto de 1 MB; no se comparó contra `main`).
- Fuera de alcance, por decisión del usuario: se corrigieron en commit aparte (`40c458b4`) 3 specs que ya fallaban en `main` (banner CrossChex y menú de periodo de salones).
- Queda para probar en prod/TEST: selector «Elige el alumno» con candidatos, bloque «Resultado» y «Reintentar» a mano a 375 px.
- «Antes y después»: el «antes» es la medición de la auditoría (§4 de hallazgos), no se volvió a medir.

## ⚠️ Docs flagged for review (skipped)

<!-- doc-watch-skipped -->

| Doc | Disparador |
|---|---|
| `reference/design-system.md`, `reference/a11y.md` | `pagos/importacion/*.scss` y `*.html` |
| `reference/state-management.md` | `importacion.facade.ts` |
| `reference/testing.md` | specs nuevos y corregidos |
| coord `invariants/asistencia.md`, `invariants/estructura-academica.md` | solo specs (CrossChex, salones) |
