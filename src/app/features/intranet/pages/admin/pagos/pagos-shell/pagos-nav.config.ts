// #region Types
export type PagosScreen =
	| 'panel'
	| 'deben'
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
	id: 'panel' | 'cobrar' | 'revisar' | 'preparar';
	/** Con `titled: false` es solo el nombre accesible de la lista: no se dibuja como título. */
	label: string;
	/** El primer grupo («Panel de cobranza») va suelto, sin título visible. */
	titled: boolean;
	screens: NavScreen[];
}

export interface ScreenHeader {
	icon: string;
	title: string;
	subtitle: string;
}
// #endregion

/**
 * Las pantallas agrupadas por lo que la persona va a hacer (propuesta B del rediseño de navegación, 2026-12-24):
 * el panel va suelto y primero; «Cobrar», «Revisar» y «Preparar el año» reemplazan al reparto anterior de «Operación» y
 * «Configuración» (F12·F5, 2026-11-27). Las rutas no cambian, solo las etiquetas; la única ruta nueva es `deben`.
 * Qué ve cada rol no cambia: los permisos viven en la ruta padre, no acá.
 */
export const NAV_GROUPS: NavGroup[] = [
	{
		id: 'panel',
		label: 'Resumen',
		titled: false,
		screens: [{ value: 'panel', label: 'Panel de cobranza', icon: 'pi pi-chart-pie' }],
	},
	{
		id: 'cobrar',
		label: 'Cobrar',
		titled: true,
		screens: [
			{ value: 'deben', label: 'Quiénes deben', icon: 'pi pi-users' },
			{ value: 'registrar', label: 'Registrar pago', icon: 'pi pi-plus-circle' },
			{ value: 'estado-cuenta', label: 'Estado de cuenta', icon: 'pi pi-file' },
		],
	},
	{
		id: 'revisar',
		label: 'Revisar',
		titled: true,
		screens: [
			{ value: 'meses-pagados', label: 'Meses pagados', icon: 'pi pi-table' },
			{ value: 'sin-dato', label: 'Cargos por confirmar', icon: 'pi pi-question-circle' },
			{ value: 'consistencia', label: 'Matrícula y cargos', icon: 'pi pi-exclamation-triangle' },
		],
	},
	{
		id: 'preparar',
		label: 'Preparar el año',
		titled: true,
		screens: [
			{ value: 'configurar-anio', label: 'Configurar año', icon: 'pi pi-cog' },
			{ value: 'importar', label: 'Importar desde Excel', icon: 'pi pi-upload' },
			{ value: 'fichas', label: 'Fichas de inscripción', icon: 'pi pi-id-card' },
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
	deben: {
		icon: 'pi pi-users',
		title: 'Quiénes deben',
		subtitle: 'Alumnos con cuotas vencidas a una fecha, con su deuda',
	},
	registrar: {
		icon: 'pi pi-plus-circle',
		title: 'Registrar pago',
		subtitle: 'Anota un pago que ya recibiste (banco, transferencia o colegio)',
	},
	'meses-pagados': {
		icon: 'pi pi-table',
		title: 'Meses pagados',
		subtitle: 'Qué cuotas pagó cada alumno de un salón, a hoy o a un corte',
	},
	'estado-cuenta': {
		icon: 'pi pi-file',
		title: 'Estado de cuenta',
		subtitle: 'Consulta lo que debe y lo que pagó un alumno. Para cobrar usa «Registrar pago»',
	},
	'sin-dato': {
		icon: 'pi pi-question-circle',
		title: 'Cargos por confirmar',
		subtitle: 'Cargos que vienen del arranque y no sabemos si se deben o ya se pagaron',
	},
	fichas: {
		icon: 'pi pi-id-card',
		title: 'Fichas de inscripción',
		subtitle: 'Los datos del postulante y su familia, copiados del papel, hasta que se promueva a estudiante',
	},
	consistencia: {
		icon: 'pi pi-exclamation-triangle',
		title: 'Matrícula y cargos',
		subtitle: 'Revisa que cada matriculado tenga sus cargos, y que no haya cargos de alumnos que ya no están matriculados',
	},
	'configurar-anio': {
		icon: 'pi pi-cog',
		title: 'Configurar año',
		subtitle: 'Parámetros, montos y cronograma del año, y la generación de sus cargos',
	},
	importar: {
		icon: 'pi pi-upload',
		title: 'Importar desde Excel',
		subtitle: 'Saldos, pagos anteriores y descuentos desde la plantilla de Excel',
	},
};
