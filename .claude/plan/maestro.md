# Plan Maestro — Orden y Dependencias

> **Inicio**: 2026-04-14 · **Última limpieza**: 2026-09-22
> **Principio rector**: "Features primero — el enforcement y la arquitectura son valiosos solo si soportan funcionalidad real."
> **Scope**: solo trabajo FE-only. BE-only → [`Educa.API/.claude/plan/maestro.md`](../../../Educa.API/.claude/plan/maestro.md). Cross-repo → [`educa-coord/plans/maestro.md`](../../../educa-coord/plans/maestro.md).
> **Historial**: todos los planes 100% cerrados (BAudit2 12/12, BAudit3 6/6, xP79, xP107, xP22/43/53, etc.) se movieron a [`history/planes-cerrados.md`](../history/planes-cerrados.md) en esta limpieza (2026-09-22).

<!-- INDEX:START -->
| Key | Plan | Estado | Notas |
|-----|------|--------|-------|
| F1 | Enforcement de Reglas | ~95% | F1-F3 ✅ · F4 parcial (F4.4-F4.5 🔒) · F5 bloqueado por Plan 4 BE |
| F5 | Consolidación Frontend | ⏳ 0% | Tras Plan 4 BE |
| F8 | Design Patterns Backend | Incremental | Al tocar módulos |
| F9 | Design Patterns Frontend | Incremental | Al tocar módulos |
| F10 | [Motion system](motion-system.md) | 🟡 En progreso — F1-F4 (935-938), F3b (939) F5 (940) y F6 (941, elemento compartido) ✅ en `awaiting-prod/` | F1 tokens → F2 fade de entrada (CSS) · F3 `animate.*` → F4 micro-interacciones |
| F11 | [Motion expresivo](motion-expresivo.md) | ✅ CERRADO (2026-11-20) — F1-F9 (943-951) verificadas en local con BBDD de prueba (brief 952); fix colateral `34dea88b` (panel de `edu-autocomplete`) | F1 fundaciones → F2 botón · F3 campos · F4 filas · F5 toast · F6 acordeón · F7 modal → F8 · F9 slide |
| F12 | [Pulido UX de pagos](pulido-ux-pagos.md) | 🟡 En progreso (2026-11-26) — F1 (975) ✅ 2026-11-27; F2 (976) ✅ 2026-11-27: decisiones consolidadas y fases definidas (F3…F15 + Fcierre, briefs 977-990); F3 (977) ✅ 2026-11-27 (lenguaje y formato comunes, ver `closed/`); F4 (978) ✅ 2026-11-27 (componentes y contraste compartidos, en `awaiting-prod/`) | F1 auditoría → F2 alineación → F3-F5 compartidos (lenguaje/formato, componentes/contraste, navegación) → F6-F15 por página (por severidad) → Fcierre re-medición |
| xP41 | → Correlation Hub (coord) | ver P41 en coord (F4/F6 diseñadas, briefs 848-851; F5 materializado) | puede tocar FE — ver maestro coord |
| xP50 | FE cohesion & coupling refactor (coord) | ✅ CERRADO (2026-09-25) — F1-F3a-F3b ✅ · F4 ❌ descartado | Service move + email consolidation |
<!-- INDEX:END -->

---

## Inventario de planes FE

> Planes BE-only y cross-repo están referenciados acá. Detalle histórico de todos los cerrados en [`history/planes-cerrados.md`](../history/planes-cerrados.md).

