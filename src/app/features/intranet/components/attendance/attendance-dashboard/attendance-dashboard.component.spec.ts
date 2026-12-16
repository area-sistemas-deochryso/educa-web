import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { of } from 'rxjs';

import { DirectorAttendanceApiService } from '@intranet-shared/services';

import { AttendanceDashboardComponent } from './attendance-dashboard.component';

const DIA_1 = new Date(2026, 2, 10);
const DIA_2 = new Date(2026, 2, 9);

function stats(conEntrada: number) {
	return {
		fecha: '2026-03-10',
		roles: [{ tipoPersona: 'E', total: 10, conEntrada, completas: 0, tardanza: 0, faltas: 0, porcentaje: 0 }],
	};
}

describe('AttendanceDashboardComponent', () => {
	const api = { getEstadisticasMultiRol: vi.fn() };
	let fixture: ComponentFixture<AttendanceDashboardComponent>;

	const text = () => (fixture.nativeElement as HTMLElement).textContent?.replace(/\s+/g, ' ') ?? '';

	beforeEach(async () => {
		api.getEstadisticasMultiRol.mockReset();
		api.getEstadisticasMultiRol.mockImplementation((date: Date) => of(stats(date === DIA_1 ? 7 : 4)));
		TestBed.configureTestingModule({ providers: [{ provide: DirectorAttendanceApiService, useValue: api }] });
		fixture = TestBed.createComponent(AttendanceDashboardComponent);
		fixture.componentRef.setInput('date', DIA_1);
		await fixture.whenStable();
	});

	it('pide las cifras de la fecha elegida', () => {
		expect(api.getEstadisticasMultiRol).toHaveBeenCalledWith(DIA_1, false);
		expect(text()).toContain('7 de 10');
	});

	it('cambiar la fecha cambia los indicadores', async () => {
		fixture.componentRef.setInput('date', DIA_2);
		await fixture.whenStable();

		expect(api.getEstadisticasMultiRol).toHaveBeenLastCalledWith(DIA_2, false);
		expect(text()).toContain('4 de 10');
	});

	it('vuelve a leer cuando cambian los datos', async () => {
		fixture.componentRef.setInput('dataVersion', 1);
		await fixture.whenStable();

		expect(api.getEstadisticasMultiRol).toHaveBeenCalledTimes(2);
	});

	it('no muestra ningún porcentaje calculado en el cliente', () => {
		expect(text()).not.toContain('%');
	});
});
