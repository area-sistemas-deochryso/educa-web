import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import type { Observable } from 'rxjs';

import { HealthPermissionsApiService } from './health-permissions-api.service';

const API = '/api/permisos-salud';
const exitDto = { estudianteId: 10 } as never;
const datesDto = { estudianteId: 10, fechas: ['2026-03-15'] };
const formData = new FormData();

type Case = [
	string,
	(s: HealthPermissionsApiService) => Observable<unknown>,
	string,
	string,
	unknown,
];

const CASES: Case[] = [
	['getSintomas', (s) => s.getSintomas(), 'GET', `${API}/sintomas`, null],
	['getResumen', (s) => s.getResumen(7), 'GET', `${API}/resumen?salonId=7`, null],
	['getEstudiantes', (s) => s.getEstudiantes(7), 'GET', `${API}/estudiantes?salonId=7`, null],
	['validarFechas', (s) => s.validarFechas(datesDto), 'POST', `${API}/validar-fechas`, datesDto],
	['crearPermisoSalida', (s) => s.crearPermisoSalida(exitDto), 'POST', `${API}/salida`, exitDto],
	['anularPermisoSalida', (s) => s.anularPermisoSalida(5), 'DELETE', `${API}/salida/5`, null],
	[
		'crearJustificacion',
		(s) => s.crearJustificacion(formData),
		'POST',
		`${API}/justificacion`,
		formData,
	],
	[
		'anularJustificacion',
		(s) => s.anularJustificacion(5),
		'DELETE',
		`${API}/justificacion/5`,
		null,
	],
	['getSalones', (s) => s.getSalones(), 'GET', `${API}/salones`, null],
];

describe('HealthPermissionsApiService', () => {
	let service: HealthPermissionsApiService;
	let http: HttpTestingController;

	beforeEach(() => {
		TestBed.configureTestingModule({
			providers: [provideHttpClient(), provideHttpClientTesting()],
		});
		service = TestBed.inject(HealthPermissionsApiService);
		http = TestBed.inject(HttpTestingController);
	});

	afterEach(() => http.verify());

	it.each(CASES)(
		'%s envía el método, la URL y el body esperados',
		(_name, call, method, url, body) => {
			call(service).subscribe();

			const req = http.expectOne((r) => r.urlWithParams === url);
			expect(req.request.method).toBe(method);
			expect(req.request.body).toBe(body);
			req.flush(null);
		},
	);
});
