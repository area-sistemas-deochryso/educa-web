import type { PanelCobranza } from '@data/models';
import { formatCantidad, formatSoles } from '@shared/utils';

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
			titulo: 'Sin dato',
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
				texto: `${formatCantidad(sinDato)} ${sinDato === 1 ? 'alumno' : 'alumnos'} con cargos sin dato por confirmar`,
				ruta: '/intranet/admin/pagos/sin-dato',
			});
		}
	}
	if (fichasSinPromover) {
		filas.push({
			id: 'fichas-sin-promover',
			texto: `${formatCantidad(fichasSinPromover)} ${fichasSinPromover === 1 ? 'ficha sin promover' : 'fichas sin promover'}`,
			ruta: '/intranet/admin/pagos/fichas',
		});
	}
	return filas;
}
