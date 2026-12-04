# El backend acepta horarios de sábado y domingo que la grilla no muestra

> Repo: educa-web
> Path: src/app/features/intranet/pages/admin/schedules/components/schedule-weekly-grid/**
> Found: 2026-12-04, brief 1007
> Severity: low

La grilla y el formulario solo manejan lunes a viernes, pero la API admite los días 1-7.
Un horario de fin de semana creado por otra vía queda activo y no se puede ver ni archivar desde la vista «Por salón».
