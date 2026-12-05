# La suite de tests se corta con exit 0 sin ejecutar todos los specs

> Repo: educa-web
> Path: src/**/*.spec.ts, vite.config.ts
> Found: 2026-12-04, brief 1007
> Severity: high

En local, `vitest run` termina con código 0, sin resumen ni reporte JSON, tras 57 de 539 archivos de spec (`--maxWorkers=2`).
La carpeta `admin/pagos` sola hace lo mismo (52 de 83), también en `main` sin cambios. Puede dar un verde falso; CI no verificado.

Visto de nuevo el 2026-12-05 (brief 1014): suite completa cortada en 135 de 548, `pages/admin/` en 153 de 221. Los 68 restantes pasan solos: no es un spec puntual. Mientras tanto, correr por carpetas y contar los archivos del resumen contra `find src -name '*.spec.ts'`.
