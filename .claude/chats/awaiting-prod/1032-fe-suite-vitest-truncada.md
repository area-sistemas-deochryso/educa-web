---
exclusive: false
isolation: worktree
touches:
  - vite.config.ts
  - package.json
  - src/test-setup.ts
  - debt/debt-educa-web-vitest-suite-truncada.md
hot-paths: []
---

> **Repo destino**: `educa-web` (frontend, branch `main`). Abrir el chat nuevo en este repo.
> **Plan**: — (deuda `debt/debt-educa-web-vitest-suite-truncada.md`, severidad high) · **Chat**: 1 · **Creado**: 2026-12-11 · **Estado**: ✅ cerrado localmente 2026-12-11.
> **Validación prod**: ⏳ pendiente desde 2026-12-11 — el primer run de CI después del push debe pasar `Test (with coverage)`, `Coverage floors` y `Build`.

---

# La suite de tests se corta con exit 0 sin correr todos los specs

## OBJETIVO
Que `vitest run` ejecute todos los specs o termine con código distinto de 0. Hoy puede dar un verde falso.

## MODO SUGERIDO
`/investigate` (encontrar la causa) → `/execute` → `/validate`. La causa no se conoce: no arrancar por el fix.

## PRE-WORK OBLIGATORIO
- `debt/debt-educa-web-vitest-suite-truncada.md`.
- `vite.config.ts` (bloque `test`), `src/test-setup.ts`, `.github/workflows/ci.yml`.

## ALCANCE
- Reproducir y aislar la causa del corte.
- Corregirla en la configuración o en el spec que la provoque.
- Si no se puede corregir: que el corte falle de forma visible (por ejemplo, comparando los archivos ejecutados contra los que hay en disco).
- Averiguar si CI también se corta.

## TESTS MÍNIMOS
- Una corrida completa muestra el resumen final y `Test Files` coincide con la cantidad de `src/**/*.spec.ts` en disco (550 al 2026-12-11).
- Con un test que falla a propósito, la corrida completa termina con código distinto de 0 (revertirlo después).

## IMPLEMENTATION DETAIL (ADR-0006)
Observado el 2026-12-11 durante el cierre del brief 1029:
- `npx vitest run --maxWorkers=2` sobre 550 specs: terminó con **exit 0**, sin resumen `Test Files`, tras ~132 archivos. El log (5771 líneas) no tiene ningún mensaje de heap, crash de worker ni excepción no capturada: se corta en seco después de un `✓`. Había ~2,5 GB de RAM libres.
- En esa misma corrida, `admin component aplica imports-error` falló por tiempo (22 s). En lote tarda 1,8 s y pasa.
- Los mismos 550 archivos en 14 lotes de 40, `--maxWorkers=2`: 550/550 archivos y 6030 tests en verde, todos con resumen. Tarda algo más de 10 min.
- La carpeta `admin/pagos` sola (85 archivos) corre completa. La deuda registraba que el 2026-12-04 también se cortaba: ya no se reproduce con esa carpeta.
- Cortes anteriores según la deuda: 57 de 539, 135 de 548, y 153 de 221 en `pages/admin/`. El punto de corte varía, así que no parece un spec puntual.
- CI (`.github/workflows/ci.yml`) corre `npm run test:coverage` y después `node scripts/check-coverage-floors.mjs`. **No verificado** si en CI se corta ni si ese script lo detectaría.

## APRENDIZAJES TRANSFERIBLES
- Equipo con 15,3 GB de RAM: medir antes de lanzar la suite, una sola corrida a la vez y con tope de workers.
- Un comando de más de 10 min pasa a segundo plano: lanzar la corrida por lotes con `run_in_background`.
- Para los lotes, llamar `node ./node_modules/vitest/vitest.mjs run <archivos>` (evita el límite de largo de línea de `npx` en Windows).
- En Git Bash `node` no queda en el PATH: en PowerShell, `fnm env --shell powershell | Out-String | Invoke-Expression`.
- Al limpiar el worktree, el junction `node_modules` lo tiene que borrar el usuario con `!`; los permisos se lo bloquean al agente.
- La línea de F12-bis en `maestro.md` todavía dice «pendiente `/wt-merge`» para el 1029; ya está mergeado (`02e2ccd0`).

## REGLAS OBLIGATORIAS
- No tocar `package-lock.json`, `ci.yml` ni `netlify.toml` sin preguntar.
- No bajar umbrales de cobertura ni saltear specs para que la corrida termine.
- Commits en inglés, Conventional Commits, **sin `Co-Authored-By`**.

## FUERA DE ALCANCE
- Arreglar tests lentos o refactorizar specs que no causen el corte.
- Cambiar de runner.

## VALIDACIÓN FINAL
- Suite completa en una sola corrida, con resumen y el total de archivos correcto.
- `npm run lint`, `npm run typecheck:spec` y build en verde.

## CRITERIOS DE CIERRE
- [x] Causa identificada y escrita (o descartes documentados si no aparece).
- [x] La corrida completa ya no puede dar verde sin haber corrido todo.
- [x] Estado de CI verificado (en rojo; la relación con este bug se confirma post-push).
- [x] Deuda actualizada o eliminada.
- [x] Brief movido y commit único con código + brief + maestro.

## RESULTADO (2026-12-11)

### Causa
1. `@analogjs/vite-plugin-angular` fija en modo test `pool: 'vmThreads'` e `isolate: false` (no figura en `vite.config.ts`).
2. `vmThreads` retiene ~60 MB por archivo de spec. Con 2 workers, el `vmMemoryLimit` por defecto queda por encima del heap de V8 (4144 MB) y el worker nunca se recicla.
3. Cada worker muere con `ERR_WORKER_OUT_OF_MEMORY` a los ~66 archivos.
4. Vitest 4.0.17 no reporta esa muerte: el event loop se vacía y Node sale con 0, sin resumen.

Reproducción rápida: forzar `resourceLimits.maxOldGenerationSizeMb: 500` en los workers y correr `src/app/core/` con `--vmMemoryLimit=8GB` → 18 de 84 archivos, exit 0.

### Fix
- `vite.config.ts`: `vmMemoryLimit: '1GB'`.
- `scripts/vitest-truncated-run-guard.ts`: reporter que fuerza exit 1 si la corrida empezó y no terminó. Un `--reporter` por CLI reemplaza la lista y lo desactiva.

### Medición (`--coverage --maxWorkers=2`)
550/550 archivos, 6030 tests, 5,4 min, RSS pico 4,2 GB (antes ~7 GB), 35 threads, 0 errores. Pisos de cobertura en verde.

### CI
Leído sin sesión (sin logs). Último verde: run #164 (2026-10-21). Run #188 (`b4a4742`): `Test (with coverage)` en verde y `Coverage floors` en rojo, compatible con una corrida cortada que no escribe `coverage-summary.json`. **Inferido, no confirmado con logs**; se confirma con la primera corrida de CI después del push.

## COMMIT MESSAGE sugerido
`fix(tests): stop the full vitest run from passing when it is cut short`

## CIERRE
Preguntar si alguna vez vio en CI un verde con menos tests de los esperados.