| Key | Plan | Estado |
|-----|------|--------|
| F1 | Enforcement de Reglas | ~95% completo |
| F5 | Consolidación Frontend | Bloqueado por Plan 4 BE |
| F8 | Design Patterns Backend | Incremental |
| F9 | Design Patterns Frontend | Incremental |
| F10 | Motion system (animaciones y transiciones) | 🟡 ~95% — F1-F4, F3b, F5 y F6 ✅ en awaiting-prod; falta validación manual y evaluar F (librería) |
| F11 | Motion expresivo | ✅ CERRADO (2026-11-20) — F1-F9 verificadas en local (brief 952) |
| F12 | Pulido UX de pagos (todos los roles) | 🟡 En progreso 2026-11-26 — F1 (975) ✅; F2 (976) ✅ 2026-11-27; F3 (977) ✅; F4 (978) ✅ 2026-11-27 (`awaiting-prod/`); F5 (979) ✅ 2026-11-27 (`awaiting-prod/`); F6 (980) ✅ 2026-11-28 (`awaiting-prod/`, ya en `main`); F7 (981) ✅ 2026-11-28 (`awaiting-prod/`, ya en `main`); F8 (982) ✅ 2026-11-30 (`awaiting-prod/`, ya en `main`); F9 (983) ✅ 2026-11-30 (`awaiting-prod/`, ya en `main`); A3-P04 (996) ✅ 2026-11-30 (`awaiting-prod/`, ya en `main`); F10 (984) ✅ 2026-11-30 (`awaiting-prod/`, ya en `main`); F11 (985) ✅ 2026-11-30 (`awaiting-prod/`, ya en `main` local, sin pushear); 998 (DNI en «Sin dato», FE) ✅ en `awaiting-prod/`; F12 (986) ✅ 2026-11-30 (`awaiting-prod/`, ya en `main`); F13 (987) ✅ 2026-12-01 (`awaiting-prod/`, ya en `main`); F14 (988) ✅ 2026-12-01 (`awaiting-prod/`, ya en `main`); F15 (989) ✅ 2026-12-01 (`awaiting-prod/`, ya en `main`); C3-P04 (995) ✅ 2026-12-01 (`awaiting-prod/`, desplegar BE-03 antes que el FE; ya en `main`); Fcierre (990) ✅ 2026-12-02 (`awaiting-prod/`, solo documentación; el plan se cierra al verificarse con `/verify-prod`; pendiente `/wt-merge`) |
| xP41 | Correlation Hub (coord) | → ver maestro coord |
| xP50 | FE cohesion & coupling refactor (coord) | ✅ CERRADO (2026-09-25) |

---

## 📋 Cola priorizada

**Horarios sin plan (sync coord 2026-12-04)**: 1005 (vista unificada de asistencia del estudiante), 1006 (exactitud de la grilla y carga de horarios admin) y 1007 (importación de horarios por nombre y plantilla) ✅ en `awaiting-prod/`, sin plan FE; de 1006 surgieron las tasks xrepo 1008-1010 (coord `awaiting-prod/`). Todo ya en `origin/main` (merges `f464a361`, `fb3d8622`, `3335b945`; verificado 2026-12-14).

**Cargas con `createLoader` sin plan (2026-12-05)**: 1012 (helper `createLoader` + 3 pilotos) y 1014 (lote 1: 20 facades, 38 loaders) ✅ en `awaiting-prod/`, ya en `origin/main` (`ece1eb12`, `638ee0b9`; verificado 2026-12-14). **1015** (lote 2) ✅ cerrado 2026-12-07, mergeado en `main` local (`a92bba69`): helper con opción `toast` (`1725c0a9`) + 11 facades / 34 loaders, solo cargas de facades con WAL. **1017** (lote 3) ✅ 2026-12-11 en `awaiting-prod/`, mergeado en `main` local (`8ab62487`): 8 facades / 23 loaders; 4 descartados. **1033** (`BaseCrudFacade`: `loadAll` y `refreshItemsOnly`, 3 loaders) ✅ 2026-12-11 en `awaiting-prod/`, mergeado (`0a12f058`). **1034** (salones admin y aprobaciones) y **1035** (usuarios) ✅ 2026-12-11: `saving` propio separado del `loading` de cargas, cargas migradas a `createLoader`; ambos en `awaiting-prod/` y mergeados (`f4c34899`, `7a83f32f`). Con eso se cerró la deuda del loading compartido y no queda derivado sin brief en esta línea. **Verificación local 2026-12-12** (BBDD de prueba, sin mutar salvo el alta de 1035): 1012, 1033, 1034 (solo carga), 1035 (carga, búsqueda y alta con matrícula), 1014 (correos, diagnóstico, bandeja, pagos) y 1017 (admin, profesor y estudiante vía «ver como») sin errores ni spinner pegado; sin probar: vouchers de 1014, diálogo de estudiantes del profesor. Esto **no** cierra los `/verify` (miden producción). Hallazgo BE aparte: brief **1037** en `Educa.API/.claude/chats/open/` («ver como» no se resuelve en permisos de salud).

