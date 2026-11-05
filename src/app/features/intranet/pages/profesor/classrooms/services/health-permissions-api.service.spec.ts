import { describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { HealthPermissionsApiService } from './health-permissions-api.service';
import type { SymptomDto } from '@features/intranet/pages/profesor/models';

describe('HealthPermissionsApiService', () => {
	let service: HealthPermissionsApiService;

	beforeEach(() => {
		TestBed.configureTestingModule({
			providers: [provideHttpClient(), provideHttpClientTesting()],
		});
		service = TestBed.inject(HealthPermissionsApiService);
	});

	it('debe crear el servicio', () => {
		expect(service).toBeTruthy();
	});

	it('debe tener método getSintomas', () => {
		expect(typeof service.getSintomas).toBe('function');
		const resultado = service.getSintomas();
		expect(resultado).toBeDefined();
		expect(typeof resultado.subscribe).toBe('function');
	});

	it('debe tener método getResumen', () => {
		expect(typeof service.getResumen).toBe('function');
		expect(service.getResumen(1)).toBeDefined();
	});

	it('debe tener método getEstudiantes', () => {
		expect(typeof service.getEstudiantes).toBe('function');
		expect(service.getEstudiantes(1)).toBeDefined();
	});

	it('debe tener método validarFechas', () => {
		expect(typeof service.validarFechas).toBe('function');
		const dto: SymptomDto[] = [];
		const resultado = service.validarFechas({ estudianteId: 1, fechas: ['2026-03-15'] });
		expect(resultado).toBeDefined();
		expect(dto).toBeDefined();
	});

	it('debe tener método crearPermisoSalida', () => {
		expect(typeof service.crearPermisoSalida).toBe('function');
		const dto: any = { estudianteId: 10, salonId: 1, sintomas: ['fiebre'], observacion: 'Salida temprana' };
		expect(service.crearPermisoSalida(dto)).toBeDefined();
	});

	it('debe tener método anularPermisoSalida', () => {
		expect(typeof service.anularPermisoSalida).toBe('function');
		expect(service.anularPermisoSalida(1)).toBeDefined();
	});

	it('debe tener método crearJustificacion', () => {
		expect(typeof service.crearJustificacion).toBe('function');
		const formData = new FormData();
		formData.append('estudianteId', '10');
		expect(service.crearJustificacion(formData)).toBeDefined();
	});

	it('debe tener método anularJustificacion', () => {
		expect(typeof service.anularJustificacion).toBe('function');
		expect(service.anularJustificacion(1)).toBeDefined();
	});

	it('debe tener método getSalones', () => {
		expect(typeof service.getSalones).toBe('function');
		expect(service.getSalones()).toBeDefined();
	});
});
