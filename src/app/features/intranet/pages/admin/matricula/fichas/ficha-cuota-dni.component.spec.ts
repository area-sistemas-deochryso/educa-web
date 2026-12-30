import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { UserProfileService } from '@core/services';
import type { DniCuotaEstado } from '@data/models';
import { FichaCuotaDniFacade } from './ficha-cuota-dni.facade';
import { FichaCuotaDniComponent } from './ficha-cuota-dni.component';

const estado = (parcial: Partial<DniCuotaEstado> = {}): DniCuotaEstado => ({
	habilitado: true,
	restantesTotal: 120,
	topeTotal: 190,
	umbralPorcentaje: 20,
	cuotaBaja: false,
	proveedores: [
		{ proveedor: 'A', ciclo: 'MonthlyCalendar', limiteOficial: 100, tope: 95, usados: 20, restantes: 75, seRestablece: '2027-01-01T00:00:00' },
		{ proveedor: 'B', ciclo: 'Daily', limiteOficial: 100, tope: 95, usados: 50, restantes: 45 },
	],
	...parcial,
});

describe('FichaCuotaDniComponent', () => {
	let fixture: ComponentFixture<FichaCuotaDniComponent>;
	const rol = signal('Administrador');
	let cuotaDni: ReturnType<typeof vi.fn>;

	async function montar(respuesta: unknown): Promise<void> {
		cuotaDni = vi.fn(() => respuesta);
		await TestBed.configureTestingModule({
			imports: [FichaCuotaDniComponent],
			providers: [
				{ provide: FichaCuotaDniFacade, useValue: { cuota: cuotaDni } },
				{ provide: UserProfileService, useValue: { userRole: rol } },
			],
		}).compileComponents();
		fixture = TestBed.createComponent(FichaCuotaDniComponent);
		fixture.detectChanges();
		await fixture.whenStable();
		fixture.detectChanges();
	}

	const texto = (): string => (fixture.nativeElement as HTMLElement).textContent ?? '';

	beforeEach(() => {
		TestBed.resetTestingModule();
		rol.set('Administrador');
	});

	it('muestra lo que queda por proveedor para el administrador', async () => {
		await montar(of(estado()));

		expect(cuotaDni).toHaveBeenCalledTimes(1);
		expect(texto()).toContain('quedan 120 de 190');
		expect(texto()).toContain('A: 75 de 95');
		expect(texto()).toContain('se restablece el 01/01/2027');
		expect(texto()).toContain('B: 45 de 95');
		expect(texto()).not.toContain('Cuota baja');
	});

	it('avisa cuando el servidor marca la cuota como baja', async () => {
		await montar(of(estado({ cuotaBaja: true, restantesTotal: 10 })));

		expect(texto()).toContain('Cuota baja.');
	});

	it('otro rol no pide nada ni muestra nada', async () => {
		rol.set('Director');
		await montar(of(estado()));

		expect(cuotaDni).not.toHaveBeenCalled();
		expect(texto().trim()).toBe('');
	});

	it('con la función apagada no muestra nada', async () => {
		await montar(of(estado({ habilitado: false, proveedores: [] })));

		expect(texto().trim()).toBe('');
	});

	it('si la consulta falla (p. ej. 403) no muestra nada ni rompe la ficha', async () => {
		await montar(throwError(() => ({ status: 403 })));

		expect(texto().trim()).toBe('');
	});
});
