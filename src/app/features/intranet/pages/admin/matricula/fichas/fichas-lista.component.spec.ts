import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi, beforeEach } from 'vitest';

import type { FichaLista, FichaListaItem } from '@data/models';
import { FichaPdfService } from './ficha-pdf.service';
import { FichasListaComponent } from './fichas-lista.component';
import { FichasListaFacade } from './fichas-lista.facade';

const fila = (parcial: Partial<FichaListaItem>): FichaListaItem => ({
	id: 1,
	anio: 2027,
	situacion: 'EN_PROCESO',
	nombreCompleto: 'Rojas Pérez, Lucía',
	documentoTipo: 'DNI',
	documentoNumero: '12345678',
	grado: 'Primero',
	padre: 'Rojas Díaz, Mario',
	madre: null,
	fechaReg: '2026-12-02T10:00:00',
	...parcial,
});

class FacadeFalso {
	readonly buscar = signal('');
	readonly anio = signal<number | null>(null);
	readonly situacion = signal(null);
	readonly page = signal(1);
	readonly pageSize = signal(20);
	readonly data = signal<FichaLista | null>(null);
	readonly loading = signal(false);
	readonly error = signal(false);
	readonly accionEn = signal<number | null>(null);
	readonly mensajeAccion = signal<string | null>(null);
	readonly filas = () => this.data()?.data ?? [];
	readonly total = () => this.data()?.total ?? 0;
	readonly first = () => 0;
	readonly hasFilters = () => this.buscar() !== '' || this.anio() !== null;
	readonly reload = vi.fn();
	readonly onSearchInput = vi.fn();
	readonly setAnio = vi.fn();
	readonly setSituacion = vi.fn();
	readonly limpiarFiltros = vi.fn();
	readonly setPage = vi.fn();
	readonly descartar = vi.fn(() => Promise.resolve());
	readonly reabrir = vi.fn(() => Promise.resolve());
}

class PdfFalso {
	readonly cargandoId = signal<number | null>(null);
	readonly error = signal<string | null>(null);
	readonly ver = vi.fn(() => Promise.resolve(true));
}

