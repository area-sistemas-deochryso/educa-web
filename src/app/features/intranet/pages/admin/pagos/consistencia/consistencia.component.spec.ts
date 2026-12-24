import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { CargosSinMatricula, MatriculadosSinCargo } from '@data/models';
import { PagosApiService } from '../services/pagos-api.service';
import { ConsistenciaComponent } from './consistencia.component';
import { ConsistenciaFacade } from './consistencia.facade';

const sinCargo: MatriculadosSinCargo = {
	anio: 2027,
	total: 1,
	salones: [{ salonId: 3, nombre: '5TO PRIMARIA B' }],
	filas: {
		data: [{ estudianteId: 280, estudiante: 'PÉREZ, ANA', salonId: 3, salon: '5TO PRIMARIA B' }],
		total: 1,
		page: 1,
		pageSize: 20,
	},
};

const sinMatricula: CargosSinMatricula = {
	anio: 2027,
	alumnos: 1,
	cargos: 2,
	filas: {
		data: [
			{
				estudianteId: 9,
				estudiante: 'RUIZ, LUIS',
				cargos: 2,
				detalle: [
					{ cargoId: 1, concepto: 'Matricula', cuota: null, montoBase: 320, datoConfirmado: true },
					{ cargoId: 2, concepto: 'Pension', cuota: 'Marzo', montoBase: 150, datoConfirmado: false },
				],
			},
		],
		total: 1,
		page: 1,
		pageSize: 20,
	},
};

const vacio: MatriculadosSinCargo = { ...sinCargo, total: 0, filas: { data: [], total: 0, page: 1, pageSize: 20 } };

const matchMediaOriginal = window.matchMedia;

function angosto(esAngosto: boolean): void {
	window.matchMedia = ((query: string) => ({
		matches: esAngosto,
		media: query,
		addEventListener: () => undefined,
		removeEventListener: () => undefined,
	})) as unknown as typeof window.matchMedia;
}

function crear(
	matriculadosSinCargo: ReturnType<typeof vi.fn> = vi.fn(() => of(sinCargo)),
	cargosSinMatricula: ReturnType<typeof vi.fn> = vi.fn(() => of(sinMatricula)),
) {
	TestBed.configureTestingModule({
		imports: [ConsistenciaComponent],
		providers: [provideRouter([]), { provide: PagosApiService, useValue: { matriculadosSinCargo, cargosSinMatricula } }],
	});
	const fixture = TestBed.createComponent(ConsistenciaComponent);
	fixture.detectChanges();
	const facade = fixture.debugElement.injector.get(ConsistenciaFacade);
	return { fixture, facade, matriculadosSinCargo, cargosSinMatricula, el: fixture.nativeElement as HTMLElement };
}

afterEach(() => {
	window.matchMedia = matchMediaOriginal;
});

describe('ConsistenciaComponent — tabla y tarjetas (A5b-P01)', () => {
	it('en escritorio «sin cargo» es una tabla y el enlace «Estado de cuenta» queda justo después del alumno', () => {
		angosto(false);
		const { fixture, facade, el } = crear();
		facade.buscar.set('PÉ');
		fixture.detectChanges();

		expect(el.querySelector('app-consistencia-tarjetas')).toBeNull();
		const celdas = Array.from(el.querySelectorAll('tbody tr:first-child td'));
		expect(celdas[0].textContent).toContain('PÉREZ, ANA');
		expect(celdas[1].querySelector('a[aria-label="Ver el estado de cuenta de PÉREZ, ANA"]')).not.toBeNull();
		expect(celdas[2].textContent).toContain('5TO PRIMARIA B');
	});

	it('en pantalla angosta cada alumno es una tarjeta con su salón y su botón, y no hay tabla', () => {
		angosto(true);
		const { fixture, facade, el } = crear();
		facade.buscar.set('PÉ');
		fixture.detectChanges();

		expect(el.querySelector('table')).toBeNull();
		const tarjetas = el.querySelectorAll('app-consistencia-tarjetas app-record-card');
		expect(tarjetas.length).toBe(1);
		expect(tarjetas[0].textContent).toContain('PÉREZ, ANA');
		expect(tarjetas[0].textContent).toContain('5TO PRIMARIA B');
		expect(tarjetas[0].querySelector('a[aria-label="Ver el estado de cuenta de PÉREZ, ANA"]')?.getAttribute('href')).toBe(
			'/intranet/admin/pagos/estado-cuenta/280',
		);
	});

	it('«cargos sin matrícula» en pantalla angosta: tarjeta con sus cargos, el detalle con tilde y «por confirmar»', () => {
		angosto(true);
		const { fixture, facade, el } = crear();

		facade.setVista('sin-matricula');
		fixture.detectChanges();

		expect(el.querySelector('table')).toBeNull();
		const texto = el.querySelector('app-consistencia-tarjetas app-record-card')?.textContent?.replace(/\s+/g, ' ') ?? '';
		expect(texto).toContain('RUIZ, LUIS');
		expect(texto).toContain('Matrícula · base S/ 320.00');
		expect(texto).toContain('Pensión · Marzo · base S/ 150.00 · por confirmar');
	});
});

