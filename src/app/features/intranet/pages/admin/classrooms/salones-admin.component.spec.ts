// * Tests for ClassroomsAdminComponent — "Reabrir periodo (dev)" gating, brief 808 (P110-F18).
// #region Imports
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ClassroomsAdminComponent } from './salones-admin.component';
import { ClassroomsAdminStore } from './services';
// #endregion

const env = vi.hoisted(() => ({ testTools: false }));

vi.mock('@config/environment', async (importOriginal) => {
	const actual = await importOriginal<typeof import('@config/environment')>();
	return {
		...actual,
		environment: {
			...actual.environment,
			debug: {
				...actual.environment.debug,
				get testTools() {
					return env.testTools;
				},
			},
		},
	};
});

const periodoCerrado = {
	id: 7,
	nombre: 'Anual',
	nivel: 'Inicial' as const,
	anio: 2026,
	orden: 1,
	fechaInicio: '2026-03-01',
	fechaFin: '2026-12-15',
	estadoCierre: 'CERRADO' as const,
	fechaCierre: null,
	usuarioCierre: null,
};

describe('ClassroomsAdminComponent — Reabrir periodo (dev)', () => {
	let store: ClassroomsAdminStore;

	// El estado del periodo y sus acciones viven en un menú (popup): se prueban por su etiqueta y sus opciones.
	function render(testTools: boolean) {
		env.testTools = testTools;
		store = TestBed.inject(ClassroomsAdminStore);
		store.setFiltroAnio(2026);
		store.setPeriodos([periodoCerrado]);
		store.setSelectedNivel('Inicial');

		const fixture = TestBed.createComponent(ClassroomsAdminComponent);
		fixture.detectChanges();
		const component = fixture.componentInstance;
		return {
			estado: component.periodLabel(),
			acciones: component.periodMenuItems().map((item) => item.label),
		};
	}

	beforeEach(() => {
		TestBed.configureTestingModule({
			providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
		});
	});

	it('en desarrollo, con el periodo cerrado, muestra el control', () => {
		const { acciones } = render(true);
		expect(acciones).toContain('Reabrir periodo (dev)');
	});

	it('fuera de desarrollo (build de producción) el control no se renderiza', () => {
		const { estado, acciones } = render(false);
		expect(estado).toContain('Periodo cerrado');
		expect(acciones).not.toContain('Reabrir periodo (dev)');
	});
});
