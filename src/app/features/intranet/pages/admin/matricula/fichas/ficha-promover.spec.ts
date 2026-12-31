import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { FichaDetalle, PersonaFichaDetalle, PromocionFichaResultado, SalonAdminListDto } from '@data/models';
import { ClassroomsAdminApiService } from '@features/intranet/pages/admin/classrooms/services';
import { FichasApiService } from '../services/fichas-api.service';
import { FichaPromoverFacade } from './ficha-promover.facade';
import {
	clasificarErrorPromocion,
	efectoPromocion,
	ofreceInscripcion,
	opcionesSalonPromocion,
	textoResultadoPromocion,
	tieneSalon,
} from './ficha-promover.logic';

const salon = (parcial: Partial<SalonAdminListDto>): SalonAdminListDto =>
	({ id: 1, grado: 'PRIMERO', gradoOrden: 1, seccion: 'A', sede: 'Central', anio: 2027, estado: true, ...parcial }) as SalonAdminListDto;

const persona = (parcial: Partial<PersonaFichaDetalle>): PersonaFichaDetalle =>
	({
		id: 1, documentoTipo: 'DNI', documentoNumero: '40111222', nombres: 'Rosa', apellidoPaterno: 'Díaz', apellidoMaterno: null,
		telefono: null, correo: null, vive: true, ...parcial,
	}) as PersonaFichaDetalle;

const detalle = (parcial: Partial<FichaDetalle> = {}): FichaDetalle =>
	({
		id: 5, anio: 2027, situacion: 'EN_PROCESO', nombres: 'Lucía', apellidoPaterno: 'Rojas', apellidoMaterno: 'Díaz',
		documentoTipo: 'DNI', documentoNumero: '71234567', gradoId: 1, grado: 'Primero', padre: null, madre: null,
		responsableRol: null, responsable: null, responsableCorreo: null, hermanosSugeridos: [], rowVersion: 'V1', ...parcial,
	}) as FichaDetalle;

const resultado = (parcial: Partial<PromocionFichaResultado> = {}): PromocionFichaResultado => ({
	fichaId: 5, estudianteId: 90, nombreCompleto: 'Rojas Díaz, Lucía', anio: 2027, esNuevo: true, yaPromovida: false,
	reactivado: false, ...parcial,
});

describe('efectoPromocion', () => {
	it('muestra el estudiante, los familiares y al responsable económico como apoderado, antes de escribir', () => {
		const efecto = efectoPromocion(
			detalle({
				padre: persona({ nombres: 'Mario', apellidoPaterno: 'Rojas' }),
				madre: persona({ nombres: 'Rosa', apellidoPaterno: 'Díaz' }),
				responsableRol: 'MADRE',
				responsableCorreo: ' rosa@correo.pe ',
			}),
		);

		expect(efecto.estudiante).toEqual({ nombre: 'Rojas Díaz, Lucía', documento: 'DNI 71234567', grado: 'Primero', anio: 2027 });
		expect(efecto.familiares).toEqual(['Padre: Rojas, Mario', 'Madre: Díaz, Rosa']);
		expect(efecto.apoderado).toEqual({ nombre: 'Díaz, Rosa', correo: 'rosa@correo.pe' });
	});

	it('otra persona como responsable aparece entre los familiares; sin responsable no hay apoderado', () => {
		const otro = efectoPromocion(detalle({ responsableRol: 'OTRO', responsable: persona({ nombres: 'Ana', apellidoPaterno: 'Paz' }) }));
		expect(otro.familiares).toEqual(['Responsable económico: Paz, Ana']);
		expect(otro.apoderado).toEqual({ nombre: 'Paz, Ana', correo: null });

		expect(efectoPromocion(detalle()).apoderado).toBeNull();
	});
});

describe('resultado de la promoción', () => {
	it('dice cuál de los tres casos ocurrió', () => {
		expect(textoResultadoPromocion(resultado())).toBe('Estudiante creado');
		expect(textoResultadoPromocion(resultado({ yaPromovida: true }))).toContain('ya estaba promovida');
		expect(textoResultadoPromocion(resultado({ reactivado: true, esNuevo: false }))).toContain('se reincorporó');
	});

	it('la inscripción solo se ofrece al alumno nuevo (INV-PG06)', () => {
		expect(ofreceInscripcion(resultado())).toBe(true);
		expect(ofreceInscripcion(resultado({ reactivado: true, esNuevo: false }))).toBe(false);
	});
});

