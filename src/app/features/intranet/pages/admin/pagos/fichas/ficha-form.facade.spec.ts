import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { FichaDetalle, GuardarFichaResultado, PersonaFichaDetalle, PersonaPorDocumento } from '@data/models';
import { GradosService } from '@features/intranet/pages/admin/cursos/services';
import { FichasApiService } from '../services/fichas-api.service';
import { FichaFormFacade } from './ficha-form.facade';

const detalle = (parcial: Partial<FichaDetalle> = {}): FichaDetalle =>
	({
		id: 5, anio: 2027, situacion: 'EN_PROCESO', nombres: 'Lucía', apellidoPaterno: 'Rojas', apellidoMaterno: null,
		documentoTipo: null, documentoNumero: null, fechaNacimiento: null, sexo: null, paisNacimiento: null, nacionalidad: null,
		ubigeo: null, domicilio: null, gradoId: null, grado: null, viveCon: null, tieneNecesidadEspecial: false,
		necesidadEspecialDetalle: null, colegioProcedencia: null, tieneHermanos: false, hermanosGrado: null, padre: null, madre: null,
		responsableRol: null, responsable: null, responsableCorreo: null, usuarioReg: 'u', fechaReg: '2026-12-02T10:00:00',
		usuarioMod: null, fechaMod: null, rowVersion: 'V1', hermanosSugeridos: [], ...parcial,
	}) as FichaDetalle;

const resultado = (parcial: Partial<FichaDetalle> = {}, advertencias: GuardarFichaResultado['advertencias'] = []): GuardarFichaResultado => ({
	ficha: detalle(parcial),
	advertencias,
});

const madreGuardada: PersonaFichaDetalle = {
	id: 9, documentoTipo: 'DNI', documentoNumero: '40111222', nombres: 'Rosa', apellidoPaterno: 'Díaz', apellidoMaterno: null,
	fechaNacimiento: null, paisNacimiento: null, nacionalidad: 'Peruana', ubigeo: null, domicilio: null, telefono: '999111222',
	correo: 'rosa@correo.pe', estadoCivil: null, religion: null, gradoInstruccion: null, ocupacion: null, laboralCentro: null,
	laboralCargo: null, laboralDireccion: null, laboralTelefono: null, vive: true,
};

function crear(api: Partial<Record<keyof FichasApiService, unknown>>) {
	TestBed.configureTestingModule({
		providers: [
			FichaFormFacade,
			{ provide: FichasApiService, useValue: { sedes: () => of([{ id: 7, nombre: 'Sede Central' }]), ...api } },
			{ provide: GradosService, useValue: { getGrados: () => of([{ id: 1, nombre: 'Primero' }]) } },
		],
	});
	const facade = TestBed.inject(FichaFormFacade);
	facade.iniciarNueva();
	return facade;
}

const escribirMinimo = (facade: FichaFormFacade): void =>
	facade.model.update((m) => ({ ...m, nombres: 'Lucía', apellidoPaterno: 'Rojas' }));

