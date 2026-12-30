import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { FichaDetalle, PersonaFichaDetalle } from '@data/models';
import { GradosService } from '@features/intranet/pages/admin/cursos/services';
import { FichasApiService } from '../services/fichas-api.service';
import { FichaPdfService } from './ficha-pdf.service';
import { FichaFormComponent } from './ficha-form.component';

const detalle = (parcial: Partial<FichaDetalle> = {}): FichaDetalle =>
	({
		id: 5, anio: 2027, situacion: 'EN_PROCESO', nombres: 'Lucía', apellidoPaterno: 'Rojas', apellidoMaterno: null,
		documentoTipo: null, documentoNumero: null, fechaNacimiento: null, sexo: null, paisNacimiento: null, nacionalidad: null,
		ubigeo: null, domicilio: null, gradoId: null, grado: null, viveCon: null, tieneNecesidadEspecial: false,
		necesidadEspecialDetalle: null, colegioProcedencia: null, tieneHermanos: false, hermanosGrado: null, padre: null, madre: null,
		responsableRol: null, responsable: null, responsableCorreo: null, usuarioReg: 'u', fechaReg: '2026-12-02T10:00:00',
		usuarioMod: null, fechaMod: null, rowVersion: 'V1', hermanosSugeridos: [], ...parcial,
	}) as FichaDetalle;

const padreGuardado: PersonaFichaDetalle = {
	id: 9, documentoTipo: 'DNI', documentoNumero: '40111222', nombres: 'Mario', apellidoPaterno: 'Rojas', apellidoMaterno: 'Díaz',
	fechaNacimiento: null, paisNacimiento: null, nacionalidad: 'Peruana', ubigeo: null, domicilio: null, telefono: '999111222',
	correo: null, estadoCivil: null, religion: null, gradoInstruccion: null, ocupacion: null, laboralCentro: null,
	laboralCargo: null, laboralDireccion: null, laboralTelefono: null, vive: true,
};

