import { describe, expect, it } from 'vitest';

import type { DiagnosticoRazon, EntradaSinCorreoEnviado } from '../models/correos-dia.models';

import { fromAsistencia, fromSinCorreo, isReencolable } from './diagnostico-items';

const entrada = (razon: DiagnosticoRazon): EntradaSinCorreoEnviado => ({
	asistenciaId: 7,
	estudianteId: 100,
	dniMasked: '***5678',
	nombreCompleto: 'GARCIA, ANA',
	salon: '5to Primaria A',
	graOrden: 8,
	horaEntrada: '2026-04-27T07:30:00',
	razon,
	tipoFallo: null,
});

describe('diagnostico-items', () => {
	it('solo sin registro y fallido se pueden reencolar', () => {
		expect(isReencolable('SIN_RASTRO')).toBe(true);
		expect(isReencolable('FALLIDO')).toBe(true);
		expect(isReencolable('SIN_CORREO')).toBe(false);
		expect(isReencolable('BLACKLISTED')).toBe(false);
		expect(isReencolable('PENDIENTE')).toBe(false);
	});

	it('resume la entrada sin correo con DNI enmascarado y causa', () => {
		const item = fromSinCorreo(entrada('BLACKLISTED'));

		expect(item).toMatchObject({ key: 'gap-7', tone: 'critical', meta: '5to Primaria A · entró 07:30' });
		expect(item.rows).toContainEqual({ label: 'DNI', value: '***5678' });
		expect(item.reencolable).toBeNull();
	});

	it('una asistencia sin estudiante no ofrece perfil', () => {
		const item = fromAsistencia(
			{ alumno: 'A', grado: '1ro', tipo: 'Entrada', horaRegistro: '07:40', outboxId: 1, outboxEstado: 'FAILED' },
			0,
		);

		expect(item).toMatchObject({ chip: 'Envío fallido', tone: 'critical', perfil: null });
	});
});
