import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { NEVER, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { PanelCobranza } from '@data/models';
import { PagosApiService } from '../services/pagos-api.service';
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

const PANEL = ['Panel de cobranza'];
const COBRAR = ['Quiénes deben', 'Registrar pago', 'Estado de cuenta'];
const REVISAR = ['Meses pagados', 'Cargos por confirmar', 'Matrícula y cargos'];
const PREPARAR = ['Configurar año', 'Importar desde Excel', 'Fichas de inscripción'];
const TODAS = [...PANEL, ...COBRAR, ...REVISAR, ...PREPARAR];

/** Las insignias salen de una sola consulta del panel; por defecto no responde, así el menú se prueba sin ellas. */
const api = { panel: vi.fn() };

function panelCon(conteos: Partial<PanelCobranza['conteos']>, anioSinParametros = false): PanelCobranza {
	return {
		anioSinParametros,
		conteos: { alDia: 0, pagoParcial: 0, conDeuda: 0, conDatosSinConfirmar: 0, sinCargos: 0, ...conteos },
	} as PanelCobranza;
}

beforeEach(() => {
	api.panel.mockReset().mockReturnValue(NEVER);
});

async function abrir(url: string) {
	TestBed.configureTestingModule({
		providers: [
			provideRouter([{ path: 'pagos', component: PagosShellComponent, children: hijasStub as never }]),
			{ provide: PagosApiService, useValue: api },
		],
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
	it('muestra el panel suelto y luego «Cobrar», «Revisar» y «Preparar el año», cada pantalla en su grupo y en su orden', async () => {
		const { raiz } = await abrir('/pagos/panel');

		const grupos = Array.from(lateral(raiz).querySelectorAll('ul')).map((ul) => [
			ul.getAttribute('aria-label') ?? texto(raiz.querySelector(`#${ul.getAttribute('aria-labelledby')}`)),
			Array.from(ul.querySelectorAll('a')).map(texto),
		]);

		expect(grupos).toEqual([
			['Resumen', PANEL],
			['Cobrar', COBRAR],
			['Revisar', REVISAR],
			['Preparar el año', PREPARAR],
		]);
	});

	it('el primer grupo no dibuja título, pero su lista tiene nombre accesible', async () => {
		const { raiz } = await abrir('/pagos/panel');

		const titulos = Array.from(lateral(raiz).querySelectorAll('.group-label')).map(texto);
		expect(titulos).toEqual(['Cobrar', 'Revisar', 'Preparar el año']);
		expect(lateral(raiz).querySelector('ul')?.getAttribute('aria-label')).toBe('Resumen');
		expect(lateral(raiz).firstElementChild?.tagName).toBe('UL');
	});

	it('es una navegación con 10 enlaces a las rutas del módulo (las de siempre más `deben`), no una lista de pestañas', async () => {
		const { raiz } = await abrir('/pagos/panel');

		expect(lateral(raiz).tagName).toBe('NAV');
		expect(Array.from(lateral(raiz).querySelectorAll('a')).map((a) => a.getAttribute('href'))).toEqual([
			'/pagos/panel',
			'/pagos/deben',
			'/pagos/registrar',
			'/pagos/estado-cuenta',
			'/pagos/meses-pagados',
			'/pagos/sin-dato',
			'/pagos/consistencia',
			'/pagos/configurar-anio',
			'/pagos/importar',
			'/pagos/fichas',
		]);
		expect(raiz.querySelector('[role="tablist"]')).toBeNull();
	});

	it.each(TODAS)('«%s» queda marcada como la pantalla actual al llegar a su ruta', async (nombre) => {
		const ruta = rutasPagos.find((r) => 'title' in r && String(r.title).endsWith(`: ${nombre}`))?.path;
		expect(ruta, `sin ruta para «${nombre}»`).toBeTruthy();

		const { raiz } = await abrir(`/pagos/${ruta}`);

		expect(marcadas(raiz)).toEqual([nombre]);
	});

	it.each([
		['/pagos/fichas/nueva', 'Fichas de inscripción', 'Fichas de inscripción'],
		['/pagos/fichas/12', 'Fichas de inscripción', 'Fichas de inscripción'],
		['/pagos/estado-cuenta/45', 'Estado de cuenta', 'Estado de cuenta'],
	])('la ruta hija «%s» deja marcada «%s» y su encabezado', async (url, nombre, titulo) => {
		const { raiz } = await abrir(url);

		expect(marcadas(raiz)).toEqual([nombre]);
		expect(texto(raiz.querySelector('app-page-header'))).toContain(titulo);
	});

	it('elegir una pantalla del otro grupo navega con un solo clic y mueve la marca y el encabezado', async () => {
		const { harness, raiz, router } = await abrir('/pagos/panel');

		enlace(lateral(raiz), 'Importar desde Excel')?.click();

		await vi.waitFor(() => expect(router.url).toBe('/pagos/importar'));
		harness.detectChanges();
		expect(marcadas(raiz)).toEqual(['Importar desde Excel']);
		expect(texto(raiz.querySelector('app-page-header'))).toContain('Importar desde Excel');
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

		expect(texto(boton(raiz))).toContain('Cargos por confirmar');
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
		['/pagos/sin-dato', 'Cargos por confirmar', REVISAR],
		['/pagos/importar', 'Importar desde Excel', PREPARAR],
	])('desde «%s» abre en las pantallas de su grupo, con el foco inicial en «%s»', async (url, actual, pantallas) => {
		await abrirCajon(url);

		expect(enlaces()).toEqual(pantallas);
		// jsdom no calcula geometría y el CDK da todo por no enfocable: se comprueba la marca que él lee.
		expect(Array.from(cajon().querySelectorAll('[cdkFocusInitial]')).map(texto)).toEqual([actual]);
	});

	it('elegir una pantalla del grupo actual navega y cierra el cajón sin pasar por los grupos', async () => {
		const { harness, raiz, router } = await abrirCajon('/pagos/estado-cuenta');

		enlace(cajon(), 'Registrar pago')?.click();

		await vi.waitFor(() => expect(router.url).toBe('/pagos/registrar'));
		await estabilizar(harness);
		expect(estaAbierto(raiz)).toBe(false);
		expect(texto(boton(raiz))).toContain('Registrar pago');
	});

	it('«Volver» muestra el panel como enlace directo y los tres grupos, y desde ahí se llega a una pantalla de otro grupo', async () => {
		const { harness, raiz, router } = await abrirCajon('/pagos/estado-cuenta');

		volver()?.click();
		await estabilizar(harness);

		expect(enlaces()).toEqual(PANEL);
		expect(texto(grupo('cobrar'))).toContain('Estás en Estado de cuenta');
		expect(grupo('revisar')).not.toBeNull();
		expect(grupo('preparar')).not.toBeNull();
		expect(grupo('panel')).toBeNull();
		expect(document.activeElement).toBe(grupo('cobrar'));

		grupo('preparar')?.click();
		await estabilizar(harness);

		expect(enlaces()).toEqual(PREPARAR);
		expect(document.activeElement).toBe(volver());

		enlace(cajon(), 'Importar desde Excel')?.click();

		await vi.waitFor(() => expect(router.url).toBe('/pagos/importar'));
		await estabilizar(harness);
		expect(estaAbierto(raiz)).toBe(false);
		expect(texto(boton(raiz))).toContain('Importar desde Excel');
	});

	it('desde el panel el cajón abre en el primer nivel, sin «Volver», con el panel como enlace directo', async () => {
		await abrirCajon('/pagos/panel');

		expect(volver()).toBeNull();
		expect(enlaces()).toEqual(PANEL);
		expect(grupo('cobrar')).not.toBeNull();
		expect(grupo('revisar')).not.toBeNull();
		expect(grupo('preparar')).not.toBeNull();
		expect(cajon().querySelector('[aria-current="page"]')?.textContent?.trim()).toBe('Panel de cobranza');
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
			'/pagos/configurar-anio',
			'/pagos/importar',
			'/pagos/fichas',
		]);
	});

	// Con el cajón todavía montado, la view transition de la navegación colgaba la página (visto en el navegador).
	it('la navegación empieza recién cuando el cajón ya salió del documento; al quedarse, no navega', async () => {
		const { harness, raiz, router } = await abrirCajon('/pagos/configurar-anio');
		volver()?.click();
		await estabilizar(harness);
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
		await irAlGrupo(harness, 'preparar');
		expect(cajon().contains(document.activeElement)).toBe(true);

		document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }));
		await estabilizar(harness);
		expect(estaAbierto(raiz)).toBe(false);
		await vi.waitFor(() => expect(document.activeElement).toBe(boton(raiz)));

		boton(raiz).click();
		await estabilizar(harness);
		expect(enlaces()).toEqual(PANEL);
		expect(grupo('cobrar')).not.toBeNull();
	});
});

