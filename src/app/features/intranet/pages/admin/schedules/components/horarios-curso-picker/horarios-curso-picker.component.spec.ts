// * Buscador del selector de cursos (brief 1006, C5): filtra por nombre y Enter elige el único resultado.
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SchedulesCoursePickerComponent } from './horarios-curso-picker.component';
import { mapCursoToOption } from '../../helpers/horario-mapping.utils';

const SEC_3 = { id: 9, nombre: 'SECUNDARIA 3er Grado' };
const cursos = [
	{ id: 1, nombre: 'Matemática II', grados: [SEC_3] },
	{ id: 2, nombre: 'Matemática I', grados: [SEC_3] },
	{ id: 3, nombre: 'Inglés', grados: [SEC_3] },
].map((c) => mapCursoToOption({ ...c, estado: true, usuarioReg: null, fechaReg: null, usuarioMod: null, fechaMod: null }));

describe('SchedulesCoursePickerComponent — buscador', () => {
	let fixture: ComponentFixture<SchedulesCoursePickerComponent>;
	let component: SchedulesCoursePickerComponent;

	beforeEach(() => {
		TestBed.overrideComponent(SchedulesCoursePickerComponent, { set: { template: '' } });
		fixture = TestBed.createComponent(SchedulesCoursePickerComponent);
		component = fixture.componentInstance;
		fixture.componentRef.setInput('visible', true);
		fixture.componentRef.setInput('cursos', cursos);
		fixture.componentRef.setInput('salonGrado', { id: SEC_3.id, label: '3RO SECUNDARIA', nivel: 'Secundaria' });
	});

	it('filtra dentro del grado sin distinguir tildes', () => {
		component.search.set('matematica');
		expect(component.visibleCount()).toBe(2);
		expect(component.cursosPorNivel().secundaria.map((c) => c.label)).toEqual(['Matemática II', 'Matemática I']);
	});

	it('Enter con un único resultado lo elige', () => {
		const emitted = vi.fn();
		component.cursoSelected.subscribe(emitted);

		component.search.set('ingl');
		component.onSearchEnter();

		expect(emitted).toHaveBeenCalledWith(3);
	});

	it('Enter con varios resultados no elige ninguno', () => {
		const emitted = vi.fn();
		component.cursoSelected.subscribe(emitted);

		component.search.set('mate');
		component.onSearchEnter();

		expect(emitted).not.toHaveBeenCalled();
	});

	it('la búsqueda se vacía al volver a abrir', () => {
		component.search.set('mate');
		expect(component.search()).toBe('mate');

		fixture.componentRef.setInput('visible', false);
		fixture.detectChanges();
		fixture.componentRef.setInput('visible', true);
		fixture.detectChanges();

		expect(component.search()).toBe('');
	});
});
