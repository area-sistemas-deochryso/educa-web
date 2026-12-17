// * Tests for SimuladorNotasComponent — evaluaciones sin nota no deben pintar «NaN» ni «undefined».
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { EstudianteMisNotasDto } from '@features/intranet/pages/estudiante/models';
import { NotaSimulada } from '../../services/estudiante-notas.models';
import { SimuladorNotasComponent } from './simulador-notas.component';

// El BE puede omitir `nota` en una evaluación sin calificar: llega `undefined`, no `null`.
const curso = {
	cursoId: 1,
	cursoContenidoId: 1,
	cursoNombre: 'Arte',
	salonDescripcion: '1A',
	evaluaciones: [
		{ id: 1, titulo: 'Examen 1', tipo: 'Examen', peso: 0.5, nota: 14 },
		{ id: 2, titulo: 'Tarea 1', tipo: 'Tarea', peso: 0.5 },
	],
	periodos: [],
	promedios: { porSemana: [], porPeriodo: [], general: null, promedioParcial: null, coberturaEvaluada: 0 },
} as unknown as EstudianteMisNotasDto;

function render(simulaciones: NotaSimulada[], promedio: number | null): void {
	const fixture = TestBed.createComponent(SimuladorNotasComponent);
	fixture.componentRef.setInput('visible', true);
	fixture.componentRef.setInput('curso', curso);
	fixture.componentRef.setInput('simulaciones', simulaciones);
	fixture.componentRef.setInput('promedioSimulado', promedio);
	fixture.componentRef.setInput('coberturaSimulada', 50);
	fixture.detectChanges();
}

const escalaLiteral = {
	tipoCalificacion: 'LITERAL',
	literales: [
		{ id: 1, letra: 'AD', descripcion: 'Logro destacado', notaMinima: 18, notaMaxima: 20, orden: 1, esAprobatoria: true },
		{ id: 2, letra: 'A', descripcion: 'Logro esperado', notaMinima: 14, notaMaxima: 17, orden: 2, esAprobatoria: true },
		{ id: 3, letra: 'B', descripcion: 'En proceso', notaMinima: 11, notaMaxima: 13, orden: 3, esAprobatoria: false },
		{ id: 4, letra: 'C', descripcion: 'En inicio', notaMinima: 0, notaMaxima: 10, orden: 4, esAprobatoria: false },
	],
};

// El drawer se monta en <body> (appendTo="body").
function renderedText(): string {
	return document.body.textContent ?? '';
}

describe('SimuladorNotasComponent', () => {
	it('renders no «NaN» nor «undefined» when evaluations have no grade', () => {
		render(
			[
				{ calificacionId: 1, notaOriginal: 14, notaSimulada: 14, peso: 0.5 },
				{ calificacionId: 2, notaOriginal: null, notaSimulada: null, peso: 0.5 },
			],
			14,
		);

		expect(renderedText()).not.toContain('NaN');
		expect(renderedText()).not.toContain('undefined');
		expect(renderedText()).toContain('Sin calificar aún');
	});

	it('guards a missing weight and a NaN simulated average', () => {
		render(
			[{ calificacionId: 2, notaOriginal: null, notaSimulada: null, peso: undefined as unknown as number }],
			Number.NaN,
		);

		expect(renderedText()).not.toContain('NaN');
		expect(renderedText()).not.toContain('undefined');
	});

	describe('letras (escala literal)', () => {
		function renderLiteral(): SimuladorNotasComponent {
			const fixture = TestBed.createComponent(SimuladorNotasComponent);
			fixture.componentRef.setInput('visible', true);
			fixture.componentRef.setInput('curso', { ...curso, escalaCalificacion: escalaLiteral });
			fixture.componentRef.setInput('simulaciones', [
				{ calificacionId: 2, notaOriginal: null, notaSimulada: 15.5, peso: 0.5 },
			]);
			fixture.componentRef.setInput('promedioSimulado', 15.5);
			fixture.detectChanges();
			return fixture.componentInstance;
		}

		it('emite el punto medio del rango de la letra elegida', () => {
			const cmp = renderLiteral();
			const emitidas: { calificacionId: number; nota: number | null }[] = [];
			cmp.notaChange.subscribe((e) => emitidas.push(e));
			cmp.onLetra(2, escalaLiteral.literales[1]);
			cmp.onLetra(2, escalaLiteral.literales[0]);
			expect(emitidas.map((e) => e.nota)).toEqual([15.5, 19]);
		});

		it('marca la letra vigente con aria-pressed y muestra el texto de cada letra', () => {
			renderLiteral();
			const botones = Array.from(document.body.querySelectorAll<HTMLButtonElement>('.sim-letra'));
			expect(botones.map((b) => b.textContent?.trim())).toEqual(['AD', 'A', 'B', 'C']);
			expect(botones.filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent?.trim())).toEqual(['A']);
		});

		it('sin escala literal no muestra botones de letra', () => {
			render([{ calificacionId: 2, notaOriginal: null, notaSimulada: null, peso: 0.5 }], null);
			expect(document.body.querySelectorAll('.sim-letra').length).toBe(0);
		});
	});
});
