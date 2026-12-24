import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { of, throwError } from 'rxjs';

import type { QuienDebeFila, QuienesDeben } from '@data/models';
import { PagosApiService } from '../services/pagos-api.service';
import { QuienesDebenComponent } from './quienes-deben.component';

const FILA: QuienDebeFila = {
	estudianteId: 1,
	estudiante: 'Ana Pérez',
	salonId: 7,
	salon: '3A',
	categoria: 'ConDeuda',
	cuotasVencidas: 1,
	diasAtrasoMaximo: 10,
	deudaVencida: 100,
	ultimoPago: null,
	cuotas: [],
};

const VACIA: QuienesDeben = {
	fecha: '2026-11-02',
	anioSinParametros: false,
	totales: { alumnos: 0, cuotas: 0, deuda: 0 },
	salones: [],
	filas: { data: [], total: 0, page: 1, pageSize: 10 },
};

const CON_FILAS: QuienesDeben = {
	...VACIA,
	totales: { alumnos: 1, cuotas: 1, deuda: 100 },
	filas: { data: [FILA], total: 1, page: 1, pageSize: 10 },
};

/**
 * Prueba de cableado en el DOM: el facade ya se prueba aparte, pero un `(onClick)` en `edu-button`
 * (que no tiene esa salida) dejaba el botón mudo sin que ningún test del facade lo notara.
 */
