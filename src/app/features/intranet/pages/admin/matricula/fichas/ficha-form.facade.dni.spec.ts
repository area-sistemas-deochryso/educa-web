import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ConsultaDniResultado } from '@data/models';
import { GradosService } from '@features/intranet/pages/admin/cursos/services';
import { FichasApiService } from '../services/fichas-api.service';
import { ESPERA_CONSULTA_DNI_MS, FichaFormFacade } from './ficha-form.facade';
import type { BloquePersona } from './ficha-form.model';

type Bloque = BloquePersona | 'postulante';
type Campo = 'nombres' | 'apellidoPaterno' | 'apellidoMaterno';

const verificado: ConsultaDniResultado = {
	estado: 'ENCONTRADO',
	sugerido: true,
	origen: 'PROVEEDOR_X',
	datos: { nombres: 'Rosa María', apellidoPaterno: 'Díaz', apellidoMaterno: 'Pérez' },
};

const delSistema: ConsultaDniResultado = { ...verificado, origen: 'SISTEMA' };

function crear(consultarDni: ReturnType<typeof vi.fn>, extra: Record<string, unknown> = {}) {
	TestBed.configureTestingModule({
		providers: [
			FichaFormFacade,
			{ provide: FichasApiService, useValue: { sedes: () => of([]), consultarDni, ...extra } },
			{ provide: GradosService, useValue: { getGrados: () => of([]) } },
		],
	});
	const facade = TestBed.inject(FichaFormFacade);
	facade.iniciarNueva();
	TestBed.tick();
	return facade;
}

/** Enciende a los familiares indicados («Cuenta con»): solo los activos se consultan. */
function activar(facade: FichaFormFacade, ...bloques: BloquePersona[]): void {
	for (const b of bloques) facade.fijarFamiliar(b, true);
	TestBed.tick();
}

/** Escribe un documento y deja pasar la espera de la consulta. */
async function escribirDni(facade: FichaFormFacade, bloque: Bloque, numero: string, tipo: 'DNI' | 'CE' = 'DNI'): Promise<void> {
	facade.model.update((m) =>
		bloque === 'postulante'
			? { ...m, documentoTipo: tipo, documentoNumero: numero }
			: { ...m, [bloque]: { ...m[bloque], documentoTipo: tipo, documentoNumero: numero } },
	);
	TestBed.tick();
	await vi.advanceTimersByTimeAsync(ESPERA_CONSULTA_DNI_MS + 10);
	TestBed.tick();
}

const valoresDe = (facade: FichaFormFacade, bloque: Bloque) => (bloque === 'postulante' ? facade.model() : facade.model()[bloque]);

/** `true` si el control del campo está deshabilitado en el formulario (la regla `disabled` lo bloquea). */
function deshabilitado(facade: FichaFormFacade, bloque: Bloque, campo: Campo): boolean {
	return (bloque === 'postulante' ? facade.campos[campo] : facade.campos[bloque][campo])().disabled();
}

function escribirNombres(facade: FichaFormFacade, bloque: Bloque, valores: Partial<Record<Campo, string>>): void {
	facade.model.update((m) => (bloque === 'postulante' ? { ...m, ...valores } : { ...m, [bloque]: { ...m[bloque], ...valores } }));
}

