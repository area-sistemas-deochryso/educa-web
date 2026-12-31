import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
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
			{ provide: FichasApiService, useValue: { sedes: () => of([{ id: 7, nombre: 'Sede Central' }]), consultarDni: () => of({ estado: 'SIN_DATO', sugerido: false }), ...api } },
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
					{ provide: FichasApiService, useValue: { sedes: () => of([]), consultarDni: () => of({ estado: 'SIN_DATO', sugerido: false }) } },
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

		it('preselecciona la sede principal que informa el servidor, sin dejar la ficha con cambios sin guardar', () => {
			const facade = crear({ sedes: () => of([{ id: 7, nombre: 'Educa (talleres)' }, { id: 1, nombre: 'Educa (colegio)', esPrincipal: true }]) });

			expect(facade.model().sedeId).toBe(1);
			expect(facade.haySinGuardar()).toBe(false);
		});

		it('sin sede principal configurada deja la sede vacía', () => {
			const facade = crear({});

			expect(facade.model().sedeId).toBeNull();
		});

		it('no pisa la sede que la persona ya eligió antes de que llegara la lista', () => {
			const facade = crear({ sedes: () => of([]) });
			facade.model.update((m) => ({ ...m, sedeId: 7 }));
			facade.sedes.set([{ id: 1, nombre: 'Educa (colegio)', esPrincipal: true }]);

			expect(facade.model().sedeId).toBe(7);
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
	describe('ficha rápida y familia (xrepo-131)', () => {
		it('una ficha nueva parte con el colegio vacío, Perú / peruano y hoy como fecha de inscripción', () => {
			const facade = crear({});

			expect(facade.model()).toMatchObject({ colegioProcedencia: '', paisNacimiento: 'Perú', nacionalidad: 'peruano' });
			expect(facade.model().fechaInscripcion).not.toBeNull();
			expect(facade.haySinGuardar()).toBe(false);
		});

		it('una ficha cargada conserva el colegio que tenía: vacío queda vacío y «Educa» (alumno que ya estuvo) se conserva', async () => {
			const facade = crear({ detalle: () => of(detalle({ colegioProcedencia: null })) });

			await facade.cargar(5);

			expect(facade.model().colegioProcedencia).toBe('');

			TestBed.resetTestingModule();
			const conEduca = crear({ detalle: () => of(detalle({ colegioProcedencia: 'Educa' })) });
			await conEduca.cargar(5);

			expect(conEduca.model().colegioProcedencia).toBe('Educa');
		});

		it('guarda con solo el DNI del postulante', async () => {
			const crearApi = vi.fn((_p: unknown) => of(resultado()));
			const facade = crear({ crear: crearApi });
			facade.model.update((m) => ({ ...m, documentoNumero: '12345678' }));

			const r = await facade.guardar();

			expect(r).toEqual({ tipo: 'creada', id: 5 });
			expect(crearApi).toHaveBeenCalledWith(expect.objectContaining({ documentoNumero: '12345678', nombres: null, colegioProcedencia: null, sedeId: null }));
		});

		it('rechaza sin DNI ni nombres y no llama al servidor', async () => {
			const crearApi = vi.fn();
			const facade = crear({ crear: crearApi });

			expect(await facade.guardar()).toEqual({ tipo: 'invalido' });
			expect(crearApi).not.toHaveBeenCalled();
		});

		it('«Cuenta con»: encender y apagar familiares decide los bloques y las opciones', () => {
			const facade = crear({});

			facade.alternarFamiliar('padre');
			facade.alternarFamiliar('apoderado');

			expect(facade.bloquesFamiliares()).toEqual(['padre', 'apoderado']);
			expect(facade.opcionesViveCon()).toEqual(['PADRE', 'APODERADO']);
			expect(facade.opcionesResponsable()).toEqual(['PADRE', 'APODERADO']);

			facade.alternarFamiliar('padre');
			expect(facade.bloquesFamiliares()).toEqual(['apoderado']);
		});

		it('«Vive con» exige familiar activo: la opción inactiva se ignora, repetir la marcada la quita', () => {
			const facade = crear({});

			facade.alternarViveCon('MADRE');
			expect(facade.model().viveConRoles).toEqual([]);

			facade.alternarFamiliar('madre');
			facade.alternarViveCon('MADRE');
			expect(facade.model().viveConRoles).toEqual(['MADRE']);
			expect(facade.viveConRoles()).toEqual(['MADRE']);

			facade.alternarViveCon('MADRE');
			expect(facade.model().viveConRoles).toEqual([]);
		});

		it('«Vive con» y el responsable económico aceptan varios roles a la vez', () => {
			const facade = crear({});
			facade.alternarFamiliar('padre');
			facade.alternarFamiliar('madre');
			facade.alternarFamiliar('apoderado');

			facade.alternarViveCon('MADRE');
			facade.alternarViveCon('PADRE');
			facade.alternarResponsable('APODERADO');
			facade.alternarResponsable('PADRE');

			expect(facade.viveConRoles()).toEqual(['PADRE', 'MADRE']);
			expect(facade.responsableRoles()).toEqual(['PADRE', 'APODERADO']);

			facade.alternarResponsable('APODERADO');
			expect(facade.responsableRoles()).toEqual(['PADRE']);
		});

		it('apagar al familiar con quien vive quita su «Vive con» y su responsable, y deja los demás', () => {
			const facade = crear({});
			facade.alternarFamiliar('padre');
			facade.alternarFamiliar('madre');
			facade.alternarViveCon('PADRE');
			facade.alternarViveCon('MADRE');
			facade.alternarResponsable('MADRE');
			facade.alternarResponsable('PADRE');

			facade.alternarFamiliar('madre');

			expect(facade.model().viveConRoles).toEqual(['PADRE']);
			expect(facade.model().responsableRoles).toEqual(['PADRE']);
		});

		it('el domicilio del alumno se copia a quien vive con él y sigue al alumno cuando cambia', () => {
			const facade = crear({});
			facade.alternarFamiliar('padre');
			facade.alternarFamiliar('madre');
			facade.model.update((m) => ({ ...m, domicilio: 'Av. Lima 123', distrito: 'Miraflores', madre: { ...m.madre, nombres: 'Rosa' } }));
			facade.alternarViveCon('MADRE');
			TestBed.tick();

			expect(facade.model().madre).toMatchObject({ domicilio: 'Av. Lima 123', distrito: 'Miraflores' });
			expect(facade.comparteDomicilio()).toEqual({ padre: false, madre: true, apoderado: false });

			facade.model.update((m) => ({ ...m, domicilio: 'Jr. Nuevo 55' }));
			TestBed.tick();

			expect(facade.model().madre.domicilio).toBe('Jr. Nuevo 55');
			expect(facade.model().padre.domicilio).toBe('');
		});

		it('un «Vive con» sin su familiar activo no deja guardar (validación)', async () => {
			const crearApi = vi.fn();
			const facade = crear({ crear: crearApi });
			facade.model.update((m) => ({ ...m, documentoNumero: '12345678', viveConRoles: ['PADRE' as const] }));

			expect(await facade.guardar()).toEqual({ tipo: 'invalido' });
			expect(facade.erroresVisibles()['familia.viveCon']).toBeDefined();
			expect(crearApi).not.toHaveBeenCalled();
		});

		it('el apoderado viaja en el payload con su parentesco y como responsable', async () => {
			const crearApi = vi.fn((_p: unknown) => of(resultado()));
			const facade = crear({ crear: crearApi });
			escribirMinimo(facade);
			facade.alternarFamiliar('apoderado');
			facade.model.update((m) => ({ ...m, apoderado: { ...m.apoderado, nombres: 'Ana', apellidoPaterno: 'Luna' }, apoderadoParentesco: 'tía' }));
			facade.alternarResponsable('APODERADO');

			await facade.guardar();

			expect(crearApi).toHaveBeenCalledWith(
				expect.objectContaining({ apoderadoParentesco: 'tía', responsableRol: 'APODERADO', responsableRoles: ['APODERADO'], responsable: null, apoderado: expect.objectContaining({ nombres: 'Ana' }) }),
			);
		});

		it('una ficha legado con responsable OTRO abre con el apoderado activo y se guarda como APODERADO', async () => {
			const actualizar = vi.fn((_id: number, _p: unknown) => of(resultado()));
			const facade = crear({
				actualizar,
				detalle: () => of(detalle({ responsableRol: 'OTRO', responsable: { id: 3, nombres: 'Tía', apellidoPaterno: 'Luna', vive: true } as PersonaFichaDetalle })),
			});
			await facade.cargar(5);

			expect(facade.familiaresActivos().apoderado).toBe(true);
			expect(facade.model().responsableRoles).toEqual(['APODERADO']);
			expect(facade.bloquesFamiliares()).toEqual(['apoderado']);

			await facade.guardar();

			expect(actualizar).toHaveBeenCalledWith(5, expect.objectContaining({ responsableRol: 'APODERADO', responsableRoles: ['APODERADO'], responsable: null, apoderado: expect.objectContaining({ nombres: 'Tía' }) }));
		});

		it('el error 422 de domicilio se explica sin jerga', async () => {
			const err = { status: 422, error: { errorCode: 'FICHA_DOMICILIO_NO_COINCIDE' } };
			const facade = crear({ crear: () => throwError(() => err) });
			escribirMinimo(facade);

			await facade.guardar();

			const e = facade.errorGuardado();
			expect(e?.tipo === 'general' && e.mensaje).toContain('mismo domicilio');
		});

		describe('modo vacacional', () => {
			it('en REGULAR no es vacacional; en VERANO sí, hasta mostrar la ficha completa', () => {
				const facade = crear({});
				expect(facade.modoVacacional()).toBe(false);

				facade.model.update((m) => ({ ...m, periodo: 'VERANO' }));
				expect(facade.esVerano()).toBe(true);
				expect(facade.modoVacacional()).toBe(true);

				facade.mostrarCompleta();
				expect(facade.modoVacacional()).toBe(false);

				facade.ocultarCompleta();
				expect(facade.modoVacacional()).toBe(true);
			});

			it('una ficha de verano cargada solo con lo básico se abre reducida; con datos de la ficha completa, completa', async () => {
				const basica = crear({ detalle: () => of(detalle({ periodo: 'VERANO' })) });
				await basica.cargar(5);
				expect(basica.modoVacacional()).toBe(true);

				TestBed.resetTestingModule();
				const rica = crear({ detalle: () => of(detalle({ periodo: 'VERANO', domicilio: 'Av. Lima 1' })) });
				await rica.cargar(5);
				expect(rica.modoVacacional()).toBe(false);
			});

			it('guardar en modo vacacional manda lo reducido más los valores por defecto', async () => {
				const crearApi = vi.fn((_p: unknown) => of(resultado()));
				const facade = crear({ crear: crearApi });
				facade.model.update((m) => ({ ...m, periodo: 'VERANO', documentoNumero: '12345678', telefono: '999', medioPago: 'EFECTIVO' }));

				await facade.guardar();

				expect(crearApi).toHaveBeenCalledWith(
					expect.objectContaining({ periodo: 'VERANO', documentoNumero: '12345678', telefono: '999', medioPago: 'EFECTIVO', colegioProcedencia: null, padre: null }),
				);
			});
		});
	});
});

