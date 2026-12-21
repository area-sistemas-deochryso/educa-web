import { formatDate } from '@angular/common';

import type { ChipTone, DetailRow } from '@shared/components';

import { ESTADO_LABEL_MAP, ORIGEN_LABEL_MAP, type ErrorGroupLista, type ErrorSeveridad } from '../models';

// #region Tipos
export interface ErrorGroupChip {
	label: string;
	tone: ChipTone;
}

export interface ErrorGroupBar {
	id: number;
	label: string;
	count: number;
	/** Ancho relativo al grupo más repetido (0-100). */
	percent: number;
	critical: boolean;
}
// #endregion

const CHIPS: Record<ErrorSeveridad, ErrorGroupChip> = {
	CRITICAL: { label: 'Crítico', tone: 'critical' },
	ERROR: { label: 'Error', tone: 'warn' },
	WARNING: { label: 'Aviso', tone: 'warn' },
};

const TITLE_MAX = 90;
const BAR_ROWS = 5;

function plural(count: number, one: string, many: string): string {
	return `${count} ${count === 1 ? one : many}`;
}

export function groupChip(group: ErrorGroupLista): ErrorGroupChip {
	return CHIPS[group.severidad] ?? { label: group.severidad, tone: 'neutral' };
}

export function groupTitle(group: ErrorGroupLista): string {
	const text = group.mensajeRepresentativo;
	return text.length > TITLE_MAX ? `${text.slice(0, TITLE_MAX)}…` : text;
}

export function groupMeta(group: ErrorGroupLista): string {
	const meta = `${plural(group.contadorTotal, 'vez', 'veces')} · ${plural(group.usuariosUnicos, 'usuario', 'usuarios')}`;
	return group.contadorPostResolucion > 0 ? `${meta} · volvió a ocurrir` : meta;
}

export function groupDetailRows(group: ErrorGroupLista): DetailRow[] {
	const state = ESTADO_LABEL_MAP[group.estado] ?? group.estado;
	const reopened = plural(group.contadorPostResolucion, 'ocurrencia', 'ocurrencias');
	return [
		{ label: 'Estado', value: group.contadorPostResolucion > 0 ? `${state} · ${reopened} después de resolver` : state },
		{ label: 'Veces', value: group.contadorTotal },
		{ label: 'Usuarios', value: group.usuariosUnicos },
		{ label: 'Último', value: formatDate(group.ultimaFecha, 'dd/MM/yyyy HH:mm', 'en-US') },
		{ label: 'Origen', value: ORIGEN_LABEL_MAP[group.origen] ?? group.origen },
	];
}

/** Los grupos más repetidos entre los ya cargados (no pide datos). */
export function buildGroupBars(groups: readonly ErrorGroupLista[]): ErrorGroupBar[] {
	const top = [...groups].sort((a, b) => b.contadorTotal - a.contadorTotal).slice(0, BAR_ROWS);
	const max = top[0]?.contadorTotal ?? 0;
	return top.map((g) => ({
		id: g.id,
		label: groupTitle(g),
		count: g.contadorTotal,
		percent: max > 0 ? Math.round((g.contadorTotal / max) * 100) : 0,
		critical: g.severidad === 'CRITICAL',
	}));
}