describe('PagosShellComponent — insignias de trabajo pendiente', () => {
	const lateral = (raiz: HTMLElement) => raiz.querySelector('.side-nav') as HTMLElement;
	const enlace = (raiz: HTMLElement, nombre: string) =>
		Array.from(lateral(raiz).querySelectorAll('a')).find((a) => a.querySelector('.item__label')?.textContent?.trim() === nombre);
	const insignia = (raiz: HTMLElement, nombre: string) => enlace(raiz, nombre)?.querySelector('.item__badge');
	const lector = (raiz: HTMLElement, nombre: string) => enlace(raiz, nombre)?.querySelector('.sr-only')?.textContent?.trim();

	async function conPanel(respuesta: unknown) {
		api.panel.mockReturnValue(respuesta);
		const contexto = await abrir('/pagos/panel');
		contexto.harness.detectChanges();
		await contexto.harness.fixture.whenStable();
		contexto.harness.detectChanges();
		return contexto;
	}

	it('muestra el número de alumnos con deuda, de cargos por confirmar y de matriculados sin cargos', async () => {
		const { raiz } = await conPanel(of(panelCon({ conDeuda: 10, conDatosSinConfirmar: 10, sinCargos: 235 })));

		expect(insignia(raiz, 'Quiénes deben')?.textContent?.trim()).toBe('10');
		expect(insignia(raiz, 'Cargos por confirmar')?.textContent?.trim()).toBe('10');
		expect(insignia(raiz, 'Matrícula y cargos')?.textContent?.trim()).toBe('235');
		expect(raiz.querySelectorAll('.side-nav .item__badge')).toHaveLength(3);
	});

	it('el número es solo visual y el lector de pantalla oye «N pendientes» (o «1 pendiente»)', async () => {
		const { raiz } = await conPanel(of(panelCon({ conDeuda: 10, conDatosSinConfirmar: 1 })));

		expect(insignia(raiz, 'Quiénes deben')?.getAttribute('aria-hidden')).toBe('true');
		expect(lector(raiz, 'Quiénes deben')).toBe('10 pendientes');
		expect(lector(raiz, 'Cargos por confirmar')).toBe('1 pendiente');
	});

	it('con conteo 0 no hay insignia', async () => {
		const { raiz } = await conPanel(of(panelCon({ conDeuda: 0, conDatosSinConfirmar: 0, sinCargos: 0 })));

		expect(raiz.querySelectorAll('.item__badge')).toHaveLength(0);
	});

	it('mientras carga no hay insignias', async () => {
		const { raiz } = await conPanel(NEVER);

		expect(raiz.querySelectorAll('.item__badge')).toHaveLength(0);
	});

	it('si la consulta falla no hay insignias ni mensaje de error: el menú sigue igual', async () => {
		const { raiz } = await conPanel(throwError(() => new Error('500')));

		expect(raiz.querySelectorAll('.item__badge')).toHaveLength(0);
		expect(raiz.querySelector('[role="alert"]')).toBeNull();
		expect(Array.from(lateral(raiz).querySelectorAll('a'))).toHaveLength(10);
	});

	it('si el año no tiene parámetros de cobranza no se muestran cifras', async () => {
		const { raiz } = await conPanel(of(panelCon({ conDeuda: 4, sinCargos: 9 }, true)));

		expect(raiz.querySelectorAll('.item__badge')).toHaveLength(0);
	});

	it('es una sola consulta al abrir el módulo, a hoy, aunque se cambie de pantalla', async () => {
		const { harness, raiz, router } = await conPanel(of(panelCon({ conDeuda: 2 })));

		enlace(raiz, 'Registrar pago')?.click();
		await vi.waitFor(() => expect(router.url).toBe('/pagos/registrar'));
		harness.detectChanges();

		expect(api.panel).toHaveBeenCalledTimes(1);
		expect(api.panel).toHaveBeenCalledWith(null);
	});

	it('el cajón de pantallas angostas también lleva la insignia', async () => {
		const { harness, raiz } = await conPanel(of(panelCon({ conDeuda: 10 })));

		(raiz.querySelector('.trigger') as HTMLButtonElement).click();
		harness.detectChanges();
		await harness.fixture.whenStable();
		harness.detectChanges();
		(document.querySelector('[data-group="cobrar"]') as HTMLButtonElement).click();
		harness.detectChanges();
		await harness.fixture.whenStable();
		harness.detectChanges();

		const deben = Array.from(document.querySelectorAll('.edu-drawer-panel a')).find((a) => a.textContent?.includes('Quiénes deben'));
		expect(deben?.querySelector('.item__badge')?.textContent?.trim()).toBe('10');
	});
});

describe('pagos.routes — nombre de la miga de pan (T-04)', () => {
	it.each([
		['deben', 'Quiénes deben'],
		['meses-pagados', 'Meses pagados'],
		['consistencia', 'Matrícula y cargos'],
		['configurar-anio', 'Configurar año'],
		['importar', 'Importar desde Excel'],
		['fichas', 'Fichas de inscripción'],
		['fichas/:id', 'Ficha'],
	])('«%s» declara la miga «%s»', (path, nombre) => {
		expect(rutasPagos.find((r) => r.path === path)?.data).toEqual({ breadcrumbLabel: nombre });
	});

	it('«deben» es la única ruta nueva: carga perezosa y las direcciones de siempre siguen ahí', () => {
		const rutas = rutasPagos.map((r) => r.path);

		expect(rutas).toEqual(expect.arrayContaining(['panel', 'deben', 'registrar', 'meses-pagados', 'estado-cuenta', 'sin-dato', 'consistencia', 'configurar-anio', 'importar', 'fichas']));
		expect(rutasPagos.find((r) => r.path === 'deben')).toMatchObject({ title: 'Intranet - Pagos: Quiénes deben' });
	});
});
