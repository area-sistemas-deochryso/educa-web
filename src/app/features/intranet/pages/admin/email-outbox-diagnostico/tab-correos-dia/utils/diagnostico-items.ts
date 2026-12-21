import { formatDate } from '@angular/common';

import type { AttendanceGapRow } from '@features/intranet/pages/admin/email-outbox-shared';
import type { ChipTone, DetailRow } from '@shared/components';

import type {
	DiagnosticoRazon,
	EntradaConCorreoEnviado,
	EntradaSinCorreoEnviado,
} from '../models/correos-dia.models';
import { RAZON_LABELS } from '../pipes/razon-label.pipe';

/** Sin registro o fallido: el resto son rechazos esperados y reencolarlos saltaría esas guardas. */
const RAZONES_REENCOLABLES: ReadonlySet<DiagnosticoRazon> = new Set(['SIN_RASTRO', 'FALLIDO']);

const RAZON_TONES: Record<DiagnosticoRazon, ChipTone> = {
	SIN_CORREO: 'warn',
	BLACKLISTED: 'critical',
	FALLIDO: 'critical',
	PENDIENTE: 'warn',
	SIN_RASTRO: 'critical',
};

export interface PerfilDestino {
	estudianteId: number;
	alumno: string;
	grado?: string;
	salonNombre?: string;
}

export interface DiagnosticoItem {
	key: string;
	title: string;
	meta: string;
	chip: string;
	tone: ChipTone;
	rows: DetailRow[];
	perfil: PerfilDestino | null;
	/** Entrada sin correo que se puede reencolar. */
	reencolable: EntradaSinCorreoEnviado | null;
	correlationId: string | null;
	/** Alumno con el que se abre la bandeja (asistencias sin correo confirmado). */
	bandejaDestinatario: string | null;
	salonId: number | null;
}

const hora = (value: string) => formatDate(value, 'HH:mm', 'en-US');

export function isReencolable(razon: DiagnosticoRazon): boolean {
	return RAZONES_REENCOLABLES.has(razon);
}

export function fromSinCorreo(row: EntradaSinCorreoEnviado): DiagnosticoItem {
	const rows: DetailRow[] = [
		{ label: 'Aula', value: row.salon },
		{ label: 'Entrada', value: hora(row.horaEntrada) },
		{ label: 'Causa', value: RAZON_LABELS[row.razon] ?? row.razon },
		{ label: 'DNI', value: row.dniMasked },
	];
	if (row.tipoFallo) rows.push({ label: 'Tipo de fallo', value: row.tipoFallo });

	return {
		key: `gap-${row.asistenciaId}`,
		title: row.nombreCompleto,
		meta: `${row.salon} · entró ${hora(row.horaEntrada)}`,
		chip: RAZON_LABELS[row.razon] ?? row.razon,
		tone: RAZON_TONES[row.razon] ?? 'neutral',
		rows,
		perfil: { estudianteId: row.estudianteId, alumno: row.nombreCompleto, salonNombre: row.salon },
		reencolable: isReencolable(row.razon) ? row : null,
		correlationId: null,
		bandejaDestinatario: null,
		salonId: null,
	};
}

export function fromConCorreo(row: EntradaConCorreoEnviado): DiagnosticoItem {
	const rows: DetailRow[] = [
		{ label: 'Aula', value: row.salon },
		{ label: 'Entrada', value: hora(row.horaEntrada) },
		{ label: 'DNI', value: row.dniMasked },
		{ label: 'Correo apoderado', value: row.correoApoderadoMasked },
		{ label: 'Envío', value: hora(row.fechaEnvio) },
	];
	if (row.remitente) rows.push({ label: 'Remitente', value: row.remitente });

	return {
		key: `sent-${row.asistenciaId}`,
		title: row.nombreCompleto,
		meta: `${row.salon} · entró ${hora(row.horaEntrada)}`,
		chip: row.estado === 'SENT' ? 'Enviado' : row.estado,
		tone: 'ok',
		rows,
		perfil: { estudianteId: row.estudianteId, alumno: row.nombreCompleto, salonNombre: row.salon },
		reencolable: null,
		correlationId: row.correlationId,
		bandejaDestinatario: null,
		salonId: null,
	};
}

export function estadoAsistencia(row: AttendanceGapRow): string {
	return row.outboxId != null && row.outboxEstado === 'FAILED' ? 'Envío fallido' : 'No generado';
}

export function fromAsistencia(row: AttendanceGapRow, index: number): DiagnosticoItem {
	const estado = estadoAsistencia(row);
	const rows: DetailRow[] = [
		{ label: 'Grado', value: row.grado },
		{ label: 'Salón', value: row.salonNombre },
		{ label: 'Tipo', value: row.tipo },
		{ label: 'Hora de registro', value: row.horaRegistro },
		{ label: 'Estado del correo', value: estado },
	];

	return {
		key: `att-${index}`,
		title: row.alumno,
		meta: `${row.salonNombre ?? row.grado} · ${row.tipo} ${row.horaRegistro}`,
		chip: estado,
		tone: estado === 'No generado' ? 'warn' : 'critical',
		rows,
		perfil:
			row.estudianteId != null
				? { estudianteId: row.estudianteId, alumno: row.alumno, grado: row.grado, salonNombre: row.salonNombre }
				: null,
		reencolable: null,
		correlationId: null,
		bandejaDestinatario: row.alumno,
		salonId: row.salonId ?? null,
	};
}
