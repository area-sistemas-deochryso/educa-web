import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import type { AsistenciaCursoResumenDto } from '@features/intranet/pages/profesor/models';
import { AttendanceSummaryPanelComponent } from './attendance-summary-panel.component';

const matchMediaOriginal = window.matchMedia;

function resumen(extra: Partial<AsistenciaCursoResumenDto> = {}): AsistenciaCursoResumenDto {
	return {
		horarioId: 1,
		cursoNombre: 'Curso',
		salonDescripcion: 'Salón',
		totalClases: 10,
		estudiantes: [
			{ estudianteId: 1, nombreCompleto: 'A', dni: '1', totalPresente: 6, totalTarde: 1, totalFalto: 3, porcentaje: 70, totalClases: 10 },
			{ estudianteId: 2, nombreCompleto: 'B', dni: '2', totalPresente: 9, totalTarde: 0, totalFalto: 1, porcentaje: 90, totalClases: 10 },
		],
		...extra,
	};
}

function crear(r: AsistenciaCursoResumenDto) {
	window.matchMedia = ((query: string) => ({
		matches: false,
		media: query,
		addEventListener: () => undefined,
		removeEventListener: () => undefined,
	})) as unknown as typeof window.matchMedia;
	TestBed.configureTestingModule({ imports: [AttendanceSummaryPanelComponent] });
	const fixture = TestBed.createComponent(AttendanceSummaryPanelComponent);
	fixture.componentRef.setInput('resumen', r);
	fixture.detectChanges();
	const cards = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.metric'));
	return cards.find((c) => c.querySelector('.metric-label')?.textContent === 'Asistencia');
}

afterEach(() => {
	window.matchMedia = matchMediaOriginal;
});

describe('AttendanceSummaryPanelComponent — tarjeta Asistencia', () => {
	it('muestra el porcentaje global del servidor sin recalcular', () => {
		// Promedio por estudiante sería 80; debe verse el 63 que entrega el servidor.
		const card = crear(resumen({ porcentajeAsistenciaGlobal: 63 }));
		expect(card?.querySelector('.metric-value')?.textContent).toBe('63 %');
		expect(card?.classList.contains('metric--warn')).toBe(true);
	});

	it('ausente muestra «Sin registros» y queda sin clases de estado', () => {
		const card = crear(resumen());
		expect(card?.querySelector('.metric-value')?.textContent).toBe('Sin registros');
		expect(card?.classList.contains('metric--neutral')).toBe(true);
		expect(card?.classList.contains('metric--success')).toBe(false);
		expect(card?.classList.contains('metric--warn')).toBe(false);
		expect(card?.classList.contains('metric--danger')).toBe(false);
	});
});
