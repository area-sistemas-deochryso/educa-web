---
exclusive: false
isolation: worktree
touches:
  - src/app/features/intranet/pages/admin/pagos/configurar-anio/**
  - .claude/plan/pulido-ux-pagos.md
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend, branch `main`). **Solo FE**: sin cambios de BE ni de contratos.
> **Plan**: [`plan/pulido-ux-pagos.md`](../../plan/pulido-ux-pagos.md) (F12) · **Fase**: F14 — C1 · Configurar año · **Creado**: 2026-11-27 · **Estado**: ✅ implementado y validado 2026-12-01.
> **Validación prod**: ⏳ pendiente desde 2026-12-01
> **MODO SUGERIDO**: /design → /execute → /validate — `/design` primero porque hay decisiones de diseño por mejora; luego `/execute` y `/validate`.
> **modules**: `payments`, `ui`
> **depends_on**: F3, F4, F5 (verificar que esas fases estén cerradas antes de arrancar)
> **Worktree**: sí (`/wt-new`, con junction de `node_modules`). Levantar FE/BE para verificar en vivo no se hace en el checkout principal.

---

# F12 · F14 — C1 · Configurar año

## Objetivo

Que configurar un año no deje cambios a la deriva: una barra fija con los cambios sin guardar («Revisar cambios» y «Descartar» siempre a mano), mensajes que dicen por qué no se puede guardar, una explicación de los cargos que «nacen sin dato» y un solo «Volver a cargar todo» si falla la carga.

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

- **C1-P01** — Una barra fija con los cambios sin guardar: «Revisar cambios» y «Descartar» siempre a mano
- **C1-P02** — Parámetros: decir por qué no se puede guardar y no corregir en silencio
- **C1-P04** — En la vista previa, explicar qué son los cargos que «nacen sin dato»
- **C1-P06** — Si falla la carga, un solo «Volver a cargar todo» y el paso 4 sigue bloqueado

**Hallazgos 🟠 que esta fase debe cerrar**: ninguno (resuelve 🟡/⚪).

### Notas de F2 para esta fase
- C1-P02: se explica por qué no se puede guardar, pero **no se corrige ningún valor en silencio ni se tocan las reglas de dinero** (parámetros de recargo y mínimo).
- C1-P01 es un componente nuevo (barra fija) que escucha el estado «sin guardar» de las tres secciones.
- En la verificación nada se guarda ni se genera fuera de la BBDD de TEST.

## Out of scope

- Cualquier mejora que no esté en la lista de arriba (aunque aparezca en el artifact): sin aprobación explícita no entra.
- Cambios de BE, contratos y reglas de dinero (recargo, mínimo, reparto, anulación, corte).
- Mejoras aprobadas de **otras fases** (si se cruzan, coordinar por brief; un archivo, un agente).
- Los pedidos de BE (BE-02, BE-03, BE-04): están fuera del plan.

## Regla de parada

Si una mejora de esta fase exige BE o un contrato, **no se implementa**: se registra como pedido de BE en «Decisiones de mejoras» y se avisa al usuario. Si una propuesta rozara lo que un rol ve u opera más allá de lo ya decidido, parar y preguntar.

## Criterio de cierre

- [x] Cada mejora de la lista implementada, o con su razón registrada si se descartó al investigar.
- [x] Ningún cambio sin guardar queda fuera de la vista; cada bloqueo de guardado explica su causa; verificado a escritorio y a 375 px con estados forzados.
- [x] Verificado en vivo con la misma observación que detectó el hallazgo, a escritorio y a 375 px, con antes y después. _(El «antes» es la observación de F1, no se volvió a medir; el «después» sí.)_
- [x] `lint`, `build` y tests en verde; tests nuevos para la lógica que cambió.
- [x] Sin cambios fuera del alcance; `Qué NO cambia` respetado (verificado con el rol afectado). _(Solo con Administrador; Director no se probó.)_
- [x] Plan y maestro actualizados al cerrar (estado de la fase).

## Siguiente

La fase siguiente del plan según su `depends_on` (ver tabla de fases) y, al final, Fcierre (990).

---

## Diseño (/design, 2026-12-01)

> El artifact de la página no se pudo leer (404); manda el documento de hallazgos (§4 y §8).

- **P01**: barra `sticky` al pie de `.configurar-anio` (mixin `pagos.sticky-actions`, que ya reserva el hueco del FAB). La alimenta el `sinGuardar` que la página ya deriva; una entrada por sección con cambios. Montos y Cronograma: «Revisar cambios» (llama a `revisar()` y lleva a la revisión) y «Descartar» (con la confirmación actual). Parámetros: **pendiente de decisión** (hoy no tiene revisión ni descarte).
- **P02**: los dos montos pasan de `edu-input-number` a texto con parser propio (admite 0). Motivo: `[min]="0"` cambia «-3» a «0.00» sin avisar y con `locale="en-US"` «5,5» se lee como 55. Error por campo con `aria-invalid` / `aria-describedby` y motivo bajo «Guardar parámetros». Sin cambios en las reglas de dinero.
- **P04**: texto bajo los totales de la vista previa cuando `nacenSinDato > 0`; redactarlo contra `INV-PG14` / `INV-PG17`.
- **P06**: un solo «Volver a cargar todo» en la página; se quitan los tres por sección. Recarga solo las secciones en error, para no pisar ediciones en las demás. `bloqueoGeneracion` bloquea el paso 4 también con error en Montos o Cronograma.

## Resultado (2026-12-01)

- Decisión del usuario: Parámetros en la barra = «Ir a guardar» + «Descartar» con confirmación.
- Validación: 5622 tests, lint sin errores (12 avisos ajenos), build correcto.
- En vivo (local, BBDD de TEST, perfil `http`, FE del worktree en 4200): campos vacío y «-3» marcados con motivo; barra con tres secciones, «Revisar cambios» lleva a la revisión con foco, «Descartar» confirma y devuelve el foco al título; vista previa 2026 (2,604 / 1,422 sin dato) con la explicación; con GET a 500, un solo «Volver a cargar todo» y paso 4 bloqueado. Única petición no-GET observada: la vista previa. Nada se guardó ni se generó.
- A 375 px: la barra medía 412 de 600 px con botones de 34 px; corregida a 191 px, botones de 47 px, sin desborde.
- No verificado en vivo: tema claro, rol Director, Capacitor.
- Pendiente post-deploy: barra con el teclado abierto y FAB movido por el usuario.
- Doc-watch (2026-12-01): marcados `context/domain.md`, `reference/a11y.md`, `reference/design-system.md` y `reference/testing.md`; se añadió B17 a `design-system.md`, los otros tres sin cambios.
- Fuera de alcance, sin arreglar: `edu-input-number` con `locale="en-US"` lee «5,5» como 55; revisar las demás pantallas que lo usan.
