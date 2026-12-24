import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { QuienDebeFila } from '@data/models';
import { QuienesDebenTableComponent } from './quienes-deben-table.component';

beforeEach(() => {
	// La tabla enlaza «Registrar pago» con routerLink, así que necesita un Router.
	TestBed.configureTestingModule({ providers: [provideRouter([])] });
});

function fila(over: Partial<QuienDebeFila>): QuienDebeFila {
	return {
		estudianteId: 1,
		estudiante: 'Ana Pérez',
		salonId: 7,
		salon: '3A',
		categoria: 'ConDeuda',
		cuotasVencidas: 2,
		diasAtrasoMaximo: 40,
		deudaVencida: 300,
		ultimoPago: null,
		cuotas: [
			{ cargoId: 10, concepto: 'Pensión', cuota: 'Marzo', vencimiento: '2026-03-31', diasAtraso: 40, saldo: 300, recargo: 0 },
		],
		...over,
	};
}

function renderFixture(filas: QuienDebeFila[]): ComponentFixture<QuienesDebenTableComponent> {
	const fixture = TestBed.createComponent(QuienesDebenTableComponent);
	fixture.componentRef.setInput('filas', filas);
	fixture.componentRef.setInput('total', filas.length);
	fixture.detectChanges();
	return fixture;
}

function render(filas: QuienDebeFila[]): HTMLElement {
	return renderFixture(filas).nativeElement as HTMLElement;
}

/** Abre la fila `indice` (0 = primera) con su flecha y devuelve el elemento raíz. */
function abrir(fixture: ComponentFixture<QuienesDebenTableComponent>, indice = 0): HTMLElement {
	const el = fixture.nativeElement as HTMLElement;
	(el.querySelectorAll('.expand-btn')[indice] as HTMLButtonElement).click();
	fixture.detectChanges();
	return el;
}

describe('QuienesDebenTableComponent', () => {
	it('el último pago no está en la fila cerrada: aparece al abrirla', () => {
		const fixture = renderFixture([fila({ ultimoPago: { fecha: '2026-10-05', monto: 150 } })]);
		const el = fixture.nativeElement as HTMLElement;
		expect(el.querySelector('[data-testid="ultimo-pago"]')).toBeNull();
		expect(Array.from(el.querySelectorAll('th')).some((th) => th.textContent?.includes('Último pago'))).toBe(false);

		abrir(fixture);

		expect(el.querySelector('[data-testid="ultimo-pago"]')).not.toBeNull();
	});

	it('el detalle dice «Sin pagos» cuando ultimoPago es null y no queda vacío', () => {
		const el = abrir(renderFixture([fila({ ultimoPago: null })]));
		expect(el.querySelector('[data-testid="ultimo-pago"]')?.textContent).toContain('Sin pagos');
	});

	it('el detalle muestra fecha y monto cuando hay último pago', () => {
		const el = abrir(renderFixture([fila({ ultimoPago: { fecha: '2026-10-05', monto: 150 } })]));
		const text = el.querySelector('[data-testid="ultimo-pago"]')?.textContent ?? '';
		expect(text).not.toContain('Sin pagos');
		expect(text).toContain('150');
	});

	it('la flecha anuncia su estado con aria-expanded y vuelve a cerrar la fila', () => {
		const fixture = renderFixture([fila({})]);
		const el = fixture.nativeElement as HTMLElement;
		const flecha = el.querySelector('.expand-btn') as HTMLButtonElement;
		expect(flecha.getAttribute('aria-expanded')).toBe('false');

		flecha.click();
		fixture.detectChanges();
		expect(flecha.getAttribute('aria-expanded')).toBe('true');

		flecha.click();
		fixture.detectChanges();
		expect(flecha.getAttribute('aria-expanded')).toBe('false');
		expect(el.querySelector('.detail-row')).toBeNull();
	});

	it('ordenar conserva las filas abiertas; paginar o filtrar no deja filas abiertas fantasma', () => {
		const a = fila({ estudianteId: 1, estudiante: 'Ana Pérez' });
		const b = fila({ estudianteId: 2, estudiante: 'Luis Soto' });
		const c = fila({ estudianteId: 3, estudiante: 'Eva Ríos' });
		const fixture = renderFixture([a, b]);
		const el = abrir(fixture, 0);
		expect(el.querySelectorAll('.detail-row')).toHaveLength(1);

		fixture.componentRef.setInput('filas', [b, a]);
		fixture.detectChanges();
		expect(el.querySelectorAll('.detail-row')).toHaveLength(1);

		fixture.componentRef.setInput('filas', [c]);
		fixture.detectChanges();
		expect(el.querySelectorAll('.detail-row')).toHaveLength(0);

		fixture.componentRef.setInput('filas', [a, b]);
		fixture.detectChanges();
		expect(el.querySelectorAll('.detail-row')).toHaveLength(0);
	});

	it('no hay columna ni etiqueta de estado: toda la lista es de deudores', () => {
		const el = render([fila({ categoria: 'PagoParcial' })]);
		const encabezados = Array.from(el.querySelectorAll('th')).map((th) => th.textContent?.trim());
		expect(encabezados.some((t) => t?.includes('Categoría'))).toBe(false);
		expect(el.querySelector('edu-tag')).toBeNull();
		expect(el.textContent).not.toContain('Pago parcial');
	});

	it('expande el detalle de cuotas al pulsar el botón', () => {
		const fixture = TestBed.createComponent(QuienesDebenTableComponent);
		fixture.componentRef.setInput('filas', [fila({})]);
		fixture.detectChanges();
		const el = fixture.nativeElement as HTMLElement;
		expect(el.querySelector('app-quienes-deben-cuotas')).toBeNull();
		(el.querySelector('.expand-btn') as HTMLButtonElement).click();
		fixture.detectChanges();
		expect(el.querySelector('app-quienes-deben-cuotas')?.textContent).toContain('Pensión');
	});

});

