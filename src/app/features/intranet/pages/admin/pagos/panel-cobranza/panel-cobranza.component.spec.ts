import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { of, throwError } from 'rxjs';

import type { PanelCobranza, QuienesDeben } from '@data/models';
import { PagosApiService } from '../services/pagos-api.service';
import { PanelCobranzaComponent } from './panel-cobranza.component';
import { PanelCobranzaFacade } from './panel-cobranza.facade';

const LISTA: QuienesDeben = {
	fecha: '2026-11-02',
	anioSinParametros: false,
	totales: { alumnos: 0, cuotas: 0, deuda: 0 },
	salones: [],
	filas: { data: [], total: 0, page: 1, pageSize: 20 },
};

describe('PanelCobranzaComponent', () => {
	const panelApi = { panel: vi.fn(), cortes: vi.fn(), guardarCorte: vi.fn() };
	const pagosApi = { deben: vi.fn(), debenExcel: vi.fn() };

	beforeEach(() => {
		panelApi.panel.mockReset().mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
		panelApi.cortes.mockReset().mockReturnValue(of([]));
		pagosApi.deben.mockReset().mockReturnValue(of(LISTA));
		TestBed.configureTestingModule({
			providers: [
				provideRouter([]),
				{ provide: PanelCobranzaFacade, useValue: panelApi },
				{ provide: PagosApiService, useValue: pagosApi },
			],
		});
	});

	async function montar(): Promise<{ root: HTMLElement; detect: () => Promise<void> }> {
		const fixture = TestBed.createComponent(PanelCobranzaComponent);
		fixture.detectChanges();
		await fixture.whenStable();
		fixture.detectChanges();
		return {
			root: fixture.nativeElement as HTMLElement,
			detect: async () => {
				fixture.detectChanges();
				await fixture.whenStable();
			},
		};
	}

	it('si el panel falla, el mensaje dice la fecha de la foto y qué hacer, y se anuncia', async () => {
		const { root } = await montar();
		const caja = root.querySelector('.error-box');

		expect(caja?.getAttribute('role')).toBe('alert');
		expect(caja?.textContent).toMatch(/No pudimos cargar el panel de cobranza al \p{L}{3}\.? \d{2}\/\d{2}\/\d{4}\./u);
		expect(caja?.textContent).toContain('Revisa tu conexión e inténtalo de nuevo.');
		expect(caja?.textContent).toContain('Reintentar');
	});

	it('el foco va a «Reintentar» cuando aparece el error', async () => {
		const { root, detect } = await montar();
		await detect();
		const boton = root.querySelector('.error-box button') as HTMLButtonElement;

		expect(document.activeElement).toBe(boton);
	});

	describe('panel cargado', () => {
		const BASE: PanelCobranza = {
			fecha: '2026-12-14',
			anio: 2026,
			matriculados: 20,
			conteos: { alDia: 8, pagoParcial: 2, conDeuda: 4, conDatosSinConfirmar: 1, sinCargos: 6 },
			porcentajeAlDia: 57.1,
			porNivel: [{ nivel: 'Primaria', matriculados: 20, alDia: 8, porcentaje: 57.1, sinCargos: 6 }],
			dinero: { exigible: 1000, cobradoDeLoExigible: 800, cobradoTotal: 900, porcentaje: 80, saldoVencido: 200, indiceMorosidad: 20 },
			asistencia: { desde: '2026-12-01', hasta: '2026-12-14', universo: 10, asistieron: 6, porcentaje: 60 },
			aging: [{ etiqueta: '1 a 30 días', desde: 1, hasta: 30, saldo: 200, cuotas: 2, alumnos: 2 }],
			oportuna: { cuotasExigibles: 10, cuotasOportunas: 7, porcentaje: 70 },
			anioSinParametros: false,
		};

		it('con parámetros muestra la franja de indicadores y la vista previa «Los que más deben», sin la tabla completa', async () => {
			panelApi.panel.mockReturnValue(of(BASE));
			const { root } = await montar();

			expect(root.querySelector('app-cobranza-indicadores')).not.toBeNull();
			expect(root.querySelector('[data-testid="banner-sin-parametros"]')).toBeNull();
			expect(root.querySelector('[data-testid="los-que-mas-deben"]')?.textContent).toContain('Los que más deben');
			expect(root.querySelector('app-quienes-deben')).not.toBeNull();
			expect(root.querySelector('#deben-title')).toBeNull();
			expect(root.querySelector('[data-testid="ir-a-deben"]')).toBeNull();
		});

		it('sin parámetros muestra un único aviso con enlace a «Configurar año», sin KPIs, sin deuda ni lista de deudores', async () => {
			panelApi.panel.mockReturnValue(of({ ...BASE, anioSinParametros: true }));
			const { root } = await montar();

			expect(root.querySelectorAll('[data-testid="banner-sin-parametros"]')).toHaveLength(1);
			expect(root.querySelector('[data-testid="banner-sin-parametros"] a')?.getAttribute('href')).toBe(
				'/intranet/admin/pagos/configurar-anio',
			);
			expect(root.querySelector('app-cobranza-indicadores')).toBeNull();
			expect(root.querySelector('app-cobranza-situacion')).toBeNull();
			expect(root.querySelector('app-quienes-deben')).toBeNull();
			expect(root.querySelector('[data-testid="hoy-deuda"]')).toBeNull();
			expect(root.querySelector('[data-testid="hoy-registrar"]')).not.toBeNull();
		});

		it('la franja «Para hoy» resume la deuda, los cargos por confirmar y el acceso a registrar un pago, con sus enlaces', async () => {
			panelApi.panel.mockReturnValue(of(BASE));
			const { root } = await montar();
			const texto = (id: string) => root.querySelector(`[data-testid="${id}"]`)?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
			const href = (id: string) => root.querySelector(`[data-testid="${id}"] a`)?.getAttribute('href');

			expect(root.querySelector('[data-testid="para-hoy"] h2')?.textContent).toContain('Para hoy');
			expect(texto('hoy-deuda')).toContain('4 alumnos con deuda');
			expect(texto('hoy-deuda')).toContain('vencidos');
			expect(href('hoy-deuda')).toBe('/intranet/admin/pagos/deben');
			expect(texto('hoy-por-confirmar')).toContain('1 cargo por confirmar');
			expect(texto('hoy-por-confirmar')).toContain('No cuentan como deuda hasta que los confirmes');
			expect(href('hoy-por-confirmar')).toBe('/intranet/admin/pagos/sin-dato');
			expect(texto('hoy-registrar')).toContain('¿Llegó un pago?');
			expect(href('hoy-registrar')).toBe('/intranet/admin/pagos/registrar');
		});

		it('con cero deuda y cero por confirmar la franja usa texto neutro y no ofrece enlaces vacíos', async () => {
			panelApi.panel.mockReturnValue(of({ ...BASE, conteos: { ...BASE.conteos, conDeuda: 0, conDatosSinConfirmar: 0 } }));
			const { root } = await montar();

			expect(root.querySelector('[data-testid="hoy-deuda"]')?.textContent).toContain('Nadie debe a esta fecha');
			expect(root.querySelector('[data-testid="hoy-deuda"] a')).toBeNull();
			expect(root.querySelector('[data-testid="hoy-por-confirmar"]')?.textContent).toContain('Sin cargos por confirmar');
			expect(root.querySelector('[data-testid="hoy-por-confirmar"] a')).toBeNull();
		});

		it('«Ver los N →» aparece con el total de la lista y lleva a «Quiénes deben»; sin total no hay enlace', async () => {
			panelApi.panel.mockReturnValue(of(BASE));
			pagosApi.deben.mockReturnValue(
				of({ ...LISTA, totales: { alumnos: 7, cuotas: 9, deuda: 700 }, filas: { ...LISTA.filas, total: 7 } }),
			);
			const { root } = await montar();
			const enlace = root.querySelector('[data-testid="los-que-mas-deben"] .preview__enlace');

			expect(enlace?.textContent?.replace(/\s+/g, ' ').trim()).toBe('Ver los 7 →');
			expect(enlace?.getAttribute('href')).toBe('/intranet/admin/pagos/deben');
		});

		it('sin deudores no muestra «Ver los 0 →»', async () => {
			panelApi.panel.mockReturnValue(of(BASE));
			const { root } = await montar();

			expect(root.querySelector('.preview__enlace')).toBeNull();
		});

		it('«Otros datos» va al final y reúne «Al día por nivel» y la asistencia', async () => {
			panelApi.panel.mockReturnValue(of(BASE));
			const { root } = await montar();
			const otros = root.querySelector('app-cobranza-desglose');

			expect(otros?.textContent).toContain('Otros datos');
			expect(otros?.textContent).toContain('Al día por nivel');
			expect(otros?.textContent).toContain('Asistieron');
			expect(root.querySelector('.panel')?.lastElementChild).toBe(otros);
		});

		it('la barra de fecha es una sola fila: «Situación al», «¿Cómo se calcula?» y el menú «⋯», sin «Editar corte» suelto', async () => {
			panelApi.panel.mockReturnValue(of(BASE));
			const { root } = await montar();

			expect(root.querySelector('.toolbar [data-testid="fecha-foto"]')?.textContent).toContain('Situación al');
			expect(root.querySelector('[data-testid="abrir-como-se-calcula"]')?.textContent).toContain('¿Cómo se calcula?');
			expect(root.querySelector('[data-testid="abrir-menu-fecha"]')).not.toBeNull();
			expect(root.querySelector('.toolbar')?.textContent).not.toContain('Editar corte');
			expect(root.textContent).not.toContain('Foto histórica');
		});

		it('«⋯» ofrece «Cambiar fecha de corte» y al elegirla abre el popover de edición', async () => {
			panelApi.panel.mockReturnValue(of(BASE));
			const { root, detect } = await montar();

			(root.querySelector('[data-testid="abrir-menu-fecha"]') as HTMLButtonElement).click();
			await detect();
			const item = document.querySelector('[data-testid="abrir-editar-corte"]') as HTMLButtonElement;
			expect(item?.textContent).toContain('Cambiar fecha de corte');

			item.click();
			await detect();

			expect(document.querySelector('[data-testid="edit-fecha"]')).not.toBeNull();
		});

		it('los botones del encabezado reflejan aria-expanded y abren un popover', async () => {
			panelApi.panel.mockReturnValue(of(BASE));
			const { root, detect } = await montar();
			const boton = root.querySelector('[data-testid="abrir-como-se-calcula"]') as HTMLButtonElement;

			expect(boton.getAttribute('aria-expanded')).toBe('false');
			boton.click();
			await detect();

			expect(boton.getAttribute('aria-expanded')).toBe('true');
			expect(document.querySelector('.edu-popover-panel')?.textContent).toContain('Cómo se calcula');
		});

		it('al cerrar el popover (clic fuera) el foco vuelve al botón que lo abrió y aria-expanded baja', async () => {
			panelApi.panel.mockReturnValue(of(BASE));
			const { root, detect } = await montar();
			const boton = root.querySelector('[data-testid="abrir-como-se-calcula"]') as HTMLButtonElement;

			boton.click();
			await detect();
			(document.querySelector('.cdk-overlay-backdrop') as HTMLElement).click();
			await detect();

			expect(boton.getAttribute('aria-expanded')).toBe('false');
			expect(document.activeElement).toBe(boton);
		});
	});
});