describe('QuienesDebenComponent', () => {
	const api = { deben: vi.fn(), debenExcel: vi.fn() };

	async function montar(respuesta: QuienesDeben): Promise<{ root: HTMLElement; detect: () => Promise<void> }> {
		api.deben.mockReturnValue(of(respuesta));
		const fixture = TestBed.createComponent(QuienesDebenComponent);
		fixture.componentRef.setInput('fecha', null);
		fixture.detectChanges();
		await fixture.whenStable();
		return {
			root: fixture.nativeElement as HTMLElement,
			detect: async () => {
				fixture.detectChanges();
				await fixture.whenStable();
			},
		};
	}

	const exportar = (root: HTMLElement): HTMLButtonElement =>
		root.querySelector('edu-button button') as HTMLButtonElement;

	beforeEach(() => {
		api.deben.mockReset();
		api.debenExcel.mockReset().mockReturnValue(of({ blob: new Blob(['x']), fileName: 'deben.xlsx' }));
		vi.spyOn(window.URL, 'createObjectURL').mockReturnValue('blob:test');
		vi.spyOn(window.URL, 'revokeObjectURL').mockImplementation(() => undefined);
		vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
		TestBed.configureTestingModule({
			providers: [provideRouter([]), { provide: PagosApiService, useValue: api }],
		});
	});

	describe('exportar a Excel', () => {
		it('al hacer clic en «Exportar a Excel» pide el archivo sin paginar', async () => {
			const { root } = await montar(CON_FILAS);

			const button = root.querySelector('edu-button') as HTMLElement;
			expect(button.textContent).toContain('Exportar a Excel');
			button.click();

			expect(api.debenExcel).toHaveBeenCalledTimes(1);
			const filtros = api.debenExcel.mock.calls[0][0];
			expect(filtros.page).toBeUndefined();
			expect(filtros.pageSize).toBeUndefined();
		});

		it('sin filas el botón queda deshabilitado: no se baja un Excel vacío (A3-P08)', async () => {
			const { root } = await montar(VACIA);
			expect(exportar(root).disabled).toBe(true);
		});

		it('con filas el botón está habilitado', async () => {
			const { root } = await montar(CON_FILAS);
			expect(exportar(root).disabled).toBe(false);
		});
	});

	describe('filtro sin resultados (A3-P08)', () => {
		it('ofrece «Quitar filtros» y, al usarlo, vuelve a consultar sin filtros', async () => {
			const { root, detect } = await montar(VACIA);
			const entrada = root.querySelector('input[type="search"]') as HTMLInputElement;
			entrada.value = 'zzzzq';
			entrada.dispatchEvent(new Event('input'));
			await new Promise((r) => setTimeout(r, 400));
			await detect();

			const quitar = Array.from(root.querySelectorAll('edu-button')).find((b) => b.textContent?.includes('Quitar filtros'));
			expect(quitar).toBeTruthy();

			api.deben.mockClear();
			(quitar as HTMLElement).click();
			await detect();

			expect(api.deben).toHaveBeenCalledTimes(1);
			expect(api.deben.mock.calls[0][0]).toMatchObject({ buscar: '', salonId: null });
			expect(entrada.value).toBe('');
		});

		it('sin filtros activos solo dice que nadie debe, sin botón', async () => {
			const { root } = await montar(VACIA);
			expect(root.textContent).toContain('Nadie debe a esta fecha.');
			expect(root.textContent).not.toContain('Quitar filtros');
		});
	});

	describe('error de la lista (A3-P07)', () => {
		it('dice qué hacer, se anuncia y oculta los totales para no mostrar cifras de otro filtro', async () => {
			const { root, detect } = await montar(CON_FILAS);
			expect(root.querySelector('dl')?.textContent).toContain('S/');

			api.deben.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
			const entrada = root.querySelector('input[type="search"]') as HTMLInputElement;
			entrada.value = 'an';
			entrada.dispatchEvent(new Event('input'));
			await new Promise((r) => setTimeout(r, 400));
			await detect();

			const alerta = root.querySelector('app-error-state [role="alert"]');
			expect(alerta?.textContent).toContain('No pudimos cargar la lista de deudores. Revisa tu conexión e inténtalo de nuevo.');
			expect(root.querySelector('dl')).toBeNull();
			expect(root.querySelector('[data-testid="totales-no-disponibles"]')).toBeTruthy();
		});
	});

	describe('hospedada en la pantalla «Quiénes deben»', () => {
		it('por defecto muestra su título; con `ocultarTitulo` no, porque el encabezado del shell ya lo pone', async () => {
			const { root } = await montar(CON_FILAS);
			expect(root.querySelector('h2')?.textContent).toContain('¿Quiénes deben?');

			api.deben.mockReturnValue(of(CON_FILAS));
			const fixture = TestBed.createComponent(QuienesDebenComponent);
			fixture.componentRef.setInput('ocultarTitulo', true);
			fixture.detectChanges();
			await fixture.whenStable();
			const el = fixture.nativeElement as HTMLElement;

			expect(el.querySelector('h2')).toBeNull();
			expect(el.querySelector('dl')).not.toBeNull();
		});

		it('los totales quedan arriba de los filtros y de la tabla, y «Exportar a Excel» es el botón secundario junto a los filtros', async () => {
			const { root } = await montar(CON_FILAS);
			const totales = root.querySelector('dl') as HTMLElement;
			const filtros = root.querySelector('app-quienes-deben-filters') as HTMLElement;
			const tabla = root.querySelector('app-quienes-deben-table') as HTMLElement;
			const siguiente = Node.DOCUMENT_POSITION_FOLLOWING;

			expect(totales.compareDocumentPosition(filtros) & siguiente).toBeTruthy();
			expect(filtros.compareDocumentPosition(tabla) & siguiente).toBeTruthy();
			expect(root.querySelector('.deben__toolbar edu-button')?.textContent).toContain('Exportar a Excel');
		});

		it('la lista no lleva etiqueta «Con deuda»: toda ella es de deudores', async () => {
			const { root } = await montar(CON_FILAS);

			expect(root.textContent).not.toContain('Con deuda');
			expect(root.querySelector('edu-tag')).toBeNull();
		});
	});

	describe('modo compacto de vista previa (`limite`)', () => {
		async function compacto(respuesta: QuienesDeben, limite = 5) {
			api.deben.mockReturnValue(of(respuesta));
			const fixture = TestBed.createComponent(QuienesDebenComponent);
			const totales: (number | null)[] = [];
			fixture.componentInstance.totalAlumnosChange.subscribe((n) => totales.push(n));
			fixture.componentRef.setInput('limite', limite);
			fixture.detectChanges();
			await fixture.whenStable();
			fixture.detectChanges();
			return { el: fixture.nativeElement as HTMLElement, totales };
		}

		it('pide solo `limite` filas y muestra Alumno, Salón, Deuda y «Registrar pago», sin filtros, totales, exportar ni paginador', async () => {
			const { el } = await compacto(CON_FILAS, 5);

			expect(api.deben.mock.calls[0][0]).toMatchObject({ page: 1, pageSize: 5 });
			expect(Array.from(el.querySelectorAll('th')).map((th) => th.textContent?.trim())).toEqual(['Alumno', 'Salón', 'Deuda', 'Acciones']);
			expect(el.querySelector('tbody td')?.textContent).toContain('Ana Pérez');
			expect(el.querySelector('tbody a')?.textContent?.trim()).toBe('Registrar pago');
			expect(el.querySelector('app-quienes-deben-filters')).toBeNull();
			expect(el.querySelector('dl')).toBeNull();
			expect(el.querySelector('edu-paginator')).toBeNull();
			expect(el.textContent).not.toContain('Exportar a Excel');
			expect(el.querySelector('h2')).toBeNull();
		});

		it('«Registrar pago» lleva al alumno ya elegido', async () => {
			const { el } = await compacto(CON_FILAS);

			const href = el.querySelector('tbody a')?.getAttribute('href') ?? '';
			expect(href).toContain('/intranet/admin/pagos/registrar');
			expect(href).toContain('estudianteId=1');
		});

		it('emite el total de alumnos que deben (conjunto completo, no solo las filas visibles)', async () => {
			const { totales } = await compacto({ ...CON_FILAS, totales: { alumnos: 10, cuotas: 19, deuda: 11500 } });

			expect(totales).toContain(10);
		});

		it('sin deudores dice que nadie debe', async () => {
			const { el } = await compacto(VACIA);

			expect(el.textContent).toContain('Nadie debe a esta fecha.');
		});
	});
});