const matchMediaOriginal = window.matchMedia;

function renderAnchoFixture(angosto: boolean, filas: QuienDebeFila[]): ComponentFixture<QuienesDebenTableComponent> {
	window.matchMedia = ((query: string) => ({
		matches: angosto,
		media: query,
		addEventListener: () => undefined,
		removeEventListener: () => undefined,
	})) as unknown as typeof window.matchMedia;
	return renderFixture(filas);
}

function renderAncho(angosto: boolean, filas: QuienDebeFila[]): HTMLElement {
	return renderAnchoFixture(angosto, filas).nativeElement as HTMLElement;
}

describe('QuienesDebenTableComponent · acciones a la vista y tarjetas (A3-P02, A3-P03)', () => {
	afterEach(() => {
		window.matchMedia = matchMediaOriginal;
	});

	it('en escritorio la fila cerrada ofrece solo «Registrar pago» y las columnas numéricas muestran su nombre completo', () => {
		const el = renderAncho(false, [fila({})]);
		const acciones = Array.from(el.querySelectorAll('tbody a')).map((a) => a.textContent?.trim());

		expect(acciones).toEqual(['Registrar pago']);
		expect(el.querySelector('app-record-card')).toBeNull();
		const encabezados = Array.from(el.querySelectorAll('th')).map((th) => th.textContent?.trim());
		expect(encabezados).toContain('Cuotas vencidas');
		expect(encabezados).toContain('Días de atraso');
		expect(encabezados).toContain('Deuda vencida');
	});

	it('en escritorio la fila abierta suma «Estado de cuenta» y «Cobrar matrícula» dentro del detalle', () => {
		const el = abrir(renderAnchoFixture(false, [fila({})]));
		const acciones = Array.from(el.querySelectorAll('.detail-row .acciones-secundarias a')).map((a) => a.textContent?.trim());

		expect(acciones).toEqual(['Estado de cuenta', 'Cobrar matrícula']);
	});

	it('la columna «Acciones» no queda fuera: es la última y va fija a la derecha', () => {
		const el = renderAncho(false, [fila({})]);
		const ultima = el.querySelector('tbody tr:first-child td:last-child');
		expect(ultima?.classList.contains('col-acciones')).toBe(true);
	});

	it('en pantalla angosta cada deudor es una tarjeta con su deuda y las tres acciones, sin tabla', () => {
		const el = renderAncho(true, [fila({ deudaVencida: 2600, cuotasVencidas: 8 }), fila({ estudianteId: 2, estudiante: 'Luis Soto' })]);
		const tarjetas = Array.from(el.querySelectorAll('app-record-card'));

		expect(el.querySelector('table')).toBeNull();
		expect(tarjetas).toHaveLength(2);
		expect(tarjetas[0].textContent).toContain('Ana Pérez');
		expect(tarjetas[0].textContent).toContain('2,600.00');
		const acciones = Array.from(tarjetas[0].querySelectorAll('.accion')).map((a) => a.textContent?.trim());
		expect(acciones).toContain('Registrar pago');
		expect(acciones).toContain('Estado de cuenta');
		expect(acciones).toContain('Cobrar matrícula');
	});

	it('en la tarjeta el detalle de cuotas se abre dentro de ella', () => {
		window.matchMedia = ((query: string) => ({
			matches: true,
			media: query,
			addEventListener: () => undefined,
			removeEventListener: () => undefined,
		})) as unknown as typeof window.matchMedia;
		const f2 = TestBed.createComponent(QuienesDebenTableComponent);
		f2.componentRef.setInput('filas', [fila({})]);
		f2.detectChanges();
		const el = f2.nativeElement as HTMLElement;
		expect(el.querySelector('app-quienes-deben-cuotas')).toBeNull();

		(el.querySelector('button.accion[aria-expanded]') as HTMLButtonElement).click();
		f2.detectChanges();

		const tarjeta = el.querySelector('app-record-card') as HTMLElement;
		expect(tarjeta.querySelector('app-quienes-deben-cuotas')).toBeTruthy();
		expect(tarjeta.textContent).toContain('Pensión · 1 cuota vencida');
	});

	it('el detalle dice que el saldo incluye el recargo y muestra el concepto una sola vez', () => {
		const cuota = (id: number) => ({ cargoId: id, concepto: 'PENSION', cuota: 'Marzo', vencimiento: '2026-03-31', diasAtraso: 40, saldo: 325, recargo: 5 });
		const fixture = TestBed.createComponent(QuienesDebenTableComponent);
		fixture.componentRef.setInput('filas', [fila({ cuotas: [cuota(1), cuota(2), cuota(3)] })]);
		fixture.detectChanges();
		const el = fixture.nativeElement as HTMLElement;
		(el.querySelector('.expand-btn') as HTMLButtonElement).click();
		fixture.detectChanges();

		const detalle = el.querySelector('app-quienes-deben-cuotas') as HTMLElement;
		expect(detalle.querySelector('[data-testid="titulo-cuotas"]')?.textContent).toContain('Pensión · 3 cuotas vencidas');
		expect(detalle.textContent).toContain('Saldo (con recargo)');
		expect(detalle.textContent).toContain('Recargo incluido');
		expect(detalle.textContent).not.toContain('Concepto');
		expect(detalle.textContent?.match(/Pensión/g)).toHaveLength(1);
	});
});

