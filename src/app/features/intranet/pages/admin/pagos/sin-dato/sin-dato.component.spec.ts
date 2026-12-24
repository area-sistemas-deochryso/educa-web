import { By } from '@angular/platform-browser';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { SinDato } from '@data/models';
import { PagosApiService } from '../services/pagos-api.service';
import { ConfirmarAlumnoDialogComponent } from './confirmar-alumno-dialog.component';
import { ConfirmarLoteDialogComponent } from './confirmar-lote-dialog.component';
import { SinDatoComponent } from './sin-dato.component';
import { SinDatoFacade } from './sin-dato.facade';

const respuesta: SinDato = {
	fecha: '2026-11-09T00:00:00',
	alumnos: 1,
	cargos: 2,
	salones: [{ salonId: 3, nombre: '5TO PRIMARIA B' }],
	filas: {
		data: [{ estudianteId: 280, estudiante: 'PÉREZ, ANA', salonId: 3, salon: '5TO PRIMARIA B', cargos: 2, detalle: [], dni: '12345678' }],
		total: 1,
		page: 1,
		pageSize: 20,
	},
};

const conDetalle: SinDato = {
	...respuesta,
	filas: {
		...respuesta.filas,
		data: [
			{
				...respuesta.filas.data[0],
				detalle: [
					{ cargoId: 1, concepto: 'Pension', cuota: 'Marzo', vencimiento: '2026-03-31', montoBase: 320 },
					{ cargoId: 2, concepto: 'Pension', cuota: 'Abril', vencimiento: '2026-04-30', montoBase: 320 },
					{ cargoId: 3, concepto: 'Matricula', cuota: null, vencimiento: null, montoBase: 150 },
				],
			},
		],
	},
};

const vacio: SinDato = { ...respuesta, alumnos: 0, cargos: 0, filas: { data: [], total: 0, page: 1, pageSize: 20 } };

const matchMediaOriginal = window.matchMedia;

function angosto(esAngosto: boolean): void {
	window.matchMedia = ((query: string) => ({
		matches: esAngosto,
		media: query,
		addEventListener: () => undefined,
		removeEventListener: () => undefined,
	})) as unknown as typeof window.matchMedia;
}

function crear(query: Record<string, string> = {}, sinDato = vi.fn(() => of(respuesta))) {
	TestBed.configureTestingModule({
		imports: [SinDatoComponent],
		providers: [
			provideRouter([]),
			{ provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(query) } } },
			{ provide: PagosApiService, useValue: { sinDato } },
		],
	});
	const fixture = TestBed.createComponent(SinDatoComponent);
	fixture.detectChanges();
	return { fixture, sinDato, el: fixture.nativeElement as HTMLElement };
}

afterEach(() => {
	window.matchMedia = matchMediaOriginal;
});

describe('SinDatoComponent — filtro que llega desde el estado de cuenta', () => {
	it('con ?buscar= abre la lista ya filtrada por ese nombre y lo muestra en el buscador', () => {
		const { fixture, sinDato } = crear({ buscar: 'PÉREZ, ANA' });

		expect(sinDato).toHaveBeenCalledTimes(1);
		expect(sinDato).toHaveBeenCalledWith(expect.objectContaining({ buscar: 'PÉREZ, ANA' }));
		const entrada = fixture.nativeElement.querySelector('input.filters__input') as HTMLInputElement;
		expect(entrada.value).toBe('PÉREZ, ANA');
	});

	it('sin ?buscar= consulta sin filtro, como siempre', () => {
		const { fixture, sinDato } = crear();

		expect(sinDato).toHaveBeenCalledWith(expect.objectContaining({ buscar: '' }));
		const entrada = fixture.nativeElement.querySelector('input.filters__input') as HTMLInputElement;
		expect(entrada.value).toBe('');
	});

	it('un ?buscar= vacío o de solo espacios se ignora', () => {
		const { sinDato } = crear({ buscar: '   ' });

		expect(sinDato).toHaveBeenCalledWith(expect.objectContaining({ buscar: '' }));
	});
});

describe('SinDatoComponent — tabla y tarjetas (A5a-P01)', () => {
	it('en escritorio es una tabla con el enlace «Estado de cuenta» de cada alumno', () => {
		angosto(false);
		const { el } = crear();

		expect(el.querySelector('table')).not.toBeNull();
		expect(el.querySelector('app-sin-dato-tarjetas')).toBeNull();
		expect(el.querySelector('a[aria-label="Ver el estado de cuenta de PÉREZ, ANA"]')).not.toBeNull();
	});

	it('en pantalla angosta cada alumno es una tarjeta con su botón «Estado de cuenta» y no hay tabla', () => {
		angosto(true);
		const { el } = crear();

		expect(el.querySelector('table')).toBeNull();
		const tarjetas = el.querySelectorAll('app-sin-dato-tarjetas app-record-card');
		expect(tarjetas.length).toBe(1);
		expect(tarjetas[0].textContent).toContain('PÉREZ, ANA');
		expect(tarjetas[0].textContent).toContain('5TO PRIMARIA B');
		const enlace = tarjetas[0].querySelector('a[aria-label="Ver el estado de cuenta de PÉREZ, ANA"]');
		expect(enlace?.getAttribute('href')).toBe('/intranet/admin/pagos/estado-cuenta/280');
	});
});

