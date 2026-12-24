import type {
	MesesPagadosCelda,
	MesesPagadosEstado,
	MesesPagadosFila,
	MesesPagadosPension,
	SalonAdminListDto,
} from '@data/models';
import { formatSoles } from '../utils/pagos-format.util';

/** Cómo se ve cada estado. El color nunca va solo: cada uno lleva texto e icono (a11y.md). */
export interface EstadoVisual {
	texto: string;
	icono: string;
	/** Sufijo de la clase `celda--<clase>`; el color sale de tokens en el SCSS. */
	clase: string;
	descripcion: string;
}

export const ESTADO_VISUAL: Record<MesesPagadosEstado, EstadoVisual> = {
	Pagado: { texto: 'Pagado', icono: 'pi pi-check-circle', clase: 'pagado', descripcion: 'Saldo en cero, recargo incluido' },
	Vencida: { texto: 'Vencida', icono: 'pi pi-exclamation-circle', clase: 'vencida', descripcion: 'Pasó el vencimiento y falta pagar' },
	EnPlazo: { texto: 'En plazo', icono: 'pi pi-clock', clase: 'en-plazo', descripcion: 'Aún no vence' },
	Pendiente: { texto: 'Pendiente', icono: 'pi pi-circle', clase: 'pendiente', descripcion: 'Por pagar y sin fecha de vencimiento (matrícula, inscripción, útiles)' },
	SinDato: { texto: 'Por confirmar', icono: 'pi pi-question-circle', clase: 'sin-dato', descripcion: 'Cargo por confirmar: no se sabe si se pagó y no cuenta como deuda' },
	SinCargo: { texto: 'Sin cargo', icono: 'pi pi-minus-circle', clase: 'sin-cargo', descripcion: 'No hay cargo de este concepto' },
	NoAplica: { texto: 'No aplica', icono: 'pi pi-ban', clase: 'no-aplica', descripcion: 'Inscripción de un alumno que no es nuevo' },
};

/** Orden de la leyenda: primero lo bueno, luego la deuda y al final lo que no es deuda. */
export const ESTADOS_LEYENDA: readonly MesesPagadosEstado[] = [
	'Pagado',
	'EnPlazo',
	'Pendiente',
	'Vencida',
	'SinDato',
	'SinCargo',
	'NoAplica',
];

/** El saldo solo se muestra donde hay algo por pagar (el BE lo manda en 0 en los demás estados). */
export function tieneSaldo(celda: MesesPagadosCelda): boolean {
	return celda.saldo > 0 && (celda.estado === 'Vencida' || celda.estado === 'EnPlazo' || celda.estado === 'Pendiente');
}

/** Texto accesible de una celda: columna, estado y saldo si lo hay. */
export function etiquetaCelda(columna: string, celda: MesesPagadosCelda): string {
	const base = `${columna}: ${ESTADO_VISUAL[celda.estado].texto}`;
	return tieneSaldo(celda) ? `${base}, falta ${formatSoles(celda.saldo)}` : base;
}

/** Cuántas de las celdas dadas están pagadas; sirve para contrastar con el `mesesPagados` que manda el BE. */
export function contarPagadas(celdas: readonly MesesPagadosCelda[]): number {
	return celdas.filter((c) => c.estado === 'Pagado').length;
}

// #region Fila de un alumno (A4-P02, A4-P03)
/** Una celda con el nombre de su columna: lo que la tarjeta móvil muestra por cuota. */
export interface CeldaNombrada {
	columna: string;
	celda: MesesPagadosCelda;
}

/** Las 3 informativas (INV-PG19) van después de las pensiones, en el mismo orden que la tabla. */
export function celdasDeFila(fila: MesesPagadosFila, pensiones: readonly MesesPagadosPension[]): CeldaNombrada[] {
	return [
		...pensiones.map((p, i) => ({ columna: p.etiqueta, celda: fila.pensiones[i] ?? { estado: 'SinCargo' as const, saldo: 0 } })),
		{ columna: 'Matrícula', celda: fila.matricula },
		{ columna: 'Inscripción', celda: fila.inscripcion },
		{ columna: 'Útiles', celda: fila.utiles },
	];
}

