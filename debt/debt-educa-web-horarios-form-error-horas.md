# El formulario de horarios no dice por qué las horas son inválidas

> Repo: educa-web
> Path: src/app/features/intranet/pages/admin/schedules/components/horarios-form-dialog/**, src/app/features/intranet/pages/admin/schedules/services/horarios-form.store.ts
> Found: 2026-12-04, brief 1006
> Severity: low

Con una hora fuera de 07:00–17:00, un rango invertido o un bloque de más de 4 h, «Crear» queda deshabilitado sin ningún mensaje.
El store ya calcula el motivo (`horaInicioError` y `horaFinError` en `SchedulesFormStore`), pero no llega al diálogo y nadie lo muestra junto a los campos de hora.
