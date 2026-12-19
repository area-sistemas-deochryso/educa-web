import { describe, expect, it } from 'vitest';
import type { VideoconferenciaItem } from '@features/intranet/pages/cross-role/videoconferencias/services/videoconferencias.models';
import { estadoSalaProfesor, horaCorta, ordenarSalasProfesor, salasDeHoy } from './estado-sala-profesor';

function sala(over: Partial<VideoconferenciaItem>): VideoconferenciaItem {
	return {
		horarioId: 1, cursoId: 1, cursoNombre: 'Matemática', salonDescripcion: '1A', diaSemana: 1, diaSemanaDescripcion: 'Lunes',
		horaInicio: '08:00', horaFin: '09:00', profesorNombreCompleto: null, cantidadEstudiantes: 10, habilitada: false,
		aperturaFueraDeHorario: false, aperturaDesde: null, aperturaHasta: null, momentoHoy: null, salaAbierta: false, ...over,
	};
}

// Lunes 2026-12-14 (diaSemana 1) a la hora indicada.
const lunes = (hh: number, mm: number): Date => new Date(2026, 11, 14, hh, mm);

describe('estadoSalaProfesor', () => {
	it('la clase en curso según el servidor permite entrar sin mirar el reloj del navegador', () => {
		const e = estadoSalaProfesor(sala({ momentoHoy: 'en_curso' }), lunes(3, 0));
		expect(e.key).toBe('en-curso');
		expect(e.label).toBe('Clase en curso');
		expect(e.puedeEntrar).toBe(true);
		expect(e.fueraDeClase).toBe(false);
	});

	it('una clase de hoy que falta está fuera de clase y abrirla pide motivo', () => {
		const e = estadoSalaProfesor(sala({ momentoHoy: 'proxima' }), lunes(5, 0));
		expect(e.key).toBe('proxima-hoy');
		expect(e.fueraDeClase).toBe(true);
		expect(e.puedeEntrar).toBe(false);
	});

	it('el moderador entra dentro de la gracia de 15 min antes del inicio', () => {
		expect(estadoSalaProfesor(sala({ momentoHoy: 'proxima' }), lunes(7, 50)).puedeEntrar).toBe(true);
		expect(estadoSalaProfesor(sala({ momentoHoy: 'proxima' }), lunes(7, 40)).puedeEntrar).toBe(false);
	});

	it('el moderador entra dentro de la gracia de 15 min después del fin', () => {
		expect(estadoSalaProfesor(sala({ momentoHoy: 'terminada' }), lunes(9, 10)).puedeEntrar).toBe(true);
		expect(estadoSalaProfesor(sala({ momentoHoy: 'terminada' }), lunes(9, 20)).puedeEntrar).toBe(false);
	});

	it('una clase de otro día no ofrece entrar aunque la hora coincida', () => {
		const e = estadoSalaProfesor(sala({ momentoHoy: null, diaSemana: 3 }), lunes(8, 30));
		expect(e.key).toBe('otro-dia');
		expect(e.puedeEntrar).toBe(false);
		expect(e.fueraDeClase).toBe(true);
	});
});

describe('ordenarSalasProfesor y salasDeHoy', () => {
	it('ordena en curso, hoy más tarde, terminadas y otro día; y filtra las de hoy', () => {
		const otro = sala({ horarioId: 1, momentoHoy: null, diaSemana: 2 });
		const termino = sala({ horarioId: 2, momentoHoy: 'terminada' });
		const luego = sala({ horarioId: 3, momentoHoy: 'proxima', horaInicio: '14:00' });
		const ahora = sala({ horarioId: 4, momentoHoy: 'en_curso' });
		expect(ordenarSalasProfesor([otro, termino, luego, ahora]).map((s) => s.horarioId)).toEqual([4, 3, 2, 1]);
		expect(salasDeHoy([otro, termino, luego, ahora]).map((s) => s.horarioId)).toEqual([2, 3, 4]);
	});
});

describe('horaCorta', () => {
	it('recorta los segundos', () => {
		expect(horaCorta('08:30:00')).toBe('08:30');
	});
});
