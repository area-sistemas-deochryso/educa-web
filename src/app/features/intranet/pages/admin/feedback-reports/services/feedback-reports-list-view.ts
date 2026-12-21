import { formatDate } from '@angular/common';

import {
	REPORTE_TIPO_LABEL_MAP,
	type ReporteEstado,
	type ReporteUsuarioListaDto,
} from '@core/services/feedback';
import type { ChipTone, DetailRow } from '@shared/components';

const ESTADOS: Record<ReporteEstado, { label: string; tone: ChipTone }> = {
	NUEVO: { label: 'Nuevo', tone: 'info' },
	REVISADO: { label: 'Revisado', tone: 'warn' },
	EN_PROGRESO: { label: 'En progreso', tone: 'warn' },
	RESUELTO: { label: 'Resuelto', tone: 'ok' },
	DESCARTADO: { label: 'Descartado', tone: 'neutral' },
};

export function estadoLabel(estado: ReporteEstado): string {
	return ESTADOS[estado]?.label ?? estado;
}

export function estadoTone(estado: ReporteEstado): ChipTone {
	return ESTADOS[estado]?.tone ?? 'neutral';
}

export function tipoLabel(tipo: string): string {
	return REPORTE_TIPO_LABEL_MAP[tipo as keyof typeof REPORTE_TIPO_LABEL_MAP] ?? tipo;
}

/** La lista es histórica: el año solo se muestra cuando no es el actual. */
export function reportMeta(item: ReporteUsuarioListaDto, today: Date = new Date()): string {
	const sameYear = new Date(item.fechaReg).getFullYear() === today.getFullYear();
	const date = formatDate(item.fechaReg, sameYear ? 'dd/MM' : 'dd/MM/yyyy', 'en-US');
	const meta = `${tipoLabel(item.tipo)} · ${date}`;
	return item.tienePropuesta ? `${meta} · con propuesta` : meta;
}

export function reportDetailRows(item: ReporteUsuarioListaDto): DetailRow[] {
	const name = item.usuarioNombre ?? 'Anónimo';
	return [
		{ label: 'Usuario', value: item.usuarioRol ? `${name} (${item.usuarioRol})` : name },
		{ label: 'Recibido', value: formatDate(item.fechaReg, 'dd/MM/yyyy HH:mm', 'en-US') },
		{ label: 'Descripción', value: item.descripcionResumen },
	];
}
