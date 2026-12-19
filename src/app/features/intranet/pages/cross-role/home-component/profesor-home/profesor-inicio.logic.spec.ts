// #region Imports
import { describe, expect, it } from 'vitest';

import type { AsistenciaDetalle, CalificacionPendienteDto, EstadisticasAsistenciaDia } from '@data/models';
import type { HorarioProfesorDto } from '@features/intranet/pages/profesor/models';

import {
	claseDestacada,
	clasesDeHoy,
	enlaceAsistencia,
	enlaceCalificaciones,
	faltaMomentoDelServidor,
	marcacionPropia,
	nombreDePila,
	pendientesVista,
	repartoSalon,
} from './profesor-inicio.logic';
// #endregion

// #region Fixtures
function horario(parcial: Partial<HorarioProfesorDto>): HorarioProfesorDto {
	return {
		id: 1,
		diaSemana: 2,
		diaSemanaDescripcion: 'Martes',
		horaInicio: '08:00',
		horaFin: '09:30',
		estado: true,
		salonId: 10,
		salonDescripcion: '3ro Secundaria A',
		cursoId: 5,
		cursoNombre: 'Matemática',
		profesorId: 1,
		profesorNombreCompleto: null,
		cantidadEstudiantes: 20,
		salaAbierta: false,
		...parcial,
	} as HorarioProfesorDto;
}

function stats(parcial: Partial<EstadisticasAsistenciaDia>): EstadisticasAsistenciaDia {
	return { total: 24, asistio: 0, tardanza: 0, falta: 0, justificado: 0, pendiente: 0, ...parcial };
}
// #endregion

