import { formatDate } from '@angular/common';

import { EMAIL_OUTBOX_TIPO_LABELS, EmailOutboxLista, EmailOutboxTipo } from '@data/models';
import { TipoFalloLabelPipe } from '@features/intranet/pages/admin/email-outbox-shared';
import type { ChipTone, DetailRow } from '@shared/components';

import { TipoFalloSeverityPipe } from '../pipes/tipo-fallo-severity.pipe';

/** Códigos que el backend envía y el catálogo de `@data/models` todavía no nombra. */
const EXTRA_TIPO_LABELS: Record<string, string> = {
	JUSTIFICACION_ASISTENCIA: 'Justificación',
	REPORTE_USUARIO: 'Reporte de usuario',
};

const ESTADO_LABELS: Record<string, string> = {
	SENT: 'Enviado',
	FAILED: 'Fallido',
	PENDING: 'Pendiente',
	PROCESSING: 'Procesando',
};

const failureLabel = new TipoFalloLabelPipe();
const failureSeverity = new TipoFalloSeverityPipe();

export const inboxTipoLabel = (tipo: string): string =>
	EMAIL_OUTBOX_TIPO_LABELS[tipo as EmailOutboxTipo] ?? EXTRA_TIPO_LABELS[tipo] ?? tipo;

export const inboxEstadoLabel = (estado: string): string => ESTADO_LABELS[estado] ?? estado;

/** Motivo del fallo; `null` si el correo no falló (un enviado nunca muestra «Sin clasificar»). */
function reasonOf(item: EmailOutboxLista): string | null {
	if (item.estado === 'SENT' || (!item.tipoFallo && item.estado !== 'FAILED')) return null;
	return failureLabel.transform(item.tipoFallo);
}

export function inboxChip(item: EmailOutboxLista): { label: string; tone: ChipTone } {
	if (item.estado === 'PROCESSING' && item.ultimoErrorTransiente) return { label: 'Pendiente reintento', tone: 'warn' };
	const reason = reasonOf(item);
	if (reason) {
		const severity = failureSeverity.transform(item.tipoFallo);
		return { label: reason, tone: severity === 'danger' ? 'critical' : 'warn' };
	}
	const tone: ChipTone = item.estado === 'SENT' ? 'ok' : item.estado === 'PENDING' ? 'warn' : 'info';
	return { label: inboxEstadoLabel(item.estado), tone };
}

export function inboxMeta(item: EmailOutboxLista): string {
	const date = item.fechaReg ? formatDate(item.fechaReg, 'dd/MM HH:mm', 'en-US') : null;
	return [item.asunto, date].filter(Boolean).join(' · ');
}

export function inboxDetailRows(item: EmailOutboxLista): DetailRow[] {
	const reason = reasonOf(item);
	return [
		{ label: 'Asunto', value: item.asunto },
		reason ? { label: 'Motivo', value: reason } : { label: 'Estado', value: inboxEstadoLabel(item.estado) },
		{ label: 'Intentos', value: `${item.intentos} de ${item.maxIntentos}` },
		{ label: 'Tipo', value: inboxTipoLabel(item.tipo) },
	];
}
