import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { describe, expect, it } from 'vitest';

import { EduSelectButton } from './edu-select-button';

@Component({
	standalone: true,
	imports: [FormsModule, EduSelectButton],
	template: `<edu-select-button [options]="opciones" [allowEmpty]="false" [(ngModel)]="valor" />`,
})
class HostComponent {
	readonly opciones = ['a', 'b'];
	valor = 'a';
	readonly marca = signal(0);
}

describe('EduSelectButton — estado accesible', () => {
	it('marca con aria-pressed solo la opción elegida y lo cambia al elegir otra', async () => {
		const fixture = TestBed.createComponent(HostComponent);
		fixture.detectChanges();
		await fixture.whenStable();
		fixture.detectChanges();
		const botones = () => Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button'));

		expect(botones().map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'false']);

		botones()[1].click();
		fixture.detectChanges();

		expect(botones().map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
	});
});
