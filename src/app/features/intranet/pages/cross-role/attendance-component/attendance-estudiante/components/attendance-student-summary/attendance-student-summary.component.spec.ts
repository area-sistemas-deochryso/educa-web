// * Tests for the student's monthly figure — P127 F4 · INV-C19: the screen paints what the server sent.
// #region Imports
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { provideZonelessChangeDetection } from '@angular/core';

import type { ResumenAsistenciaDiaria } from '@data/models';
import { AttendanceStudentSummaryComponent } from './attendance-student-summary.component';
// #endregion

describe('AttendanceStudentSummaryComponent', () => {
	let fixture: ComponentFixture<AttendanceStudentSummaryComponent>;

	const text = () => (fixture.nativeElement as HTMLElement).textContent?.replace(/\s+/g, ' ') ?? '';
	const query = (testId: string) => (fixture.nativeElement as HTMLElement).querySelector(`[data-testid="${testId}"]`);

	async function render(resumen: ResumenAsistenciaDiaria | null | undefined): Promise<void> {
		fixture.componentRef.setInput('monthLabel', 'noviembre de 2026');
		fixture.componentRef.setInput('resumen', resumen);
		await fixture.whenStable();
	}

	beforeEach(() => {
		TestBed.configureTestingModule({
			imports: [AttendanceStudentSummaryComponent],
			providers: [provideZonelessChangeDetection()],
		});
		fixture = TestBed.createComponent(AttendanceStudentSummaryComponent);
	});

	it('c.1: pinta el 94 % y las cuatro cifras tal como llegan del servidor', async () => {
		await render({ presentes: 15, tardanzas: 2, faltas: 1, justificados: 2, diasExigibles: 20, porcentaje: 94 });

		expect(query('summary-pct')?.textContent?.trim()).toBe('94 %');
		const figures = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('[data-testid="summary-figure"]')).map(
			(el) => [el.querySelector('.figure__value')?.textContent?.trim(), el.querySelector('.figure__label')?.textContent?.trim()],
		);
		expect(figures).toEqual([
			['15', 'A tiempo'],
			['2', 'Tardanzas'],
			['1', 'Faltas'],
			['2', 'Justificados'],
		]);
	});

	it('c.1: no vuelve a calcular — el porcentaje del servidor manda aunque los conteos den otra cosa', async () => {
		// 15+2 sobre 18 daría 94; con porcentaje 100 (sábado con marcación, tope del servidor) debe decir 100.
		await render({ presentes: 19, tardanzas: 2, faltas: 0, justificados: 2, diasExigibles: 20, porcentaje: 100 });
		expect(query('summary-pct')?.textContent?.trim()).toBe('100 %');
	});

	it('la explicación escribe la fórmula y cita solo conteos del servidor', async () => {
		await render({ presentes: 15, tardanzas: 2, faltas: 1, justificados: 2, diasExigibles: 20, porcentaje: 94 });

		const explain = query('summary-explain')?.textContent?.replace(/\s+/g, ' ') ?? '';
		expect(explain).toContain('(a tiempo + tardanzas) ÷ (días exigibles − justificados)');
		expect(explain).toContain('días exigibles 20');
		expect(explain).toContain('justificados 2');
	});

	it('c.3: porcentaje null dice «Sin registros», nunca «0 %» ni «100 %»', async () => {
		await render({ presentes: 0, tardanzas: 0, faltas: 0, justificados: 20, diasExigibles: 20, porcentaje: null });

		expect(query('summary-pct')?.textContent?.trim()).toBe('Sin registros');
		expect(text()).not.toMatch(/\b0 %/);
		expect(text()).not.toMatch(/\b100 %/);
	});

	it('un estudiante con base y cero asistencias ve 0 %, no «Sin registros»', async () => {
		await render({ presentes: 0, tardanzas: 0, faltas: 20, justificados: 0, diasExigibles: 20, porcentaje: 0 });
		expect(query('summary-pct')?.textContent?.trim()).toBe('0 %');
	});

	it('sin resumen (BE sin la cifra nueva) no inventa 0 % ni «Sin registros»', async () => {
		await render(undefined);

		expect(query('summary-pct')?.textContent?.trim()).toBe('—');
		expect(query('summary-unavailable')).not.toBeNull();
		expect(text()).not.toContain('Sin registros');
		expect(text()).not.toMatch(/\b0 %/);
		expect(query('summary-figure')).toBeNull();
	});
});
