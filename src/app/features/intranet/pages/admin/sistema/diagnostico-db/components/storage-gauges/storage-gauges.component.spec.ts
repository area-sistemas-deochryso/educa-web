import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { DatabaseFileStatsDto } from '../../models/diagnostico-db.models';
import { StorageGaugesComponent } from './storage-gauges.component';

const RED = 'var(--red-500, #ef4444)';
const BLUE = 'var(--blue-500, #3b82f6)';
const GREEN = 'var(--green-500, #22c55e)';

const DATA_ALMOST_FULL_GROWABLE: DatabaseFileStatsDto = {
	fileName: 'educa_prueba_Data',
	fileType: 'ROWS',
	totalMb: 116,
	usedMb: 115.6,
	freeMb: 0.4,
	fillPercent: 99.6,
	unlimited: true,
	autoGrow: true,
};

const DATA_REAL_LIMIT_NEARLY_FULL: DatabaseFileStatsDto = {
	fileName: 'data_0',
	fileType: 'ROWS',
	totalMb: 2048,
	usedMb: 1950,
	freeMb: 98,
	fillPercent: 95.2,
	unlimited: false,
	autoGrow: true,
};

describe('StorageGaugesComponent', () => {
	let fixture: ComponentFixture<StorageGaugesComponent>;
	let component: StorageGaugesComponent;

	beforeEach(() => {
		TestBed.configureTestingModule({ imports: [StorageGaugesComponent] });
		fixture = TestBed.createComponent(StorageGaugesComponent);
		component = fixture.componentInstance;
	});

	it('un archivo que crece solo y no tiene tope real no se pinta como emergencia aunque esté casi lleno', () => {
		expect(component.isGrowable(DATA_ALMOST_FULL_GROWABLE)).toBe(true);
		expect(component.getFillColor(99.6, DATA_ALMOST_FULL_GROWABLE)).toBe(BLUE);
	});

	it('un archivo con tope real casi lleno sí se pinta en rojo, aunque tenga autogrow', () => {
		expect(component.isGrowable(DATA_REAL_LIMIT_NEARLY_FULL)).toBe(false);
		expect(component.getFillColor(95.2, DATA_REAL_LIMIT_NEARLY_FULL)).toBe(RED);
	});

	it('sin información del archivo conserva los umbrales de siempre', () => {
		expect(component.getFillColor(95)).toBe(RED);
		expect(component.getFillColor(80)).toBe('var(--yellow-500, #eab308)');
		expect(component.getFillColor(10)).toBe(GREEN);
	});

	it('un BE sin desplegar (sin los campos nuevos) no cambia el comportamiento', () => {
		const legacy = { ...DATA_REAL_LIMIT_NEARLY_FULL, unlimited: undefined, autoGrow: undefined };
		expect(component.isGrowable(legacy)).toBe(false);
	});

	it('explica en pantalla que el porcentaje es sobre lo asignado cuando el archivo crece solo', () => {
		fixture.componentRef.setInput('files', [DATA_ALMOST_FULL_GROWABLE, DATA_REAL_LIMIT_NEARLY_FULL]);
		fixture.detectChanges();

		const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
		expect(text).toContain('crece automáticamente');
		expect(text).toContain('asignados');
		// el archivo con tope real sigue mostrando "total" y no la nota
		expect(text.match(/crece automáticamente/g)).toHaveLength(1);
	});
});
