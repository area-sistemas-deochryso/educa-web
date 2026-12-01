---
exclusive: false
isolation: worktree
touches:
  - src/app/features/intranet/pages/admin/pagos/consistencia/**
  - src/app/features/intranet/pages/admin/pagos/services/pagos-api.service.ts
  - .claude/plan/pulido-ux-pagos.md
hot-paths: []
---

> **Origen**: Educa.API chat 991 (BE-02) · commit `05ae6ff3` (en `main` de `Educa.API`, **sin pushear ni desplegar** al 2026-11-27) · 2026-11-27
> **Repo destino**: `educa-web` (frontend, branch `main`). **Solo FE**: el contrato ya está registrado en `educa-coord/contracts/api-catalog.md`.
> **Plan**: [`plan/pulido-ux-pagos.md`](../../plan/pulido-ux-pagos.md) · mejora **A5b-P07** «Descargar lista» (aprobada 2026-11-27, salió del plan F12 por exigir BE → BE-02) · **Creado**: 2026-11-27 · **Estado**: ✅ código cerrado 2026-12-01.
> **Validación prod**: ⏳ pendiente desde 2026-12-01
> **MODO SUGERIDO**: /design → /execute → /validate (el diseño es chico: dónde va el botón y cómo se comporta mientras descarga).
> **modules**: `payments`, `ui`
> **depends_on**: brief 986 (A5b · Consistencia, tarjetas y estados, toca los mismos archivos: **cerrarlo antes** o coordinar) · **BE-02 desplegado** (ver «Bloqueo de despliegue»)
> **Worktree**: sí (`/wt-new`, con junction de `node_modules`).

---

# A5b-P07 · Botón «Descargar lista» en Consistencia

## CONTEXTO DEL CAMBIO

El BE entregó dos endpoints de exportación, uno por lista, con **los mismos filtros** que la pantalla y **sin paginar** (el servidor arma el Excel desde el mismo resultado completo que alimenta la lista, así que filas, orden y total coinciden):

| Lista (ruta FE) | Endpoint | Parámetros | Archivo |
|---|---|---|---|
| `consistencia/matriculados-sin-cargo` | `GET /api/pagos/consistencia/matriculados-sin-cargo/excel` | `anio`, `buscar`, `salonId` | `Consistencia_Matriculados_Sin_Cargo_AAAA.xlsx` |
| `consistencia/cargos-sin-matricula` | `GET /api/pagos/consistencia/cargos-sin-matricula/excel` | `anio`, `buscar` | `Consistencia_Cargos_Sin_Matricula_AAAA.xlsx` |

- Respuesta: blob `.xlsx`; **el nombre del archivo lo entrega el servidor** (`Content-Disposition`), igual que `deben/excel` y `meses-pagados/excel`.
- Política `reports` (rate limit): el llamador no debe disparar la descarga en ráfaga. 429 no se reintenta; 503 una sola vez tras `Retry-After`.
- Mismos permisos que las listas de consistencia (no hay permiso nuevo).
- Un cargo «sin dato» sale en el Excel como «sin dato (en revisión)», **nunca con importe** (`INV-PG17`, `INV-EX01`): el FE no tiene que tratarlo.
- Contrato: `educa-coord/contracts/api-catalog.md` § Pagos, entradas `consistencia/*/excel`.

## IMPACTO EN ESTE REPO

- Agregar a `pagos-api.service.ts` dos métodos con el mismo patrón que `debenExcel` / `mesesPagadosExcel` (`responseType: 'blob'`, `observe: 'response'`, `fileNameOf(res, <nombre de respaldo>)`); sin paginación en los parámetros.
- Agregar el botón «Descargar lista» en cada una de las dos listas de `consistencia/**`, reutilizando el comportamiento de «Quiénes deben» (descarga, estado «Descargando…», error con mensaje que dice qué hacer, botón deshabilitado mientras descarga).
- El botón usa **los filtros vigentes** de la pantalla (`anio`, `buscar`, y `salonId` solo en matriculados sin cargo), no los de la última página cargada.
- Con la lista vacía: decidir en `/design` si el botón se deshabilita o descarga el archivo con su mensaje «No hay … para este filtro» (el BE lo genera igual).
- Cumplir R1-R8 y a11y (objetivo de 44 px, nombre accesible) como el resto de F12; el botón convive con las tarjetas móviles de A5b-P01 (brief 986).
- Tests nuevos: servicio (URL, parámetros sin `page`/`pageSize`, nombre de archivo) y facade (estado de descarga, error).

## Pre-work

1. Leer `plan/pulido-ux-pagos.md`: fila A5b-P07 en «Decisiones de mejoras» y BE-02 en «Pedidos de BE» (pasar BE-02 a «Entregado» y A5b-P07 a «En curso/Hecha» al cerrar).
2. Leer cómo `quienes-deben.facade.ts` maneja la descarga y copiarlo, no reinventarlo.
3. `educa-coord/invariants/pagos.md` (`INV-PG17`, `INV-EX01`), `reference/design-system.md`, `reference/a11y.md`.
4. Entorno: local contra BBDD de TEST (`UseTestEnv: true`). La API pública de prod es de solo lectura.

## Bloqueo de despliegue

El commit `05ae6ff3` está en `main` de `Educa.API` pero **no pusheado ni desplegado**. Hasta que BE-02 esté en el ambiente contra el que se verifica, el botón da 404. Para verificar en local, correr el BE de `main` (`dotnet run --launch-profile https`). **No** mergear el FE a producción antes del deploy del BE (deploy = cadena completa: primero BE, después FE).

## Out of scope

- Cambiar filtros o paginación de las listas; cambios de BE o de contrato.
- Las demás mejoras de A5b (cubiertas por el brief 986).

## Regla de parada

Si hace falta un parámetro, columna o permiso que el endpoint no tiene, **no se parchea en el FE**: se registra como pedido de BE nuevo y se avisa al usuario.

## Criterio de cierre

- [ ] Botón «Descargar lista» en las dos listas, con los filtros vigentes, estado de descarga y error accionable.
- [ ] Verificado en vivo (BE local de `main`, BBDD de TEST) a escritorio y a 375 px: el archivo descargado tiene las mismas filas y el mismo total que la lista para el mismo filtro.
- [ ] `lint`, `build` y tests en verde; tests nuevos para servicio y facade.
- [ ] Plan actualizado (BE-02 entregado, A5b-P07 resuelta).

---

## Cierre (2026-12-01)

- Decisión del usuario: con lista vacía el botón se deshabilita y una línea al lado explica por qué.
- Verificado en local (BE `main`, BBDD de TEST): filas del Excel = lista (sin filtro, con búsqueda, cargos sin matrícula); 375 px en iframe.
- Pendiente post-deploy: clic real en «Descargar lista» en ambas listas (archivo y nombre con año). BE-02 se despliega **antes** que este FE.
- No comparado: contenido celda a celda del Excel.
- 3 tests fallan igual en `main`: `crosschex-sync-banner` (1) y `salones-admin` (2).
- Doc-watch `reference/design-system.md`: descartado, sin patrón nuevo.
