import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { describe, expect, it, vi } from 'vitest';

import rutasPagos from '../pagos.routes';
import { PagosShellComponent } from './pagos-shell.component';

@Component({ standalone: true, template: '' })
class PantallaStubComponent {}

/** Responde la pregunta de «¿salir con cambios sin guardar?» de la ruta con guard. */
let responder: (seguir: boolean) => void = () => undefined;

/** Las mismas rutas hijas que el módulo, con pantallas vacías: se prueba la navegación, no las pantallas. */
const hijasStub = rutasPagos.map((r) => {
	const { loadComponent: _omitida, canDeactivate, ...resto } = r as Record<string, unknown>;
	if ('redirectTo' in resto) return resto;
	return {
		...resto,
		component: PantallaStubComponent,
		canDeactivate: canDeactivate ? [() => new Promise<boolean>((r) => (responder = r))] : [],
	};
});

const OPERACION = ['Panel de cobranza', 'Registrar pago', 'Meses pagados', 'Estado de cuenta', 'Sin dato', 'Fichas'];
const CONFIGURACION = ['Consistencia', 'Configurar año', 'Importar'];

async function abrir(url: string) {
	TestBed.configureTestingModule({
		providers: [provideRouter([{ path: 'pagos', component: PagosShellComponent, children: hijasStub as never }])],
	});
	const harness = await RouterTestingHarness.create(url);
	return { harness, raiz: harness.fixture.nativeElement as HTMLElement, router: TestBed.inject(Router) };
}

const texto = (e: Element | null | undefined) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();

const lateral = (raiz: HTMLElement) => raiz.querySelector('.side-nav') as HTMLElement;

const marcadas = (raiz: HTMLElement) => Array.from(lateral(raiz).querySelectorAll('[aria-current="page"]')).map(texto);

const enlace = (contenedor: ParentNode, nombre: string) =>
	Array.from(contenedor.querySelectorAll('a')).find((a) => texto(a) === nombre);

describe('PagosShellComponent — menú lateral (F12-bis F4)', () => {
	it('muestra «Operación» y «Configuración» con cada pantalla en su grupo', async () => {
		const { raiz } = await abrir('/pagos/panel');

		const grupos = Object.fromEntries(
			Array.from(lateral(raiz).querySelectorAll('ul')).map((ul) => [
				texto(raiz.querySelector(`#${ul.getAttribute('aria-labelledby')}`)),
				Array.from(ul.querySelectorAll('a')).map(texto),
			]),
		);

		expect(grupos).toEqual({ Operación: OPERACION, Configuración: CONFIGURACION });
	});

	it('es una navegación con 9 enlaces a las rutas del módulo, no una lista de pestañas', async () => {
		const { raiz } = await abrir('/pagos/panel');

		expect(lateral(raiz).tagName).toBe('NAV');
		expect(Array.from(lateral(raiz).querySelectorAll('a')).map((a) => a.getAttribute('href'))).toEqual([
			'/pagos/panel',
			'/pagos/registrar',
			'/pagos/meses-pagados',
			'/pagos/estado-cuenta',
			'/pagos/sin-dato',
			'/pagos/fichas',
			'/pagos/consistencia',
			'/pagos/configurar-anio',
			'/pagos/importar',
		]);
		expect(raiz.querySelector('[role="tablist"]')).toBeNull();
	});

	it.each([...OPERACION, ...CONFIGURACION])('«%s» queda marcada como la pantalla actual al llegar a su ruta', async (nombre) => {
		const ruta = rutasPagos.find((r) => 'title' in r && String(r.title).endsWith(`: ${nombre}`))?.path;
		expect(ruta, `sin ruta para «${nombre}»`).toBeTruthy();

		const { raiz } = await abrir(`/pagos/${ruta}`);

		expect(marcadas(raiz)).toEqual([nombre]);
	});

	it.each([
		['/pagos/fichas/nueva', 'Fichas', 'Fichas de inscripción'],
		['/pagos/fichas/12', 'Fichas', 'Fichas de inscripción'],
		['/pagos/estado-cuenta/45', 'Estado de cuenta', 'Estado de cuenta'],
	])('la ruta hija «%s» deja marcada «%s» y su encabezado', async (url, nombre, titulo) => {
		const { raiz } = await abrir(url);

		expect(marcadas(raiz)).toEqual([nombre]);
		expect(texto(raiz.querySelector('app-page-header'))).toContain(titulo);
	});

	it('elegir una pantalla del otro grupo navega con un solo clic y mueve la marca y el encabezado', async () => {
		const { harness, raiz, router } = await abrir('/pagos/panel');

		enlace(lateral(raiz), 'Importar')?.click();

		await vi.waitFor(() => expect(router.url).toBe('/pagos/importar'));
		harness.detectChanges();
		expect(marcadas(raiz)).toEqual(['Importar']);
		expect(texto(raiz.querySelector('app-page-header'))).toContain('Importar');
	});

	it('si la navegación se cancela, la marca se queda en la pantalla actual', async () => {
		const { harness, raiz, router } = await abrir('/pagos/configurar-anio');
		const anterior = responder;

		enlace(lateral(raiz), 'Panel de cobranza')?.click();
		await vi.waitFor(() => expect(responder).not.toBe(anterior));
		harness.detectChanges();
		expect(marcadas(raiz)).toEqual(['Configurar año']);

		responder(false);
		await harness.fixture.whenStable();
		harness.detectChanges();

		expect(router.url).toBe('/pagos/configurar-anio');
		expect(marcadas(raiz)).toEqual(['Configurar año']);
	});
});

