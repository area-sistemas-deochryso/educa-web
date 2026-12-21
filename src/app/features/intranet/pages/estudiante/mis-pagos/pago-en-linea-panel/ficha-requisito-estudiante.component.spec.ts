import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { FichaRequisitoEstudianteComponent } from './ficha-requisito-estudiante.component';

describe('FichaRequisitoEstudianteComponent', () => {
	let fixture: ComponentFixture<FichaRequisitoEstudianteComponent>;
	const host = (): HTMLElement => fixture.nativeElement;

	beforeEach(async () => {
		await TestBed.configureTestingModule({ imports: [FichaRequisitoEstudianteComponent] }).compileComponents();
		fixture = TestBed.createComponent(FichaRequisitoEstudianteComponent);
	});

	it('explica que falta firmar en el colegio y nombra solo año y periodo', () => {
		fixture.componentRef.setInput('faltantes', [
			{ anio: 2027, periodo: 'REGULAR' },
			{ anio: 2027, periodo: 'VERANO' },
		]);
		fixture.detectChanges();

		const texto = host().textContent ?? '';
		expect(texto).toContain('en el colegio');
		expect(texto).toContain('2027 · regular');
		expect(texto).toContain('2027 · verano');
	});

	it('no ofrece enlaces ni botones hacia pantallas del personal (INV-PG21)', () => {
		fixture.componentRef.setInput('faltantes', [{ anio: 2027, periodo: 'REGULAR' }]);
		fixture.detectChanges();

		expect(host().querySelector('a, button')).toBeNull();
	});

	it('sin filas usables igual dice que falta firmar en el colegio', () => {
		fixture.componentRef.setInput('faltantes', []);
		fixture.detectChanges();

		expect(host().textContent).toContain('en el colegio');
		expect(host().querySelector('li')).toBeNull();
	});
});
