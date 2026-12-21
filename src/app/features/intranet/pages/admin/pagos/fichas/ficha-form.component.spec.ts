import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { FichaDetalle, PersonaFichaDetalle } from '@data/models';
import { GradosService } from '@features/intranet/pages/admin/cursos/services';
import { FichasApiService } from '../services/fichas-api.service';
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

		it('muestra las seis secciones en el orden del papel', () => {
			const titulos = Array.from(host().querySelectorAll('h3.seccion__titulo')).map((h) => h.textContent?.trim());

			expect(titulos).toEqual(['Postulante', 'Padre', 'Madre', 'Datos laborales', 'Responsable económico', 'Hermanos en la institución']);
		});

		it('el resumen cuenta lo que falta para promover', () => {
			expect(host().querySelector('app-ficha-resumen')?.textContent).toContain('por completar para promover');
		});

		it('guardar vacío no llama al servidor y marca los campos obligatorios', async () => {
			q<HTMLFormElement>('form').dispatchEvent(new Event('submit'));
			await settle();

			expect(api['crear']).not.toHaveBeenCalled();
			expect(q('#postulante-nombres').getAttribute('aria-invalid')).toBe('true');
			expect(q('#postulante-apellidoPaterno').getAttribute('aria-invalid')).toBe('true');
			expect(host().textContent).toContain('Escribe los nombres del postulante.');
		});

		it('con lo mínimo guarda, y pasa a la URL de la ficha creada', async () => {
			await escribir('#postulante-nombres', 'Lucía');
			await escribir('#postulante-apellidoPaterno', 'Rojas');

			q<HTMLFormElement>('form').dispatchEvent(new Event('submit'));
			await settle();

			expect(api['crear']).toHaveBeenCalledWith(expect.objectContaining({ anio: new Date().getFullYear() + 1, nombres: 'Lucía', apellidoPaterno: 'Rojas', padre: null }));
			expect(router.navigate).toHaveBeenCalledWith(['/intranet/admin/pagos/fichas', 5], { replaceUrl: true });
		});

		it('avisa de los cambios sin guardar apenas se escribe algo', async () => {
			expect(host().textContent).not.toContain('Hay cambios sin guardar');

			await escribir('#postulante-nombres', 'Lucía');

			expect(host().textContent).toContain('Hay cambios sin guardar');
		});

		it('buscar al padre por documento rellena lo que ya se conocía', async () => {
			api['personaPorDocumento'] = vi.fn(() => of({ persona: padreGuardado, fichas: [] }));
			await escribir('#padre-personal-documento', '40111222');

			const buscar = q<HTMLElement>('app-ficha-persona button.buscar');
			buscar?.click();
			await settle();

			expect(api['personaPorDocumento']).toHaveBeenCalledWith('DNI', '40111222');
			expect(q<HTMLInputElement>('#padre-personal-nombres').value).toBe('Mario');
			expect(q<HTMLInputElement>('#padre-personal-telefono').value).toBe('999111222');
		});

		it('un duplicado muestra el aviso con el botón para abrir la ficha existente', async () => {
			api['crear'] = vi.fn(() => throwError(() => ({ status: 409, error: { errorCode: 'FICHA_POSTULANTE_DUPLICADO', data: { fichaId: 12, situacion: 'EN_PROCESO' } } })));
			await escribir('#postulante-nombres', 'Lucía');
			await escribir('#postulante-apellidoPaterno', 'Rojas');

			q<HTMLFormElement>('form').dispatchEvent(new Event('submit'));
			await settle();

			expect(q('.ficha__aviso--error').textContent).toContain('Ya existe una ficha de este postulante');
			expect(q('.ficha__aviso--error').textContent).toContain('Abrir la ficha existente');
		});

		it('elegir «otra persona» como responsable muestra sus datos', async () => {
			expect(host().textContent).not.toContain('Datos de la otra persona');

			const opcion = Array.from(host().querySelectorAll<HTMLButtonElement>('#sec-responsable ~ * button.edu-select-button__option, section[aria-labelledby="titulo-responsable"] button.edu-select-button__option')).find((b) =>
				b.textContent?.includes('Otra persona'),
			);
			opcion?.click();
			await settle();

			expect(host().textContent).toContain('Datos de la otra persona');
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

		it('si la ficha no carga, ofrece reintentar', async () => {
			await montar('5', { detalle: vi.fn(() => throwError(() => ({ status: 500 }))) });

			expect(host().querySelector('app-error-state')).not.toBeNull();
		});
	});
});
