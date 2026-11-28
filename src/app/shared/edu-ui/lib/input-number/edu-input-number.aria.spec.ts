import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { EduInputNumber } from './edu-input-number';

describe('EduInputNumber · aria', () => {
	function montar(inputs: Record<string, unknown> = {}): HTMLInputElement {
		const fixture = TestBed.createComponent(EduInputNumber);
		for (const [nombre, valor] of Object.entries(inputs)) fixture.componentRef.setInput(nombre, valor);
		fixture.detectChanges();
		return fixture.nativeElement.querySelector('input') as HTMLInputElement;
	}

	it('sin entradas el input interno no lleva aria-required ni aria-invalid', () => {
		const input = montar();
		expect(input.hasAttribute('aria-required')).toBe(false);
		expect(input.hasAttribute('aria-invalid')).toBe(false);
	});

	it('ariaRequired y ariaInvalid se aplican al input interno, no al host', () => {
		const fixture = TestBed.createComponent(EduInputNumber);
		fixture.componentRef.setInput('ariaRequired', true);
		fixture.componentRef.setInput('ariaInvalid', true);
		fixture.detectChanges();
		const host = fixture.nativeElement as HTMLElement;
		const input = host.querySelector('input') as HTMLInputElement;
		expect(input.getAttribute('aria-required')).toBe('true');
		expect(input.getAttribute('aria-invalid')).toBe('true');
		expect(host.hasAttribute('aria-required')).toBe(false);
		expect(host.hasAttribute('aria-invalid')).toBe(false);
	});

	it('ariaInvalid en false quita el atributo', () => {
		const fixture = TestBed.createComponent(EduInputNumber);
		fixture.componentRef.setInput('ariaInvalid', true);
		fixture.detectChanges();
		fixture.componentRef.setInput('ariaInvalid', false);
		fixture.detectChanges();
		const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
		expect(input.hasAttribute('aria-invalid')).toBe(false);
	});
});
