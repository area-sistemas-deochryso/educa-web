import { describe, expect, it } from 'vitest';

import type { CuentaCargo, EstadoCuenta, EstudianteAsistencia } from '@data/models';
import {
	apoderadoFrom,
	asistenciaMesFromSalon,
	buildPerfilLinks,
	cuentaFrom,
	monthKey,
	pagosSituacionFrom,
	tipoPersonaAsistencia,
	type PerfilCapabilities,
} from './usuario-perfil.logic';

const ALL: PerfilCapabilities = { pagos: true, asistencia: true, permisos: true, salones: true };
const NONE: PerfilCapabilities = { pagos: false, asistencia: false, permisos: false, salones: false };

const estudiante = { id: 7, dni: '12345678', rol: 'Estudiante', nombreCompleto: 'ANA PEREZ', salonId: 3, salonNombre: '1ro A' };
const profesor = { id: 9, dni: '87654321', rol: 'Profesor', nombreCompleto: 'LUIS RAMOS' };

describe('buildPerfilLinks', () => {
	it('muestra los cuatro enlaces a un estudiante con salón si el usuario tiene todas las capabilities', () => {
		const keys = buildPerfilLinks(estudiante, ALL).map((l) => l.key);
		expect(keys).toEqual(['pagos', 'asistencia', 'permisos', 'salones']);
	});

	it('no muestra ningún enlace sin capabilities', () => {
		expect(buildPerfilLinks(estudiante, NONE)).toEqual([]);
	});

	it('omite Estado de cuenta y Salón para un profesor sin salón', () => {
		const keys = buildPerfilLinks(profesor, ALL).map((l) => l.key);
		expect(keys).toEqual(['asistencia', 'permisos']);
	});

	it('apunta el estado de cuenta al id del estudiante y la asistencia a su DNI y tipo', () => {
		const links = buildPerfilLinks(estudiante, ALL);
		expect(links[0].commands).toEqual(['/intranet/admin/pagos/estado-cuenta', 7]);
		expect(links[1].queryParams).toEqual({ tipoPersona: 'E', dni: '12345678' });
		expect(links[2].queryParams).toMatchObject({ usuario: 7, dni: '12345678', rol: 'Estudiante' });
	});
});

describe('tipoPersonaAsistencia', () => {
	it('mapea cada rol al código del módulo de asistencia', () => {
		expect(tipoPersonaAsistencia('Profesor')).toBe('P');
		expect(tipoPersonaAsistencia('Promotor')).toBe('M');
		expect(tipoPersonaAsistencia('Director')).toBe('D');
		expect(tipoPersonaAsistencia('Estudiante')).toBe('E');
	});
});

describe('asistenciaMesFromSalon', () => {
	const lista = [
		{ estudianteId: 1, resumen: { presentes: 10, tardanzas: 1, faltas: 2, justificados: 0, diasExigibles: 13, porcentaje: 85 } },
		{ estudianteId: 2, resumen: null },
	] as unknown as EstudianteAsistencia[];

	it('toma la cifra del servidor de la fila de la persona', () => {
		expect(asistenciaMesFromSalon(lista, 1)).toMatchObject({ porcentaje: 85, faltas: 2, diasExigibles: 13 });
	});

	it('devuelve null si no está en la lista o no hay resumen', () => {
		expect(asistenciaMesFromSalon(lista, 99)).toBeNull();
		expect(asistenciaMesFromSalon(lista, 2)).toBeNull();
	});
});

describe('monthKey', () => {
	it('rellena el mes con cero', () => {
		expect(monthKey(new Date(2026, 2, 15))).toBe('2026-03');
	});
});

describe('pagosSituacionFrom', () => {
	const cargo = (estado: CuentaCargo['estado']) => ({ estado }) as CuentaCargo;
	const cuenta = {
		categoria: 'ConDeuda',
		deudaVencida: 300,
		pendienteTotal: 500,
		tieneDatosSinConfirmar: false,
		cargos: [cargo('Pagado'), cargo('Vencida'), cargo('Vencida'), cargo('EnPlazo'), cargo('Pendiente')],
	} as unknown as EstadoCuenta;

	it('cuenta las cuotas vencidas y agrupa los segmentos', () => {
		const view = pagosSituacionFrom(cuenta);
		expect(view.cuotasVencidas).toBe(2);
		expect(view.segments.map((s) => [s.label, s.value])).toEqual([
			['Pagadas', 1],
			['En plazo', 2],
			['Vencidas', 2],
		]);
		expect(view).toMatchObject({ categoriaLabel: 'Con deuda', tone: 'danger', deudaVencida: 300, pendienteTotal: 500 });
	});

	it('omite los segmentos vacíos', () => {
		const view = pagosSituacionFrom({ ...cuenta, categoria: 'AlDia', cargos: [cargo('Pagado')] });
		expect(view.segments).toHaveLength(1);
		expect(view.tone).toBe('success');
	});
});

describe('cuentaFrom', () => {
	it('formatea fechas y descarta correo vacío', () => {
		expect(cuentaFrom({ correo: '  ', fechaRegistro: '2026-03-05T10:00:00', fechaModificacion: undefined })).toEqual({
			correo: null,
			registrado: '05/03/2026',
			modificado: null,
		});
	});
});

describe('apoderadoFrom', () => {
	it('arma enlaces tel y mailto solo con dato', () => {
		const a = apoderadoFrom({ nombreApoderado: 'MARIA', telefonoApoderado: '999 888 777', correoApoderado: 'm@x.pe' });
		expect(a.telHref).toBe('tel:999888777');
		expect(a.mailHref).toBe('mailto:m@x.pe');
		expect(a.faltantes).toEqual([]);
	});

	it('lista lo que falta y no genera enlaces', () => {
		const a = apoderadoFrom({ nombreApoderado: ' ' });
		expect(a.telHref).toBeNull();
		expect(a.mailHref).toBeNull();
		expect(a.faltantes).toEqual(['nombre', 'teléfono', 'correo']);
	});
});
