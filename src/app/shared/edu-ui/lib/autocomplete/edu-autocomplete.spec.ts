import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';

import { EduAutoComplete } from './edu-autocomplete';

describe('EduAutoComplete', () => {
	it('clear() vacía el texto y el modelo; focus() enfoca el input', () => {
		const fixture = TestBed.createComponent(EduAutoComplete);
		const onChange = vi.fn();
		fixture.componentInstance.registerOnChange(onChange);
		fixture.componentInstance.writeValue('ALTA PRUEBA');
		fixture.detectChanges();
		const el = fixture.nativeElement as HTMLElement;
		document.body.appendChild(el);
		const input = el.querySelector('input') as HTMLInputElement;
		expect(input.value).toBe('ALTA PRUEBA');

		fixture.componentInstance.clear();
		fixture.componentInstance.focus();
		fixture.detectChanges();

		expect(input.value).toBe('');
		expect(onChange).toHaveBeenCalledWith(null);
		expect(document.activeElement).toBe(input);
		el.remove();
	});
});