const sinDni: SinDato = {
	...respuesta,
	filas: { ...respuesta.filas, data: [{ ...respuesta.filas.data[0], dni: null }] },
};

describe('SinDatoComponent — DNI bajo el nombre (P-F12 BE-05)', () => {
	it('en la tabla muestra el DNI completo debajo del nombre', () => {
		angosto(false);
		const { el } = crear();

		const dni = el.querySelector('[data-testid="alumno-dni"]');
		expect(dni?.textContent?.trim()).toBe('DNI 12345678');
		expect(dni?.closest('.alumno__texto')?.textContent).toContain('PÉREZ, ANA');
	});

	it('con dni = null no muestra nada: ni guion ni «sin DNI»', () => {
		angosto(false);
		const { el } = crear({}, vi.fn(() => of(sinDni)));

		expect(el.querySelector('[data-testid="alumno-dni"]')).toBeNull();
		expect(el.querySelector('.alumno__texto')?.textContent?.replace(/\s+/g, ' ').trim()).toBe('PÉREZ, ANA');
	});

	it('en pantalla angosta la tarjeta trae el campo DNI; con null no lo trae', () => {
		angosto(true);
		const con = crear();
		expect(con.el.querySelector('app-sin-dato-tarjetas app-record-card')?.textContent).toContain('12345678');
		con.fixture.destroy();
		TestBed.resetTestingModule();

		const sin = crear({}, vi.fn(() => of(sinDni)));
		const texto = sin.el.querySelector('app-sin-dato-tarjetas app-record-card')?.textContent ?? '';
		expect(texto).not.toContain('DNI');
	});
});

describe('SinDatoComponent — detalle resumido por concepto (A5a-P09)', () => {
	it('muestra una línea por concepto con su base y el total base del alumno, con tilde', () => {
		angosto(false);
		const { fixture, el } = crear({}, vi.fn(() => of(conDetalle)));
		(el.querySelector('[data-testid="alternar-detalle"]') as HTMLElement).click();
		fixture.detectChanges();

		const resumen = el.querySelector('[data-testid="resumen-detalle"]') as HTMLElement;
		const texto = resumen.textContent?.replace(/\s+/g, ' ') ?? '';
		expect(texto).toContain('Pensión · 2 cuotas (Marzo–Abril)');
		expect(texto).toContain('S/ 640.00');
		expect(texto).toContain('Matrícula');
		expect(texto).toContain('Total base');
		expect(texto).toContain('S/ 790.00');
	});

	it('las líneas una a una quedan a un toque con su vencimiento', () => {
		angosto(false);
		const { fixture, el } = crear({}, vi.fn(() => of(conDetalle)));
		expect(el.querySelector('details.lineas')).toBeNull();
		(el.querySelector('[data-testid="alternar-detalle"]') as HTMLElement).click();
		fixture.detectChanges();

		const lineas = el.querySelectorAll('details.lineas li');
		expect(lineas.length).toBe(3);
		expect(el.querySelector('details.lineas summary')?.textContent).toContain('Ver las 3 líneas');
		expect(lineas[0].textContent).toContain('vence');
	});
});

describe('SinDatoComponent — confirmar desde la fila (INV-PG14)', () => {
	it('abre el diálogo del alumno con el año de la foto', () => {
		angosto(false);
		const { fixture, el } = crear({}, vi.fn(() => of(conDetalle)));
		const dialogo = fixture.debugElement.query(By.directive(ConfirmarAlumnoDialogComponent)).componentInstance as ConfirmarAlumnoDialogComponent;
		const abrir = vi.spyOn(dialogo, 'open').mockImplementation(() => undefined);

		(el.querySelector('[data-testid="confirmar-alumno"] button') as HTMLElement).click();

		expect(abrir).toHaveBeenCalledWith(conDetalle.filas.data[0], 2026);
	});
});