describe('opcionesSalonPromocion', () => {
	it('pone primero los salones del grado de la ficha, nombra la sede y deja fuera los inactivos', () => {
		const opciones = opcionesSalonPromocion(
			[
				salon({ id: 1, grado: 'INICIAL 5', gradoOrden: 0, seccion: 'A' }),
				salon({ id: 2, grado: 'PRIMERO', gradoOrden: 1, seccion: 'B' }),
				salon({ id: 3, grado: 'PRIMERO', gradoOrden: 1, seccion: 'A', sede: 'Anexo' }),
				salon({ id: 4, grado: 'PRIMERO', gradoOrden: 1, seccion: 'C', estado: false }),
			],
			'Primero',
		);
		expect(opciones).toEqual([
			{ id: 3, nombre: 'PRIMERO A · Anexo' },
			{ id: 2, nombre: 'PRIMERO B · Central' },
			{ id: 1, nombre: 'INICIAL 5 A · Central' },
		]);
	});

	it('la oferta de matrícula solo aplica con salón', () => {
		expect(tieneSalon(resultado({ salonId: 7 }))).toBe(true);
		expect(tieneSalon(resultado({ salonId: null }))).toBe(false);
		expect(tieneSalon(resultado())).toBe(false);
	});
});

describe('clasificarErrorPromocion', () => {
	it('lista lo que falta con el motivo del servidor', () => {
		const err = clasificarErrorPromocion({
			status: 400,
			error: { errorCode: 'FICHA_PROMOCION_INCOMPLETA', data: { faltantes: [{ campo: 'sede', motivo: 'Elegí la sede del estudiante.' }] } },
		});
		expect(err).toEqual({ tipo: 'incompleta', faltantes: [{ campo: 'sede', motivo: 'Elegí la sede del estudiante.' }] });
	});

	it('estudiante activo o egresado: mensaje propio y enlace al estudiante', () => {
		const activo = clasificarErrorPromocion({ status: 400, error: { errorCode: 'FICHA_POSTULANTE_ES_ESTUDIANTE', data: { estudianteId: 7 } } });
		const egresado = clasificarErrorPromocion({ status: 400, error: { errorCode: 'FICHA_POSTULANTE_EGRESADO', data: { estudianteId: 8 } } });

		expect(activo).toMatchObject({ tipo: 'estudiante', estudianteId: 7 });
		expect(egresado).toMatchObject({ tipo: 'estudiante', estudianteId: 8 });
		expect(egresado.tipo === 'estudiante' && egresado.mensaje).toContain('egresado');
	});

	it('conflicto, red y códigos desconocidos nunca muestran el texto crudo', () => {
		expect(clasificarErrorPromocion({ status: 409, error: { errorCode: 'FICHA_CONFLICTO' } })).toMatchObject({ tipo: 'general' });
		const red = clasificarErrorPromocion({ status: 0 });
		expect(red.tipo === 'general' && red.mensaje).toContain('Repetir es seguro');
		expect(clasificarErrorPromocion({ status: 400, error: { errorCode: 'X' } })).toEqual({
			tipo: 'general',
			mensaje: 'No se pudo promover la ficha. Intenta de nuevo.',
		});
	});
});

