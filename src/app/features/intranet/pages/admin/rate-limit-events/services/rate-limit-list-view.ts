import { formatDate } from '@angular/common';

import type { DetailRow } from '@shared/components';

import { displayPolicy, type RateLimitEventListaDto } from '../models';

export function eventTitle(item: RateLimitEventListaDto): string {
	return `${item.httpMethod} ${item.endpoint}`;
}

export function eventMeta(item: RateLimitEventListaDto): string {
	return `${formatDate(item.fecha, 'dd/MM HH:mm', 'en-US')} · ${item.usuarioRol ?? 'Anónimo'}`;
}

function usage(item: RateLimitEventListaDto): string | null {
	if (item.tokensConsumidos === null && item.limiteEfectivo === null) return null;
	return `${item.tokensConsumidos ?? '—'} de ${item.limiteEfectivo ?? '—'}`;
}

export function eventDetailRows(item: RateLimitEventListaDto): DetailRow[] {
	return [
		{ label: 'Policy', value: displayPolicy(item.policy) },
		{ label: 'Uso', value: usage(item) },
		{ label: 'Rol', value: item.usuarioRol ?? 'Anónimo' },
	];
}