**Buscadores con tope de largo sin plan (2026-12-14)**: 1042 ✅ en `awaiting-prod/` (brief en `educa-coord`), commit `5fb4acf6` en `main` local sin push. `SEARCH_MAX_LENGTH = 200` + `clampSearch()` en `core/helpers/search.utils.ts`, aplicado en 18 services y `maxlength="200"` en 15 buscadores que viajan al servidor. Origen: 404 de IIS por `maxQueryString` 2048 (brief 1039 F5). Decisión de ops registrada: IIS debería responder 414/400 (la config es del usuario). Falta verificar en prod pegando 3000 caracteres en el buscador de usuarios.

**Suite de tests sin plan (2026-12-11)**: 1032 (la corrida completa de Vitest se cortaba con exit 0 porque los workers se quedaban sin memoria) ✅ en `awaiting-prod/`, mergeado en `main` local (`53263d74`). Falta confirmar que el primer CI después del push pase `Coverage floors`.

**`open/` vacío (2026-12-07)**; 1015 cerrado. Historial al 2026-10-26: 852 (piloto de Signal Forms, P70 F4) ✅ cerrado localmente 2026-10-28 → `awaiting-prod/` (decisión: adoptar para formularios nuevos, ver `reference/signal-forms.md`). 847 (bucle de POST `/vista`, P110 F14) ✅ cerrado 2026-10-20, mergeado y en `origin/main` (`36a7cb70`). Resto de la cola vacío — todos los planes Tier 0 (BAudit2, BAudit3) cerraron en 2026-09-22. `xP50` (todas sus fases FE) cerró completo el 2026-09-25. Siguientes candidatos:

1. **F12** — [Pulido UX de pagos](pulido-ux-pagos.md). Puesto en el tope por pedido del usuario (2026-11-26). 🟡 **En progreso**: **975** (F1) ✅ cerrado 2026-11-27; **976** (F2, alineación y priorización) ✅ cerrado 2026-11-27: las 92 mejoras aprobadas (87 en fases, 5 transversales) y 3 pedidos de BE fuera del plan (BE-02, BE-03, BE-04 → briefs **991, 992, 993** en `educa-coord/chats/closed/`), orden aprobado por el usuario. Fases (orden de ejecución; no quedan briefs en `open/`): ~~977 F3 lenguaje y formato~~ ✅ cerrado 2026-11-27 · ~~978 F4 componentes y contraste compartidos~~ ✅ 2026-11-27 (`awaiting-prod/`, ya en `main`) · ~~979 F5 navegación en dos grupos~~ ✅ 2026-11-27 (`awaiting-prod/`) · ~~980 F6 A1 Registrar pago~~ ✅ 2026-11-28 (`awaiting-prod/`, ya en `main`) · ~~981 F7 A2 Estado de cuenta (crea el patrón de tarjeta móvil)~~ ✅ 2026-11-28 (`awaiting-prod/`, ya en `main`) · ~~**982** F8 A4 Meses pagados~~ ✅ 2026-11-30 (`awaiting-prod/`, rama `chat/982-fe-f12-f8-a4-meses-pagados`, ya en `main`) · ~~**983** F9 A3 Panel~~ ✅ 2026-11-30 (`awaiting-prod/`, rama `chat/983-fe-f12-f9-a3-panel-cobranza`, ya en `main`) · ~~**984** F10 E1 Mis pagos~~ ✅ 2026-11-30 (`awaiting-prod/`, rama `chat/984-fe-f12-f10-e1-mis-pagos-estudiante`, ya en `main`) · ~~**985** F11 A5a Sin dato~~ ✅ 2026-11-30 (`awaiting-prod/`, ya en `main` local, sin pushear) · ~~998 DNI en «Sin dato»~~ ✅ (`awaiting-prod/`) · ~~986 F12 A5b Consistencia~~ ✅ 2026-11-30 (`awaiting-prod/`) · ~~**987** F13 C2 Importar~~ ✅ 2026-12-01 (`awaiting-prod/`, ya en `main`) · ~~**988** F14 C1 Configurar año~~ ✅ 2026-12-01 (rama `chat/988-fe-f12-f14-c1-configurar-anio`, `awaiting-prod/`, ya en `main`) · ~~**989** F15 C3 Oferta de matrícula~~ ✅ 2026-12-01 (`awaiting-prod/`, ya en `main`) · ~~**995** C3-P04 importe por concepto en la oferta de matrícula~~ ✅ 2026-12-01 (`awaiting-prod/`, BE-03 desplegado, ya en `main`) · ~~**990** Fcierre (re-medición)~~ ✅ 2026-12-02 (`awaiting-prod/`, pendiente `/verify-prod` y `/wt-merge`; el plan se cierra al verificarse). Un brief por fase. Sin aprobación explícita no entra ninguna mejora.
2. **F12-bis** — [Densidad y legibilidad de pagos](pulido-ux-pagos-2-densidad.md). F1-F5 ✅ (1016, 1025, 1026, 1027, 1028), sin verificar en prod. Las dos correcciones de la re-medición (`pulido-ux-pagos-hallazgos.md` §11) ✅: tablas a 1024-1150 px (F5-02 y F5-03, 2026-12-10, brief **1030**, `awaiting-prod/`) y cajón móvil que abre en el grupo actual (F5-01, 2026-12-11, brief **1029**, `awaiting-prod/`, ya en `main`). Falta verificar en prod y probar en un teléfono real.
3. **xP41** — puntero `educa-coord`. F4b (849), F6b (851) y F6d (866) ✅ en `origin/main`; solo resta `/verify-prod`
4. **F1 F4.4-F4.5** (INV-T*, INV-M* tests) — bloqueado por Plan 2/B BE
5. **F5** (Consolidación FE) — bloqueado por Plan 4 BE

---

## 🔧 Hallazgos Cowork pendientes

- ⏳ **F-010 FE** — auto-abrir dialog de edición admin desde deep-link cross-role. Depende de F-011 BE desplegado.

Historial: ver [`claude-cowork/reporte-cowork-2026-05-19.md`](../claude-cowork/reporte-cowork-2026-05-19.md).

---

## Bloqueos activos

| Si cierro… | Desbloqueo… |
|------------|-------------|
| Plan 2/B (state machines BE) | Plan 1 F4.4 (INV-T* tests) |
| Plan 3 F3.5 (diseño UI matrícula) | Plan 3 F4 (implementación matrícula) |
| Plan 3 F4 (matrícula) | Plan 1 F4.5 (INV-M*) |
| Carril B sustancialmente | Plan 10 F1+ (flujos alternos completo) |

---

## Carriles (contexto histórico)

### Carril A — Features ✅ CERRADO (2026-04-16)

Plan 6 completado. 1321 tests.

### Carril D — Confiabilidad sistémica

→ Cerrados: Plan 15 F1-F2 ✅, Plan 16 F1 ✅, Plan 12 F1 ✅, Plan 10 P0 ✅.

### Carril B — Deuda técnica

→ BE-only: Plan 2/B (state machines), Plan 2/C (split >300 ln), Plan 4 (consolidación BE).

### Carril C — Diferido

→ Esperando decisiones arquitectónicas.
