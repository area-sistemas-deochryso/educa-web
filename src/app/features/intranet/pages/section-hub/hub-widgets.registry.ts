import type { Type } from '@angular/core';

type WidgetLoader = () => Promise<Type<unknown>>;

/**
 * Clave de bloque → loader lazy (dynamic import) del widget. Única fuente de los widgets: la consumen los hubs
 * (`HUB_WIDGETS`) y el inicio de los roles administrativos (admin-home). Componentes standalone sin inputs.
 */
export const BLOCK_WIDGET_LOADERS = {
	pagos: () => import('./widgets/pagos-hub-widget.component').then((m) => m.PagosHubWidgetComponent),
	asistencia: () => import('./widgets/asistencia-hub-widget.component').then((m) => m.AsistenciaHubWidgetComponent),
	ayuda: () => import('./widgets/ayuda-hub-widget.component').then((m) => m.AyudaHubWidgetComponent),
	monitoreo: () => import('./widgets/monitoreo-hub-widget.component').then((m) => m.MonitoreoHubWidgetComponent),
	diagnostico: () => import('./widgets/diagnostico-hub-widget.component').then((m) => m.DiagnosticoHubWidgetComponent),
	permisos: () => import('./widgets/permisos-hub-widget.component').then((m) => m.PermisosHubWidgetComponent),
	comunicacion: () => import('./widgets/comunicacion-hub-widget.component').then((m) => m.ComunicacionHubWidgetComponent),
	academico: () => import('./widgets/academico-hub-widget.component').then((m) => m.AcademicoHubWidgetComponent),
	personas: () => import('./widgets/personas-hub-widget.component').then((m) => m.PersonasHubWidgetComponent),
} satisfies Record<string, WidgetLoader>;

export type BlockWidgetKey = keyof typeof BLOCK_WIDGET_LOADERS;

/**
 * Widgets opcionales de cada hub (entre el hero y las páginas). Clave `${moduloId}|${group.label}`.
 * Sin entrada = sin widget. Monitoreo no está: su hub ya tiene datos propios.
 */
export const HUB_WIDGETS: Record<string, WidgetLoader> = {
	'administrador|Pagos': BLOCK_WIDGET_LOADERS.pagos,
	'administrador|Asistencia': BLOCK_WIDGET_LOADERS.asistencia,
	'administrador|Ayuda': BLOCK_WIDGET_LOADERS.ayuda,
	'administrador|Comunicación': BLOCK_WIDGET_LOADERS.comunicacion,
	'administrador|Académico': BLOCK_WIDGET_LOADERS.academico,
	'administrador|Diagnóstico': BLOCK_WIDGET_LOADERS.diagnostico,
	'administrador|Permisos': BLOCK_WIDGET_LOADERS.permisos,
	'administrador|Personas': BLOCK_WIDGET_LOADERS.personas,
};