describe('SinDatoComponent — estados (A5a-P05, P06, P07)', () => {
	it('si la lista falla: un solo mensaje que dice qué hacer, anunciado, y los totales no se muestran', () => {
		const { el } = crear({}, vi.fn(() => throwError(() => ({ status: 500 }))));

		const alerta = el.querySelector('app-error-state [role="alert"]');
		expect(alerta?.textContent).toContain('Revisa tu conexión y pulsa Reintentar');
		expect(el.querySelector('dl.sin-dato__totales')).toBeNull();
		expect(el.querySelector('[data-testid="totales-no-disponibles"]')).not.toBeNull();
	});

	it('al recargar lo dice («Actualizando…»), lo anuncia y atenúa los totales', () => {
		angosto(false);
		const pendiente = new Subject<SinDato>();
		const sinDato = vi.fn().mockReturnValueOnce(of(respuesta)).mockReturnValueOnce(pendiente);
		const { fixture, el } = crear({}, sinDato);
		expect(el.querySelector('.sin-dato__actualizando')).toBeNull();

		fixture.debugElement.injector.get(SinDatoFacade).setSalon(3);
		fixture.detectChanges();

		expect(el.querySelector('.sin-dato__actualizando')?.textContent).toContain('Actualizando…');
		expect(el.querySelector('[role="status"].sr-only')?.textContent).toContain('Actualizando…');
		expect(el.querySelector('dl.sin-dato__totales--loading')).not.toBeNull();
		expect(el.querySelector('.sin-dato__tabla--loading')).not.toBeNull();

		pendiente.next(respuesta);
		fixture.detectChanges();

		expect(el.querySelector('.sin-dato__actualizando')).toBeNull();
		expect(el.querySelector('[role="status"].sr-only')?.textContent?.trim()).toBe('');
	});

	it('sin resultados con filtro ofrece «Quitar filtros», que consulta sin filtros y deja «Confirmar varios a la vez…» activo', () => {
		const sinDato = vi.fn().mockReturnValueOnce(of(vacio)).mockReturnValueOnce(of(respuesta));
		const { fixture, el } = crear({ buscar: 'zzz' }, sinDato);

		expect(el.querySelector('[data-testid="sin-resultados"]')?.textContent).toContain('Sin resultados para el filtro aplicado.');
		const confirmarEnBloque = Array.from(el.querySelectorAll('.sin-dato__acciones button')).find((b) => b.textContent?.includes('Confirmar varios a la vez'));
		expect(confirmarEnBloque?.hasAttribute('disabled')).toBe(false);

		const quitar = Array.from(el.querySelectorAll('[data-testid="sin-resultados"] button')).find((b) => b.textContent?.includes('Quitar filtros')) as HTMLElement;
		quitar.click();
		fixture.detectChanges();

		expect(sinDato).toHaveBeenLastCalledWith({ buscar: '', salonId: null, page: 1, pageSize: 20 });
		expect(el.querySelector('[data-testid="sin-resultados"]')).toBeNull();
	});

	it('sin resultados y sin filtros no ofrece «Quitar filtros»', () => {
		const { el } = crear({}, vi.fn(() => of(vacio)));

		expect(el.querySelector('[data-testid="sin-resultados"]')?.textContent).toContain('No hay cargos por confirmar.');
		expect(el.querySelector('[data-testid="sin-resultados"] button')).toBeNull();
	});
});

describe('SinDatoComponent — «Confirmar varios a la vez…» desde el salón filtrado (A5a-P03)', () => {
	function abrir(salonId: number | null) {
		const { fixture } = crear();
		const dialogo = fixture.debugElement.query(By.directive(ConfirmarLoteDialogComponent)).componentInstance as ConfirmarLoteDialogComponent;
		const abrirDialogo = vi.spyOn(dialogo, 'open').mockImplementation(() => undefined);
		fixture.debugElement.injector.get(SinDatoFacade).salonId.set(salonId);
		const boton = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.sin-dato__acciones button')).find((b) =>
			b.textContent?.includes('Confirmar varios a la vez'),
		) as HTMLElement;
		boton.click();
		return abrirDialogo;
	}

	it('con la lista filtrada por un salón, el diálogo se abre con ese salón', () => {
		expect(abrir(3)).toHaveBeenCalledWith(3);
	});

	it('sin salón filtrado, el diálogo se abre sin salón, como siempre', () => {
		expect(abrir(null)).toHaveBeenCalledWith(null);
	});
});

describe('SinDatoComponent — cuadro de las dos salidas', () => {
	it('muestra desde el inicio «Debe», «Saldado antes del arranque» y la regla de mientras no se confirmen', () => {
		const { el } = crear({}, vi.fn(() => of(vacio)));

		const cuadro = el.querySelector('[data-testid="cuadro-salidas"]')?.textContent ?? '';
		expect(cuadro).toContain('Debe');
		expect(cuadro).toContain('Saldado antes del arranque');
		expect(cuadro).toContain('Mientras no se confirmen: no cuentan como deuda, no tienen recargo y no admiten pagos.');
	});

	it('el texto visible ya no dice «sin dato»', () => {
		const { el } = crear();

		expect((el.textContent ?? '').toLowerCase()).not.toContain('sin dato');
	});

	it('el botón por fila dice «Confirmar…»', () => {
		const { el } = crear();

		expect(el.querySelector('[data-testid="confirmar-alumno"]')?.textContent).toContain('Confirmar…');
	});
});
