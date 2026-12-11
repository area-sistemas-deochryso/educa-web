# Cargas y mutaciones comparten el mismo flag de loading

> Repo: educa-web
> Path: src/app/features/intranet/pages/admin/classrooms/services/salones-admin.facade.ts, src/app/features/intranet/pages/profesor/final-classrooms/services/profesor-final-salones.facade.ts, src/app/features/intranet/pages/admin/users/services/usuarios-data.facade.ts, src/app/features/intranet/pages/admin/users/services/usuarios-crud.facade.ts
> Found: 2026-12-11, brief 1017
> Severity: low

Si una carga termina mientras una mutación sigue en curso, apaga el loading que también usa la mutación (`loading` en salones admin y usuarios; `aprobacionesLoading` en las aprobaciones de salones admin y profesor).
Por eso esas cargas no se migraron a `createLoader`.
