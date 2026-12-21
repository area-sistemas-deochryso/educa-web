import { ComponentRef } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { DiagnosticoCorreosDiaResumen } from '../../models/correos-dia.models';

import { CorreosDiaResumenComponent } from './correos-dia-resumen.component';

function makeResumen(
	overrides: Partial<DiagnosticoCorreosDiaResumen> = {},
): DiagnosticoCorreosDiaResumen {
	return {
		entradasMarcadas: 60,
		estudiantesConEntrada: 60,
		estudiantesFueraDeAlcance: 0,
		estudiantesSinCorreoApoderado: 0,
		correosApoderadosBlacklisteados: 0,
		correosEnviados: 60,
		correosFallidos: 0,
		correosPendientes: 0,
		correosFaltantes: 0,
		...overrides,
	};
}

describe('CorreosDiaResumenComponent', () => {
	let fixture: ComponentFixture<CorreosDiaResumenComponent>;
	let componentRef: ComponentRef<CorreosDiaResumenComponent>;

	beforeEach(() => {
		TestBed.configureTestingModule({ imports: [CorreosDiaResumenComponent] });
		fixture = TestBed.createComponent(CorreosDiaResumenComponent);
		componentRef = fixture.componentRef;
	});

	it('renderiza el alcance de la fecha con los valores del resumen', () => {
		componentRef.setInput(
			'resumen',
			makeResumen({ entradasMarcadas: 62, correosEnviados: 56, estudiantesFueraDeAlcance: 7 }),
		);
		fixture.detectChanges();

		const text = fixture.nativeElement.textContent ?? '';
		expect(text).toContain('Entradas marcadas');
		expect(text).toContain('62');
		expect(text).toContain('Correos enviados');
		expect(text).toContain('56');
		expect(text).toContain('7');
	});
});
