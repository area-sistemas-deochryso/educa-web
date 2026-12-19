import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { AttendanceIssuesComponent } from './attendance-issues.component';
import type { MiAsistenciaCursoItemDto } from '@features/intranet/pages/estudiante/models/estudiante.models';

function item(id: number, estado: string): MiAsistenciaCursoItemDto {
	return { asistenciaCursoId: id, fecha: '2026-03-0' + id, estado } as MiAsistenciaCursoItemDto;
}

describe('AttendanceIssuesComponent', () => {
	function setup(detalle: MiAsistenciaCursoItemDto[]): HTMLElement {
		TestBed.configureTestingModule({ providers: [provideRouter([])] });
		const fixture: ComponentFixture<AttendanceIssuesComponent> = TestBed.createComponent(AttendanceIssuesComponent);
		fixture.componentRef.setInput('detalle', detalle);
		fixture.detectChanges();
		return fixture.nativeElement as HTMLElement;
	}

	it('lists only tardanzas and faltas', () => {
		const el = setup([item(1, 'T'), item(2, 'A'), item(3, 'F')]);
		expect(el.querySelectorAll('.issues__item').length).toBe(2);
	});

	it('offers the link to write to the teacher', () => {
		const el = setup([item(1, 'F')]);
		expect(el.textContent).toContain('¿Crees que hay un error?');
		const link = el.querySelector('a.issues__link');
		expect(link?.textContent).toContain('Escríbele a tu profesor');
		expect(link?.getAttribute('href')).toBe('/intranet/estudiante/mensajeria');
	});
});
