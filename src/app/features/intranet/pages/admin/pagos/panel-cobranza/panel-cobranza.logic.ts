import type { PagoCorte, PagosConteos } from '@data/models';

const MESES = [
	'Enero',
	'Febrero',
	'Marzo',
	'Abril',
	'Mayo',
	'Junio',
	'Julio',
	'Agosto',
	'Setiembre',
	'Octubre',
	'Noviembre',
	'Diciembre',
];

export const HOY = 'hoy';

const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic'];

/** «30 nov» para un `YYYY-MM-DD` (o un ISO con hora): el texto de los chips de la foto. */
export function fechaCorta(fecha: string): string {
	const [, mes, dia] = fecha.slice(0, 10).split('-').map(Number);
	return `${dia} ${MESES_CORTOS[(mes ?? 1) - 1] ?? ''}`;
}

/** «24 dic 2026»: la fecha corta con el año, para el rótulo «Situación al…». */
export function fechaConAnio(fecha: string): string {
	return `${fechaCorta(fecha)} ${fecha.slice(0, 4)}`;
}

export function nombreMes(mes: number): string {
	return MESES[mes - 1] ?? `Mes ${mes}`;
}

/** Fecha civil local `YYYY-MM-DD` (no UTC, para no adelantar el día por la noche). */
export function toIsoLocal(date: Date): string {
	const mm = String(date.getMonth() + 1).padStart(2, '0');
	const dd = String(date.getDate()).padStart(2, '0');
	return `${date.getFullYear()}-${mm}-${dd}`;
}

/** Una fecha futura da `400 PAGO_PANEL_FECHA_FUTURA`: el selector no la permite. `YYYY-MM-DD` compara bien como texto. */
export function esFechaFutura(fecha: string, hoy: string): boolean {
	return fecha.slice(0, 10) > hoy;
}

/** El corte debe caer dentro del año (`PAGO_CORTE_FECHA_FUERA_DE_ANIO`) y no ser futuro. */
export function validarFechaCorte(fecha: string, anio: number, hoy: string): string | null {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return 'Elige una fecha válida.';
	if (Number(fecha.slice(0, 4)) !== anio) return `La fecha debe caer en ${anio}.`;
	if (esFechaFutura(fecha, hoy)) return 'No se puede usar una fecha futura.';
	return null;
}

export function ordenarCortes(cortes: readonly PagoCorte[]): PagoCorte[] {
	return [...cortes].sort((a, b) => a.mes - b.mes);
}

/**
 * Suma de las categorías exclusivas = matriculados con cargos (`matriculados − sinCargos`, xrepo-123 F4).
 * `sinCargos` es una cifra aparte y `conDatosSinConfirmar` es transversal (INV-PG14): ninguna entra.
 */
export function totalExclusivo(conteos: PagosConteos): number {
	return conteos.alDia + conteos.pagoParcial + conteos.conDeuda;
}

/** Qué cuenta cada cifra. Una sola fuente: la nota junto a la barra de situación y la ayuda «Cómo se calcula». */
export const FRASES_CIFRAS = {
	total: 'Matriculados con al menos un cargo del año. No incluye a los «sin cargos».',
	parcial: 'Incluye adelanto parcial de una cuota que aún no vence.',
	sinConfirmar: 'Un cargo «por confirmar» nunca cuenta como deuda.',
	sinCargos:
		'Matriculados a quienes aún no se les generó ningún cargo del año: no se les cobró nada, por eso no cuentan como «al día» ni en el porcentaje.',
	/** Versión de una línea para junto a la cifra; la larga sigue en «Cómo se calcula». */
	sinConfirmarBreve: 'nunca cuentan como deuda',
	sinCargosBreve: 'no cuentan como «al día»',
} as const;

/** Ancho relativo (0-100) de cada tramo respecto al mayor saldo; sin saldo no se dibuja nada. */
export function anchoRelativo(valor: number, maximo: number): number {
	if (maximo <= 0 || valor <= 0) return 0;
	return Math.min(100, (valor / maximo) * 100);
}