/** «Sin cargo» y «No aplica» no dicen nada que haga falta leer: la tarjeta móvil los deja para «Ver todos». */
export function esCeldaRelevante(celda: MesesPagadosCelda): boolean {
	return celda.estado !== 'SinCargo' && celda.estado !== 'NoAplica';
}

/**
 * «Registrar pago» se ofrece solo si hay algo que cobrar: `Vencida` o `Pendiente`. No `EnPlazo` (aún no vence) ni
 * `SinDato`, que no es deuda y se ve «En revisión» (INV-PG17).
 */
export function puedeCobrar(fila: MesesPagadosFila, pensiones: readonly MesesPagadosPension[]): boolean {
	return celdasDeFila(fila, pensiones).some(({ celda }) => celda.estado === 'Vencida' || celda.estado === 'Pendiente');
}

/** «1 de 10»: cuántas pensiones pagó el alumno sobre las que tiene el año. */
export function resumenMeses(mesesPagados: number, totalPensiones: number): string {
	return `${mesesPagados} de ${totalPensiones}`;
}

/** Texto de una celda para la tarjeta: el estado y, si debe, cuánto falta. */
export function textoCelda(celda: MesesPagadosCelda): string {
	const estado = ESTADO_VISUAL[celda.estado].texto;
	return tieneSaldo(celda) ? `${estado} · ${formatSoles(celda.saldo)}` : estado;
}
// #endregion

// #region Selector de salón por sede (A4-P10)
export interface OpcionSalonSede {
	salonId: number;
	/** Nombre dentro de su grupo: sin sede, porque el grupo ya la dice. */
	nombre: string;
	/** Nombre autosuficiente, para mensajes: lleva la sede cuando hay más de una. */
	nombreCompleto: string;
}

export interface GrupoSalones {
	/** `null` cuando el colegio tiene una sola sede: no hay nada que agrupar. */
	sede: string | null;
	opciones: OpcionSalonSede[];
}

/** Salones del año por grado y sección, agrupados por sede solo si hay más de una; las sedes en orden alfabético. */
export function agruparSalonesPorSede(salones: readonly SalonAdminListDto[]): GrupoSalones[] {
	const sedes = [...new Set(salones.map((s) => s.sede))].sort((a, b) => a.localeCompare(b, 'es'));
	const variasSedes = sedes.length > 1;
	const opcion = (s: SalonAdminListDto): OpcionSalonSede => ({
		salonId: s.id,
		nombre: `${s.grado} ${s.seccion}`,
		nombreCompleto: variasSedes && s.sede ? `${s.grado} ${s.seccion} · ${s.sede}` : `${s.grado} ${s.seccion}`,
	});
	const ordenar = (lista: readonly SalonAdminListDto[]) =>
		[...lista].sort((a, b) => a.gradoOrden - b.gradoOrden || a.seccion.localeCompare(b.seccion, 'es')).map(opcion);

	if (!variasSedes) return salones.length === 0 ? [] : [{ sede: null, opciones: ordenar(salones) }];
	return sedes.map((sede) => ({ sede, opciones: ordenar(salones.filter((s) => s.sede === sede)) }));
}
// #endregion

// #region Textos de estado (A4-P06, A4-P08)
export function mensajeErrorMatriz(salon: string | null): string {
	const de = salon ? ` de ${salon}` : '';
	return `No pudimos cargar los meses pagados${de}. Revisa tu conexión e inténtalo de nuevo.`;
}

export function mensajeSinResultados(buscar: string): string {
	return buscar ? `Ningún alumno coincide con «${buscar}».` : 'Ningún alumno coincide con la búsqueda.';
}
// #endregion