describe('FichaFormFacade — autocompletar por DNI', () => {
	beforeEach(() => {
		TestBed.resetTestingModule();
		vi.useFakeTimers();
	});
	afterEach(() => vi.useRealTimers());

	describe('origen SISTEMA (persona ya guardada, sin verificar)', () => {
		it('rellena solo lo vacío, no bloquea nada y no deja ninguna marca', async () => {
			const consultarDni = vi.fn(() => of(delSistema));
			const facade = crear(consultarDni);
			activar(facade, 'padre');
			escribirNombres(facade, 'padre', { nombres: 'Rosa' });

			await escribirDni(facade, 'padre', '40111222');

			expect(consultarDni).toHaveBeenCalledWith('40111222');
			expect(valoresDe(facade, 'padre')).toMatchObject({ nombres: 'Rosa', apellidoPaterno: 'Díaz', apellidoMaterno: 'Pérez' });
			expect(facade.bloqueadosDni().padre.size).toBe(0);
			expect(deshabilitado(facade, 'padre', 'apellidoPaterno')).toBe(false);
			expect(deshabilitado(facade, 'padre', 'nombres')).toBe(false);
		});
	});

	describe('origen verificado (CACHE o proveedor)', () => {
		it('pisa nombres y apellidos con lo de la fuente y los bloquea (también deshabilita los controles)', async () => {
			const facade = crear(vi.fn(() => of(verificado)));
			activar(facade, 'padre');
			escribirNombres(facade, 'padre', { nombres: 'Rosa', apellidoPaterno: 'Dias' });

			await escribirDni(facade, 'padre', '40111222');

			expect(valoresDe(facade, 'padre')).toMatchObject({ nombres: 'Rosa María', apellidoPaterno: 'Díaz', apellidoMaterno: 'Pérez' });
			expect([...facade.bloqueadosDni().padre].sort()).toEqual(['apellidoMaterno', 'apellidoPaterno', 'nombres']);
			for (const campo of ['nombres', 'apellidoPaterno', 'apellidoMaterno'] as const) {
				expect(deshabilitado(facade, 'padre', campo)).toBe(true);
			}
			// El DNI nunca se bloquea, y los valores siguen en el modelo (viajan en el guardado).
			expect(facade.campos.padre.documentoNumero().disabled()).toBe(false);
			expect(valoresDe(facade, 'padre').nombres).toBe('Rosa María');
		});

		it('también para la madre y el apoderado, cada bloque por separado', async () => {
			const consultarDni = vi.fn(() => of({ ...verificado, origen: 'CACHE' } as ConsultaDniResultado));
			const facade = crear(consultarDni);
			activar(facade, 'madre', 'apoderado');

			await escribirDni(facade, 'madre', '40111223');
			await escribirDni(facade, 'apoderado', '40111224');

			expect(consultarDni).toHaveBeenCalledTimes(2);
			for (const b of ['madre', 'apoderado'] as const) {
				expect(valoresDe(facade, b).apellidoPaterno).toBe('Díaz');
				expect(deshabilitado(facade, b, 'nombres')).toBe(true);
			}
			// El padre no se consultó ni se bloqueó.
			expect(facade.bloqueadosDni().padre.size).toBe(0);
		});

		it('el postulante (menor) nunca se consulta: su DNI no sale hacia ningún proveedor y sus nombres siguen editables', async () => {
			const consultarDni = vi.fn(() => of({ ...verificado, origen: 'CACHE' } as ConsultaDniResultado));
			const facade = crear(consultarDni);

			await escribirDni(facade, 'postulante', '70111222');

			expect(consultarDni).not.toHaveBeenCalled();
			expect(facade.bloqueadosDni().postulante.size).toBe(0);
			expect(deshabilitado(facade, 'postulante', 'nombres')).toBe(false);
			expect(facade.model().nombres).toBe('');
		});

		it('un resultado parcial deja editable el campo que la fuente no trajo', async () => {
			const parcial: ConsultaDniResultado = { ...verificado, datos: { nombres: 'Rosa', apellidoPaterno: 'Díaz', apellidoMaterno: null } };
			const facade = crear(vi.fn(() => of(parcial)));
			activar(facade, 'madre');
			escribirNombres(facade, 'madre', { apellidoMaterno: 'Escrito' });

			await escribirDni(facade, 'madre', '40111222');

			expect([...facade.bloqueadosDni().madre].sort()).toEqual(['apellidoPaterno', 'nombres']);
			expect(deshabilitado(facade, 'madre', 'apellidoMaterno')).toBe(false);
			expect(valoresDe(facade, 'madre').apellidoMaterno).toBe('Escrito');
		});

		it('cambiar el DNI vacía lo bloqueado, libera el bloque y consulta el DNI nuevo', async () => {
			const otro: ConsultaDniResultado = { ...verificado, datos: { nombres: 'Lucía', apellidoPaterno: 'Rojas', apellidoMaterno: 'Vega' } };
			const consultarDni = vi.fn((n: string) => of(n === '40111222' ? verificado : otro));
			const facade = crear(consultarDni);
			activar(facade, 'padre');
			await escribirDni(facade, 'padre', '40111222');
			expect(deshabilitado(facade, 'padre', 'nombres')).toBe(true);

			// Primero se borra un dígito: el bloque se libera y se vacía lo que había puesto la consulta.
			facade.model.update((m) => ({ ...m, padre: { ...m.padre, documentoNumero: '4011122' } }));
			TestBed.tick();

			expect(facade.bloqueadosDni().padre.size).toBe(0);
			expect(valoresDe(facade, 'padre')).toMatchObject({ nombres: '', apellidoPaterno: '', apellidoMaterno: '' });
			expect(deshabilitado(facade, 'padre', 'nombres')).toBe(false);

			await escribirDni(facade, 'padre', '40111229');

			expect(consultarDni).toHaveBeenCalledTimes(2);
			expect(consultarDni).toHaveBeenLastCalledWith('40111229');
			expect(valoresDe(facade, 'padre').nombres).toBe('Lucía');
			expect(deshabilitado(facade, 'padre', 'nombres')).toBe(true);
		});

		it('volver al DNI anterior tras cambiarlo lo consulta de nuevo (se olvidó el consultado)', async () => {
			const consultarDni = vi.fn(() => of(verificado));
			const facade = crear(consultarDni);
			activar(facade, 'padre');
			await escribirDni(facade, 'padre', '40111222');
			await escribirDni(facade, 'padre', '4011122');

			await escribirDni(facade, 'padre', '40111222');

			expect(consultarDni).toHaveBeenCalledTimes(2);
			expect(deshabilitado(facade, 'padre', 'nombres')).toBe(true);
		});
	});

	describe('«Corregir»', () => {
		it('libera los campos con sus valores actuales y no vuelve a consultar ni a pisar el mismo DNI', async () => {
			const consultarDni = vi.fn(() => of(verificado));
			const facade = crear(consultarDni);
			activar(facade, 'padre');
			await escribirDni(facade, 'padre', '70111222');
			expect(deshabilitado(facade, 'padre', 'nombres')).toBe(true);

			facade.corregirDni('padre');
			TestBed.tick();

			expect(facade.bloqueadosDni().padre.size).toBe(0);
			expect(deshabilitado(facade, 'padre', 'nombres')).toBe(false);
			expect(valoresDe(facade, 'padre').nombres).toBe('Rosa María');

			escribirNombres(facade, 'padre', { nombres: 'Rosa M.' });
			TestBed.tick();
			await vi.advanceTimersByTimeAsync(ESPERA_CONSULTA_DNI_MS + 10);

			expect(consultarDni).toHaveBeenCalledTimes(1);
			expect(valoresDe(facade, 'padre').nombres).toBe('Rosa M.');
			expect(deshabilitado(facade, 'padre', 'nombres')).toBe(false);
		});

		it('si luego cambia el DNI, el DNI nuevo sí se consulta', async () => {
			const consultarDni = vi.fn(() => of(verificado));
			const facade = crear(consultarDni);
			activar(facade, 'padre');
			await escribirDni(facade, 'padre', '40111222');
			facade.corregirDni('padre');

			await escribirDni(facade, 'padre', '40111229');

			expect(consultarDni).toHaveBeenCalledTimes(2);
			expect(deshabilitado(facade, 'padre', 'nombres')).toBe(true);
		});

		it('corregir un bloque sin bloqueo no hace nada', () => {
			const facade = crear(vi.fn(() => of(verificado)));

			expect(() => facade.corregirDni('madre')).not.toThrow();
			expect(facade.bloqueadosDni().madre.size).toBe(0);
		});
	});

	describe('el bloqueo dura la sesión de la ficha', () => {
		it('al crear otra ficha los bloqueos arrancan vacíos', async () => {
			const facade = crear(vi.fn(() => of(verificado)));
			activar(facade, 'padre');
			await escribirDni(facade, 'padre', '70111222');
			expect(deshabilitado(facade, 'padre', 'nombres')).toBe(true);

			facade.iniciarNueva();
			TestBed.tick();

			expect(facade.bloqueadosDni().padre.size).toBe(0);
			expect(deshabilitado(facade, 'padre', 'nombres')).toBe(false);
		});

		it('una ficha ya guardada no consulta al cargarse y nace sin bloqueos', async () => {
			const guardada = {
				id: 5, anio: 2027, situacion: 'EN_PROCESO', nombres: 'Lucía', apellidoPaterno: 'Rojas', apellidoMaterno: null,
				documentoTipo: 'DNI', documentoNumero: '70111222', tieneNecesidadEspecial: false, tieneHermanos: false,
				padre: { documentoTipo: 'DNI', documentoNumero: '40111222', nombres: 'Rosa', apellidoPaterno: 'Díaz', apellidoMaterno: null, vive: true },
				madre: null, apoderado: null, responsable: null, hermanosSugeridos: [], rowVersion: 'V1',
			};
			const consultarDni = vi.fn(() => of(verificado));
			const facade = crear(consultarDni, { detalle: () => of(guardada) });

			await facade.cargar(5);
			TestBed.tick();
			await vi.advanceTimersByTimeAsync(ESPERA_CONSULTA_DNI_MS + 10);

			expect(consultarDni).not.toHaveBeenCalled();
			expect(facade.bloqueadosDni().padre.size).toBe(0);
			expect(facade.bloqueadosDni().padre.size).toBe(0);
			expect(deshabilitado(facade, 'padre', 'nombres')).toBe(false);
		});
	});

	describe('cuándo no consulta', () => {
		it('con un tipo de documento distinto de DNI', async () => {
			const consultarDni = vi.fn(() => of(verificado));
			const facade = crear(consultarDni);
			activar(facade, 'padre');

			await escribirDni(facade, 'padre', '40111222', 'CE');

			expect(consultarDni).not.toHaveBeenCalled();
		});

		it('con un DNI incompleto', async () => {
			const consultarDni = vi.fn(() => of(verificado));
			const facade = crear(consultarDni);
			activar(facade, 'padre');

			await escribirDni(facade, 'padre', '4011122');

			expect(consultarDni).not.toHaveBeenCalled();
		});

		it('con un familiar que no está activo en «Cuenta con»', async () => {
			const consultarDni = vi.fn(() => of(verificado));
			const facade = crear(consultarDni);

			await escribirDni(facade, 'padre', '40111222');
			await escribirDni(facade, 'apoderado', '40111224');

			expect(consultarDni).not.toHaveBeenCalled();
		});

		it('con la ficha en solo lectura', async () => {
			const descartada = {
				id: 6, anio: 2027, situacion: 'DESCARTADO', nombres: 'Lucía', apellidoPaterno: 'Rojas', apellidoMaterno: null,
				documentoTipo: 'DNI', documentoNumero: '', tieneNecesidadEspecial: false, tieneHermanos: false,
				padre: null, madre: null, apoderado: null, responsable: null, hermanosSugeridos: [], rowVersion: 'V1',
			};
			const consultarDni = vi.fn(() => of(verificado));
			const facade = crear(consultarDni, { detalle: () => of(descartada) });
			await facade.cargar(6);
			TestBed.tick();
			expect(facade.soloLectura()).toBe(true);

			await escribirDni(facade, 'postulante', '70111222');

			expect(consultarDni).not.toHaveBeenCalled();
		});

		it('agrupa las correcciones rápidas en una consulta y no repite el mismo DNI', async () => {
			const consultarDni = vi.fn(() => of({ ...verificado, origen: 'SISTEMA' } as ConsultaDniResultado));
			const facade = crear(consultarDni);
			activar(facade, 'padre');

			facade.model.update((m) => ({ ...m, padre: { ...m.padre, documentoNumero: '40111222' } }));
			TestBed.tick();
			await vi.advanceTimersByTimeAsync(100);
			facade.model.update((m) => ({ ...m, padre: { ...m.padre, documentoNumero: '40111223' } }));
			TestBed.tick();
			await vi.advanceTimersByTimeAsync(ESPERA_CONSULTA_DNI_MS + 10);
			expect(consultarDni).toHaveBeenCalledTimes(1);
			expect(consultarDni).toHaveBeenCalledWith('40111223');

			escribirNombres(facade, 'padre', { nombres: 'otro' });
			TestBed.tick();
			await vi.advanceTimersByTimeAsync(ESPERA_CONSULTA_DNI_MS + 10);
			expect(consultarDni).toHaveBeenCalledTimes(1);
		});
	});

	describe('avisos y respuestas fuera de lugar', () => {
		it('cupo agotado: muestra el texto del servidor, no rellena ni bloquea nada y no agrega errores', async () => {
			const consultarDni = vi.fn(() =>
				of({ estado: 'CUOTA_AGOTADA', sugerido: false, mensaje: 'Límite de consultas alcanzado. Se restablece el 01/01/2027.' } as ConsultaDniResultado),
			);
			const facade = crear(consultarDni);
			activar(facade, 'padre');

			await escribirDni(facade, 'padre', '40111222');

			expect(facade.mensajesDni().padre).toBe('Límite de consultas alcanzado. Se restablece el 01/01/2027.');
			expect(valoresDe(facade, 'padre').nombres).toBe('');
			expect(facade.bloqueadosDni().padre.size).toBe(0);
			expect(Object.keys(facade.errores()).filter((k) => k.toLowerCase().includes('documento'))).toEqual([]);
		});

		it('si la consulta falla muestra «No se pudo consultar ahora.» sin aconsejar reintentar y sigue en manual', async () => {
			const facade = crear(vi.fn(() => throwError(() => ({ status: 500 }))));
			activar(facade, 'madre');

			await escribirDni(facade, 'madre', '40111222');

			expect(facade.mensajesDni().madre).toBe('No se pudo consultar ahora.');
			expect(facade.mensajesDni().madre?.toLowerCase()).not.toContain('intent');
			expect(deshabilitado(facade, 'madre', 'nombres')).toBe(false);
			expect(Object.keys(facade.errores()).filter((k) => k.toLowerCase().includes('documento'))).toEqual([]);
		});

		it('sin dato o función deshabilitada: no rellena, no bloquea y no muestra ningún mensaje', async () => {
			for (const estado of ['SIN_DATO', 'DESHABILITADO'] as const) {
				TestBed.resetTestingModule();
				const facade = crear(vi.fn(() => of({ estado, sugerido: false } as ConsultaDniResultado)));
				activar(facade, 'padre');

				await escribirDni(facade, 'padre', '40111222');

				expect(facade.mensajesDni()).toEqual({});
				expect(valoresDe(facade, 'padre').nombres).toBe('');
				expect(facade.bloqueadosDni().padre.size).toBe(0);
			}
		});

		it('si el DNI cambió mientras esperaba la respuesta, descarta el resultado', async () => {
			const respuesta = new Subject<ConsultaDniResultado>();
			const facade = crear(vi.fn(() => respuesta));
			activar(facade, 'padre');
			await escribirDni(facade, 'padre', '40111222');

			facade.model.update((m) => ({ ...m, padre: { ...m.padre, documentoNumero: '4011122' } }));
			respuesta.next(verificado);
			respuesta.complete();
			await vi.advanceTimersByTimeAsync(0);

			expect(valoresDe(facade, 'padre').apellidoPaterno).toBe('');
			expect(facade.bloqueadosDni().padre.size).toBe(0);
		});

		it('si se crea otra ficha mientras esperaba, descarta el resultado', async () => {
			const respuesta = new Subject<ConsultaDniResultado>();
			const facade = crear(vi.fn(() => respuesta));
			await escribirDni(facade, 'postulante', '70111222');

			facade.iniciarNueva();
			respuesta.next(verificado);
			respuesta.complete();
			await vi.advanceTimersByTimeAsync(0);

			expect(facade.bloqueadosDni().postulante.size).toBe(0);
			expect(facade.model().apellidoPaterno).toBe('');
		});
	});

	it('desactivar un familiar verificado libera su bloqueo sin tocar lo escrito', async () => {
		const facade = crear(vi.fn(() => of(verificado)));
		activar(facade, 'padre');
		await escribirDni(facade, 'padre', '40111222');

		facade.fijarFamiliar('padre', false);
		TestBed.tick();

		expect(facade.bloqueadosDni().padre.size).toBe(0);
		expect(valoresDe(facade, 'padre').nombres).toBe('Rosa María');
	});
});
