# Navegar con un `edu-drawer` montado puede colgar la pestaña

> Repo: educa-web
> Path: src/app/shared/edu-ui/lib/drawer/**, src/app/features/intranet/pages/admin/pagos/pagos-shell/pagos-nav.component.ts, src/app/core/helpers/view-transition-guard.ts
> Found: 2026-12-10, brief 1027
> Severity: medium

Dentro de un iframe a 375 px, una navegación con view transition mientras el `edu-drawer` sigue en el DOM deja el hilo principal colgado (100 % reproducible; sin cajón o sin view transitions no pasa). jsdom no lo detecta.
En el menú de Pagos, elegir una pantalla ya está resuelto (cierra el cajón y después navega), pero «atrás» del navegador con el cajón abierto sigue colgando en el iframe.
No se reprodujo en una ventana real a ancho de escritorio. No se probó en una ventana angosta real ni en un teléfono, ni en otros cajones o diálogos de la app.