describe('ConsistenciaComponent — «sin cargo» por salón', () => {
	it('sin búsqueda agrupa por salón y trae los alumnos solo al desplegar', () => {
		const conTotal = { ...sinCargo, salones: [{ salonId: 3, nombre: '5TO PRIMARIA B', total: 1 }] };
		const { fixture, el, matriculadosSinCargo } = crear(vi.fn(() => of(conTotal)));

		expect(el.querySelector('table')).toBeNull();
		expect(el.querySelector('.grupo__total')?.textContent).toContain('1 sin cargo');
		expect(matriculadosSinCargo).toHaveBeenCalledTimes(1);

		(el.querySelector('[data-testid="grupo-salon"]') as HTMLElement).click();
		fixture.detectChanges();

		expect(matriculadosSinCargo).toHaveBeenLastCalledWith({ buscar: '', salonId: 3, page: 1, pageSize: 100 });
		expect(el.querySelector('.grupo li')?.textContent).toContain('PÉREZ, ANA');
	});
});

describe('ConsistenciaComponent — las dos listas con su estado (A5b-P03)', () => {
	it('solo la lista activa va marcada (aria-pressed) y la cantidad de esa lista está a la vista', async () => {
		angosto(false);
		const { fixture, facade, el } = crear();
		// `ngModel` entrega su valor inicial en una microtarea.
		await fixture.whenStable();
		fixture.detectChanges();

		const botones = () => Array.from(el.querySelectorAll('edu-select-button button'));
		expect(botones().map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'false']);
		expect(el.querySelector('dl.consistencia__totales')?.textContent).toContain('Alumnos sin cargo');

		facade.setVista('sin-matricula');
		fixture.detectChanges();
		await fixture.whenStable();
		fixture.detectChanges();

		expect(botones().map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
		expect(el.querySelector('dl.consistencia__totales')?.textContent).toMatch(/Alumnos\s*1\s*Cargos\s*2/);
	});
});

