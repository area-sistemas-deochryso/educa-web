import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';

import type { MesesPagados, MesesPagadosCelda, MesesPagadosEstado } from '@data/models';
import { MesesPagadosTablaComponent } from './meses-pagados-tabla.component';
import { MesesPagadosTarjetasComponent } from './meses-pagados-tarjetas.component';

const celda = (estado: MesesPagadosEstado, saldo = 0): MesesPagadosCelda => ({ estado, saldo });

const DATA: MesesPagados = {
	fecha: '2026-11-02',
	anio: 2026,
	anioSinParametros: false,
	anioSinCronograma: false,
	salonId: 7,
	salon: '3A',
	salones: [{ salonId: 7, nombre: '3A' }],
	pensiones: [
		{ numero: 1, etiqueta: 'Marzo', vencimiento: '2026-03-31' },
		{ numero: 2, etiqueta: 'Abril', vencimiento: '2026-04-30' },
	],
	totales: { alumnos: 2, pensionesPagadas: [1, 0], mesesPagados: 1 },
	filas: [
		{
			estudianteId: 11,
			estudiante: 'Pérez, Ana',
			matricula: celda('SinCargo'),
			inscripcion: celda('NoAplica'),
			utiles: celda('SinCargo'),
			pensiones: [celda('Pagado'), celda('Vencida', 120)],
			mesesPagados: 1,
		},
		{
			estudianteId: 12,
			estudiante: 'Gómez, Luis',
			matricula: celda('SinCargo'),
			inscripcion: celda('NoAplica'),
			utiles: celda('SinCargo'),
			pensiones: [celda('EnPlazo', 100), celda('SinCargo')],
			mesesPagados: 0,
		},
	],
};

function render<T>(component: new () => T): HTMLElement {
	TestBed.configureTestingModule({ providers: [provideRouter([])] });
	const fixture = TestBed.createComponent(component as never) as { componentRef: { setInput(n: string, v: unknown): void }; detectChanges(): void; nativeElement: HTMLElement };
	fixture.componentRef.setInput('data', DATA);
	fixture.detectChanges();
	return fixture.nativeElement;
}

describe('MesesPagadosTablaComponent (A4-P01, A4-P03, A4-P10)', () => {
	it('«Meses pagados» es la columna pegada a «Alumno», antes de las cuotas', () => {
		const raiz = render(MesesPagadosTablaComponent);
		const encabezados = [...raiz.querySelectorAll('thead tr:first-child th')].map((th) => th.textContent?.trim());

		expect(encabezados.slice(0, 2)).toEqual(['Alumno', 'Meses pagados']);
		expect(raiz.querySelector('tbody tr:first-child td:first-of-type')?.classList).toContain('col-total');
	});

	it('el nombre del alumno lleva a su estado de cuenta', () => {
		const raiz = render(MesesPagadosTablaComponent);
		const enlace = raiz.querySelector<HTMLAnchorElement>('tbody a.alumno__nombre');

		expect(enlace?.getAttribute('href')).toBe('/intranet/admin/pagos/estado-cuenta/11');
		expect(enlace?.getAttribute('aria-label')).toBe('Ver el estado de cuenta de Pérez, Ana');
	});

	it('«Registrar pago» aparece solo en quien tiene algo vencido o pendiente y lleva al alumno ya elegido', () => {
		const raiz = render(MesesPagadosTablaComponent);
		const cobrar = raiz.querySelectorAll<HTMLAnchorElement>('a.alumno__cobrar');

		expect(cobrar).toHaveLength(1);
		expect(cobrar[0].getAttribute('href')).toContain('/intranet/admin/pagos/registrar');
		expect(cobrar[0].getAttribute('href')).toContain('estudianteId=11');
		expect(cobrar[0].getAttribute('aria-label')).toBe('Registrar pago de Pérez, Ana');
	});

	it('las celdas siguen siendo solo lectura: ningún enlace ni botón dentro de las cuotas', () => {
		const raiz = render(MesesPagadosTablaComponent);

		expect(raiz.querySelectorAll('td a, td button')).toHaveLength(0);
	});

	it('el pie dice «0 de 2» por cuota, no cifras sueltas', () => {
		const raiz = render(MesesPagadosTablaComponent);
		const pie = [...raiz.querySelectorAll('tfoot td.celda-col')].map((td) => td.textContent?.trim());

		expect(pie).toEqual(['1 de 2', '0 de 2']);
		expect(raiz.querySelector('tfoot th')?.textContent?.trim()).toBe('Pagaron la cuota');
	});
});

describe('MesesPagadosTarjetasComponent (A4-P02)', () => {
	it('cada alumno es una tarjeta con su total «N de M»', () => {
		const raiz = render(MesesPagadosTarjetasComponent);
		const tarjetas = raiz.querySelectorAll('app-record-card');

		expect(tarjetas).toHaveLength(2);
		expect(tarjetas[0].querySelector('.resumen')?.textContent?.trim()).toBe('1 de 2 meses');
	});

	it('solo muestra las cuotas con cargo: «Sin cargo» no aparece hasta desplegar', () => {
		const raiz = render(MesesPagadosTarjetasComponent);
		const segunda = raiz.querySelectorAll('app-record-card')[1];
		const etiquetas = [...segunda.querySelectorAll('dt')].map((dt) => dt.textContent?.trim());

		expect(etiquetas).toEqual(['Marzo']);
		expect(segunda.textContent).not.toContain('Sin cargo');
	});

	it('«Ver los 2 meses» despliega la fila completa y cambia a «Ver menos»', () => {
		const raiz = render(MesesPagadosTarjetasComponent);
		const segunda = raiz.querySelectorAll('app-record-card')[1];
		const boton = segunda.querySelector<HTMLButtonElement>('button.accion--texto');

		expect(boton?.getAttribute('aria-expanded')).toBe('false');
		expect(boton?.textContent?.trim()).toBe('Ver los 2 meses');

		boton?.click();
		TestBed.tick();

		expect(segunda.querySelector('ul.todas')).not.toBeNull();
		expect(boton?.getAttribute('aria-expanded')).toBe('true');
		expect(boton?.textContent?.trim()).toBe('Ver menos');
	});

	it('lleva al estado de cuenta y, si debe, a «Registrar pago»', () => {
		const raiz = render(MesesPagadosTarjetasComponent);
		const primera = raiz.querySelectorAll('app-record-card')[0];
		const segunda = raiz.querySelectorAll('app-record-card')[1];

		expect(primera.querySelector('a[href="/intranet/admin/pagos/estado-cuenta/11"]')).not.toBeNull();
		expect(primera.querySelector('a.accion--primaria')?.textContent?.trim()).toBe('Registrar pago');
		expect(segunda.querySelector('a.accion--primaria')).toBeNull();
	});
});
