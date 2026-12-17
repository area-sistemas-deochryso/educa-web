import type { MedioPago, MiCargo, TopeYapePlin } from '@data/models';

/**
 * Selección de cuotas a pagar en línea. Lógica pura (sin Angular) y espejo de la regla del servidor (INV-PG04):
 * elegir la cuota de orden k exige tener elegidas todas las pagables de orden menor. Las que comparten orden
 * (mismo vencimiento) son independientes. El servidor valida de nuevo (`PAGO_INTENTO_CUOTA_SALTADA`).
 */

/** Cuota con `cargoId`, orden y saldo: solo esas llevan casilla. En revisión, saldada o sin detalle: no. */
export const esPagable = (c: MiCargo): c is MiCargo & { cargoId: number; ordenPago: number } =>
	c.cargoId != null && c.ordenPago != null && (c.detalle?.saldo ?? 0) > 0;

export const cuotasPagables = (
	cargos: readonly MiCargo[],
): (MiCargo & { cargoId: number; ordenPago: number })[] => cargos.filter(esPagable);

/** Hay una cuota anterior (orden menor) sin marcar. */
export function tieneAnteriorSinMarcar(
	cargos: readonly MiCargo[],
	seleccion: ReadonlySet<number>,
	cuota: { ordenPago: number },
): boolean {
	return cuotasPagables(cargos).some(
		(c) => c.ordenPago < cuota.ordenPago && !seleccion.has(c.cargoId),
	);
}

/** Marca o desmarca. Desmarcar quita también las de orden posterior (cascada); marcar exige las anteriores. */
export function alternarCuota(
	cargos: readonly MiCargo[],
	seleccion: ReadonlySet<number>,
	cargoId: number,
): Set<number> {
	const pagables = cuotasPagables(cargos);
	const cuota = pagables.find((c) => c.cargoId === cargoId);
	const siguiente = new Set(seleccion);
	if (!cuota) return siguiente;

	if (siguiente.has(cargoId)) {
		for (const c of pagables) if (c.ordenPago >= cuota.ordenPago) siguiente.delete(c.cargoId);
	} else if (!tieneAnteriorSinMarcar(cargos, seleccion, cuota)) {
		siguiente.add(cargoId);
	}
	return siguiente;
}

export const cuotasMarcadas = (cargos: readonly MiCargo[], seleccion: ReadonlySet<number>) =>
	cuotasPagables(cargos).filter((c) => seleccion.has(c.cargoId));

/** Suma de saldos en céntimos y vuelta a soles: evita 0.1 + 0.2. */
export function totalSeleccion(cargos: readonly MiCargo[], seleccion: ReadonlySet<number>): number {
	const centimos = cuotasMarcadas(cargos, seleccion).reduce(
		(s, c) => s + Math.round((c.detalle?.saldo ?? 0) * 100),
		0,
	);
	return centimos / 100;
}

/**
 * Tope Yape/Plin: rige el menor de los años de las cuotas elegidas. Un año sin parámetros no aparece en la lista:
 * `null` = no se ofrece Yape/Plin (nunca se inventa un tope).
 */
export function topeAplicable(
	cargos: readonly MiCargo[],
	seleccion: ReadonlySet<number>,
	topes: readonly TopeYapePlin[],
): number | null {
	const marcadas = cuotasMarcadas(cargos, seleccion);
	if (marcadas.length === 0) return null;
	let menor: number | null = null;
	for (const anio of new Set(marcadas.map((c) => c.anio))) {
		const tope = topes.find((t) => t.anio === anio);
		if (!tope) return null;
		menor = menor === null ? tope.monto : Math.min(menor, tope.monto);
	}
	return menor;
}

export interface OpcionMedio {
	medio: MedioPago;
	etiqueta: string;
	habilitado: boolean;
}

/** Tarjeta siempre; Yape y Plin solo si hay tope y el total no lo pasa (total = tope entra). */
export function opcionesMedio(total: number, tope: number | null): OpcionMedio[] {
	const wallet = tope !== null && total <= tope;
	return [
		{ medio: 'TARJETA', etiqueta: 'Tarjeta', habilitado: true },
		{ medio: 'YAPE', etiqueta: 'Yape', habilitado: wallet },
		{ medio: 'PLIN', etiqueta: 'Plin', habilitado: wallet },
	];
}

/** Texto fijo cuando el total pasa el tope. Sin palabras de comisión ni recargo (INV-PG25). */
export const textoTopeExcedido = (
	tope: number,
	total: number,
	soles: (n: number) => string,
): string =>
	`Yape y Plin permiten pagos de hasta ${soles(tope)}. Tu total es ${soles(total)}: paga con tarjeta o elige menos cuotas.`;

export const TEXTO_SIN_TOPE =
	'Yape y Plin no están disponibles para estas cuotas. Puedes pagar con tarjeta.';
