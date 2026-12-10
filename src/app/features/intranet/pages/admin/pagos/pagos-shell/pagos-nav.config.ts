// #region Types
export type PagosScreen =
	| 'panel'
	| 'registrar'
	| 'meses-pagados'
	| 'estado-cuenta'
	| 'sin-dato'
	| 'fichas'
	| 'consistencia'
	| 'configurar-anio'
	| 'importar';

export interface NavScreen {
	/** Primer segmento de la ruta hija. */
	value: PagosScreen;
	label: string;
	icon: string;
}

export interface NavGroup {
	id: 'operacion' | 'configuracion';
	label: string;
	screens: NavScreen[];
}

export interface ScreenHeader {
	icon: string;
	title: string;
	subtitle: string;
}
// #endregion

/**
 * Las pantallas en dos grupos (T-05): «Operación» es la gestión diaria; «Configuración», lo que se prepara o se revisa
 * contra la configuración del año (consistencia entre matrícula y cargos, parámetros del año, importación). El
 * nombre y el reparto los decidió el usuario en el diseño de F12·F5 (2026-11-27). Qué ve cada rol no cambia: los
 * permisos viven en la ruta padre, no acá.
 */
export const NAV_GROUPS: NavGroup[] = [
	{
		id: 'operacion',
		label: 'Operación',
		screens: [
			{ value: 'panel', label: 'Panel de cobranza', icon: 'pi pi-chart-pie' },
			{ value: 'registrar', label: 'Registrar pago', icon: 'pi pi-plus-circle' },
			{ value: 'meses-pagados', label: 'Meses pagados', icon: 'pi pi-table' },
			{ value: 'estado-cuenta', label: 'Estado de cuenta', icon: 'pi pi-file' },
			{ value: 'sin-dato', label: 'Sin dato', icon: 'pi pi-question-circle' },
			{ value: 'fichas', label: 'Fichas', icon: 'pi pi-id-card' },
		],
	},
	{
		id: 'configuracion',
		label: 'Configuración',
		screens: [
			{ value: 'consistencia', label: 'Consistencia', icon: 'pi pi-exclamation-triangle' },
			{ value: 'configurar-anio', label: 'Configurar año', icon: 'pi pi-cog' },
			{ value: 'importar', label: 'Importar', icon: 'pi pi-upload' },
		],
	},
];

/** Encabezado por pantalla. Es uno solo y vive en el shell (design-system B12); solo cambian sus textos. */
export const SCREEN_HEADERS: Record<PagosScreen, ScreenHeader> = {
	panel: {
		icon: 'pi pi-chart-pie',
		title: 'Panel de cobranza',
		subtitle: 'Cuántos alumnos están al día y cuánto dinero falta cobrar',
	},
	registrar: {
		icon: 'pi pi-plus-circle',
		title: 'Registrar pago',
		subtitle: 'Para anotar un pago hecho en el banco, por transferencia o en el colegio',
	},
	'meses-pagados': {
		icon: 'pi pi-table',
		title: 'Meses pagados',
		subtitle: 'Qué cuotas pagó cada alumno de un salón, a hoy o a un corte',
	},
	'estado-cuenta': {
		icon: 'pi pi-file',
		title: 'Estado de cuenta',
		subtitle: 'Todo lo que debe y lo que ha pagado un alumno, en un solo lugar',
	},
	'sin-dato': {
		icon: 'pi pi-question-circle',
		title: 'Sin dato',
		subtitle: 'Cargos que el sistema no sabe si se pagaron: no cuentan como deuda',
	},
	fichas: {
		icon: 'pi pi-id-card',
		title: 'Fichas de inscripción',
		subtitle: 'Los datos del postulante y su familia, copiados del papel, hasta que se promueva a estudiante',
	},
	consistencia: {
		icon: 'pi pi-exclamation-triangle',
		title: 'Consistencia',
		subtitle: 'Matriculados que no tienen cargos y cargos de alumnos que no están matriculados',
	},
	'configurar-anio': {
		icon: 'pi pi-cog',
		title: 'Configurar año',
		subtitle: 'Parámetros, montos y cronograma del año, y la generación de sus cargos',
	},
	importar: {
		icon: 'pi pi-upload',
		title: 'Importar',
		subtitle: 'Saldos, pagos anteriores y descuentos desde la plantilla de Excel',
	},
};
