// * F16b: Periodos de promedio inline. Agrupan semanas para promediar; el servidor decide el resto.
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import type { CrearPeriodoDto, PeriodoCalificacionDto } from '@features/intranet/pages/profesor/models';
import { PeriodosPanelComponent } from './periodos-panel.component';

function periodo(id: number, orden: number): PeriodoCalificacionDto {
	return { id, cursoContenidoId: 5, nombre: `Bimestre ${orden}`, orden, semanaInicio: 1, semanaFin: 4 } as PeriodoCalificacionDto;
}

describe('PeriodosPanelComponent', () => {
	function create(periodos: PeriodoCalificacionDto[] = [], totalSemanas = 16) {
		const fixture = TestBed.createComponent(PeriodosPanelComponent);
		fixture.componentRef.setInput('contenidoId', 5);
		fixture.componentRef.setInput('periodos', periodos);
		fixture.componentRef.setInput('totalSemanas', totalSemanas);
		fixture.detectChanges();
		const creados: CrearPeriodoDto[] = [];
		const eliminados: number[] = [];
		const cerrados: number[] = [];
		fixture.componentInstance.crearPeriodo.subscribe((dto) => creados.push(dto));
		fixture.componentInstance.eliminarPeriodo.subscribe((id) => eliminados.push(id));
		fixture.componentInstance.cerrar.subscribe(() => cerrados.push(1));
		return { fixture, component: fixture.componentInstance, creados, eliminados, cerrados };
	}

	beforeEach(() => {
		TestBed.configureTestingModule({ imports: [PeriodosPanelComponent] });
	});

	it('sin periodos explica que no son los periodos académicos del nivel', () => {
		const { fixture } = create();
		expect(fixture.nativeElement.textContent).toContain('No son los periodos académicos del nivel');
	});

	it('lista los periodos con su rango de semanas', () => {
		const { fixture } = create([periodo(1, 1), periodo(2, 2)]);
		const items = fixture.nativeElement.querySelectorAll('.periodo');
		expect(items).toHaveLength(2);
		expect(items[0].textContent).toContain('Bimestre 1');
		expect(items[0].textContent).toContain('Semana 1 – 4');
	});

	it('no emite con el nombre vacío', () => {
		const { component, creados } = create();
		component.onCrear();
		expect(creados).toHaveLength(0);
		expect(component.esValido()).toBe(false);
	});

	it('crea con el siguiente orden, nombre recortado, y limpia el formulario', () => {
		const { component, creados } = create([periodo(1, 1), periodo(2, 3)]);
		component.actualizar('nombre', '  Bimestre 4 ');
		component.actualizar('semanaInicio', 5);
		component.actualizar('semanaFin', 8);
		component.onCrear();
		expect(creados).toEqual([{ cursoContenidoId: 5, nombre: 'Bimestre 4', orden: 4, semanaInicio: 5, semanaFin: 8 }]);
		expect(component.nuevo().nombre).toBe('');
	});

	it('rechaza un rango invertido y lo explica', () => {
		const { component, creados } = create();
		component.actualizar('nombre', 'X');
		component.actualizar('semanaInicio', 6);
		component.actualizar('semanaFin', 3);
		component.onCrear();
		expect(creados).toHaveLength(0);
		expect(component.errorRango()).toContain('igual o posterior');
	});

	it('rechaza una semana fin mayor a las semanas del curso', () => {
		const { component } = create([], 12);
		component.actualizar('nombre', 'X');
		component.actualizar('semanaFin', 13);
		expect(component.esValido()).toBe(false);
		expect(component.errorRango()).toContain('12 semanas');
	});

	it('no envía un segundo alta mientras guarda', () => {
		const { fixture, component, creados } = create();
		fixture.componentRef.setInput('saving', true);
		fixture.detectChanges();
		component.actualizar('nombre', 'X');
		component.onCrear();
		expect(creados).toHaveLength(0);
	});

	it('elimina emitiendo el id y Cerrar emite cerrar', () => {
		const { fixture, eliminados, cerrados } = create([periodo(7, 1)]);
		fixture.nativeElement.querySelector('.periodo edu-button button').click();
		fixture.nativeElement.querySelector('.periodos__acciones button').click();
		expect(eliminados).toEqual([7]);
		expect(cerrados).toHaveLength(1);
	});
});
