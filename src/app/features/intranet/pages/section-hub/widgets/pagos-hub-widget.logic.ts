import type { PanelCobranza } from '@data/models';
import { MATRICULA_LISTA, formatCantidad, formatSoles } from '@shared/utils';
import type { ChartDatum } from './charts';

export type PagosKpiTone = 'danger' | 'warn' | 'success' | 'neutral';

export interface PagosKpi {
	id: 'saldo-vencido' | 'al-dia' | 'sin-dato';
	titulo: string;
	valor: string;
	subtitulo: string;
	tone: PagosKpiTone;
}

export interface PagosAtencion {
	id: 'deuda-1-30' | 'fichas-sin-promover' | 'sin-dato';
	texto: string;
	ruta: string;
}

/** Tramo «1-30 días» de la antigüedad de deuda: el primero que arranca en 1 día. */
export function alumnosDeuda1a30(panel: PanelCobranza): number | null {
	const tramo = panel.aging.find((t) => t.desde === 1) ?? panel.aging.find((t) => t.hasta === 30);
	return tramo ? tramo.alumnos : null;
}

export function mapKpis(panel: PanelCobranza): PagosKpi[] {
	if (panel.anioSinParametros) return [];
	const saldo = panel.dinero.saldoVencido;
	const alDia = panel.porcentajeAlDia;
	const sinDato = panel.conteos.conDatosSinConfirmar;
	return [
		{
			id: 'saldo-vencido',
			titulo: 'Saldo vencido',
			valor: formatSoles(saldo),
			subtitulo: `${formatCantidad(panel.conteos.conDeuda)} alumnos con deuda`,
			tone: saldo > 0 ? 'danger' : 'success',
		},
		{
			id: 'al-dia',
			titulo: 'Alumnos al día',
			valor: alDia === null ? '—' : `${Math.round(alDia)} %`,
			subtitulo: `${formatCantidad(panel.conteos.alDia)} de ${formatCantidad(panel.matriculados - panel.conteos.sinCargos)} con cargos`,
			tone: alDia === null ? 'neutral' : alDia >= 90 ? 'success' : alDia >= 70 ? 'warn' : 'danger',
		},
		{
			id: 'sin-dato',
			titulo: 'Cargos por confirmar',
			valor: formatCantidad(sinDato),
			subtitulo: 'alumnos con deuda por confirmar',
			tone: sinDato > 0 ? 'warn' : 'success',
		},
	];
}

export function mapAtencion(panel: PanelCobranza | null, fichasSinPromover: number | null): PagosAtencion[] {
	const filas: PagosAtencion[] = [];
	if (panel && !panel.anioSinParametros) {
		const deuda = alumnosDeuda1a30(panel);
		if (deuda) {
			filas.push({
				id: 'deuda-1-30',
				texto: `${formatCantidad(deuda)} ${deuda === 1 ? 'alumno con deuda' : 'alumnos con deuda'} de 1 a 30 días`,
				ruta: '/intranet/admin/pagos',
			});
		}
		const sinDato = panel.conteos.conDatosSinConfirmar;
		if (sinDato > 0) {
			filas.push({
				id: 'sin-dato',
				texto: `${formatCantidad(sinDato)} ${sinDato === 1 ? 'alumno' : 'alumnos'} con cargos por confirmar`,
				ruta: '/intranet/admin/pagos/sin-dato',
			});
		}
	}
	if (fichasSinPromover) {
		filas.push({
			id: 'fichas-sin-promover',
			texto: `${formatCantidad(fichasSinPromover)} ${fichasSinPromover === 1 ? 'ficha sin promover' : 'fichas sin promover'}`,
			ruta: MATRICULA_LISTA,
		});
	}
	return filas;
}

/** Alumnos por situación de cobranza; omite los tramos en cero. Sin año parametrizado o sin alumnos devuelve []. */
/** Alumnos con cargos por situación (misma base que el panel de cobranza); «sin dato» y «sin cargos» no suman a esa base. */
export function mapSituacionChart(panel: PanelCobranza | null): ChartDatum[] {
	if (!panel || panel.anioSinParametros) return [];
	const c = panel.conteos;
	const items: ChartDatum[] = [
		{ label: 'Al día', value: c.alDia, tone: 'success' },
		{ label: 'Pago parcial', value: c.pagoParcial, tone: 'warn' },
		{ label: 'Con deuda', value: c.conDeuda, tone: 'danger' },
	];
	return items.filter((i) => i.value > 0);
}

function tramoLabel(desde: number, hasta: number | null, etiqueta: string): string {
	if (hasta === null) return `+${Math.max(desde - 1, 0)} días`;
	if (desde > 0 && hasta > 0) return `${desde}-${hasta} días`;
	return etiqueta;
}

/** Alumnos con deuda por antigüedad; el tono sube de warn a danger con la antigüedad. [] si no hay deuda. */
export function mapAgingChart(panel: PanelCobranza | null): ChartDatum[] {
	if (!panel || panel.anioSinParametros) return [];
	const tramos = [...panel.aging].sort((a, b) => a.desde - b.desde);
	if (!tramos.some((t) => t.alumnos > 0)) return [];
	return tramos.map((t) => ({
		label: tramoLabel(t.desde, t.hasta, t.etiqueta),
		value: t.alumnos,
		tone: t.desde > 60 ? 'danger' : 'warn',
	}));
}