describe('FichaFormFacade — periodo, campo ligado y pasos (xrepo-131 F4)', () => {
	beforeEach(() => TestBed.resetTestingModule());

	const esperar = () => new Promise<void>((r) => setTimeout(r, 0));
	const vigente = (periodo: 'VERANO' | 'REGULAR') => ({ periodo, hoy: '2027-01-10', inicioVerano: '2027-01-05', finVerano: '2027-02-06' });

	describe('periodo vigente', () => {
		it('una ficha nueva preselecciona VERANO, sin marcar cambios sin guardar', async () => {
			const facade = crear({ periodoVigente: () => of(vigente('VERANO')) });
			await esperar();

			expect(facade.model().periodo).toBe('VERANO');
			expect(facade.periodoSugerido()?.periodo).toBe('VERANO');
			expect(facade.haySinGuardar()).toBe(false);
		});

		it('REGULAR deja la ficha como está', async () => {
			const facade = crear({ periodoVigente: () => of(vigente('REGULAR')) });
			await esperar();

			expect(facade.model().periodo).toBe('REGULAR');
		});

		it('si el servidor falla o aún no tiene el endpoint, cae a REGULAR en silencio', async () => {
			const facade = crear({ periodoVigente: () => throwError(() => ({ status: 404 })) });
			await esperar();

			expect(facade.model().periodo).toBe('REGULAR');
			expect(facade.periodoSugerido()).toBeNull();
			expect(facade.errorGuardado()).toBeNull();
		});

		it('si la respuesta llega con un valor desconocido, se ignora', async () => {
			const facade = crear({ periodoVigente: () => of({ ...vigente('VERANO'), periodo: 'OTRO' }) });
			await esperar();

			expect(facade.model().periodo).toBe('REGULAR');
		});

		it('no pisa lo que la persona ya eligió mientras esperaba', async () => {
			const respuesta = new Subject<ReturnType<typeof vigente>>();
			const facade = crear({ periodoVigente: () => respuesta });
			facade.model.update((m) => ({ ...m, periodo: 'VERANO', nombres: 'Lucía' }));
			respuesta.next(vigente('REGULAR'));
			await esperar();

			expect(facade.model().periodo).toBe('VERANO');
		});

		it('una respuesta tardía no toca otra ficha que se abrió mientras tanto', async () => {
			const respuesta = new Subject<ReturnType<typeof vigente>>();
			const facade = crear({ periodoVigente: () => respuesta, detalle: () => of(detalle({ periodo: 'REGULAR' })) });
			await facade.cargar(5);
			respuesta.next(vigente('VERANO'));
			await esperar();

			expect(facade.model().periodo).toBe('REGULAR');
		});

		it('abrir una ficha guardada no pide el periodo', async () => {
			const periodoVigente = vi.fn(() => of(vigente('VERANO')));
			const facade = crear({ periodoVigente, detalle: () => of(detalle({ periodo: 'REGULAR' })) });
			periodoVigente.mockClear();
			await facade.cargar(5);
			await esperar();

			expect(periodoVigente).not.toHaveBeenCalled();
		});

		it('las dos opciones siguen siendo elegibles: se puede volver a REGULAR y guardar', async () => {
			const crearApi = vi.fn((_p: unknown) => of(resultado()));
			const facade = crear({ periodoVigente: () => of(vigente('VERANO')), crear: crearApi });
			await esperar();
			facade.model.update((m) => ({ ...m, periodo: 'REGULAR', nombres: 'Lucía', apellidoPaterno: 'Rojas' }));

			await facade.guardar();

			expect(crearApi).toHaveBeenCalledWith(expect.objectContaining({ periodo: 'REGULAR' }));
		});
	});

	describe('campo ligado y teléfono único (xrepo-131 F10)', () => {
		const madreConTelefono = (facade: FichaFormFacade, telefono: string): void =>
			facade.model.update((m) => ({ ...m, madre: { ...m.madre, nombres: 'Rosa', telefono } }));

		it('el teléfono del alumno ya no sigue al de con quien vive: es uno solo, el del apoderado', () => {
			const facade = crear({});
			facade.fijarFamiliar('madre', true);
			madreConTelefono(facade, '988');
			facade.alternarViveCon('MADRE');
			TestBed.tick();

			expect(facade.model().telefono).toBe('');
			expect(Object.keys(facade.vinculos())).toEqual(['preguntarPor']);
		});

		it('con varios responsables «Preguntar por» nombra a todos', () => {
			const facade = crear({});
			facade.fijarFamiliar('padre', true);
			facade.fijarFamiliar('madre', true);
			facade.model.update((m) => ({ ...m, madre: { ...m.madre, nombres: 'Rosa', telefono: '988' } }));
			facade.alternarResponsable('PADRE');
			facade.alternarResponsable('MADRE');
			TestBed.tick();

			expect(facade.model()).toMatchObject({ telefono: '', preguntarPor: 'Papá y Mamá' });
			expect(facade.vinculos()).toEqual({ preguntarPor: 'Madre' });
		});

		it('«Preguntar por» sale del responsable económico', () => {
			const facade = crear({});
			facade.fijarFamiliar('padre', true);
			facade.model.update((m) => ({ ...m, padre: { ...m.padre, telefono: '977' } }));
			facade.alternarResponsable('PADRE');
			TestBed.tick();

			expect(facade.model()).toMatchObject({ preguntarPor: 'Papá' });
			expect(facade.vinculos()).toEqual({ preguntarPor: 'Padre' });
		});

		it('lo escrito a mano deja de seguir a la familia', () => {
			const facade = crear({});
			facade.fijarFamiliar('madre', true);
			madreConTelefono(facade, '988');
			facade.alternarResponsable('MADRE');
			TestBed.tick();
			facade.model.update((m) => ({ ...m, preguntarPor: 'Tío Luis' }));
			TestBed.tick();
			facade.alternarResponsable('MADRE');
			TestBed.tick();

			expect(facade.model().preguntarPor).toBe('Tío Luis');
			expect(facade.preguntarPorVinculadoA()).toBeNull();
		});

		it('abrir una ficha guardada no escribe nada ni marca cambios sin guardar', async () => {
			const facade = crear({ detalle: () => of(detalle({ viveConRol: 'MADRE', madre: { ...madreGuardada, telefono: '988000111' } })) });
			await facade.cargar(5);
			TestBed.tick();

			expect(facade.model().telefono).toBe('');
			expect(facade.haySinGuardar()).toBe(false);
		});

		it('el teléfono guardado de la ficha se muestra como el del apoderado y no se envía telefonoEmergencia', async () => {
			const actualizar = vi.fn((_id: number, _p: unknown) => of(resultado({ telefono: '988000111' })));
			const facade = crear({ detalle: () => of(detalle({ telefono: '988000111', telefonoEmergencia: '911' })), actualizar });
			await facade.cargar(5);
			facade.model.update((m) => ({ ...m, nombres: 'Lucía B' }));

			await facade.guardar();

			expect(facade.model().telefono).toBe('988000111');
			expect(actualizar.mock.calls[0][1]).toMatchObject({ telefono: '988000111' });
			expect(actualizar.mock.calls[0][1]).not.toHaveProperty('telefonoEmergencia');
		});
	});

	describe('pasos y resumen', () => {
		it('parte en «alumno» con los pasos sin familiares', () => {
			const facade = crear({});

			expect(facade.pasoActual()).toBe('alumno');
			expect(facade.pasosVisibles().map((p) => p.id)).toEqual(['alumno', 'inscripcion', 'adicionales']);
			expect(facade.hayPasoAnterior()).toBe(false);
		});

		it('se puede ir a cualquier paso sin completar el anterior; uno inexistente se ignora', () => {
			const facade = crear({});

			facade.irAPaso('adicionales');
			expect(facade.pasoActual()).toBe('adicionales');

			facade.irAPaso('madre');
			expect(facade.pasoActual()).toBe('adicionales');
		});

		it('activar a un familiar agrega su paso; apagarlo estando en él vuelve a «alumno»', () => {
			const facade = crear({});
			facade.fijarFamiliar('padre', true);
			facade.irAPaso('padre');
			expect(facade.pasoActual()).toBe('padre');
			expect(facade.pasosVisibles().map((p) => p.id)).toEqual(['alumno', 'padre', 'inscripcion', 'adicionales']);

			facade.fijarFamiliar('padre', false);

			expect(facade.pasoActual()).toBe('alumno');
		});

		it('siguiente y anterior recorren los pasos visibles', () => {
			const facade = crear({});

			facade.siguientePaso();
			expect(facade.pasoActual()).toBe('inscripcion');
			expect(facade.haySiguientePaso()).toBe(true);
			facade.siguientePaso();
			facade.siguientePaso();
			expect(facade.pasoActual()).toBe('adicionales');
			expect(facade.haySiguientePaso()).toBe(false);
			facade.pasoAnterior();
			expect(facade.pasoActual()).toBe('inscripcion');
		});

		it('el modo vacacional deja solo «alumno» e «inscripción»', () => {
			const facade = crear({});
			facade.irAPaso('adicionales');
			facade.model.update((m) => ({ ...m, periodo: 'VERANO' }));

			expect(facade.pasosVisibles().map((p) => p.id)).toEqual(['alumno', 'inscripcion']);
			expect(facade.pasoActual()).toBe('alumno');

			facade.mostrarCompleta();
			expect(facade.pasosVisibles().map((p) => p.id)).toContain('adicionales');
		});

		it('abrir otra ficha reinicia el paso', async () => {
			const facade = crear({ detalle: () => of(detalle()) });
			facade.irAPaso('adicionales');

			await facade.cargar(5);

			expect(facade.pasoActual()).toBe('alumno');
		});

		it('el resumen cuenta lo necesario para matricular y se actualiza al escribir', () => {
			const facade = crear({});
			expect(facade.resumen().totales.texto).toBe('Faltan 4 datos para matricular');
			expect(facade.totalFaltantesNecesarios()).toBe(4);

			facade.model.update((m) => ({ ...m, documentoNumero: '12345678', telefono: '999' }));

			expect(facade.resumen().totales.texto).toBe('Faltan 2 datos para matricular');
			expect(facade.faltantesNecesarios().map((i) => i.campo)).toEqual(['gradoId', 'responsableRoles']);
			expect(facade.siguienteNecesario()?.campo).toBe('gradoId');
			expect(facade.irAlSiguienteNecesario()?.paso).toBe('inscripcion');
			expect(facade.pasoActual()).toBe('inscripcion');
		});

		it('lo demás que falta queda aparte, en «otros»', () => {
			const facade = crear({});

			expect(facade.faltantesOtros().every((i) => i.nivel === 'otro')).toBe(true);
			expect(facade.totalFaltantesOtros()).toBe(facade.faltantesOtros().length);
			expect(facade.faltantesNecesarios().length + facade.faltantesOtros().length).toBe(facade.resumen().totales.total);
		});

		it('los pasos traen su grupo y se agrupan para las cabeceras', () => {
			const facade = crear({});
			facade.fijarFamiliar('madre', true);

			expect(facade.pasosVisibles().map((p) => [p.id, p.grupo])).toEqual([
				['alumno', 'personas'], ['madre', 'personas'], ['inscripcion', 'inscripcion'], ['adicionales', 'adicionales'],
			]);
			expect(facade.gruposPasos().map((g) => g.grupo)).toEqual(['personas', 'inscripcion', 'adicionales']);
		});

		it('«Alumno» tiene subpestañas: se abre una, un faltante lleva a la suya y la ficha reducida no tiene «familia»', () => {
			const facade = crear({});
			expect(facade.subpasoAlumno()).toBe('datos');
			expect(facade.subpasosAlumno().map((s) => s.id)).toEqual(['datos', 'familia', 'contacto']);

			facade.irAPaso('inscripcion');
			facade.irASubpaso('contacto');
			expect(facade.pasoActual()).toBe('alumno');
			expect(facade.subpasoAlumno()).toBe('contacto');

			const falta = facade.faltantesNecesarios().find((i) => i.campo === 'responsableRoles');
			if (!falta) throw new Error('falta el faltante responsableRoles');
			facade.irAFalta(falta);
			expect(facade.subpasoAlumno()).toBe('familia');

			facade.model.update((m) => ({ ...m, periodo: 'VERANO' }));
			expect(facade.subpasosAlumno().map((s) => s.id)).toEqual(['datos', 'contacto']);
			expect(facade.subpasoAlumno()).toBe('datos');
			facade.irASubpaso('familia');
			expect(facade.subpasoAlumno()).toBe('datos');
		});

		it('abrir otra ficha reinicia la subpestaña', async () => {
			const facade = crear({ detalle: () => of(detalle()) });
			facade.irASubpaso('contacto');

			await facade.cargar(5);

			expect(facade.subpasoAlumno()).toBe('datos');
		});

		it('el estado de cada paso y de cada subpestaña aparece en pasosVisibles', () => {
			const facade = crear({});
			facade.model.update((m) => ({ ...m, nombres: 'Lucía' }));

			expect(facade.pasosVisibles().find((p) => p.id === 'alumno')?.estado).toBe('incompleto');
			expect(facade.pasosVisibles().find((p) => p.id === 'inscripcion')?.estado).toBe('vacio');
			expect(facade.subpasosAlumno().map((s) => [s.id, s.estado])).toEqual([['datos', 'incompleto'], ['familia', 'vacio'], ['contacto', 'vacio']]);
		});
	});
});

