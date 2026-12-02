import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { describe, expect, it, vi } from 'vitest';

import rutasPagos from '../pagos.routes';
import { PagosShellComponent } from './pagos-shell.component';

@Component({ standalone: true, template: '' })
class PantallaStubComponent {}

/** Las mismas rutas hijas que el módulo, con pantallas vacías: se prueba la navegación, no las pantallas. */
const hijasStub = rutasPagos.map((r) => {
	const { loadComponent: _omitida, ...resto } = r as Record<string, unknown>;
	return 'redirectTo' in resto ? resto : { ...resto, component: PantallaStubComponent };
});

const OPERACION = ['Panel de cobranza', 'Registrar pago', 'Meses pagados', 'Estado de cuenta', 'Sin dato', 'Fichas'];
const CONFIGURACION = ['Consistencia', 'Configurar año', 'Importar'];

describe('PagosShellComponent — navegación en dos grupos (F12 F5)', () => {
	async function abrir(url: string) {
		TestBed.configureTestingModule({
			providers: [provideRouter([{ path: 'pagos', component: PagosShellComponent, children: hijasStub as never }])],
		});
		const harness = await RouterTestingHarness.create(url);
		return { harness, raiz: harness.fixture.nativeElement as HTMLElement };
	}

	const rotulos = (raiz: HTMLElement) =>
		Array.from(raiz.querySelectorAll('.grupo-rotulo')).map((e) => e.textContent?.trim());

	/** Las pestañas, en el orden del DOM, con el rótulo del grupo que las precede. */
	function porGrupo(raiz: HTMLElement): Record<string, string[]> {
		const lista = raiz.querySelector('.edu-tabs__list');
		const grupos: Record<string, string[]> = {};
		let actual = '';
		for (const hijo of Array.from(lista?.children ?? [])) {
			if (hijo.classList.contains('grupo-rotulo')) {
				actual = hijo.textContent?.trim() ?? '';
				grupos[actual] = [];
			} else if (hijo.tagName === 'EDU-TAB') {
				grupos[actual].push(hijo.textContent?.trim() ?? '');
			}
		}
		return grupos;
	}

	it('muestra «Operación» y «Configuración» con cada pestaña en su grupo', async () => {
		const { raiz } = await abrir('/pagos/panel');

		expect(rotulos(raiz)).toEqual(['Operación', 'Configuración']);
		expect(porGrupo(raiz)).toEqual({ Operación: OPERACION, Configuración: CONFIGURACION });
	});

	it('son las 9 pestañas, en una sola lista de pestañas, sin rótulos que cuenten como pestaña', async () => {
		const { raiz } = await abrir('/pagos/panel');

		expect(raiz.querySelectorAll('[role="tablist"]')).toHaveLength(1);
		expect(raiz.querySelectorAll('[role="tab"]')).toHaveLength(9);
		expect(raiz.querySelectorAll('.grupo-rotulo[role="presentation"]')).toHaveLength(2);
	});

	it.each([...OPERACION, ...CONFIGURACION])('«%s» queda marcada como la pestaña activa al llegar a su ruta', async (nombre) => {
		const ruta = rutasPagos.find((r) => 'title' in r && String(r.title).endsWith(`: ${nombre}`))?.path;
		expect(ruta, `sin ruta para «${nombre}»`).toBeTruthy();

		const { raiz } = await abrir(`/pagos/${ruta}`);

		const activas = Array.from(raiz.querySelectorAll('.edu-tab--active')).map((e) => e.textContent?.trim());
		expect(activas).toEqual([nombre]);
	});

	it('elegir una pestaña del otro grupo navega con un solo clic', async () => {
		const { harness, raiz } = await abrir('/pagos/panel');
		const router = TestBed.inject(Router);

		Array.from(raiz.querySelectorAll<HTMLButtonElement>('edu-tab button'))
			.find((b) => b.textContent?.trim() === 'Importar')
			?.click();

		await vi.waitFor(() => expect(router.url).toBe('/pagos/importar'));
		harness.detectChanges();
		expect(raiz.querySelector('.edu-tab--active')?.textContent?.trim()).toBe('Importar');
	});

	it('el encabezado sigue a la pestaña de la ruta', async () => {
		const { raiz } = await abrir('/pagos/consistencia');

		expect(raiz.querySelector('app-page-header')?.textContent).toContain('Consistencia');
	});

	describe('Fichas (xrepo-125 F3)', () => {
		it.each(['/pagos/fichas', '/pagos/fichas/nueva', '/pagos/fichas/12'])(
			'«%s» deja marcada la pestaña «Fichas» y su encabezado',
			async (url) => {
				const { raiz } = await abrir(url);

				const activas = Array.from(raiz.querySelectorAll('.edu-tab--active')).map((e) => e.textContent?.trim());
				expect(activas).toEqual(['Fichas']);
				expect(raiz.querySelector('app-page-header')?.textContent).toContain('Fichas de inscripción');
			},
		);
	});
});

describe('pagos.routes — nombre de la miga de pan (T-04)', () => {
	it.each([
		['meses-pagados', 'Meses pagados'],
		['consistencia', 'Consistencia'],
		['configurar-anio', 'Configurar año'],
		['importar', 'Importar'],
		['fichas', 'Fichas'],
		['fichas/:id', 'Ficha'],
	])('«%s» declara la miga «%s», que no tienen entrada propia en el menú', (path, nombre) => {
		expect(rutasPagos.find((r) => r.path === path)?.data).toEqual({ breadcrumbLabel: nombre });
	});
});
