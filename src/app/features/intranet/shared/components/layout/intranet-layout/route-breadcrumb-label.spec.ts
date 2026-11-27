import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { describe, expect, it } from 'vitest';

import { resolveRouteBreadcrumbLabel } from './route-breadcrumb-label';

@Component({ standalone: true, template: '' })
class PantallaStubComponent {}

describe('resolveRouteBreadcrumbLabel', () => {
	function configurar(rutas: Parameters<typeof provideRouter>[0]) {
		TestBed.configureTestingModule({ providers: [provideRouter(rutas)] });
		return RouterTestingHarness.create();
	}

	const raiz = () => TestBed.inject(Router).routerState.snapshot.root;

	it('devuelve el nombre que declara la ruta hoja', async () => {
		const harness = await configurar([
			{
				path: 'pagos',
				component: PantallaStubComponent,
				children: [{ path: 'importar', component: PantallaStubComponent, data: { breadcrumbLabel: 'Importar' } }],
			},
		]);
		await harness.navigateByUrl('/pagos/importar');

		expect(resolveRouteBreadcrumbLabel(raiz())).toBe('Importar');
	});

	it('sin nombre declarado devuelve undefined, y no hereda el del padre', async () => {
		const harness = await configurar([
			{
				path: 'pagos',
				component: PantallaStubComponent,
				data: { breadcrumbLabel: 'Pagos' },
				children: [{ path: 'panel', component: PantallaStubComponent }],
			},
		]);
		await harness.navigateByUrl('/pagos/panel');

		expect(resolveRouteBreadcrumbLabel(raiz())).toBeUndefined();
	});

	it('ignora un nombre vacío o que no es texto', async () => {
		const harness = await configurar([
			{ path: 'vacio', component: PantallaStubComponent, data: { breadcrumbLabel: '  ' } },
			{ path: 'numero', component: PantallaStubComponent, data: { breadcrumbLabel: 7 } },
		]);

		await harness.navigateByUrl('/vacio');
		expect(resolveRouteBreadcrumbLabel(raiz())).toBeUndefined();

		await harness.navigateByUrl('/numero');
		expect(resolveRouteBreadcrumbLabel(raiz())).toBeUndefined();
	});
});
