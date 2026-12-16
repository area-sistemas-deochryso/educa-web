# `/dev-log` — override de `educa-web`

> Override de `~/.claude/commands/dev-log.md`. Solo deltas: cada sección de abajo reemplaza a la del mismo nombre en el global (o se suma si no existe). Todo lo no listado sale del global.

## Override por proyecto

`<repo>/.claude/commands/dev-log.md` puede:

- Listar flows / planes típicos a chequear primero.
- Documentar convención de fase del proyecto (`F1/F2` vs `Step N` vs custom).
- Agregar secciones específicas (ej: en educa-web, "Despliegues" si aplica; en app-fgame, "Carril A movimientos").
- Apuntar a scripts locales que ya midan progreso por fase (`progress.sh`).
- Cambiar el path default de persistencia (ej: `.claude/track-dev-log/` en proyectos con convención `.claude/`).

## Referencias

- Distinto a `educa-web/.claude/commands/daily-report.md` (audiencia: jefe; lenguaje: negocio; escala: 25/50/75/100 deploy-evidence).
- Comandos hermanos: [`/progress`](progress.md), [`/queue`](queue.md), [`/triage`](triage.md), [`/end`](end.md).
