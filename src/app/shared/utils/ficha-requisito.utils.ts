// #region Imports
import { FICHA_PERIODO } from '@data/models';
import type { FichaPeriodo } from '@data/models';
import { rutaMatriculaFicha, rutaMatriculaFirmar } from './matricula-routes';
// #endregion

/**
 * Aviso de «ficha firmada» al cobrar (xrepo-125 F12, INV-PG29). Con el requisito activo, el servidor rechaza el cobro
 * (`POST /api/pagos` y `POST /api/mis-pagos/intentos`) con `400 FICHA_FIRMA_REQUERIDA` y la lista de lo que falta.
 * Los tipos viven aquí y no en los modelos compartidos: solo los usan las pantallas de cobro.
 */

export const CODIGO_FICHA_FIRMA_REQUERIDA = 'FICHA_FIRMA_REQUERIDA';

/** Lo que el servidor devuelve al personal: el alumno y la ficha que falta (`fichaId` nulo = aún no se abrió). */
export interface FaltanteFichaStaff {
	estudianteId: number;
	estudiante: string;
	anio: number;
	periodo: FichaPeriodo;
	fichaId: number | null;
}

/** Lo que el servidor devuelve al estudiante: solo año y periodo, sin dato alguno de la ficha (INV-PG17, INV-PG21). */
export interface FaltanteFichaEstudiante {
	anio: number;
	periodo: FichaPeriodo;
}

/** Forma mínima del error HTTP; `data` llega sin validar, por eso cada campo se comprueba antes de usarlo. */
export interface ErrorFichaRequerida {
	status?: number;
	error?: { errorCode?: string; data?: { faltantes?: unknown } | null } | null;
}

export const esFichaFirmaRequerida = (err: ErrorFichaRequerida | null | undefined): boolean =>
	err?.status === 400 && err.error?.errorCode === CODIGO_FICHA_FIRMA_REQUERIDA;

const esPeriodo = (v: unknown): v is FichaPeriodo => v === FICHA_PERIODO.Verano || v === FICHA_PERIODO.Regular;
const esEntero = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);

function filas(err: ErrorFichaRequerida | null | undefined): Record<string, unknown>[] {
	const faltantes = err?.error?.data?.faltantes;
	if (!Array.isArray(faltantes)) return [];
	return faltantes.filter((f): f is Record<string, unknown> => typeof f === 'object' && f !== null);
}

/** Sin repetidos: el mismo alumno, año y periodo no se lista dos veces aunque varios cargos lo pidan. */
function sinRepetidos<T>(lista: T[], clave: (item: T) => string): T[] {
	const vistos = new Set<string>();
	return lista.filter((item) => {
		const k = clave(item);
		if (vistos.has(k)) return false;
		vistos.add(k);
		return true;
	});
}

/**
 * Faltantes para el personal. Una fila sin alumno, año o periodo válidos se descarta: no hay a qué ficha llevar.
 * Si no queda ninguna, la pantalla muestra el aviso general sin lista.
 */
export function faltantesStaffDe(err: ErrorFichaRequerida | null | undefined): FaltanteFichaStaff[] {
	const lista: FaltanteFichaStaff[] = [];
	for (const f of filas(err)) {
		if (!esEntero(f['estudianteId']) || !esEntero(f['anio']) || !esPeriodo(f['periodo'])) continue;
		lista.push({
			estudianteId: f['estudianteId'],
			estudiante: typeof f['estudiante'] === 'string' && f['estudiante'].trim() ? f['estudiante'].trim() : 'Alumno',
			anio: f['anio'],
			periodo: f['periodo'],
			fichaId: esEntero(f['fichaId']) ? f['fichaId'] : null,
		});
	}
	return sinRepetidos(lista, (f) => `${f.estudianteId}|${f.anio}|${f.periodo}`);
}

/** Faltantes para el estudiante: se copian solo año y periodo, aunque el servidor mandara algo más. */
export function faltantesEstudianteDe(err: ErrorFichaRequerida | null | undefined): FaltanteFichaEstudiante[] {
	const lista: FaltanteFichaEstudiante[] = [];
	for (const f of filas(err)) {
		if (!esEntero(f['anio']) || !esPeriodo(f['periodo'])) continue;
		lista.push({ anio: f['anio'], periodo: f['periodo'] });
	}
	return sinRepetidos(lista, (f) => `${f.anio}|${f.periodo}`);
}

export const etiquetaPeriodo = (periodo: FichaPeriodo): string =>
	periodo === FICHA_PERIODO.Verano ? 'verano' : 'regular';

/** «2027 · verano»: así se nombra la ficha en pantalla. */
export const nombreDeFicha = (f: { anio: number; periodo: FichaPeriodo }): string =>
	`${f.anio} · ${etiquetaPeriodo(f.periodo)}`;

// #region Rutas
export const rutaFirmarFicha = (fichaId: number): string[] => rutaMatriculaFirmar(fichaId);
export const rutaFicha = (fichaId: number): string[] => rutaMatriculaFicha(fichaId);
// #endregion

// #region Textos
export const TEXTO_STAFF_TITULO = 'No se registró el pago: falta la ficha firmada.';
export const TEXTO_STAFF_AYUDA =
	'Lo digitado sigue en pantalla. Firma o completa la ficha de cada alumno de la lista y vuelve a registrar el pago.';
export const TEXTO_STAFF_SIN_LISTA =
	'No se registró el pago: falta la ficha firmada de algún alumno. Revisa «Fichas» de los alumnos e inténtalo de nuevo.';

export const TEXTO_ESTUDIANTE_TITULO = 'Falta firmar tu ficha de inscripción en el colegio.';
export const TEXTO_ESTUDIANTE_AYUDA =
	'Acércate al colegio para firmarla. Cuando esté firmada podrás pagar estas cuotas aquí.';
// #endregion
