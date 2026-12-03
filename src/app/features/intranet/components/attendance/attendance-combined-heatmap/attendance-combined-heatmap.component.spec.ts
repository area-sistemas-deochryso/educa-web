// * Tests for AttendanceCombinedHeatmapComponent — split cell (entry/exit), counters and month navigation.
// #region Imports
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type {
	AttendanceMark,
	CombinedAttendanceDay,
	CombinedAttendanceTable,
} from '@features/intranet/pages/cross-role/attendance-component/models/attendance.types';

import { AttendanceCombinedHeatmapComponent } from './attendance-combined-heatmap.component';

// #endregion
// #region Helpers
const mark = (status: AttendanceMark['status'], hora: string | null = null): AttendanceMark => ({ status, hora });

function day(dia: number | null, ingreso: AttendanceMark, salida: AttendanceMark): CombinedAttendanceDay {
	return { day: 'Lunes', date: dia === null ? null : new Date(2026, 11, dia), ingreso, salida };
}

function buildTable(overrides: Partial<CombinedAttendanceTable> = {}): CombinedAttendanceTable {
	return {
		title: 'Mis Asistencias',
		selectedMonth: 12,
		selectedYear: 2026,
		weeks: [
			{
				week: 'Semana 1',
				days: [
					day(null, mark('F'), mark('F')),
					day(1, mark('T', '07:53 a. m.'), mark('A', '03:09 p. m.')),
					day(2, mark('T', '08:37 a. m.'), mark('-')),
					day(3, mark('X'), mark('X')),
					day(4, mark('F'), mark('F')),
				],
			},
		],
		ingresosCounts: { A: 3, T: 2, F: 1, J: 0, '-': 0, X: 0 },
		salidasCounts: { A: 4, T: 0, F: 1, J: 1, '-': 1, X: 0 },
		...overrides,
	};
}
// #endregion

// #region Tests
describe('AttendanceCombinedHeatmapComponent', () => {
	let fixture: ComponentFixture<AttendanceCombinedHeatmapComponent>;
	let host: HTMLElement;

	function render(table = buildTable()): void {
		fixture.componentRef.setInput('table', table);
		fixture.detectChanges();
		host = fixture.nativeElement as HTMLElement;
	}

	function halves(index: number): HTMLElement[] {
		const cell = host.querySelectorAll<HTMLElement>('[data-testid="combined-cell"]')[index];
		return Array.from(cell.querySelectorAll<HTMLElement>('.cell-half'));
	}

	beforeEach(() => {
		TestBed.configureTestingModule({ imports: [AttendanceCombinedHeatmapComponent] });
		fixture = TestBed.createComponent(AttendanceCombinedHeatmapComponent);
	});

	it('cada celda con fecha se parte en mitad de ingreso y mitad de salida con su color y hora', () => {
		render();
		const [ingreso, salida] = halves(0);

		expect(ingreso.classList).toContain('status-tardanza');
		expect(salida.classList).toContain('status-asistio');
		expect(ingreso.textContent).toContain('T');
		expect(ingreso.textContent).toContain('07:53');
		expect(salida.textContent).toContain('A');
		expect(salida.textContent).toContain('03:09');
	});

	it('mitad de ingreso con ícono de entrada y mitad de salida con ícono de salida', () => {
		render();
		const [ingreso, salida] = halves(0);

		expect(ingreso.querySelector('.cell-half-icon')?.classList).toContain('pi-arrow-down-left');
		expect(salida.querySelector('.cell-half-icon')?.classList).toContain('pi-arrow-up-right');
		expect(ingreso.querySelector('.cell-half-icon')?.getAttribute('aria-hidden')).toBe('true');
	});

	it('salida pendiente lleva ícono; mitades X (sin registro) no', () => {
		render();
		const [, pendiente] = halves(1);
		const [ingresoX, salidaX] = halves(2);

		expect(pendiente.querySelector('.cell-half-icon')?.classList).toContain('pi-arrow-up-right');
		expect(ingresoX.querySelector('.cell-half-icon')).toBeNull();
		expect(salidaX.querySelector('.cell-half-icon')).toBeNull();
	});

	it('la hora se separa en valor y periodo para poder apilarse en celular', () => {
		render();
		const [ingreso] = halves(0);

		expect(ingreso.querySelector('.cell-time-value')?.textContent?.trim()).toBe('07:53');
		expect(ingreso.querySelector('.cell-time-period')?.textContent?.trim()).toBe('a. m.');
	});

	it('salida pendiente (-): mitad gris con «—»', () => {
		render();
		const [, salida] = halves(1);

		expect(salida.classList).toContain('status-pendiente');
		expect(salida.textContent?.trim()).toBe('—');
	});

	it('X en ambas mitades: sin letra ni hora', () => {
		render();
		const [ingreso, salida] = halves(2);

		expect(ingreso.classList).toContain('status-sin-registro');
		expect(ingreso.querySelector('.cell-status-letter')).toBeNull();
		expect(salida.querySelector('.cell-status-letter')).toBeNull();
	});

	it('relleno de semana (date: null) se pinta como celda vacía', () => {
		render();

		expect(host.querySelectorAll('[data-testid="empty-cell"]')).toHaveLength(1);
		expect(host.querySelectorAll('[data-testid="combined-cell"]')).toHaveLength(4);
	});

	it('muestra dos filas de contadores: ingresos y salidas', () => {
		render();
		const ingresos = host.querySelector('[data-testid="ingresos-counts"]')?.textContent?.replace(/\s+/g, ' ');
		const salidas = host.querySelector('[data-testid="salidas-counts"]')?.textContent?.replace(/\s+/g, ' ');

		expect(ingresos).toContain('Ingresos:');
		expect(ingresos).toContain('3A 2T 1F 0J');
		expect(salidas).toContain('Salidas:');
		expect(salidas).toContain('4A 0T 1F 1J');
	});

	it('INV-C14: con dayHeaders de 6 columnas pinta 6 encabezados', () => {
		render(buildTable({ dayHeaders: ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'] }));

		expect(host.querySelectorAll('.calendar-header-cell')).toHaveLength(6);
	});

	it('navegación de mes emite el mes anterior/siguiente con vuelta de año', () => {
		render();
		const emitted = vi.fn();
		fixture.componentInstance.monthChange.subscribe(emitted);

		fixture.componentInstance.onNextMonth();
		fixture.componentInstance.onPreviousMonth();
		render(buildTable({ selectedMonth: 1 }));
		fixture.componentInstance.onPreviousMonth();

		expect(emitted.mock.calls.map(([m]) => m)).toEqual([1, 11, 12]);
	});

	it('el tooltip describe ingreso y salida del día', () => {
		render();
		const tooltip = fixture.componentInstance.dayTooltip(buildTable().weeks[0].days[1]);

		expect(tooltip).toContain('Ingreso: Tardanza 07:53 a. m.');
		expect(tooltip).toContain('Salida: Asistió 03:09 p. m.');
	});
});
// #endregion
