import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { describe, expect, it } from 'vitest';

import { EduInputNumber } from './edu-input-number';

@Component({
	standalone: true,
	imports: [EduInputNumber, FormsModule],
	template: `<edu-input-number [ngModel]="valor()" (ngModelChange)="valor.set($event)" [locale]="locale()" [minFractionDigits]="2" [maxFractionDigits]="2" />`,
})
class HostComponent {
	readonly valor = signal<number | null>(1234.5);
	readonly locale = signal<string | undefined>('en-US');
}

describe('EduInputNumber · locale', () => {
	async function montar(locale: string): Promise<{ host: HostComponent; input: HTMLInputElement; fixture: ReturnType<typeof TestBed.createComponent<HostComponent>> }> {
		const fixture = TestBed.createComponent(HostComponent);
		fixture.componentInstance.locale.set(locale);
		fixture.detectChanges();
		await fixture.whenStable();
		fixture.detectChanges();
		return { host: fixture.componentInstance, input: fixture.nativeElement.querySelector('input') as HTMLInputElement, fixture };
	}

	it('con locale en-US muestra punto decimal y coma de miles', async () => {
		const { input } = await montar('en-US');
		expect(input.value).toBe('1,234.50');
	});

	it('con locale en-US lee el texto escrito con punto decimal', async () => {
		const { host, input, fixture } = await montar('en-US');
		input.value = '300.5';
		input.dispatchEvent(new Event('input'));
		fixture.detectChanges();
		expect(host.valor()).toBe(300.5);
	});

	it('con otro locale (de-DE) usa su separador decimal y de miles', async () => {
		const { input } = await montar('de-DE');
		expect(input.value).toBe('1.234,50');
	});
});