describe('profesor-inicio.logic', () => {
	describe('nombreDePila', () => {
		it('toma el nombre tras los dos apellidos y lo deja en tipo título', () => {
			expect(nombreDePila('MENDO CALDERON MARIELA')).toBe('Mariela');
			expect(nombreDePila('GARCIA LOPEZ JUAN CARLOS')).toBe('Juan');
		});

		it('con dos palabras toma la última y sin nombre devuelve vacío', () => {
			expect(nombreDePila('PEREZ ANA')).toBe('Ana');
			expect(nombreDePila('  ')).toBe('');
			expect(nombreDePila(undefined)).toBe('');
		});
	});

	describe('clasesDeHoy / claseDestacada', () => {
		it('solo cuenta las clases que el servidor marca como de hoy, ordenadas por hora', () => {
			const clases = clasesDeHoy([
				horario({ id: 1, horaInicio: '11:00', momentoHoy: 'proxima' }),
				horario({ id: 2, horaInicio: '08:00', momentoHoy: 'terminada' }),
				horario({ id: 3, horaInicio: '09:30', momentoHoy: undefined }),
			]);
			expect(clases.map((c) => c.horarioId)).toEqual([2, 1]);
		});

		it('destaca la clase en curso como «Ahora»', () => {
			const clases = clasesDeHoy([
				horario({ id: 1, horaInicio: '08:00', momentoHoy: 'terminada' }),
				horario({ id: 2, horaInicio: '09:30', momentoHoy: 'en_curso' }),
				horario({ id: 3, horaInicio: '11:00', momentoHoy: 'proxima' }),
			]);
			const destacada = claseDestacada(clases);
			expect(destacada?.titulo).toBe('Ahora');
			expect(destacada?.clase.horarioId).toBe(2);
		});

		it('sin clase en curso destaca la primera próxima como «Siguiente»', () => {
			const clases = clasesDeHoy([
				horario({ id: 1, horaInicio: '08:00', momentoHoy: 'terminada' }),
				horario({ id: 3, horaInicio: '13:00', momentoHoy: 'proxima' }),
				horario({ id: 2, horaInicio: '11:00', momentoHoy: 'proxima' }),
			]);
			const destacada = claseDestacada(clases);
			expect(destacada?.titulo).toBe('Siguiente');
			expect(destacada?.clase.horarioId).toBe(2);
		});

		it('con todas terminadas o sin clases no destaca ninguna', () => {
			expect(claseDestacada(clasesDeHoy([horario({ momentoHoy: 'terminada' })]))).toBeNull();
			expect(claseDestacada([])).toBeNull();
		});

		it('detecta un servidor que aún no informa el momento de la clase', () => {
			expect(faltaMomentoDelServidor([horario({ salaAbierta: undefined })])).toBe(true);
			expect(faltaMomentoDelServidor([horario({ salaAbierta: false })])).toBe(false);
			expect(faltaMomentoDelServidor([])).toBe(false);
		});

		it('«Tomar asistencia» solo tiene destino con curso y salón', () => {
			const [con] = clasesDeHoy([horario({ momentoHoy: 'en_curso' })]);
			const [sin] = clasesDeHoy([horario({ momentoHoy: 'en_curso', salonId: null as unknown as number })]);
			expect(enlaceAsistencia(con)).toEqual(['/intranet/profesor/cursos', '5', '10', 'asistencia']);
			expect(enlaceAsistencia(sin)).toBeNull();
		});
	});

	describe('marcacionPropia', () => {
		const detalle = (estadoCodigo: string, horaEntrada: string | null = null) =>
			({ estadoCodigo, horaEntrada, horaSalida: null }) as unknown as AsistenciaDetalle;

		it('dice el estado con texto, no solo con color', () => {
			expect(marcacionPropia(detalle('A', '2026-12-18T07:50:00')).estado.label).toBe('Asistió');
			expect(marcacionPropia(detalle('T')).estado.label).toBe('Tardanza');
			expect(marcacionPropia(detalle('F')).estado.label).toBe('Falta');
			expect(marcacionPropia(detalle('J')).estado.label).toBe('Justificada');
		});

		it('sin marcación muestra «Sin registro»', () => {
			const m = marcacionPropia(null);
			expect(m.estado.label).toBe('Sin registro');
			expect(m.entrada).toBeNull();
		});
	});

	describe('repartoSalon', () => {
		it('con estudiantes sin marcar lo dice y no afirma que todo está registrado', () => {
			const r = repartoSalon(stats({ asistio: 8, tardanza: 10, pendiente: 6 }));
			expect(r.sinMarcar).toBe(6);
			expect(r.resumen).toBe('6 estudiantes sin marcar de 24.');
			expect(r.filas.find((f) => f.clave === 'sinMarcar')?.cantidad).toBe(6);
		});

		it('usa singular con un solo estudiante sin marcar', () => {
			expect(repartoSalon(stats({ asistio: 23, pendiente: 1 })).resumen).toBe('1 estudiante sin marcar de 24.');
		});

		it('con todos marcados dice que está completo', () => {
			const r = repartoSalon(stats({ asistio: 20, tardanza: 2, justificado: 2 }));
			expect(r.resumen).toBe('Los 24 estudiantes ya tienen su asistencia registrada.');
		});

		it('un salón sin estudiantes no inventa cifras', () => {
			expect(repartoSalon(stats({ total: 0 })).resumen).toBe('Este salón no tiene estudiantes.');
		});

		it('muestra las cifras del servidor sin sumarlas ni dar porcentaje', () => {
			const r = repartoSalon(stats({ asistio: 8, tardanza: 10, falta: 1, justificado: 2, pendiente: 3 }));
			expect(r.filas.map((f) => [f.label, f.cantidad])).toEqual([
				['Asistió', 8],
				['Tardanza', 10],
				['Falta', 1],
				['Justificada', 2],
				['Sin marcar', 3],
			]);
		});
	});

	describe('presentes y porcentaje del servidor', () => {
		it('expone presentes y porcentaje tal como llegan, sin recalcular', () => {
			const r = repartoSalon(stats({ asistio: 8, tardanza: 10, pendiente: 6, presentes: 18, porcentajePresentes: 75 }));
			expect(r.presentes).toBe(18);
			expect(r.porcentaje).toBe(75);
		});

		it('si el servidor no los envía quedan en null (no se suman asistió y tardanza)', () => {
			const r = repartoSalon(stats({ asistio: 8, tardanza: 10, pendiente: 6 }));
			expect(r.presentes).toBeNull();
			expect(r.porcentaje).toBeNull();
		});

		it('la dona omite «sin marcar» y los tramos con cero', () => {
			const r = repartoSalon(stats({ total: 20, asistio: 10, tardanza: 5, pendiente: 5 }));
			expect(r.segmentos.map((x) => [x.clave, x.largo, x.desplazamiento])).toEqual([
				['asistio', 50, 0],
				['tardanza', 25, -50],
			]);
		});

		it('sin estudiantes no hay tramos', () => {
			expect(repartoSalon(stats({ total: 0 })).segmentos).toEqual([]);
		});
	});

	describe('grado/sección y tiempo restante del servidor', () => {
		it('usa gradoSeccionDescripcion y cae al salón si falta', () => {
			const [con] = clasesDeHoy([horario({ momentoHoy: 'proxima', gradoSeccionDescripcion: '3ro Secundaria B' })]);
			const [sin] = clasesDeHoy([horario({ momentoHoy: 'proxima' })]);
			expect(con.gradoSeccion).toBe('3ro Secundaria B');
			expect(sin.gradoSeccion).toBe('3ro Secundaria A');
		});

		it('clase en curso dice cuánto falta para terminar', () => {
			const [c] = clasesDeHoy([horario({ momentoHoy: 'en_curso', minutosParaFin: 35 })]);
			expect(c.tiempoRestante).toBe('Termina en 35 min');
		});

		it('clase próxima dice cuánto falta para empezar, con horas', () => {
			const [c] = clasesDeHoy([horario({ momentoHoy: 'proxima', minutosParaInicio: 125 })]);
			expect(c.tiempoRestante).toBe('Empieza en 2 h 5 min');
		});

		it('sin minutos del servidor no inventa tiempo', () => {
			const [c] = clasesDeHoy([horario({ momentoHoy: 'en_curso' })]);
			expect(c.tiempoRestante).toBeNull();
		});
	});

	describe('pendientesVista', () => {
		const dto = (parcial: Partial<CalificacionPendienteDto>): CalificacionPendienteDto => ({
			calificacionId: 7,
			titulo: 'Práctica 1',
			cursoNombre: 'Matemática',
			horarioId: 3,
			cursoId: 5,
			salonId: 10,
			numeroSemana: 2,
			fechaEvaluacion: '2026-12-10',
			totalEstudiantes: 24,
			sinNota: 4,
			...parcial,
		});

		it('arma el texto de «sin nota» y el enlace a Calificaciones', () => {
			const [p] = pendientesVista([dto({})]);
			expect(p.sinNotaTexto).toBe('4 sin nota');
			expect(enlaceCalificaciones(p)).toEqual(['/intranet/profesor/cursos', '5', '10', 'calificaciones']);
		});

		it('sin salón el ítem no es navegable', () => {
			const [p] = pendientesVista([dto({ salonId: null })]);
			expect(enlaceCalificaciones(p)).toBeNull();
		});
	});
});
