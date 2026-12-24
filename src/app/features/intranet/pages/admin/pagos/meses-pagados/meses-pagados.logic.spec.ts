import { describe, expect, it } from 'vitest';

import type { MesesPagadosCelda, MesesPagadosEstado, MesesPagadosFila, MesesPagadosPension, SalonAdminListDto } from '@data/models';
import {
	ESTADOS_LEYENDA,
	ESTADO_VISUAL,
	agruparSalonesPorSede,
	celdasDeFila,
	contarPagadas,
	esCeldaRelevante,
	etiquetaCelda,
	mensajeErrorMatriz,
	mensajeSinResultados,
	puedeCobrar,
	resumenMeses,
	textoCelda,
	tieneSaldo,
} from './meses-pagados.logic';

const ESTADOS: MesesPagadosEstado[] = ['Pagado', 'Vencida', 'EnPlazo', 'Pendiente', 'SinDato', 'SinCargo', 'NoAplica'];

const PENSIONES: MesesPagadosPension[] = [
	{ numero: 1, etiqueta: 'Marzo', vencimiento: '2026-03-31' },
	{ numero: 2, etiqueta: 'Abril', vencimiento: '2026-04-30' },
];

const celda = (estado: MesesPagadosEstado, saldo = 0): MesesPagadosCelda => ({ estado, saldo });

/** Fila de prueba: por defecto todo «Sin cargo»; cada prueba cambia solo lo que le importa. */
function fila(parcial: Partial<MesesPagadosFila> = {}): MesesPagadosFila {
	return {
		estudianteId: 1,
		estudiante: 'Pérez, Ana',
		matricula: celda('SinCargo'),
		inscripcion: celda('NoAplica'),
		utiles: celda('SinCargo'),
		pensiones: [celda('SinCargo'), celda('SinCargo')],
		mesesPagados: 0,
		...parcial,
	};
}

const salon = (id: number, grado: string, gradoOrden: number, seccion: string, sede: string): SalonAdminListDto =>
	({ id, grado, gradoOrden, seccion, sede }) as SalonAdminListDto;

describe('meses-pagados.logic', () => {
	it('cada uno de los 7 estados se reconoce sin depender del color: tiene texto e icono propios', () => {
		const textos = ESTADOS.map((e) => ESTADO_VISUAL[e].texto);
		const iconos = ESTADOS.map((e) => ESTADO_VISUAL[e].icono);

		expect(new Set(textos).size).toBe(7);
		expect(new Set(iconos).size).toBe(7);
		for (const e of ESTADOS) expect(ESTADO_VISUAL[e].icono).toMatch(/^pi pi-/);
	});

	it('la leyenda lista los 7 estados exactamente una vez', () => {
		expect([...ESTADOS_LEYENDA].sort()).toEqual([...ESTADOS].sort());
	});

	it('«Sin dato» tiene su propia clase: no se pinta como deuda ni como pagado (INV-PG14)', () => {
		const clase = ESTADO_VISUAL.SinDato.clase;

		expect(clase).not.toBe(ESTADO_VISUAL.Vencida.clase);
		expect(clase).not.toBe(ESTADO_VISUAL.Pagado.clase);
	});

	it('el saldo solo se muestra en Vencida, EnPlazo y Pendiente y cuando es mayor a cero', () => {
		expect(tieneSaldo({ estado: 'Vencida', saldo: 50 })).toBe(true);
		expect(tieneSaldo({ estado: 'EnPlazo', saldo: 50 })).toBe(true);
		expect(tieneSaldo({ estado: 'Pendiente', saldo: 50 })).toBe(true);
		expect(tieneSaldo({ estado: 'Vencida', saldo: 0 })).toBe(false);
		expect(tieneSaldo({ estado: 'Pagado', saldo: 50 })).toBe(false);
		expect(tieneSaldo({ estado: 'SinDato', saldo: 50 })).toBe(false);
	});

	it('la etiqueta accesible incluye columna, estado y saldo si lo hay', () => {
		expect(etiquetaCelda('Marzo', { estado: 'Pagado', saldo: 0 })).toBe('Marzo: Pagado');
		expect(etiquetaCelda('Abril', { estado: 'Vencida', saldo: 120 })).toMatch(/^Abril: Vencida, falta .*120/);
	});

	it('contarPagadas cuenta solo «Pagado»', () => {
		expect(
			contarPagadas([
				{ estado: 'Pagado', saldo: 0 },
				{ estado: 'Vencida', saldo: 10 },
				{ estado: 'SinDato', saldo: 0 },
				{ estado: 'Pagado', saldo: 0 },
			]),
		).toBe(2);
	});
});