describe('FichaPromoverFacade', () => {
	beforeEach(() => TestBed.resetTestingModule());

	function crear(api: Partial<Record<keyof FichasApiService, unknown>>, salones: () => unknown = () => of([])) {
		TestBed.configureTestingModule({
			providers: [
				FichaPromoverFacade,
				{ provide: FichasApiService, useValue: api },
				{ provide: ClassroomsAdminApiService, useValue: { getSalonesAdmin: vi.fn(salones) } },
			],
		});
		return TestBed.inject(FichaPromoverFacade);
	}

	it('con una sola sede la elige sola; con varias espera a quien confirma', async () => {
		const una = crear({ detalle: () => of(detalle()), sedes: () => of([{ id: 3, nombre: 'Central' }]) });
		await una.abrir(5);
		expect(una.sedeId()).toBe(3);
		expect(una.puedePromover()).toBe(true);

		TestBed.resetTestingModule();
		const varias = crear({
			detalle: () => of(detalle()),
			sedes: () => of([{ id: 3, nombre: 'Central' }, { id: 4, nombre: 'Anexo' }]),
		});
		await varias.abrir(5);
		expect(varias.sedeId()).toBeNull();
		// La sede ya no es obligatoria: sin elegir, el servidor usa la de la ficha o la principal.
		expect(varias.puedePromover()).toBe(true);
	});

	it('con varias sedes muestra la de la ficha y promueve sin sede si no se elige ninguna', async () => {
		const promover = vi.fn(() => of(resultado()));
		const sedes = [{ id: 3, nombre: 'Central' }, { id: 4, nombre: 'Anexo' }];
		const conSede = crear({ detalle: () => of(detalle({ sedeId: 4 })), sedes: () => of(sedes), promover });
		await conSede.abrir(5);
		expect(conSede.sedeId()).toBe(4);

		TestBed.resetTestingModule();
		const sinSede = crear({ detalle: () => of(detalle()), sedes: () => of(sedes), promover });
		await sinSede.abrir(5);
		await sinSede.promover();
		expect(promover).toHaveBeenCalledWith(5, 0, null);
	});

	it('una ficha de verano sin tipo no se puede promover y dice qué falta', async () => {
		const promover = vi.fn();
		const facade = crear({ detalle: () => of(detalle({ periodo: 'VERANO', tipoVerano: null })), sedes: () => of([{ id: 3, nombre: 'Central' }]), promover });
		await facade.abrir(5);

		expect(facade.faltaExigido().map((f) => f.clave)).toEqual(['tipoVerano']);
		expect(facade.puedePromover()).toBe(false);
		await facade.promover();
		expect(promover).not.toHaveBeenCalled();

		TestBed.resetTestingModule();
		const conTipo = crear({ detalle: () => of(detalle({ periodo: 'VERANO', tipoVerano: 'NIVELACION' })), sedes: () => of([{ id: 3, nombre: 'Central' }]) });
		await conTipo.abrir(5);
		expect(conTipo.puedePromover()).toBe(true);
	});

	it('un carné de extranjería bloquea el botón y dice qué falta, sin llamar al servidor', async () => {
		const promover = vi.fn();
		const facade = crear({
			detalle: () => of(detalle({ documentoTipo: 'CE', documentoNumero: '001234567' })),
			sedes: () => of([{ id: 3, nombre: 'Central' }]),
			promover,
		});
		await facade.abrir(5);

		expect(facade.faltaExigido().map((f) => f.clave)).toEqual(['documento']);
		expect(facade.puedePromover()).toBe(false);
		await facade.promover();
		expect(promover).not.toHaveBeenCalled();
	});

	it('promueve con la sede elegida y no admite una segunda promoción en el mismo diálogo', async () => {
		const promover = vi.fn(() => of(resultado()));
		const facade = crear({ detalle: () => of(detalle()), sedes: () => of([{ id: 3, nombre: 'Central' }]), promover });
		await facade.abrir(5);

		await facade.promover();
		await facade.promover();

		expect(promover).toHaveBeenCalledTimes(1);
		expect(promover).toHaveBeenCalledWith(5, 3, null);
		expect(facade.resultado()?.estudianteId).toBe(90);
	});

	it('con salón elegido no hace falta sede: la sede sale del salón y el salón viaja al servidor', async () => {
		const promover = vi.fn(() => of(resultado({ salonId: 2 })));
		const facade = crear(
			{
				detalle: () => of(detalle()),
				sedes: () => of([{ id: 3, nombre: 'Central' }, { id: 4, nombre: 'Anexo' }]),
				promover,
			},
			() => of([salon({ id: 2 })]),
		);
		await facade.abrir(5);
		expect(facade.salones()).toEqual([{ id: 2, nombre: 'PRIMERO A · Central' }]);

		facade.salonId.set(2);
		expect(facade.puedePromover()).toBe(true);
		await facade.promover();

		expect(promover).toHaveBeenCalledWith(5, 0, 2);
	});

	it('si los salones no cargan, se puede promover igual sin salón', async () => {
		const facade = crear(
			{ detalle: () => of(detalle()), sedes: () => of([{ id: 3, nombre: 'Central' }]) },
			() => throwError(() => ({ status: 500 })),
		);
		await facade.abrir(5);

		expect(facade.errorSalones()).toBe(true);
		expect(facade.errorCarga()).toBe(false);
		expect(facade.puedePromover()).toBe(true);
	});

	it('un rechazo del servidor queda clasificado y se puede volver a intentar', async () => {
		const promover = vi.fn(() => throwError(() => ({ status: 0 })));
		const facade = crear({ detalle: () => of(detalle()), sedes: () => of([{ id: 3, nombre: 'Central' }]), promover });
		await facade.abrir(5);

		await facade.promover();

		expect(facade.error()?.tipo).toBe('general');
		expect(facade.resultado()).toBeNull();
		expect(facade.puedePromover()).toBe(true);
	});

	it('el detalle real llega sin las propiedades null: igual recomienda grado, responsable y correo', async () => {
		const sinNulos = { ...detalle() } as Partial<FichaDetalle>;
		delete sinNulos.gradoId;
		delete sinNulos.grado;
		delete sinNulos.responsableRol;
		delete sinNulos.responsableCorreo;
		const facade = crear({ detalle: () => of(sinNulos as FichaDetalle), sedes: () => of([{ id: 3, nombre: 'Central' }]) });
		await facade.abrir(5);

		expect(facade.faltaRecomendado().map((f) => f.clave)).toEqual(['grado', 'responsable', 'correo']);
		expect(facade.puedePromover()).toBe(true);
	});

	it('si no carga la ficha o las sedes, lo dice y no deja promover', async () => {
		const facade = crear({ detalle: () => of(detalle()), sedes: () => throwError(() => ({ status: 403 })) });
		await facade.abrir(5);

		expect(facade.errorCarga()).toBe(true);
		expect(facade.puedePromover()).toBe(false);
	});
});