describe('PagosShellComponent — menú de dos niveles en pantallas angostas', () => {
	const boton = (raiz: HTMLElement) => raiz.querySelector('.trigger') as HTMLButtonElement;
	const cajon = () => document.querySelector('.edu-drawer-panel') as HTMLElement;
	const grupo = (id: string) => cajon().querySelector<HTMLButtonElement>(`[data-group="${id}"]`);
	const estaAbierto = (raiz: HTMLElement) => boton(raiz).getAttribute('aria-expanded') === 'true';
	const enlaces = () => Array.from(cajon().querySelectorAll('a')).map(texto);
	const volver = () => cajon().querySelector<HTMLButtonElement>('[data-back]');

	async function estabilizar(harness: RouterTestingHarness) {
		harness.detectChanges();
		await harness.fixture.whenStable();
		harness.detectChanges();
	}

	async function abrirCajon(url: string) {
		const contexto = await abrir(url);
		boton(contexto.raiz).click();
		await estabilizar(contexto.harness);
		return contexto;
	}

	it('el botón dice en qué pantalla se está', async () => {
		const { raiz } = await abrir('/pagos/sin-dato');

		expect(texto(boton(raiz))).toContain('Sin dato');
		expect(estaAbierto(raiz)).toBe(false);
	});

	/** El cajón abre en el grupo actual: para ir a otro hay que subir primero a la lista de grupos. */
	async function irAlGrupo(harness: RouterTestingHarness, id: string) {
		volver()?.click();
		await estabilizar(harness);
		grupo(id)?.click();
		await estabilizar(harness);
	}

	it.each([
		['/pagos/sin-dato', 'Sin dato', OPERACION],
		['/pagos/importar', 'Importar', CONFIGURACION],
	])('desde «%s» abre en las pantallas de su grupo, con el foco inicial en «%s»', async (url, actual, pantallas) => {
		await abrirCajon(url);

		expect(enlaces()).toEqual(pantallas);
		// jsdom no calcula geometría y el CDK da todo por no enfocable: se comprueba la marca que él lee.
		expect(Array.from(cajon().querySelectorAll('[cdkFocusInitial]')).map(texto)).toEqual([actual]);
	});

	it('elegir una pantalla del grupo actual navega y cierra el cajón sin pasar por los grupos', async () => {
		const { harness, raiz, router } = await abrirCajon('/pagos/panel');

		enlace(cajon(), 'Registrar pago')?.click();

		await vi.waitFor(() => expect(router.url).toBe('/pagos/registrar'));
		await estabilizar(harness);
		expect(estaAbierto(raiz)).toBe(false);
		expect(texto(boton(raiz))).toContain('Registrar pago');
	});

	it('«Volver» muestra los dos grupos y desde ahí se llega a una pantalla del otro', async () => {
		const { harness, raiz, router } = await abrirCajon('/pagos/panel');

		volver()?.click();
		await estabilizar(harness);

		expect(enlaces()).toEqual([]);
		expect(texto(grupo('operacion'))).toContain('Estás en Panel de cobranza');
		expect(grupo('configuracion')).not.toBeNull();
		expect(document.activeElement).toBe(grupo('operacion'));

		grupo('configuracion')?.click();
		await estabilizar(harness);

		expect(enlaces()).toEqual(CONFIGURACION);
		expect(document.activeElement).toBe(volver());

		enlace(cajon(), 'Importar')?.click();

		await vi.waitFor(() => expect(router.url).toBe('/pagos/importar'));
		await estabilizar(harness);
		expect(estaAbierto(raiz)).toBe(false);
		expect(texto(boton(raiz))).toContain('Importar');
	});

	it('elegir la pantalla en la que ya se está también cierra el cajón', async () => {
		const { harness, raiz } = await abrirCajon('/pagos/panel');

		enlace(cajon(), 'Panel de cobranza')?.click();

		await vi.waitFor(() => {
			harness.detectChanges();
			expect(estaAbierto(raiz)).toBe(false);
		});
	});

	it('los enlaces del cajón son enlaces reales a cada pantalla', async () => {
		await abrirCajon('/pagos/configurar-anio');

		expect(Array.from(cajon().querySelectorAll('a')).map((a) => a.getAttribute('href'))).toEqual([
			'/pagos/consistencia',
			'/pagos/configurar-anio',
			'/pagos/importar',
		]);
	});

	// Con el cajón todavía montado, la view transition de la navegación colgaba la página (visto en el navegador).
	it('la navegación empieza recién cuando el cajón ya salió del documento; al quedarse, no navega', async () => {
		const { harness, raiz, router } = await abrirCajon('/pagos/configurar-anio');
		await irAlGrupo(harness, 'operacion');
		const anterior = responder;

		enlace(cajon(), 'Panel de cobranza')?.click();
		await vi.waitFor(() => expect(responder).not.toBe(anterior));

		expect(cajon()).toBeNull();

		responder(false);
		await estabilizar(harness);
		expect(router.url).toBe('/pagos/configurar-anio');
		expect(texto(boton(raiz))).toContain('Configurar año');
	});

	it('una navegación ajena al cajón («atrás») también lo cierra', async () => {
		const { harness, raiz, router } = await abrirCajon('/pagos/panel');

		await router.navigateByUrl('/pagos/importar');
		await estabilizar(harness);

		expect(estaAbierto(raiz)).toBe(false);
	});

	it('Escape cierra el cajón y devuelve el foco al botón; al reabrir vuelve al grupo actual, no al último visto', async () => {
		const { harness, raiz } = await abrir('/pagos/panel');
		boton(raiz).focus();
		boton(raiz).click();
		await estabilizar(harness);
		await irAlGrupo(harness, 'configuracion');
		expect(cajon().contains(document.activeElement)).toBe(true);

		document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }));
		await estabilizar(harness);
		expect(estaAbierto(raiz)).toBe(false);
		await vi.waitFor(() => expect(document.activeElement).toBe(boton(raiz)));

		boton(raiz).click();
		await estabilizar(harness);
		expect(enlaces()).toEqual(OPERACION);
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