describe('meses-pagados.logic · fila de un alumno (A4-P02, A4-P03)', () => {
	it('las celdas van pensiones primero y luego las 3 informativas, con el nombre de su columna', () => {
		const columnas = celdasDeFila(fila(), PENSIONES).map((c) => c.columna);

		expect(columnas).toEqual(['Marzo', 'Abril', 'Matrícula', 'Inscripción', 'Útiles']);
	});

	it('«Sin cargo» y «No aplica» no son relevantes; el resto sí, incluido «Sin dato»', () => {
		const relevantes = ESTADOS.filter((e) => esCeldaRelevante(celda(e)));

		expect(relevantes).toEqual(['Pagado', 'Vencida', 'EnPlazo', 'Pendiente', 'SinDato']);
	});

	it('se puede cobrar con una pensión vencida', () => {
		expect(puedeCobrar(fila({ pensiones: [celda('Pagado'), celda('Vencida', 120)] }), PENSIONES)).toBe(true);
	});

	it('se puede cobrar con una informativa pendiente (matrícula por pagar)', () => {
		expect(puedeCobrar(fila({ matricula: celda('Pendiente', 320) }), PENSIONES)).toBe(true);
	});

	it('no se ofrece cobrar lo que está en plazo, pagado o «sin dato» (INV-PG17: no es deuda)', () => {
		const sinDeuda = fila({ pensiones: [celda('EnPlazo', 100), celda('SinDato')], utiles: celda('Pagado') });

		expect(puedeCobrar(sinDeuda, PENSIONES)).toBe(false);
	});

	it('el resumen dice «N de M»', () => {
		expect(resumenMeses(1, 10)).toBe('1 de 10');
		expect(resumenMeses(0, 5)).toBe('0 de 5');
	});

	it('el texto de la celda lleva el saldo solo cuando hay algo por pagar', () => {
		expect(textoCelda(celda('Pagado'))).toBe('Pagado');
		expect(textoCelda(celda('Vencida', 120))).toMatch(/^Vencida · .*120/);
		expect(textoCelda(celda('SinDato'))).toBe('Por confirmar');
	});
});

describe('meses-pagados.logic · salones por sede (A4-P10)', () => {
	it('con varias sedes agrupa por sede y ordena cada grupo por grado y sección', () => {
		const grupos = agruparSalonesPorSede([
			salon(3, '2°', 2, 'A', 'Sede Prueba'),
			salon(1, '1°', 1, 'B', 'Sede Principal'),
			salon(2, '1°', 1, 'A', 'Sede Principal'),
		]);

		expect(grupos.map((g) => g.sede)).toEqual(['Sede Principal', 'Sede Prueba']);
		expect(grupos[0].opciones.map((o) => o.salonId)).toEqual([2, 1]);
		expect(grupos[0].opciones[0].nombre).toBe('1° A');
		expect(grupos[0].opciones[0].nombreCompleto).toBe('1° A · Sede Principal');
	});

	it('con una sola sede no hay grupos que nombrar y el nombre no repite la sede', () => {
		const grupos = agruparSalonesPorSede([salon(1, '1°', 1, 'A', 'Central'), salon(2, '2°', 2, 'A', 'Central')]);

		expect(grupos).toHaveLength(1);
		expect(grupos[0].sede).toBeNull();
		expect(grupos[0].opciones[0].nombreCompleto).toBe('1° A');
	});

	it('sin salones no hay grupos', () => {
		expect(agruparSalonesPorSede([])).toEqual([]);
	});
});

describe('meses-pagados.logic · textos de estado (A4-P06, A4-P08)', () => {
	it('el error nombra el salón y dice qué hacer', () => {
		expect(mensajeErrorMatriz('INICIAL 3 AÑOS A')).toBe(
			'No pudimos cargar los meses pagados de INICIAL 3 AÑOS A. Revisa tu conexión e inténtalo de nuevo.',
		);
	});

	it('sin salón conocido el error sigue siendo legible', () => {
		expect(mensajeErrorMatriz(null)).toBe(
			'No pudimos cargar los meses pagados. Revisa tu conexión e inténtalo de nuevo.',
		);
	});

	it('el vacío cita lo buscado; sin texto cae al mensaje genérico', () => {
		expect(mensajeSinResultados('zz')).toBe('Ningún alumno coincide con «zz».');
		expect(mensajeSinResultados('')).toBe('Ningún alumno coincide con la búsqueda.');
	});
});