describe('QuienesDebenTableComponent · «Cobrar matrícula» solo si se puede cobrar (A3-P04)', () => {
	afterEach(() => {
		window.matchMedia = matchMediaOriginal;
	});

	/** Todas las acciones de escritorio: se abre la fila para ver también las secundarias. */
	const accionesEscritorio = (filas: QuienDebeFila[]): (string | undefined)[] => {
		const el = abrir(renderAnchoFixture(false, filas));
		return Array.from(el.querySelectorAll('tbody a')).map((a) => a.textContent?.trim());
	};
	const accionesTarjeta = (el: HTMLElement): (string | undefined)[] =>
		Array.from(el.querySelectorAll('app-record-card .accion')).map((a) => a.textContent?.trim());

	it.each([
		['Cobrable', true],
		['Cobrada', false],
		['NoAplica', false],
	] as const)('en escritorio con estadoMatricula=%s el botón %s', (estado, visible) => {
		const acciones = accionesEscritorio([fila({ estadoMatricula: estado })]);
		expect(acciones.includes('Cobrar matrícula')).toBe(visible);
		expect(acciones).toContain('Registrar pago');
		expect(acciones).toContain('Estado de cuenta');
	});

	it.each([
		['Cobrable', true],
		['Cobrada', false],
		['NoAplica', false],
	] as const)('en la tarjeta móvil con estadoMatricula=%s el botón %s', (estado, visible) => {
		const acciones = accionesTarjeta(renderAncho(true, [fila({ estadoMatricula: estado })]));
		expect(acciones.includes('Cobrar matrícula')).toBe(visible);
		expect(acciones).toContain('Registrar pago');
	});

	it('con el campo ausente (BE sin BE-04) se ve igual que antes en escritorio y en tarjeta', () => {
		expect(accionesEscritorio([fila({})])).toContain('Cobrar matrícula');
		expect(accionesTarjeta(renderAncho(true, [fila({})]))).toContain('Cobrar matrícula');
		expect(accionesEscritorio([fila({ estadoMatricula: null })])).toContain('Cobrar matrícula');
	});
});