describe('FichaFormFacade', () => {
	beforeEach(() => TestBed.resetTestingModule());

	it('una ficha nueva parte sin cambios y con los grados cargados', () => {
		const facade = crear({});

		expect(facade.esNueva()).toBe(true);
		expect(facade.haySinGuardar()).toBe(false);
		expect(facade.grados()).toEqual([{ id: 1, nombre: 'Primero' }]);
	});

	it('escribir marca cambios sin guardar; volver al valor original los quita', () => {
		const facade = crear({});

		escribirMinimo(facade);
		expect(facade.haySinGuardar()).toBe(true);

		facade.model.update((m) => ({ ...m, nombres: '', apellidoPaterno: '' }));
		expect(facade.haySinGuardar()).toBe(false);
	});

	describe('guardar', () => {
		it('no llama al servidor si falta lo mínimo, y recién entonces muestra los errores', async () => {
			const crearApi = vi.fn();
			const facade = crear({ crear: crearApi });
			expect(facade.erroresVisibles()).toEqual({});

			const r = await facade.guardar();

			expect(r).toEqual({ tipo: 'invalido' });
			expect(crearApi).not.toHaveBeenCalled();
			expect(Object.keys(facade.erroresVisibles())).toEqual(['postulante.nombres', 'postulante.apellidoPaterno']);
		});

		it('crea la ficha, la carga como detalle y deja de tener cambios', async () => {
			const crearApi = vi.fn(() => of(resultado()));
			const facade = crear({ crear: crearApi });
			escribirMinimo(facade);

			const r = await facade.guardar();

			expect(r).toEqual({ tipo: 'creada', id: 5 });
			expect(crearApi).toHaveBeenCalledTimes(1);
			expect(facade.esNueva()).toBe(false);
			expect(facade.haySinGuardar()).toBe(false);
		});

		it('al editar manda el rowVersion del último detalle al PUT', async () => {
			const actualizar = vi.fn(() => of(resultado({ rowVersion: 'V2' })));
			const facade = crear({ actualizar, detalle: () => of(detalle({ rowVersion: 'V1' })) });
			await facade.cargar(5);
			facade.model.update((m) => ({ ...m, nombres: 'Lucía Ana' }));

			const r = await facade.guardar();

			expect(r).toEqual({ tipo: 'actualizada', id: 5 });
			expect(actualizar).toHaveBeenCalledWith(5, expect.objectContaining({ rowVersion: 'V1', nombres: 'Lucía Ana' }));
			expect(facade.detalle()?.rowVersion).toBe('V2');
		});

		it('conserva las advertencias del servidor tras guardar', async () => {
			const advertencia = { persona: 'MADRE' as const, campo: 'correo', valorGuardado: 'a@b.pe', valorIngresado: 'c@d.pe', actualizado: false };
			const facade = crear({ crear: () => of(resultado({}, [advertencia])) });
			escribirMinimo(facade);

			await facade.guardar();

			expect(facade.advertencias()).toEqual([advertencia]);
		});

		it('un duplicado deja los datos en pantalla y ofrece la ficha existente', async () => {
			const err = { status: 409, error: { errorCode: 'FICHA_POSTULANTE_DUPLICADO', data: { fichaId: 12, situacion: 'DESCARTADO' } } };
			const facade = crear({ crear: () => throwError(() => err) });
			escribirMinimo(facade);

			const r = await facade.guardar();

			expect(r).toEqual({ tipo: 'error' });
			expect(facade.errorGuardado()).toEqual({ tipo: 'duplicado', fichaId: 12, situacion: 'DESCARTADO' });
			expect(facade.model().nombres).toBe('Lucía');
			expect(facade.haySinGuardar()).toBe(true);
		});

		it('no admite un segundo guardado mientras uno está en curso', async () => {
			let resolver: (r: GuardarFichaResultado) => void = () => undefined;
			const pendiente = new Promise<GuardarFichaResultado>((res) => (resolver = res));
			const crearApi = vi.fn(() => ({ subscribe: (o: { next: (v: GuardarFichaResultado) => void; complete: () => void }) => { void pendiente.then((v) => { o.next(v); o.complete(); }); return { unsubscribe: () => undefined }; } }));
			const facade = crear({ crear: crearApi });
			escribirMinimo(facade);

			const primero = facade.guardar();
			const segundo = await facade.guardar();
			resolver(resultado());
			await primero;

			expect(segundo).toEqual({ tipo: 'ocupado' });
			expect(crearApi).toHaveBeenCalledTimes(1);
		});
	});

	describe('buscarPersona', () => {
		const hallada = (): PersonaPorDocumento => ({ persona: madreGuardada, fichas: [{ fichaId: 1, anio: 2026, situacion: 'PROMOVIDO', nombreCompleto: 'X', roles: ['MADRE'] }] });

		it('rellena lo que está en blanco, sin pisar lo escrito, y recuerda a la persona guardada', async () => {
			const personaPorDocumento = vi.fn(() => of(hallada()));
			const facade = crear({ personaPorDocumento });
			facade.model.update((m) => ({ ...m, madre: { ...m.madre, documentoNumero: '40111222', telefono: '988000111' } }));

			await facade.buscarPersona('madre');

			expect(personaPorDocumento).toHaveBeenCalledWith('DNI', '40111222');
			expect(facade.model().madre.nombres).toBe('Rosa');
			expect(facade.model().madre.telefono).toBe('988000111');
			expect(facade.guardadas().madre?.id).toBe(9);
			expect(facade.mensajePersona()?.texto).toContain('Figura en 1 ficha.');
		});

		it('marca como diferencia el dato escrito que no coincide con lo guardado', async () => {
			const facade = crear({ personaPorDocumento: () => of(hallada()) });
			facade.model.update((m) => ({ ...m, madre: { ...m.madre, documentoNumero: '40111222', telefono: '988000111' } }));

			await facade.buscarPersona('madre');

			expect(facade.diferencias().madre).toEqual({ telefono: '999111222' });
			expect(facade.diferencias().padre).toEqual({});
		});

		it('una persona inexistente (null) no es un error: se registrará como nueva', async () => {
			const facade = crear({ personaPorDocumento: () => of(null) });
			facade.model.update((m) => ({ ...m, padre: { ...m.padre, documentoNumero: '12345678' } }));

			await facade.buscarPersona('padre');

			expect(facade.guardadas().padre).toBeUndefined();
			expect(facade.mensajePersona()?.texto).toContain('persona nueva');
		});

		it('no consulta con el número vacío ni con un documento inválido', async () => {
			const personaPorDocumento = vi.fn(() => of(null));
			const facade = crear({ personaPorDocumento });

			await facade.buscarPersona('padre');
			expect(facade.mensajePersona()?.texto).toContain('Escribe el número');

			facade.model.update((m) => ({ ...m, padre: { ...m.padre, documentoNumero: 'ABC' } }));
			await facade.buscarPersona('padre');
			expect(facade.mensajePersona()?.texto).toContain('Revisa el documento');
			expect(personaPorDocumento).not.toHaveBeenCalled();
		});

		it('ante un error del servidor avisa y no deja la búsqueda trabada', async () => {
			const facade = crear({ personaPorDocumento: () => throwError(() => ({ status: 500 })) });
			facade.model.update((m) => ({ ...m, padre: { ...m.padre, documentoNumero: '12345678' } }));

			await facade.buscarPersona('padre');

			expect(facade.mensajePersona()?.texto).toContain('No se pudo buscar');
			expect(facade.buscandoPersona()).toBeNull();
		});
	});

	describe('cargar', () => {
		it('una ficha promovida queda en solo lectura', async () => {
			const facade = crear({ detalle: () => of(detalle({ situacion: 'PROMOVIDO' })) });

			await facade.cargar(5);

			expect(facade.soloLectura()).toBe(true);
			expect(facade.esNueva()).toBe(false);
		});

		it('si falla marca el error de carga y no deja el formulario cargando', async () => {
			const facade = crear({ detalle: () => throwError(() => ({ status: 500 })) });

			await facade.cargar(5);

			expect(facade.errorCarga()).toBe(true);
			expect(facade.cargando()).toBe(false);
		});

		it('si la lista de grados no carga, la ficha igual se puede completar', () => {
			TestBed.configureTestingModule({
				providers: [
					FichaFormFacade,
					{ provide: FichasApiService, useValue: { sedes: () => of([]) } },
					{ provide: GradosService, useValue: { getGrados: () => throwError(() => ({ status: 403 })) } },
				],
			});
			const facade = TestBed.inject(FichaFormFacade);

			facade.iniciarNueva();

			expect(facade.errorGrados()).toBe(true);
			expect(facade.grados()).toEqual([]);
		});
	});

	describe('ficha de un alumno (xrepo-125 F9)', () => {
		it('carga las sedes para elegir', () => {
			const facade = crear({});

			expect(facade.sedes()).toEqual([{ id: 7, nombre: 'Sede Central' }]);
		});

		it('la ficha de un alumno enlazado se edita aunque su situación sea PROMOVIDO', async () => {
			const facade = crear({ detalle: () => of(detalle({ situacion: 'PROMOVIDO', estudianteId: 33, periodo: 'VERANO', sedeId: 7 })) });
			await facade.cargar(5);

			expect(facade.esDeAlumno()).toBe(true);
			expect(facade.soloLectura()).toBe(false);
			expect(facade.model().periodo).toBe('VERANO');
			expect(facade.model().sedeId).toBe(7);
		});

		it('año, periodo y documento de la ficha de un alumno quedan fijos; el resto se edita', async () => {
			const facade = crear({ detalle: () => of(detalle({ situacion: 'PROMOVIDO', estudianteId: 33 })) });
			await facade.cargar(5);

			expect(facade.campos.anio().disabled()).toBe(true);
			expect(facade.campos.periodo().disabled()).toBe(true);
			expect(facade.campos.documentoNumero().disabled()).toBe(true);
			expect(facade.campos.nombres().disabled()).toBe(false);
			expect(facade.campos.sedeId().disabled()).toBe(false);
		});

		it('una ficha promovida sin estudiante enlazado y una descartada siguen en solo lectura', async () => {
			const promovida = crear({ detalle: () => of(detalle({ situacion: 'PROMOVIDO', estudianteId: null })) });
			await promovida.cargar(5);
			expect(promovida.soloLectura()).toBe(true);

			TestBed.resetTestingModule();
			const descartada = crear({ detalle: () => of(detalle({ situacion: 'DESCARTADO' })) });
			await descartada.cargar(5);
			expect(descartada.soloLectura()).toBe(true);
		});

		it('una ficha en proceso conserva su año, periodo y documento editables', async () => {
			const facade = crear({ detalle: () => of(detalle()) });
			await facade.cargar(5);

			expect(facade.esDeAlumno()).toBe(false);
			expect(facade.campos.anio().disabled()).toBe(false);
			expect(facade.campos.periodo().disabled()).toBe(false);
		});

		it('guardar manda el periodo y la sede elegidos', async () => {
			const actualizar = vi.fn((_id: number, _p: unknown) => of(resultado({ situacion: 'PROMOVIDO', estudianteId: 33, periodo: 'VERANO', sedeId: 7 })));
			const facade = crear({ detalle: () => of(detalle({ situacion: 'PROMOVIDO', estudianteId: 33, periodo: 'VERANO', sedeId: null })), actualizar });
			await facade.cargar(5);
			facade.model.update((m) => ({ ...m, sedeId: 7 }));

			await facade.guardar();

			expect(actualizar).toHaveBeenCalledWith(5, expect.objectContaining({ periodo: 'VERANO', sedeId: 7, rowVersion: 'V1' }));
		});
	});
});
