// #region Imports
import type { SinDatoCargo } from '@data/models';
// #endregion

/** Un concepto del alumno con sus cargos «sin dato» sumados (A5a-P09). */
export interface ResumenConcepto {
	/** Tal como llega del servidor: quien lo pinta aplica `etiquetaConcepto`. */
	concepto: string;
	cantidad: number;
	/** «6 cuotas (Marzo–Agosto)», «Mayo» o «» cuando no hay nada que añadir al nombre del concepto. */
	descripcion: string;
	/** Suma de `montoBase` de los cargos del concepto. */
	montoBase: number;
}

export interface ResumenDetalle {
	conceptos: ResumenConcepto[];
	/** Suma de todos los `montoBase`: el mismo importe que hoy se ve línea por línea, nunca uno nuevo (INV-PG17). */
	totalBase: number;
}

function redondear(valor: number): number {
	return Math.round(valor * 100) / 100;
}

/** Ordena por vencimiento; si algún cargo no lo trae se respeta el orden en que llegó (no se inventa un orden). */
function porVencimiento(cargos: SinDatoCargo[]): SinDatoCargo[] {
	if (cargos.some((c) => !c.vencimiento)) return cargos;
	return [...cargos].sort((a, b) => (a.vencimiento as string).localeCompare(b.vencimiento as string));
}

function describir(cargos: SinDatoCargo[]): string {
	if (cargos.length === 1) return cargos[0].cuota ?? '';
	const todasConCuota = cargos.every((c) => !!c.cuota);
	const unidad = todasConCuota ? 'cuotas' : 'cargos';
	if (!todasConCuota) return `${cargos.length} ${unidad}`;
	const ordenados = porVencimiento(cargos);
	const primera = ordenados[0].cuota as string;
	const ultima = ordenados[ordenados.length - 1].cuota as string;
	return primera === ultima ? `${cargos.length} ${unidad}` : `${cargos.length} ${unidad} (${primera}–${ultima})`;
}

/**
 * Agrupa el detalle de un alumno por concepto, en el orden en que cada concepto aparece por primera vez.
 * Solo suma lo que ya se mostraba línea por línea: no calcula saldo, recargo ni nada que «sin dato» no tenga.
 */
export function resumirDetalle(detalle: readonly SinDatoCargo[]): ResumenDetalle {
	const porConcepto = new Map<string, SinDatoCargo[]>();
	for (const cargo of detalle) {
		const grupo = porConcepto.get(cargo.concepto);
		if (grupo) grupo.push(cargo);
		else porConcepto.set(cargo.concepto, [cargo]);
	}
	const conceptos = [...porConcepto.entries()].map(([concepto, cargos]) => ({
		concepto,
		cantidad: cargos.length,
		descripcion: describir(cargos),
		montoBase: redondear(cargos.reduce((suma, c) => suma + c.montoBase, 0)),
	}));
	return { conceptos, totalBase: redondear(conceptos.reduce((suma, c) => suma + c.montoBase, 0)) };
}
