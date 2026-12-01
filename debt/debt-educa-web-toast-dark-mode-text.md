# Texto de los avisos emergentes ilegible en modo oscuro

> Repo: educa-web
> Path: src/app/shared/edu-ui/lib/toast/**, src/app/shared/components/toast-container/**
> Found: 2026-12-01, brief 989
> Severity: medium

En modo oscuro, el título y el detalle de los avisos emergentes salen en negro sobre fondo oscuro.
El texto no declara color propio y hereda el de `body` (computado `rgb(0, 0, 0)` con `.dark-mode`).
