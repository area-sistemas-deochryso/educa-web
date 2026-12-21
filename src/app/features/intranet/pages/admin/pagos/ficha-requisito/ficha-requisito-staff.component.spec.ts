import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { FichasApiService } from '../services/fichas-api.service';
import { FichaRequisitoStaffComponent } from './ficha-requisito-staff.component';
import type { FaltanteFichaStaff } from '@shared/utils';

const SIN_ABRIR: FaltanteFichaStaff = { estudianteId: 2, estudiante: 'Beto Soto', anio: 2027, periodo: 'VERANO', fichaId: null };
const SIN_FIRMAR: FaltanteFichaStaff = { estudianteId: 1, estudiante: 'Ana Rojas', anio: 2027, periodo: 'REGULAR', fichaId: 9 };

describe('FichaRequisitoStaffComponent', () => {
	let fixture: ComponentFixture<FichaRequisitoStaffComponent>;
	let abrirDeAlumno: ReturnType<typeof vi.fn>;
	let navigate: ReturnType<typeof vi.fn>;

	const host = (): HTMLElement => fixture.nativeElement;
	const montar = (faltantes: FaltanteFichaStaff[]): void => {
		fixture.componentRef.setInput('faltantes', faltantes);
		fixture.detectChanges();
	};
	const pulsarAbrir = async (): Promise<void> => {
		host().querySelector<HTMLElement>('[data-testid="ficha-requisito-abrir"] button')?.click();
		await fixture.whenStable();
		fixture.detectChanges();
	};

	beforeEach(async () => {
		abrirDeAlumno = vi.fn(() => of({ id: 55 }));
		await TestBed.configureTestingModule({
			imports: [FichaRequisitoStaffComponent],
			providers: [provideRouter([]), { provide: FichasApiService, useValue: { abrirDeAlumno } }],
		}).compileComponents();
		navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true) as unknown as ReturnType<typeof vi.fn>;
		fixture = TestBed.createComponent(FichaRequisitoStaffComponent);
	});

	it('nombra a cada alumno con su año y periodo', () => {
		montar([SIN_FIRMAR, SIN_ABRIR]);

		const texto = host().textContent ?? '';
		expect(texto).toContain('Ana Rojas');
		expect(texto).toContain('2027 · regular');
		expect(texto).toContain('Beto Soto');
		expect(texto).toContain('2027 · verano');
		expect(host().querySelectorAll('[data-testid="ficha-requisito-item"]')).toHaveLength(2);
	});

	it('con ficha pendiente de firma ofrece «Firmar ficha» hacia su pantalla de firma', () => {
		montar([SIN_FIRMAR]);

		const enlace = host().querySelector<HTMLAnchorElement>('[data-testid="ficha-requisito-firmar"]');
		expect(enlace?.getAttribute('href')).toBe('/intranet/admin/pagos/fichas/9/firmar');
		expect(host().querySelector('[data-testid="ficha-requisito-abrir"]')).toBeNull();
	});

	it('sin ficha ofrece «Abrir ficha», no un enlace', () => {
		montar([SIN_ABRIR]);

		expect(host().querySelector('[data-testid="ficha-requisito-firmar"]')).toBeNull();
		expect(host().querySelector('[data-testid="ficha-requisito-abrir"]')).not.toBeNull();
	});

	it('«Abrir ficha» la abre del alumno, año y periodo y navega a ella', async () => {
		montar([SIN_ABRIR]);

		await pulsarAbrir();

		expect(abrirDeAlumno).toHaveBeenCalledWith(2, 2027, 'VERANO');
		expect(navigate).toHaveBeenCalledWith(['/intranet/admin/pagos/fichas', '55']);
	});

	it('si abrir falla muestra el mensaje por errorCode, no navega y no reintenta', async () => {
		abrirDeAlumno.mockReturnValue(
			throwError(() => ({ status: 400, error: { errorCode: 'FICHA_ESTUDIANTE_INACTIVO', message: 'TEXTO CRUDO' } })),
		);
		montar([SIN_ABRIR]);

		await pulsarAbrir();

		expect(abrirDeAlumno).toHaveBeenCalledTimes(1);
		expect(navigate).not.toHaveBeenCalled();
		const error = host().querySelector('[data-testid="ficha-requisito-error"]')?.textContent ?? '';
		expect(error).toContain('inactivo');
		expect(error).not.toContain('TEXTO CRUDO');
	});

	it('sin filas usables dice que falta una ficha, sin lista ni acciones', () => {
		montar([]);

		expect(host().textContent).toContain('falta la ficha firmada');
		expect(host().querySelector('[data-testid="ficha-requisito-item"]')).toBeNull();
	});
});