describe('FichaFormComponent', () => {
	let fixture: ComponentFixture<FichaFormComponent>;
	let api: Record<string, ReturnType<typeof vi.fn>>;
	let router: Router;

	const host = (): HTMLElement => fixture.nativeElement;
	const q = <T extends HTMLElement>(selector: string): T => host().querySelector(selector) as T;
	const settle = async (): Promise<void> => {
		fixture.detectChanges();
		await fixture.whenStable();
		fixture.detectChanges();
	};
	const escribir = async (selector: string, valor: string): Promise<void> => {
		const input = q<HTMLInputElement>(selector);
		input.value = valor;
		input.dispatchEvent(new Event('input'));
		await settle();
	};
	/** Toca un botón de los selectores rápidos por su `data-testid`. */
	const tocar = async (testid: string): Promise<void> => {
		q<HTMLButtonElement>(`[data-testid="${testid}"]`).click();
		await settle();
	};
	const presionado = (testid: string): string | null => q(`[data-testid="${testid}"]`).getAttribute('aria-pressed');
	const guardar = async (): Promise<void> => {
		q<HTMLFormElement>('form').dispatchEvent(new Event('submit'));
		await settle();
	};
	/** Elige una opción de un `edu-select-button` por su texto (p. ej. el periodo). */
	const elegirOpcion = async (texto: string): Promise<void> => {
		const opcion = Array.from(host().querySelectorAll<HTMLButtonElement>('button.edu-select-button__option')).find((b) => b.textContent?.includes(texto));
		opcion?.click();
		await settle();
	};
	const titulos = (): (string | undefined)[] => Array.from(host().querySelectorAll('h3.seccion__titulo')).map((h) => h.textContent?.trim());
	/** Va a un paso por su pestaña (los pasos no tienen orden obligatorio). */
	const irA = async (paso: string): Promise<void> => tocar(`ficha-paso-${paso}`);
	const pestanas = (): (string | undefined)[] => Array.from(host().querySelectorAll('[role="tab"] .paso__etiqueta')).map((t) => t.textContent?.trim());

	async function montar(id: string, apiExtra: Record<string, unknown> = {}): Promise<void> {
		api = { sedes: vi.fn(() => of([{ id: 7, nombre: 'Sede Central' }])), crear: vi.fn(() => of({ ficha: detalle(), advertencias: [] })), ...(apiExtra as Record<string, ReturnType<typeof vi.fn>>) };
		await TestBed.configureTestingModule({
			imports: [FichaFormComponent],
			providers: [
				provideRouter([]),
				{ provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id })) } },
				{ provide: FichasApiService, useValue: api },
				{ provide: GradosService, useValue: { getGrados: () => of([{ id: 1, nombre: 'Primero' }]) } },
			],
		}).compileComponents();
		router = TestBed.inject(Router);
		vi.spyOn(router, 'navigate').mockResolvedValue(true);
		fixture = TestBed.createComponent(FichaFormComponent);
		await settle();
	}

	beforeEach(() => TestBed.resetTestingModule());

	describe('ficha nueva', () => {
		beforeEach(() => montar('nueva'));

		it('una ficha nueva sin guardar no muestra «Ver PDF»', () => {
			expect(host().querySelector('[data-testid="ficha-ver-pdf"]')).toBeNull();
		});

		it('el paso Alumno trae lo esencial, la familia y los teléfonos; los familiares aparecen al marcarlos en «Cuenta con»', () => {
			expect(titulos()).toEqual(['Alumno', 'Familia', 'Teléfonos de contacto']);
			expect(pestanas()).toEqual(['Alumno', 'Inscripción', 'Más datos']);
		});

		it('el resumen dice cuántos datos esenciales faltan', () => {
			expect(q('[data-testid="resumen-total"]').textContent).toContain('Faltan 5 esenciales');
		});

		it('guardar vacío no llama al servidor y marca el nombre del postulante', async () => {
			await guardar();

			expect(api['crear']).not.toHaveBeenCalled();
			expect(q('#postulante-nombres').getAttribute('aria-invalid')).toBe('true');
			expect(q('#postulante-apellidoPaterno').getAttribute('aria-invalid')).toBe('true');
			expect(host().textContent).toContain('DNI');
		});

		it('con lo mínimo guarda, y pasa a la URL de la ficha creada', async () => {
			await escribir('#postulante-nombres', 'Lucía');
			await escribir('#postulante-apellidoPaterno', 'Rojas');

			await guardar();

			expect(api['crear']).toHaveBeenCalledWith(expect.objectContaining({ anio: new Date().getFullYear() + 1, nombres: 'Lucía', apellidoPaterno: 'Rojas', padre: null, madre: null, apoderado: null }));
			expect(router.navigate).toHaveBeenCalledWith(['/intranet/admin/matricula', '5'], { replaceUrl: true });
		});

		it('con solo el DNI del postulante ya se puede guardar', async () => {
			await escribir('#postulante-documento', '70123456');

			await guardar();

			expect(api['crear']).toHaveBeenCalledWith(expect.objectContaining({ documentoNumero: '70123456' }));
		});

		it('avisa de los cambios sin guardar apenas se escribe algo', async () => {
			expect(host().textContent).not.toContain('Hay cambios sin guardar');

			await escribir('#postulante-nombres', 'Lucía');

			expect(host().textContent).toContain('Hay cambios sin guardar');
		});

		it('el colegio de procedencia de una ficha nueva parte en «Educa»', () => {
			expect(q<HTMLInputElement>('#postulante-colegioProcedencia').value).toBe('Educa');
		});

		it('la fecha de inscripción parte en hoy', async () => {
			await irA('inscripcion');
			const hoy = new Date();
			const esperado = `${String(hoy.getDate()).padStart(2, '0')}/${String(hoy.getMonth() + 1).padStart(2, '0')}/${hoy.getFullYear()}`;

			expect(q<HTMLInputElement>('[data-testid="ficha-inscripcion"] .edu-datepicker__input').value).toBe(esperado);
		});

		it('el periodo se elige entre «Regular» y «Verano», sin meses', () => {
			const etiquetas = Array.from(host().querySelectorAll('button.edu-select-button__option')).map((b) => b.textContent?.trim());

			expect(etiquetas).toContain('Regular');
			expect(etiquetas).toContain('Verano');
			expect(host().textContent).not.toContain('marzo a diciembre');
		});

		it('un duplicado muestra el aviso con el botón para abrir la ficha existente', async () => {
			api['crear'] = vi.fn(() => throwError(() => ({ status: 409, error: { errorCode: 'FICHA_POSTULANTE_DUPLICADO', data: { fichaId: 12, situacion: 'EN_PROCESO' } } })));
			await escribir('#postulante-nombres', 'Lucía');
			await escribir('#postulante-apellidoPaterno', 'Rojas');

			await guardar();

			expect(q('.ficha__aviso--error').textContent).toContain('Ya existe una ficha de este postulante');
			expect(q('.ficha__aviso--error').textContent).toContain('Abrir la ficha existente');
		});

		it('un domicilio que no coincide (INV-PG34) se muestra con el mensaje del servidor', async () => {
			api['crear'] = vi.fn(() =>
				throwError(() => ({ status: 422, error: { errorCode: 'FICHA_DOMICILIO_NO_COINCIDE', message: 'El domicilio del alumno y el de quien vive con él deben coincidir.' } })),
			);
			await escribir('#postulante-documento', '70123456');

			await guardar();

			expect(q('.ficha__aviso--error').textContent).toContain('domicilio');
		});

		describe('«Cuenta con»', () => {
			it('los tres interruptores parten apagados y son botones con aria-pressed', () => {
				for (const b of ['padre', 'madre', 'apoderado']) expect(presionado(`ficha-cuenta-con-${b}`)).toBe('false');
				expect(q('[data-testid="ficha-cuenta-con"]').getAttribute('role')).toBe('group');
			});

			it('activar al padre abre su paso (con búsqueda por documento) y apagarlo lo quita', async () => {
				expect(host().querySelector('[data-testid="ficha-paso-padre"]')).toBeNull();

				await tocar('ficha-cuenta-con-padre');

				expect(presionado('ficha-cuenta-con-padre')).toBe('true');
				expect(pestanas()).toEqual(['Alumno', 'Padre', 'Inscripción', 'Más datos']);
				expect(host().querySelector('[data-testid="ficha-paso-madre"]')).toBeNull();
				await irA('padre');
				expect(titulos()).toEqual(['Padre']);
				expect(host().querySelector('#padre-personal-documento')).not.toBeNull();
				expect(host().querySelector('#alumno-personal-documento')).toBeNull();

				await irA('alumno');
				await tocar('ficha-cuenta-con-padre');

				expect(host().querySelector('[data-testid="ficha-paso-padre"]')).toBeNull();
			});

			it('los pasos no tienen orden: se salta a cualquiera, y «Siguiente» y «Anterior» recorren los visibles', async () => {
				await tocar('ficha-cuenta-con-madre');

				await irA('mas');
				expect(q('[data-testid="ficha-paso-mas"]').getAttribute('aria-selected')).toBe('true');
				expect(host().querySelector('[data-testid="ficha-panel-alumno"]')).toBeNull();
				expect(host().querySelector('[data-testid="ficha-paso-siguiente"]')).toBeNull();

				await tocar('ficha-paso-anterior');
				expect(q('[data-testid="ficha-paso-inscripcion"]').getAttribute('aria-selected')).toBe('true');

				await irA('alumno');
				await tocar('ficha-paso-siguiente');
				expect(q('[data-testid="ficha-paso-madre"]').getAttribute('aria-selected')).toBe('true');
				expect(host().querySelector('[data-testid="ficha-paso-anterior"]')).not.toBeNull();
			});

			it('las pestañas son accesibles: role tab, aria-controls al panel y foco solo en la activa', async () => {
				const alumno = q('[data-testid="ficha-paso-alumno"]');
				const mas = q('[data-testid="ficha-paso-mas"]');

				expect(q('[data-testid="ficha-pasos"]').getAttribute('role')).toBe('tablist');
				expect(alumno.getAttribute('aria-controls')).toBe('panel-alumno');
				expect(host().querySelector('#panel-alumno')?.getAttribute('aria-labelledby')).toBe('tab-alumno');
				expect(alumno.getAttribute('tabindex')).toBe('0');
				expect(mas.getAttribute('tabindex')).toBe('-1');

				alumno.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
				await settle();

				expect(q('[data-testid="ficha-paso-mas"]').getAttribute('aria-selected')).toBe('true');
			});

			it('cada paso muestra su estado: sin datos, incompleto o completo', async () => {
				expect(q('[data-testid="ficha-paso-alumno"]').getAttribute('data-estado')).toBe('vacio');

				await escribir('#postulante-nombres', 'Lucía');

				expect(q('[data-testid="ficha-paso-alumno"]').getAttribute('data-estado')).toBe('incompleto');
				expect(q('[data-testid="ficha-paso-alumno"]').textContent).toContain('Incompleto');
			});

			it('nunca hay una sección por tipo de parentesco: el apoderado es un solo bloque con «Parentesco» como primer campo', async () => {
				await tocar('ficha-cuenta-con-apoderado');
				await irA('apoderado');

				const bloque = q('[data-testid="ficha-bloque-apoderado"]');
				expect(titulos()).toContain('Apoderado');
				expect(bloque.querySelector('input')?.id).toBe('apoderado-personal-parentesco');
				expect(host().textContent).not.toContain('Datos de la otra persona');
			});

			it('el apoderado se guarda con su parentesco escrito a mano', async () => {
				await escribir('#postulante-documento', '70123456');
				await tocar('ficha-cuenta-con-apoderado');
				await irA('apoderado');
				await escribir('#apoderado-personal-parentesco', 'tía');
				await escribir('#apoderado-personal-nombres', 'Rosa');
				await escribir('#apoderado-personal-apellidoPaterno', 'Pérez');

				await guardar();

				expect(api['crear']).toHaveBeenCalledWith(
					expect.objectContaining({ apoderadoParentesco: 'tía', apoderado: expect.objectContaining({ nombres: 'Rosa', apellidoPaterno: 'Pérez' }) }),
				);
			});
		});

		describe('«Vive con» y domicilio compartido', () => {
			it('sin familiares activos no ofrece opciones y lo explica', () => {
				expect(host().querySelector('[data-testid="ficha-vive-con"]')).toBeNull();
				expect(host().querySelector('[data-testid="ficha-vive-con-vacio"]')).not.toBeNull();
			});

			it('solo ofrece las opciones de los familiares activos; «Ambos» exige padre y madre', async () => {
				await tocar('ficha-cuenta-con-padre');

				expect(host().querySelector('[data-testid="ficha-vive-con-padre"]')).not.toBeNull();
				expect(host().querySelector('[data-testid="ficha-vive-con-madre"]')).toBeNull();
				expect(host().querySelector('[data-testid="ficha-vive-con-ambos"]')).toBeNull();

				await tocar('ficha-cuenta-con-madre');

				expect(host().querySelector('[data-testid="ficha-vive-con-ambos"]')).not.toBeNull();
			});

			it('con quien vive muestra «mismo domicilio que el alumno» y quien no, conserva su domicilio editable', async () => {
				await tocar('ficha-cuenta-con-padre');
				await tocar('ficha-cuenta-con-madre');

				await tocar('ficha-vive-con-padre');

				expect(presionado('ficha-vive-con-padre')).toBe('true');
				await irA('padre');
				expect(q('[data-testid="padre-mismo-domicilio"]').textContent).toContain('Mismo domicilio que el alumno');
				expect(host().querySelector('#padre-personal-domicilio')).toBeNull();
				await irA('madre');
				expect(host().querySelector('[data-testid="madre-mismo-domicilio"]')).toBeNull();
				expect(host().querySelector('#madre-personal-domicilio')).not.toBeNull();
			});

			it('el domicilio del alumno se escribe una sola vez y viaja también a quien vive con él', async () => {
				await escribir('#postulante-documento', '70123456');
				await escribir('#postulante-domicilio', 'Av. Lima 123');
				await tocar('ficha-cuenta-con-madre');
				await irA('madre');
				await escribir('#madre-personal-nombres', 'Ana');
				await escribir('#madre-personal-apellidoPaterno', 'Rojas');
				await irA('alumno');
				await tocar('ficha-vive-con-madre');

				await guardar();

				expect(api['crear']).toHaveBeenCalledWith(
					expect.objectContaining({ domicilio: 'Av. Lima 123', viveConRol: 'MADRE', madre: expect.objectContaining({ domicilio: 'Av. Lima 123' }) }),
				);
			});

			it('tocar de nuevo la opción activa de «Vive con» la quita', async () => {
				await tocar('ficha-cuenta-con-padre');
				await tocar('ficha-vive-con-padre');
				await tocar('ficha-vive-con-padre');

				expect(presionado('ficha-vive-con-padre')).toBe('false');
				await irA('padre');
				expect(host().querySelector('[data-testid="padre-mismo-domicilio"]')).toBeNull();
			});

			it('apagar al familiar con quien vive quita el «Vive con»', async () => {
				await tocar('ficha-cuenta-con-padre');
				await tocar('ficha-vive-con-padre');

				await tocar('ficha-cuenta-con-padre');

				expect(host().querySelector('[data-testid="ficha-vive-con-padre"]')).toBeNull();
				expect(host().querySelector('[data-testid="ficha-vive-con-vacio"]')).not.toBeNull();
			});
		});

		describe('responsable económico', () => {
			it('sin familiares activos no ofrece a nadie', () => {
				expect(host().querySelector('[data-testid="ficha-responsable"]')).toBeNull();
				expect(host().querySelector('[data-testid="ficha-responsable-vacio"]')).not.toBeNull();
			});

			it('se elige entre los familiares activos y volver a tocarlo lo quita', async () => {
				await tocar('ficha-cuenta-con-madre');
				await tocar('ficha-cuenta-con-apoderado');

				expect(host().querySelector('[data-testid="ficha-responsable-padre"]')).toBeNull();
				await tocar('ficha-responsable-apoderado');
				expect(presionado('ficha-responsable-apoderado')).toBe('true');

				await tocar('ficha-responsable-apoderado');
				expect(presionado('ficha-responsable-apoderado')).toBe('false');
			});
		});

		describe('método de pago', () => {
			beforeEach(() => irA('inscripcion'));

			it('ofrece los siete medios y no registra ningún pago (lo dice)', () => {
				expect(host().querySelectorAll('[data-testid="ficha-medio-pago"] button').length).toBe(7);
				expect(q('[data-testid="ficha-inscripcion"]').textContent).toContain('no registra ningún pago');
			});

			it('el medio elegido viaja en la ficha y volver a tocarlo lo quita', async () => {
				await irA('alumno');
				await escribir('#postulante-documento', '70123456');
				await irA('inscripcion');
				await tocar('ficha-medio-pago-yape');
				expect(presionado('ficha-medio-pago-yape')).toBe('true');

				await tocar('ficha-medio-pago-yape');
				expect(presionado('ficha-medio-pago-yape')).toBe('false');

				await tocar('ficha-medio-pago-yape');
				await guardar();
				expect(api['crear']).toHaveBeenCalledWith(expect.objectContaining({ medioPago: 'YAPE' }));
			});
		});

		describe('modo vacacional (periodo de verano)', () => {
			beforeEach(() => elegirOpcion('Verano'));

			it('reduce la ficha a lo que se pide en mostrador y ofrece «Mostrar ficha completa»', async () => {
				expect(q('[data-testid="ficha-modo-vacacional"]')).not.toBeNull();
				for (const id of ['#postulante-documento', '#postulante-apellidoPaterno', '#postulante-nombres', '#postulante-telefono', '#postulante-telefonoEmergencia']) {
					expect(host().querySelector(id), id).not.toBeNull();
				}
				expect(host().querySelector('#postulante-domicilio')).toBeNull();
				expect(host().querySelector('#postulante-colegioProcedencia')).toBeNull();
				expect(host().querySelector('#postulante-preguntarPor')).toBeNull();
				expect(host().querySelector('#sec-familia')).toBeNull();
				expect(titulos()).toEqual(['Alumno', 'Teléfonos de contacto']);
				expect(q('[data-testid="ficha-mostrar-completa"]').textContent).toContain('Mostrar ficha completa');

				await irA('inscripcion');
				expect(host().querySelector('[data-testid="ficha-medio-pago"]')).not.toBeNull();
				expect(host().querySelector('[data-testid="ficha-inscripcion"] .edu-datepicker__input')).not.toBeNull();
				expect(host().querySelector('[data-testid="ficha-hermanos"]')).toBeNull();
			});

			it('solo quedan los pasos Alumno e Inscripción', () => {
				expect(pestanas()).toEqual(['Alumno', 'Inscripción']);
			});

			it('el documento es opcional pero visible, y se guarda solo con nombres y apellido', async () => {
				await escribir('#postulante-nombres', 'Lucía');
				await escribir('#postulante-apellidoPaterno', 'Rojas');

				await guardar();

				expect(api['crear']).toHaveBeenCalledWith(expect.objectContaining({ periodo: 'VERANO', nombres: 'Lucía', apellidoPaterno: 'Rojas' }));
			});

			it('«Mostrar ficha completa» trae de vuelta el resto del formulario sin perder lo escrito', async () => {
				await escribir('#postulante-nombres', 'Lucía');

				await tocar('ficha-mostrar-completa');

				expect(host().querySelector('#sec-familia')).not.toBeNull();
				expect(host().querySelector('#postulante-domicilio')).not.toBeNull();
				expect(q<HTMLInputElement>('#postulante-nombres').value).toBe('Lucía');
				expect(host().querySelector('[data-testid="ficha-mostrar-completa"]')).toBeNull();
			});

			it('el resumen solo agrupa Alumno e Inscripción y pide solo 4 datos esenciales', () => {
				const grupos = Array.from(host().querySelectorAll('app-ficha-resumen .grupo__nombre')).map((b) => b.textContent?.trim());

				expect(grupos).toEqual(['Alumno', 'Inscripción']);
				expect(q('[data-testid="resumen-total"]').textContent).toContain('Faltan 4 esenciales');
			});

			it('el periodo se puede cambiar de nuevo a «Regular»: vuelven los pasos completos', async () => {
				await elegirOpcion('Regular');

				expect(pestanas()).toEqual(['Alumno', 'Inscripción', 'Más datos']);
			});
		});

		it('en periodo regular no hay botón de ficha completa', () => {
			expect(host().querySelector('[data-testid="ficha-mostrar-completa"]')).toBeNull();
			expect(host().querySelector('[data-testid="ficha-modo-vacacional"]')).toBeNull();
		});

		it('buscar al padre por documento rellena lo que ya se conocía', async () => {
			api['personaPorDocumento'] = vi.fn(() => of({ persona: padreGuardado, fichas: [] }));
			await tocar('ficha-cuenta-con-padre');
			await irA('padre');
			await escribir('#padre-personal-documento', '40111222');

			const buscar = q<HTMLElement>('app-ficha-persona button.buscar');
			buscar?.click();
			await settle();

			expect(api['personaPorDocumento']).toHaveBeenCalledWith('DNI', '40111222');
			expect(q<HTMLInputElement>('#padre-personal-nombres').value).toBe('Mario');
			expect(q<HTMLInputElement>('#padre-personal-telefono').value).toBe('999111222');
		});

		it('cada persona pide primero documento, apellidos, nombres, teléfono y correo; lo demás va en «Completar después»', async () => {
			await tocar('ficha-cuenta-con-padre');
			await irA('padre');
			const bloque = q('[data-testid="ficha-bloque-padre"]');
			const visibles = Array.from(bloque.querySelectorAll('.persona > .grilla input')).map((i) => i.id);
			const plegado = Array.from(bloque.querySelectorAll('details[data-testid="padre-completar-despues"] input')).map((i) => i.id);

			expect(visibles).toEqual(['padre-personal-apellidoPaterno', 'padre-personal-apellidoMaterno', 'padre-personal-nombres', 'padre-personal-telefono', 'padre-personal-correo']);
			expect(plegado).toContain('padre-personal-estadoCivil');
		});

		it('los datos laborales van en «Más datos» y los hermanos en «Inscripción»', async () => {
			await tocar('ficha-cuenta-con-padre');
			await irA('mas');
			expect(titulos()).toEqual(['Más datos', 'Datos laborales']);
			expect(host().querySelector('#padre-laboral-ocupacion')).not.toBeNull();

			await irA('inscripcion');
			expect(titulos()).toEqual(['Inscripción', 'Hermanos en la institución']);
			expect(host().querySelector('[data-testid="ficha-hermanos"]')).not.toBeNull();
		});

		it('sin familiares marcados, «Más datos» explica dónde aparecen los datos laborales', async () => {
			await irA('mas');

			expect(q('[data-testid="ficha-laborales"]').textContent).toContain('Aparecen cuando marcas padre, madre o apoderado');
		});

		describe('teléfonos ligados a la familia', () => {
			it('el teléfono del alumno sigue al de con quien vive y lo dice, y se puede escribir otro', async () => {
				await tocar('ficha-cuenta-con-padre');
				await irA('padre');
				await escribir('#padre-personal-telefono', '999111222');
				await irA('alumno');
				await tocar('ficha-vive-con-padre');

				expect(q<HTMLInputElement>('#postulante-telefono').value).toBe('999111222');
				expect(q('[data-testid="vinculo-telefono"]').textContent).toContain('Mismo número que el padre');

				await escribir('#postulante-telefono', '988777666');

				expect(host().querySelector('[data-testid="vinculo-telefono"]')).toBeNull();
				expect(q<HTMLInputElement>('#postulante-telefono').value).toBe('988777666');
			});

			it('el teléfono de emergencia y «Preguntar por» siguen al responsable económico', async () => {
				await tocar('ficha-cuenta-con-madre');
				await irA('madre');
				await escribir('#madre-personal-telefono', '977666555');
				await irA('alumno');
				await tocar('ficha-responsable-madre');

				expect(q<HTMLInputElement>('#postulante-telefonoEmergencia').value).toBe('977666555');
				expect(q('[data-testid="vinculo-telefonoEmergencia"]').textContent).toContain('Mismo número que la madre');
				expect(q<HTMLInputElement>('#postulante-preguntarPor').value).toBe('Mamá');
				expect(q('[data-testid="vinculo-preguntarPor"]').textContent).toContain('Sugerido desde la madre');
			});
		});

		describe('resumen «Qué falta»', () => {
			it('lista por paso lo que falta, con lo esencial primero y marcado', () => {
				const alumno = q('[data-testid="resumen-grupo-alumno"]');
				const items = Array.from(alumno.querySelectorAll('.item__texto')).map((i) => i.textContent?.trim());

				expect(items.slice(0, 5)).toEqual([
					'DNI del alumno (o sus nombres y apellido paterno)',
					'Grado del alumno',
					'Sede',
					'Teléfono de contacto del alumno',
					'Con quién cuenta el alumno y cuál es el responsable económico',
				]);
				expect(q('[data-testid="resumen-item-gradoId"]').textContent).toContain('Esencial');
				expect(q('[data-testid="resumen-item-documentoNumero"]').textContent).toContain('Necesario para matricular');
				expect(q('[data-testid="resumen-item-telefonoEmergencia"]').textContent).toContain('Para después');
			});

			it('un dato lleva al paso y enfoca su campo', async () => {
				await irA('mas');
				expect(host().querySelector('#postulante-telefono')).toBeNull();

				await tocar('resumen-item-telefono');

				expect(q('[data-testid="ficha-paso-alumno"]').getAttribute('aria-selected')).toBe('true');
				expect(document.activeElement?.id).toBe('postulante-telefono');
			});

			it('un dato de un familiar lleva al paso de esa persona', async () => {
				await tocar('ficha-cuenta-con-padre');
				await tocar('ficha-responsable-padre');

				await tocar('resumen-item-padre.telefono');

				expect(q('[data-testid="ficha-paso-padre"]').getAttribute('aria-selected')).toBe('true');
				expect(document.activeElement?.id).toBe('padre-personal-telefono');
			});

			it('«Ir al siguiente dato esencial» salta al primero que falta', async () => {
				await irA('mas');

				await tocar('resumen-siguiente');

				expect(q('[data-testid="ficha-paso-alumno"]').getAttribute('aria-selected')).toBe('true');
				expect(document.activeElement?.id).toBe('postulante-documento');
			});

			it('al llenar datos baja el total de esenciales', async () => {
				await escribir('#postulante-documento', '70123456');
				await escribir('#postulante-telefono', '999111222');
				await tocar('ficha-cuenta-con-madre');
				await tocar('ficha-responsable-madre');
				await irA('madre');
				await escribir('#madre-personal-telefono', '977666555');

				expect(q('[data-testid="resumen-total"]').textContent).toContain('Faltan 2 esenciales');
				expect(host().querySelector('[data-testid="resumen-siguiente"]')).not.toBeNull();
			});
		});
	});

	describe('ficha ya existente', () => {
		it('una ficha promovida se consulta: campos bloqueados y sin botón de guardar', async () => {
			await montar('5', { detalle: vi.fn(() => of(detalle({ situacion: 'PROMOVIDO' }))) });

			expect(host().textContent).toContain('ya se promovió a estudiante');
			expect(q<HTMLInputElement>('#postulante-nombres').disabled).toBe(true);
			expect(host().querySelector('edu-button[type="submit"]')).toBeNull();
		});

		it('una ficha descartada ofrece reabrirla', async () => {
			await montar('5', { detalle: vi.fn(() => of(detalle({ situacion: 'DESCARTADO' }))) });

			expect(host().textContent).toContain('Reabrir ficha');
			expect(q<HTMLInputElement>('#postulante-nombres').disabled).toBe(true);
		});

		it('una ficha en proceso se edita y muestra su nombre en el título', async () => {
			await montar('5', { detalle: vi.fn(() => of(detalle())) });

			expect(q('.ficha__titulo').textContent).toContain('Ficha de Rojas Lucía');
			expect(q<HTMLInputElement>('#postulante-nombres').disabled).toBe(false);
		});

		it('el colegio de procedencia de una ficha cargada no se pisa con el valor por defecto', async () => {
			await montar('5', { detalle: vi.fn(() => of(detalle({ colegioProcedencia: null }))) });

			expect(q<HTMLInputElement>('#postulante-colegioProcedencia').value).toBe('');
		});

		it('los familiares con datos arrancan activos: el padre guardado muestra su bloque', async () => {
			await montar('5', { detalle: vi.fn(() => of(detalle({ padre: padreGuardado }))) });

			expect(presionado('ficha-cuenta-con-padre')).toBe('true');
			expect(presionado('ficha-cuenta-con-madre')).toBe('false');
			expect(host().querySelector('[data-testid="ficha-paso-madre"]')).toBeNull();
			await irA('padre');
			expect(q<HTMLInputElement>('#padre-personal-nombres').value).toBe('Mario');
		});

		it('legado: un responsable «OTRO» se ve en el bloque Apoderado, con el interruptor Apoderado encendido', async () => {
			const otra: PersonaFichaDetalle = { ...padreGuardado, id: 11, documentoNumero: '30111222', nombres: 'Rosa', apellidoPaterno: 'Pérez' };
			await montar('5', { detalle: vi.fn(() => of(detalle({ responsableRol: 'OTRO', responsable: otra }))) });

			expect(presionado('ficha-cuenta-con-apoderado')).toBe('true');
			expect(presionado('ficha-responsable-apoderado')).toBe('true');
			await irA('apoderado');
			expect(q<HTMLInputElement>('#apoderado-personal-nombres').value).toBe('Rosa');
			expect(q<HTMLInputElement>('#apoderado-personal-parentesco').value).toBe('');
		});

		it('una ficha guardada siempre ofrece «Ver PDF» y lo pide por su id', async () => {
			await montar('5', { detalle: vi.fn(() => of(detalle())) });
			const pdf = fixture.debugElement.injector.get(FichaPdfService);
			const ver = vi.spyOn(pdf, 'ver').mockResolvedValue(true);

			q<HTMLButtonElement>('[data-testid="ficha-ver-pdf"]').click();

			expect(ver).toHaveBeenCalledWith(5);
			expect(host().querySelector('[data-testid="ficha-pdf-aviso"]')).toBeNull();
		});

		it('con cambios sin guardar avisa que el PDF muestra lo último guardado', async () => {
			await montar('5', { detalle: vi.fn(() => of(detalle())) });
			await escribir('#postulante-nombres', 'Otro nombre');

			expect(q('[data-testid="ficha-pdf-aviso"]').textContent).toContain('El PDF muestra lo último guardado');
		});

		it('si el PDF falla, lo dice en español', async () => {
			await montar('5', { detalle: vi.fn(() => of(detalle())), pdf: vi.fn(() => throwError(() => ({ status: 500 }))) });
			q<HTMLButtonElement>('[data-testid="ficha-ver-pdf"]').click();
			await settle();

			expect(q('[data-testid="ficha-pdf-error"]').textContent).toContain('No se pudo generar el PDF');
		});

		it('si la ficha no carga, ofrece reintentar', async () => {
			await montar('5', { detalle: vi.fn(() => throwError(() => ({ status: 500 }))) });

			expect(host().querySelector('app-error-state')).not.toBeNull();
		});
	});
});