describe('ConsistenciaComponent — estados (A5b-P04, P05, P06)', () => {
	it('si la lista falla: un solo mensaje que dice qué hacer, anunciado, y los totales no se muestran', () => {
		const { el } = crear(vi.fn(() => throwError(() => ({ status: 500 }))));

		expect(el.querySelector('app-error-state [role="alert"]')?.textContent).toContain('Revisa tu conexión y pulsa Reintentar');
		expect(el.querySelector('dl.consistencia__totales')).toBeNull();
		expect(el.querySelector('[data-testid="totales-no-disponibles"]')).not.toBeNull();
	});

	it('al recargar lo dice («Actualizando…»), lo anuncia, atenúa los totales y bloquea las filas viejas', () => {
		angosto(false);
		const pendiente = new Subject<MatriculadosSinCargo>();
		const matriculadosSinCargo = vi.fn().mockReturnValueOnce(of(sinCargo)).mockReturnValueOnce(pendiente);
		const { fixture, facade, el } = crear(matriculadosSinCargo);
		expect(el.querySelector('.consistencia__actualizando')).toBeNull();

		facade.setSalon(3);
		fixture.detectChanges();

		expect(el.querySelector('.consistencia__actualizando')?.textContent).toContain('Actualizando…');
		expect(el.querySelector('[role="status"].sr-only')?.textContent).toContain('Actualizando…');
		expect(el.querySelector('dl.consistencia__totales--loading')).not.toBeNull();
		expect(el.querySelector('.consistencia__tabla--loading')).not.toBeNull();

		pendiente.next(sinCargo);
		fixture.detectChanges();

		expect(el.querySelector('.consistencia__actualizando')).toBeNull();
		expect(el.querySelector('[role="status"].sr-only')?.textContent?.trim()).toBe('');
	});

	it('al pasar a la otra lista no quedan filas de antes: sale el esqueleto hasta que llegue la respuesta', () => {
		angosto(false);
		const pendiente = new Subject<CargosSinMatricula>();
		const cargosSinMatricula = vi.fn().mockReturnValueOnce(of(sinMatricula)).mockReturnValueOnce(pendiente);
		const { fixture, facade, el } = crear(undefined, cargosSinMatricula);
		facade.setVista('sin-matricula');
		facade.setVista('sin-cargo');
		fixture.detectChanges();

		facade.setVista('sin-matricula');
		fixture.detectChanges();

		expect(el.querySelector('app-table-skeleton')).not.toBeNull();
		expect(el.querySelector('table')).toBeNull();

		pendiente.next(sinMatricula);
		fixture.detectChanges();

		expect(el.querySelector('app-table-skeleton')).toBeNull();
		expect(el.querySelector('table')?.textContent).toContain('RUIZ, LUIS');
	});

	it('sin resultados con filtro ofrece «Quitar filtros», que consulta sin filtros', () => {
		const matriculadosSinCargo = vi.fn().mockReturnValueOnce(of(vacio)).mockReturnValueOnce(of(sinCargo));
		const { fixture, facade, el } = crear(matriculadosSinCargo);
		facade.buscar.set('zzz');
		fixture.detectChanges();

		expect(el.querySelector('[data-testid="sin-resultados"]')?.textContent).toContain('Sin resultados para el filtro aplicado.');
		const quitar = Array.from(el.querySelectorAll('[data-testid="sin-resultados"] button')).find((b) =>
			b.textContent?.includes('Quitar filtros'),
		) as HTMLElement;
		quitar.click();
		fixture.detectChanges();

		expect(matriculadosSinCargo).toHaveBeenLastCalledWith({ buscar: '', salonId: null, page: 1, pageSize: 20 });
		expect(el.querySelector('[data-testid="sin-resultados"]')).toBeNull();
	});

	it('sin resultados y sin filtros no ofrece «Quitar filtros» y conserva su texto útil', () => {
		const { el } = crear(vi.fn(() => of(vacio)));

		expect(el.querySelector('[data-testid="sin-resultados"]')?.textContent).toContain('Todos los matriculados tienen al menos un cargo.');
		expect(el.querySelector('[data-testid="sin-resultados"] button')).toBeNull();
	});

	it('con la lista vacía deshabilita «Descargar Excel» y dice por qué', () => {
		const { el } = crear(vi.fn(() => of(vacio)));

		expect(el.querySelector<HTMLButtonElement>('.consistencia__descargar button')?.disabled).toBe(true);
		expect(el.querySelector('[data-testid="sin-contenido-descarga"]')?.textContent).toContain('no hay nada que');
	});

	it('con filas deja descargar y no muestra el aviso', () => {
		const { el } = crear();

		expect(el.querySelector<HTMLButtonElement>('.consistencia__descargar button')?.disabled).toBe(false);
		expect(el.querySelector('[data-testid="sin-contenido-descarga"]')).toBeNull();
	});
});

describe('ConsistenciaComponent — tarjetas de resumen y textos nuevos', () => {
	it('muestra la cifra de «Matriculados sin cargos» y «—» en «Cargos sin matrícula» hasta abrir esa lista', () => {
		const { el } = crear();

		expect(el.querySelector('[data-testid="cifra-sin-cargos"]')?.textContent?.trim()).toBe('1');
		expect(el.querySelector('[data-testid="cifra-sin-matricula"]')?.textContent?.trim()).toBe('—');
		expect(el.querySelector('[data-testid="resumen-comparacion"]')?.textContent).toContain('Cargos sin matrícula');
	});

	it('al abrir «Cargos sin matrícula» su tarjeta muestra el conteo de cargos', () => {
		const { fixture, facade, el } = crear();

		facade.setVista('sin-matricula');
		fixture.detectChanges();

		expect(el.querySelector('[data-testid="cifra-sin-matricula"]')?.textContent?.trim()).toBe('2');
	});

	it('el botón de descarga dice «Descargar Excel» y el de cada salón «Generar cargos del salón»', () => {
		const { el } = crear();

		expect(el.querySelector('.consistencia__descargar')?.textContent).toContain('Descargar Excel');
		expect(el.querySelector('[data-testid="generar-salon"]')?.textContent).toContain('Generar cargos del salón');
	});
});
