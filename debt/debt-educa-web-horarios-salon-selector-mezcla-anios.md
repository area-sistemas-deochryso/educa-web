# El selector de salón de horarios mezcla años

> Repo: educa-web
> Path: src/app/features/intranet/pages/admin/schedules/services/horarios-options.store.ts, src/app/shared/utils/periodo-academico.utils.ts
> Found: 2026-12-04, brief 1007
> Severity: medium

`filtrarPorPeriodoAcademico` filtra por sección (regular/verano) e ignora el año que recibe.
`salonesOptions` incluye salones activos de todos los años y su label no lleva año, así que el formulario muestra opciones repetidas.
