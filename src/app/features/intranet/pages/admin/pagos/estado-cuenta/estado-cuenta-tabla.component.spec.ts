import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';

import { type ColumnaTabla, EstadoCuentaTablaComponent } from './estado-cuenta-tabla.component';

interface Fila {
	id: number;
	nombre: string;
	monto: string;
	activo: boolean;
}

const columnas: ColumnaTabla<Fila>[] = [
	{ key: 'nombre', label: 'Concepto', soloTabla: true, texto: (f) => f.nombre },
	{ key: 'monto', label: 'Monto', numeric: true, destacada: true, texto: (f) => f.monto },
	{
		key: 'estado',
		label: 'Estado',
		texto: (f) => (f.activo ? 'Vigente' : 'Anulado'),
		etiqueta: (f) => ({ label: f.activo ? 'Vigente' : 'Anulado', severity: f.activo ? 'success' : 'secondary' }),
	},
];

const filas: Fila[] = [
	{ id: 1, nombre: 'Pensión · Marzo', monto: 'S/ 500.00', activo: true },
	{ id: 2, nombre: 'Pensión · Abril', monto: 'S/ 300.00', activo: false },
];

@Component({
	standalone: true,
	imports: [EstadoCuentaTablaComponent],
	template: `
		<app-estado-cuenta-tabla
			caption="Prueba"
			[columnas]="columnas"
			[filas]="filas"
			[tituloTarjeta]="titulo"
			[anulada]="anulada"
			[detalle]="detalle"
			[acciones]="accionesTpl"
		/>
		<ng-template #accionesTpl let-fila><button type="button">Acción {{ fila.id }}</button></ng-template>
	`,
})
class HostComponent {
	readonly columnas = columnas;
	readonly filas = filas;
	readonly titulo = (f: Fila): string => f.nombre;
	readonly anulada = (f: Fila): boolean => !f.activo;
	readonly detalle = (f: Fila): string => (f.activo ? '' : 'Anulado por admin');
}

const matchMediaOriginal = window.matchMedia;

function montar(angosto: boolean): HTMLElement {
	window.matchMedia = ((query: string) => ({
		matches: angosto,
		media: query,
		addEventListener: () => undefined,
		removeEventListener: () => undefined,
	})) as unknown as typeof window.matchMedia;
	const fixture = TestBed.createComponent(HostComponent);
	fixture.detectChanges();
	return fixture.nativeElement as HTMLElement;
}

describe('EstadoCuentaTablaComponent · tarjetas en pantallas angostas (A2-P02)', () => {
	afterEach(() => {
		window.matchMedia = matchMediaOriginal;
	});

	it('en pantalla ancha sigue siendo una tabla', () => {
		const root = montar(false);

		expect(root.querySelector('table')).toBeTruthy();
		expect(root.querySelector('app-record-card')).toBeNull();
	});

	it('en pantalla angosta cada fila es una tarjeta con su título, sus datos y su acción', () => {
		const root = montar(true);
		const tarjetas = Array.from(root.querySelectorAll('app-record-card'));

		expect(root.querySelector('table')).toBeNull();
		expect(tarjetas).toHaveLength(2);
		expect(tarjetas[0].textContent).toContain('Pensión · Marzo');
		expect(tarjetas[0].textContent).toContain('Monto');
		expect(tarjetas[0].textContent).toContain('S/ 500.00');
		expect(tarjetas[0].textContent).toContain('Vigente');
		expect(tarjetas[0].querySelector('button')?.textContent).toContain('Acción 1');
	});

	it('la columna «soloTabla» no se repite como dato y la de la insignia tampoco', () => {
		const root = montar(true);
		const etiquetas = Array.from(root.querySelectorAll('app-record-card')[0].querySelectorAll('dt')).map((dt) => dt.textContent?.trim());

		expect(etiquetas).toEqual(['Monto']);
	});

	it('la tarjeta anulada va apagada y muestra su detalle', () => {
		const root = montar(true);
		const anulada = root.querySelectorAll('app-record-card')[1];

		expect(anulada.classList.contains('record-card--muted')).toBe(true);
		expect(anulada.textContent).toContain('Anulado por admin');
		expect(root.querySelectorAll('app-record-card')[0].classList.contains('record-card--muted')).toBe(false);
	});

	it('la lista de tarjetas se anuncia como lista con el título de la tabla', () => {
		const root = montar(true);
		const lista = root.querySelector('app-record-card-list') as HTMLElement;

		expect(lista.getAttribute('role')).toBe('list');
		expect(lista.getAttribute('aria-label')).toBe('Prueba');
		expect(root.querySelector('app-record-card')?.getAttribute('role')).toBe('listitem');
	});
});