describe('FichaFormFacade — una ficha, dos pestañas, país y adjunto (xrepo-131 F10)', () => {
	beforeEach(() => TestBed.resetTestingModule());

	const alumno = (parcial: Partial<FichaDetalle> = {}): FichaDetalle =>
		detalle({ id: 5, periodo: 'REGULAR', estudianteId: 33, situacion: 'PROMOVIDO', documentoTipo: 'DNI', documentoNumero: '71234567', ...parcial });

	describe('país y nacionalidad', () => {
		it('al cambiar el país, la nacionalidad pasa a su gentilicio', () => {
			const facade = crear({});

			facade.model.update((m) => ({ ...m, paisNacimiento: 'Colombia' }));
			TestBed.tick();
			expect(facade.model().nacionalidad).toBe('colombiano');

			facade.model.update((m) => ({ ...m, paisNacimiento: 'Venezuela' }));
			TestBed.tick();
			expect(facade.model().nacionalidad).toBe('venezolano');
		});

		it('un país fuera de la lista no toca la nacionalidad', () => {
			const facade = crear({});

			facade.model.update((m) => ({ ...m, paisNacimiento: 'Francia' }));
			TestBed.tick();

			expect(facade.model().nacionalidad).toBe('peruano');
		});

		it('abrir una ficha no reescribe su nacionalidad aunque no coincida con el país, ni la deja con cambios sin guardar', async () => {
			const facade = crear({ detalle: () => of(detalle({ paisNacimiento: 'Colombia', nacionalidad: 'venezolano' })) });

			await facade.cargar(5);
			TestBed.tick();

			expect(facade.model()).toMatchObject({ paisNacimiento: 'Colombia', nacionalidad: 'venezolano' });
			expect(facade.haySinGuardar()).toBe(false);
		});
	});

	describe('pestañas Regular / Verano', () => {
		it('en una ficha en blanco la pestaña solo fija el periodo, sin llamar al servidor y sin marcar cambios', async () => {
			const abrirDeAlumno = vi.fn();
			const facade = crear({ abrirDeAlumno });

			expect(await facade.cambiarPestana('VERANO')).toBe(true);

			expect(facade.pestanaActual()).toBe('VERANO');
			expect(facade.esVerano()).toBe(true);
			expect(abrirDeAlumno).not.toHaveBeenCalled();
			expect(facade.haySinGuardar()).toBe(false);
		});

		it('un alumno abre la otra pestaña con «abrir ficha de alumno» (año y periodo), siempre desde el servidor', async () => {
			const abrirDeAlumno = vi.fn((_id: number, _anio: number, periodo: string) => of(alumno({ id: 8, periodo: periodo as 'VERANO', rowVersion: 'V9', tipoVerano: 'ADELANTO' })));
			const facade = crear({ detalle: () => of(alumno()), abrirDeAlumno });
			await facade.cargar(5);

			expect(await facade.cambiarPestana('VERANO')).toBe(true);

			expect(abrirDeAlumno).toHaveBeenCalledWith(33, 2027, 'VERANO');
			expect(facade.id()).toBe(8);
			expect(facade.pestanaActual()).toBe('VERANO');
			expect(facade.model().tipoVerano).toBe('ADELANTO');
			expect(facade.detalle()?.rowVersion).toBe('V9');
			expect(facade.haySinGuardar()).toBe(false);
		});

		it('un postulante busca la ficha hermana por DNI (año y periodo) y la lee fresca', async () => {
			const listar = vi.fn(() => of({ data: [{ id: 12, documentoNumero: '71234567', nombreCompleto: 'Rojas, Lucía' }], total: 1, page: 1, pageSize: 100 }));
			const detalleApi = vi.fn((id: number) => of(detalle({ id, periodo: id === 12 ? 'VERANO' : 'REGULAR', documentoTipo: 'DNI', documentoNumero: '71234567', rowVersion: id === 12 ? 'V7' : 'V1' })));
			const facade = crear({ detalle: detalleApi, listar });
			await facade.cargar(5);

			expect(await facade.cambiarPestana('VERANO')).toBe(true);

			expect(listar).toHaveBeenCalledWith(expect.objectContaining({ anio: 2027, periodo: 'VERANO', buscar: '71234567' }));
			expect(detalleApi).toHaveBeenCalledWith(12);
			expect(facade.id()).toBe(12);
			expect(facade.detalle()?.rowVersion).toBe('V7');
			expect(facade.hermanaId()).toBeNull();
		});

		it('si la otra pestaña no existe, la arma con lo compartido (sin sede, pago ni tipo) y se crea al guardar con POST', async () => {
			const listar = vi.fn(() => of({ data: [], total: 0, page: 1, pageSize: 100 }));
			const crearApi = vi.fn((_p: unknown) => of(resultado({ id: 21, periodo: 'VERANO' })));
			const facade = crear({
				detalle: () => of(detalle({ periodo: 'REGULAR', documentoTipo: 'DNI', documentoNumero: '71234567', telefono: '999', sedeId: 7, medioPago: 'YAPE', colegioProcedencia: 'Educa' })),
				listar,
				crear: crearApi,
			});
			await facade.cargar(5);

			expect(await facade.cambiarPestana('VERANO')).toBe(true);

			expect(facade.esNueva()).toBe(true);
			expect(facade.hermanaId()).toBe(5);
			expect(facade.model()).toMatchObject({ periodo: 'VERANO', telefono: '999', colegioProcedencia: 'Educa', documentoNumero: '71234567', sedeId: null, medioPago: null, tipoVerano: null });
			expect(facade.haySinGuardar()).toBe(false);

			facade.model.update((m) => ({ ...m, tipoVerano: 'NIVELACION' }));
			const r = await facade.guardar();

			expect(r).toEqual({ tipo: 'creada', id: 21 });
			expect(crearApi).toHaveBeenCalledWith(expect.objectContaining({ periodo: 'VERANO', tipoVerano: 'NIVELACION', rowVersion: null }));
			expect(facade.hermanaId()).toBeNull();
		});

		it('desde una ficha hermana sin crear, volver a la otra pestaña la lee por su id', async () => {
			const detalleApi = vi.fn((id: number) => of(detalle({ id, periodo: 'REGULAR', documentoTipo: 'DNI', documentoNumero: '71234567' })));
			const facade = crear({ detalle: detalleApi, listar: () => of({ data: [], total: 0, page: 1, pageSize: 100 }) });
			await facade.cargar(5);
			await facade.cambiarPestana('VERANO');
			detalleApi.mockClear();

			expect(await facade.cambiarPestana('REGULAR')).toBe(true);

			expect(detalleApi).toHaveBeenCalledWith(5);
			expect(facade.id()).toBe(5);
			expect(facade.pestanaActual()).toBe('REGULAR');
		});

		it('si no se puede abrir la otra pestaña, se queda en la actual y lo dice', async () => {
			const facade = crear({ detalle: () => of(alumno()), abrirDeAlumno: () => throwError(() => ({ status: 500 })) });
			await facade.cargar(5);

			expect(await facade.cambiarPestana('VERANO')).toBe(false);

			expect(facade.id()).toBe(5);
			expect(facade.pestanaActual()).toBe('REGULAR');
			expect(facade.errorGuardado()).not.toBeNull();
			expect(facade.cambiandoPestana()).toBe(false);
		});

		it('la pestaña ya abierta no hace nada', async () => {
			const abrirDeAlumno = vi.fn();
			const facade = crear({ detalle: () => of(alumno()), abrirDeAlumno });
			await facade.cargar(5);

			expect(await facade.cambiarPestana('REGULAR')).toBe(false);
			expect(abrirDeAlumno).not.toHaveBeenCalled();
		});
	});

	describe('adjunto de la necesidad educativa especial', () => {
		const pdf = (nombre = 'informe.pdf', bytes = 1000): File => new File([new Uint8Array(bytes)], nombre, { type: 'application/pdf' });

		it('con la ficha guardada y su casilla guardada, se sube al elegirlo y se muestra el nombre', async () => {
			const subir = vi.fn((_id: number, _f: File) => of(detalle({ tieneNecesidadEspecial: true, necesidadEspecialAdjuntoNombre: 'informe.pdf', rowVersion: 'V2' })));
			const facade = crear({ detalle: () => of(detalle({ tieneNecesidadEspecial: true })), subirAdjuntoNee: subir });
			await facade.cargar(5);

			await facade.elegirAdjunto(pdf());

			expect(subir).toHaveBeenCalledWith(5, expect.any(File));
			expect(facade.adjuntoNombre()).toBe('informe.pdf');
			expect(facade.adjuntoPendiente()).toBeNull();
			expect(facade.detalle()?.rowVersion).toBe('V2');
		});

		it('en una ficha nueva queda en cola y se sube justo después del primer guardado exitoso', async () => {
			const subir = vi.fn((_id: number, _f: File) => of(detalle({ id: 5, tieneNecesidadEspecial: true, necesidadEspecialAdjuntoNombre: 'informe.pdf' })));
			const crearApi = vi.fn((_p: unknown) => of(resultado({ tieneNecesidadEspecial: true })));
			const facade = crear({ crear: crearApi, subirAdjuntoNee: subir });
			facade.model.update((m) => ({ ...m, nombres: 'Lucía', apellidoPaterno: 'Rojas', tieneNecesidadEspecial: true }));

			await facade.elegirAdjunto(pdf());

			expect(subir).not.toHaveBeenCalled();
			expect(facade.adjuntoNombre()).toBe('informe.pdf');
			expect(facade.haySinGuardar()).toBe(true);

			await facade.guardar();

			expect(subir).toHaveBeenCalledWith(5, expect.any(File));
			expect(facade.adjuntoPendiente()).toBeNull();
			expect(facade.adjuntoGuardado()).toBe('informe.pdf');
		});

		it('si el primer guardado falla, el archivo sigue en cola y no se sube', async () => {
			const subir = vi.fn();
			const facade = crear({ crear: () => throwError(() => ({ status: 500 })), subirAdjuntoNee: subir });
			facade.model.update((m) => ({ ...m, nombres: 'Lucía', apellidoPaterno: 'Rojas', tieneNecesidadEspecial: true }));
			await facade.elegirAdjunto(pdf());

			await facade.guardar();

			expect(subir).not.toHaveBeenCalled();
			expect(facade.adjuntoPendiente()).not.toBeNull();
		});

		it('valida tipo y tamaño en el cliente: un archivo inválido no se encola ni se sube', async () => {
			const subir = vi.fn();
			const facade = crear({ subirAdjuntoNee: subir });

			await facade.elegirAdjunto(new File(['x'], 'datos.docx', { type: 'application/msword' }));
			expect(facade.errorAdjunto()).toBe('El documento debe ser un PDF, JPG o PNG.');
			expect(facade.adjuntoPendiente()).toBeNull();

			await facade.elegirAdjunto(pdf('grande.pdf', 5 * 1024 * 1024 + 1));
			expect(facade.errorAdjunto()).toBe('El documento pesa más de 5 MB.');
			expect(subir).not.toHaveBeenCalled();
		});

		it('si el servidor rechaza la subida, muestra su motivo en español y no cambia el adjunto', async () => {
			const facade = crear({
				detalle: () => of(detalle({ tieneNecesidadEspecial: true })),
				subirAdjuntoNee: () => throwError(() => ({ status: 400, error: { errorCode: 'PAGO_ADJUNTO_TAMANO_EXCEDIDO' } })),
			});
			await facade.cargar(5);

			await facade.elegirAdjunto(pdf());

			expect(facade.errorAdjunto()).toBe('El documento adjunto pesa más de 5 MB.');
			expect(facade.adjuntoNombre()).toBeNull();
		});

		it('«Quitar» borra el adjunto guardado en el servidor; uno en cola solo se descarta', async () => {
			const quitar = vi.fn((_id: number) => of(detalle({ tieneNecesidadEspecial: true, necesidadEspecialAdjuntoNombre: null })));
			const facade = crear({ detalle: () => of(detalle({ tieneNecesidadEspecial: true, necesidadEspecialAdjuntoNombre: 'informe.pdf' })), quitarAdjuntoNee: quitar });
			await facade.cargar(5);

			await facade.quitarAdjunto();

			expect(quitar).toHaveBeenCalledWith(5);
			expect(facade.adjuntoNombre()).toBeNull();

			TestBed.resetTestingModule();
			const enCola = crear({ quitarAdjuntoNee: quitar });
			quitar.mockClear();
			await enCola.elegirAdjunto(pdf());
			await enCola.quitarAdjunto();

			expect(enCola.adjuntoPendiente()).toBeNull();
			expect(quitar).not.toHaveBeenCalled();
		});
	});
});