describe('FichasListaComponent', () => {
	let fixture: ComponentFixture<FichasListaComponent>;
	let facade: FacadeFalso;

	const host = (): HTMLElement => fixture.nativeElement;
	const cargar = (filas: FichaListaItem[]): void => {
		facade.data.set({ data: filas, total: filas.length, page: 1, pageSize: 20 });
		fixture.detectChanges();
	};

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [FichasListaComponent],
			providers: [provideRouter([])],
		})
			.overrideComponent(FichasListaComponent, { set: { providers: [{ provide: FichasListaFacade, useClass: FacadeFalso }, { provide: FichaPdfService, useClass: PdfFalso }] } })
			.compileComponents();
		fixture = TestBed.createComponent(FichasListaComponent);
		facade = fixture.debugElement.injector.get(FichasListaFacade) as unknown as FacadeFalso;
		fixture.detectChanges();
	});

	it('pide la lista al abrirse', () => {
		expect(facade.reload).toHaveBeenCalledTimes(1);
	});

	it('trae la guía de ayuda como desplegable, plegada por defecto', () => {
		const toggle = host().querySelector('[data-testid="ayuda-toggle"]') as HTMLButtonElement;

		expect(toggle.textContent).toContain('¿Cómo se llena la ficha?');
		expect(toggle.getAttribute('aria-expanded')).toBe('false');
		expect(host().querySelector('[data-testid="ayuda-contenido"]')).toBeNull();
	});

	it('al pulsar la ayuda se despliega con su contenido y vuelve a plegarse', () => {
		const toggle = host().querySelector('[data-testid="ayuda-toggle"]') as HTMLButtonElement;

		toggle.click();
		fixture.detectChanges();
		expect(toggle.getAttribute('aria-expanded')).toBe('true');
		expect(host().querySelector('[data-testid="ayuda-contenido"]')?.textContent).toContain('Nueva ficha');

		toggle.click();
		fixture.detectChanges();
		expect(host().querySelector('[data-testid="ayuda-contenido"]')).toBeNull();
	});

	it('muestra el aviso de error con «Reintentar» cuando la lista falla', () => {
		facade.error.set(true);
		fixture.detectChanges();

		expect(host().querySelector('app-error-state')).not.toBeNull();
	});

	it('sin fichas y sin filtros invita a crear la primera', () => {
		cargar([]);

		expect(host().querySelector('[data-testid="sin-resultados"]')?.textContent).toContain('Aún no hay fichas');
	});

	it('sin resultados con filtros ofrece «Quitar filtros»', () => {
		facade.buscar.set('zzz');
		cargar([]);

		const boton = host().querySelector('[data-testid="sin-resultados"] edu-button');
		expect(boton).not.toBeNull();
	});

	it('muestra documento bajo el nombre y no inventa uno cuando falta', () => {
		cargar([fila({ id: 1 }), fila({ id: 2, nombreCompleto: 'Sin Doc, Ana', documentoTipo: null, documentoNumero: null })]);

		const docs = host().querySelectorAll('[data-testid="postulante-doc"]');
		expect(docs.length).toBe(1);
		expect(docs[0].textContent).toContain('DNI 12345678');
	});

	it('ofrece Descartar solo en las fichas en proceso y Reabrir solo en las descartadas', () => {
		cargar([
			fila({ id: 1, situacion: 'EN_PROCESO' }),
			fila({ id: 2, situacion: 'DESCARTADO' }),
			fila({ id: 3, situacion: 'PROMOVIDO' }),
		]);

		const filas = Array.from(host().querySelectorAll('tbody tr'));
		const texto = (i: number): string => filas[i].textContent ?? '';
		expect(texto(0)).toContain('Descartar');
		expect(texto(0)).not.toContain('Reabrir');
		expect(texto(1)).toContain('Reabrir');
		expect(texto(1)).not.toContain('Descartar');
		expect(texto(2)).not.toContain('Descartar');
		expect(texto(2)).not.toContain('Reabrir');
	});

	it('dice «Abrir» para las que se editan y «Ver» para las que solo se consultan', () => {
		cargar([fila({ id: 1, situacion: 'EN_PROCESO' }), fila({ id: 3, situacion: 'PROMOVIDO' })]);

		const enlaces = Array.from(host().querySelectorAll<HTMLAnchorElement>('tbody a.ver'));
		expect(enlaces.map((a) => a.textContent?.trim())).toEqual(['Abrir', 'Ver']);
		expect(enlaces[0].getAttribute('aria-label')).toBe('Abrir la ficha de Rojas Pérez, Lucía');
	});

	it('Reabrir llama al facade sin pedir confirmación', () => {
		cargar([fila({ id: 2, situacion: 'DESCARTADO' })]);

		const boton = Array.from(host().querySelectorAll<HTMLButtonElement>('tbody button')).find((b) =>
			b.textContent?.includes('Reabrir'),
		);
		boton?.click();

		expect(facade.reabrir).toHaveBeenCalledWith(2);
	});

	it('deshabilita las acciones de todas las filas mientras una está en curso', () => {
		facade.accionEn.set(1);
		cargar([fila({ id: 1 }), fila({ id: 2, situacion: 'DESCARTADO' })]);

		// El PDF solo lee: no se bloquea con las acciones que escriben.
		const botones = Array.from(host().querySelectorAll<HTMLButtonElement>('tbody button')).filter((b) => !b.textContent?.includes('PDF'));
		// Promover y Descartar de la fila en proceso, Reabrir de la descartada.
		expect(botones.length).toBe(3);
		expect(botones.every((b) => b.disabled)).toBe(true);
	});

	it('una ficha en proceso ofrece Promover y abre el diálogo con esa ficha', () => {
		cargar([fila({ id: 1 })]);

		const promover = Array.from(host().querySelectorAll<HTMLButtonElement>('tbody button')).find((b) =>
			b.textContent?.includes('Promover'),
		);
		expect(promover).toBeDefined();
		promover?.click();
		fixture.detectChanges();

		expect((fixture.componentInstance as unknown as { promoverId: () => number | null }).promoverId()).toBe(1);
	});

	it('una ficha promovida enlaza a su estudiante', () => {
		cargar([fila({ id: 1, situacion: 'PROMOVIDO', estudianteId: 90 })]);

		const enlace = host().querySelector<HTMLAnchorElement>('[data-testid="ver-estudiante"]');
		expect(enlace?.getAttribute('href')).toBe('/intranet/admin/pagos/estado-cuenta/90');
		expect(Array.from(host().querySelectorAll('tbody button')).some((b) => b.textContent?.includes('Promover'))).toBe(false);
	});

	it('muestra el error de una acción en una alerta', () => {
		facade.mensajeAccion.set('La ficha ya se promovió a estudiante: no se puede cambiar.');
		fixture.detectChanges();

		expect(host().querySelector('edu-message')?.textContent).toContain('ya se promovió');
	});

	it('cada fila ofrece «PDF» sin importar su situación y pide el PDF de esa ficha', () => {
		cargar([fila({ id: 4, situacion: 'DESCARTADO' }), fila({ id: 5, situacion: 'PROMOVIDO', estudianteId: 8 })]);
		const botones = host().querySelectorAll<HTMLButtonElement>('[data-testid="ficha-pdf-fila"]');

		expect(botones.length).toBeGreaterThanOrEqual(2);
		botones[0].click();
		const pdf = fixture.debugElement.injector.get(FichaPdfService) as unknown as PdfFalso;
		expect(pdf.ver).toHaveBeenCalledWith(4);
	});

	it('muestra el error del PDF en español', () => {
		const pdf = fixture.debugElement.injector.get(FichaPdfService) as unknown as PdfFalso;
		pdf.error.set('No se pudo generar el PDF de la ficha. Intenta de nuevo.');
		fixture.detectChanges();

		expect(host().textContent).toContain('No se pudo generar el PDF de la ficha');
	});
});
