import { describe, expect, it } from 'vitest';
import type { VideoconferenciaItem } from '@features/intranet/pages/cross-role/videoconferencias/services/videoconferencias.models';
import { estadoSalaEstudiante, horaCorta, ordenarSalas } from './estado-sala-estudiante';

function sala(over: Partial<VideoconferenciaItem>): VideoconferenciaItem {
	return {
		horarioId: 1, cursoId: 1, cursoNombre: 'Matemática', salonDescripcion: '1A', diaSemana: 1, diaSemanaDescripcion: 'Lunes',
		horaInicio: '08:00', horaFin: '09:00', profesorNombreCompleto: null, cantidadEstudiantes: 10, habilitada: false,
		aperturaFueraDeHorario: false, aperturaDesde: null, aperturaHasta: null, momentoHoy: null, salaAbierta: false, ...over,
	};
}

describe('estadoSalaEstudiante', () => {
	it('solo ofrece unirse cuando el servidor dice sala abierta', () => {
		expect(estadoSalaEstudiante({ salaAbierta: true, momentoHoy: 'en_curso' }).puedeUnirse).toBe(true);
		expect(estadoSalaEstudiante({ salaAbierta: false, momentoHoy: 'en_curso' }).puedeUnirse).toBe(false);
	});

	it('clase en curso sin sala abierta = esperando al profesor, dicho con texto', () => {
		const e = estadoSalaEstudiante({ salaAbierta: false, momentoHoy: 'en_curso' });
		expect(e.key).toBe('esperando');
		expect(e.label).toBe('Esperando al profesor');
		expect(e.motivo).toContain('profesor');
	});

	it('la apertura fuera de horario (salaAbierta) gana sobre el momento de la clase', () => {
		expect(estadoSalaEstudiante({ salaAbierta: true, momentoHoy: 'terminada' }).key).toBe('disponible');
		expect(estadoSalaEstudiante({ salaAbierta: true, momentoHoy: null }).key).toBe('disponible');
	});

	it.each([
		['proxima', 'hoy'],
		['terminada', 'terminada'],
		[null, 'proxima'],
	] as const)('momentoHoy %s sin sala abierta = %s', (momento, key) => {
		const e = estadoSalaEstudiante({ salaAbierta: false, momentoHoy: momento });
		expect(e.key).toBe(key);
		expect(e.puedeUnirse).toBe(false);
		expect(e.motivo.length).toBeGreaterThan(0);
	});
});

describe('ordenarSalas', () => {
	it('pone disponibles primero y luego ordena por día y hora', () => {
		const lista = [
			sala({ horarioId: 1, diaSemana: 3, horaInicio: '08:00' }),
			sala({ horarioId: 2, diaSemana: 2, horaInicio: '09:00', momentoHoy: 'en_curso' }),
			sala({ horarioId: 3, diaSemana: 2, horaInicio: '07:00', momentoHoy: 'en_curso', salaAbierta: true }),
			sala({ horarioId: 4, diaSemana: 1, horaInicio: '10:00' }),
		];
		expect(ordenarSalas(lista).map((s) => s.horarioId)).toEqual([3, 2, 4, 1]);
	});

	it('no muta la lista original', () => {
		const lista = [sala({ horarioId: 1, diaSemana: 5 }), sala({ horarioId: 2, diaSemana: 1 })];
		ordenarSalas(lista);
		expect(lista.map((s) => s.horarioId)).toEqual([1, 2]);
	});
});

describe('horaCorta', () => {
	it('recorta los segundos', () => {
		expect(horaCorta('08:30:00')).toBe('08:30');
		expect(horaCorta('08:30')).toBe('08:30');
	});
});
