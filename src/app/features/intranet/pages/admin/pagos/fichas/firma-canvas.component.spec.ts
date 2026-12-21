import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { FirmaCanvasComponent } from './firma-canvas.component';

function ctxFalso() {
	return {
		setTransform: vi.fn(),
		clearRect: vi.fn(),
		beginPath: vi.fn(),
		moveTo: vi.fn(),
		lineTo: vi.fn(),
		stroke: vi.fn(),
		arc: vi.fn(),
		fill: vi.fn(),
		fillRect: vi.fn(),
		drawImage: vi.fn(),
		canvas: { width: 300, height: 150 },
	};
}

function evento(x: number, y: number) {
	return { preventDefault: vi.fn(), pointerId: 1, pointerType: 'touch', clientX: x, clientY: y, button: 0 };
}

describe('FirmaCanvasComponent', () => {
	beforeEach(() => {
		// `getContext` está sobrecargado: el mock se tipa suelto para no pelear con la sobrecarga de WebGPU.
		vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() => ctxFalso()) as never);
	});
	afterEach(() => vi.restoreAllMocks());

	async function montar() {
		const fixture = TestBed.createComponent(FirmaCanvasComponent);
		await fixture.whenStable();
		const canvas = fixture.debugElement.query(By.css('canvas'));
		return { fixture, canvas, cmp: fixture.componentInstance };
	}

	it('empieza vacío: sin trazo no exporta nada', async () => {
		const { cmp } = await montar();
		expect(cmp.tieneTrazo()).toBe(false);
		expect(await cmp.exportar()).toBeNull();
	});

	it('un trazo con el dedo marca que hay firma y avisa una sola vez', async () => {
		const { canvas, cmp } = await montar();
		const cambios: boolean[] = [];
		cmp.trazoCambio.subscribe((v) => cambios.push(v));

		canvas.triggerEventHandler('pointerdown', evento(10, 10));
		canvas.triggerEventHandler('pointermove', evento(40, 30));
		canvas.triggerEventHandler('pointerup', evento(40, 30));
		canvas.triggerEventHandler('pointerdown', evento(50, 50));
		canvas.triggerEventHandler('pointerup', evento(50, 50));

		expect(cmp.tieneTrazo()).toBe(true);
		expect(cambios).toEqual([true]);
	});

	it('mover sin haber bajado el puntero no dibuja ni marca firma', async () => {
		const { canvas, cmp } = await montar();
		canvas.triggerEventHandler('pointermove', evento(10, 10));
		canvas.triggerEventHandler('pointerup', evento(10, 10));
		expect(cmp.tieneTrazo()).toBe(false);
	});

	it('Borrar vacía el lienzo y avisa que ya no hay firma', async () => {
		const { canvas, cmp } = await montar();
		const cambios: boolean[] = [];
		cmp.trazoCambio.subscribe((v) => cambios.push(v));
		canvas.triggerEventHandler('pointerdown', evento(10, 10));
		canvas.triggerEventHandler('pointerup', evento(10, 10));

		cmp.borrar();

		expect(cmp.tieneTrazo()).toBe(false);
		expect(cambios).toEqual([true, false]);
	});

	it('Supr con el lienzo enfocado lo vacía (alternativa de teclado)', async () => {
		const { canvas, cmp } = await montar();
		canvas.triggerEventHandler('pointerdown', evento(10, 10));
		canvas.triggerEventHandler('pointerup', evento(10, 10));
		canvas.triggerEventHandler('keydown', { key: 'Delete', preventDefault: vi.fn() });
		expect(cmp.tieneTrazo()).toBe(false);
	});

	it('deshabilitado ignora el puntero (p. ej. mientras se envía)', async () => {
		const fixture = TestBed.createComponent(FirmaCanvasComponent);
		fixture.componentRef.setInput('deshabilitado', true);
		await fixture.whenStable();
		const canvas = fixture.debugElement.query(By.css('canvas'));
		canvas.triggerEventHandler('pointerdown', evento(10, 10));
		canvas.triggerEventHandler('pointerup', evento(10, 10));
		expect(fixture.componentInstance.tieneTrazo()).toBe(false);
	});

	it('exporta un PNG cuando hay trazo', async () => {
		const { canvas, cmp } = await montar();
		vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb) =>
			cb(new Blob(['png'], { type: 'image/png' })),
		);
		canvas.triggerEventHandler('pointerdown', evento(10, 10));
		canvas.triggerEventHandler('pointerup', evento(10, 10));

		const png = await cmp.exportar();

		expect(png?.type).toBe('image/png');
	});

	it('el lienzo tiene etiqueta accesible y es enfocable', async () => {
		const { canvas } = await montar();
		expect(canvas.nativeElement.getAttribute('aria-label')).toBeTruthy();
		expect(canvas.nativeElement.getAttribute('tabindex')).toBe('0');
	});
});
