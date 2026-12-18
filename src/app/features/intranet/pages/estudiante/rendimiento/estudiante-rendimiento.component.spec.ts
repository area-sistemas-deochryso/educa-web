// * Tests de la pantalla «Mi rendimiento» (P127 F12): error con reintento, bimestres con rótulo y escala por curso.
// #region Imports
import { TestBed } from '@angular/core/testing';
import { type Observable, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { EstudianteApiService } from '../services/estudiante-api.service';
import { EstudianteRendimientoComponent } from './estudiante-rendimiento.component';
import { EstudianteRendimientoApiService } from './services/estudiante-rendimiento-api.service';
import type {
	ReporteRendimientoPropioDto,
	RendimientoPeriodoEstudianteDto,
	RendimientoPropioCursoDto,
} from './services/estudiante-rendimiento.models';
// #endregion

// #region Fixtures
const periodo = (parcial: Partial<RendimientoPeriodoEstudianteDto> = {}): RendimientoPeriodoEstudianteDto => ({
	periodoId: 1,
	periodoNombre: 'Bimestre 1',
	periodoOrden: 1,
	enCurso: false,
	promedio: 16,
	outlierVsPeriodoAnterior: null,
	outlierVsAnioAnterior: null,
	...parcial,
});

const curso = (parcial: Partial<RendimientoPropioCursoDto> = {}): RendimientoPropioCursoDto => ({
	cursoId: 7,
	cursoContenidoId: 1,
	cursoNombre: 'Matemática',
	anio: 2026,
	periodos: [periodo()],
	sinPeriodosConfigurados: false,
	...parcial,
});

function render(rendimiento: () => Observable<ReporteRendimientoPropioDto>) {
	TestBed.configureTestingModule({
		providers: [
			{ provide: EstudianteRendimientoApiService, useValue: { getMiRendimiento: rendimiento } },
			{ provide: EstudianteApiService, useValue: { getMisNotas: () => of([]) } },
		],
	});
	const fixture = TestBed.createComponent(EstudianteRendimientoComponent);
	fixture.detectChanges();
	return { fixture, el: fixture.nativeElement as HTMLElement };
}

const texto = (el: HTMLElement): string => el.textContent?.replace(/\s+/g, ' ') ?? '';
// #endregion

describe('EstudianteRendimientoComponent', () => {
	it('un fallo de carga muestra error con reintento, no el estado vacío', () => {
		const { el } = render(() => throwError(() => ({ status: 400 })));

		expect(el.querySelector('[role="alert"]')).not.toBeNull();
		expect(texto(el)).toContain('No se pudo cargar tu rendimiento académico');
		expect(texto(el)).toContain('Reintentar');
		expect(texto(el)).not.toContain('Todavía no tienes rendimiento');
	});

	it('«Reintentar» vuelve a pedir el rendimiento', () => {
		const rendimiento = vi
			.fn()
			.mockReturnValueOnce(throwError(() => ({ status: 400 })))
			.mockReturnValue(of({ cursos: [curso()] }));
		const { fixture, el } = render(rendimiento);

		Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Reintentar'))?.click();
		fixture.detectChanges();

		expect(el.querySelector('[role="alert"]')).toBeNull();
		expect(texto(el)).toContain('Bimestre 1');
	});

	it('sin cursos muestra el estado vacío', () => {
		const { el } = render(() => of({ cursos: [] }));

		expect(el.querySelector('[role="status"]')).not.toBeNull();
		expect(texto(el)).toContain('Todavía no tienes rendimiento registrado');
	});

	it('curso sin periodos configurados lo dice con texto', () => {
		const { el } = render(() => of({ cursos: [curso({ periodos: [], sinPeriodosConfigurados: true })] }));

		expect(texto(el)).toContain('Este curso aún no tiene bimestres configurados.');
	});

	it('bimestre sin nota: «Por venir»; en curso: «Parcial» con aviso; cerrado: «Final»', () => {
		const { el } = render(() =>
			of({
				cursos: [
					curso({
						periodos: [
							periodo({ periodoNombre: 'Bimestre 1', periodoOrden: 1, promedio: 15 }),
							periodo({ periodoId: 2, periodoNombre: 'Bimestre 2', periodoOrden: 2, promedio: 13, enCurso: true }),
							periodo({ periodoId: 3, periodoNombre: 'Bimestre 3', periodoOrden: 3, promedio: null }),
						],
					}),
				],
			}),
		);
		const rotulos = Array.from(el.querySelectorAll('.rend-casilla-rotulo')).map((r) => r.textContent?.trim());

		expect(rotulos).toEqual(['Final', 'Parcial', 'Por venir']);
		expect(el.querySelector('[role="note"]')?.textContent).toContain('Parcial');
	});

	it('sin bimestre en curso no hay aviso de nota parcial', () => {
		const { el } = render(() => of({ cursos: [curso()] }));

		expect(el.querySelector('[role="note"]')).toBeNull();
	});

	it('una línea de texto por curso con la diferencia del servidor; ya no hay gráfico', () => {
		const { el } = render(() => of({ cursos: [curso({ periodos: [periodo({ outlierVsPeriodoAnterior: 0.8 })] })] }));

		expect(texto(el)).toContain('+0.8 frente al bimestre anterior');
		expect(el.querySelector('canvas')).toBeNull();
	});
});
