import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { IndexFragmentationTableComponent } from './index-fragmentation-table.component';

describe('IndexFragmentationTableComponent', () => {
	let fixture: ComponentFixture<IndexFragmentationTableComponent>;
	let component: IndexFragmentationTableComponent;

	beforeEach(() => {
		TestBed.configureTestingModule({ imports: [IndexFragmentationTableComponent] });
		fixture = TestBed.createComponent(IndexFragmentationTableComponent);
		component = fixture.componentInstance;
	});

	it('traduce la recomendación del servidor a una acción legible', () => {
		expect(component.recommendationLabel('REBUILD')).toBe('Reconstruir');
		expect(component.recommendationLabel('REORGANIZE')).toBe('Reorganizar');
		expect(component.recommendationLabel('NONE')).toBe('—');
		expect(component.recommendationLabel(undefined)).toBe('—');
	});

	it('el estado vacío explica el umbral de 1.000 páginas, para que no parezca que falta información', () => {
		fixture.componentRef.setInput('indexes', []);
		fixture.detectChanges();

		const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
		expect(text).toContain('1.000 páginas');
	});

	it('marca en crítico solo la fragmentación alta', () => {
		expect(component.isHighlyFragmented(88)).toBe(true);
		expect(component.isHighlyFragmented(12)).toBe(false);
	});
});
