import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';

import { EmptyCardComponent } from './empty-card.component';
import { ListCardComponent } from './list-card.component';

describe('ListCardComponent', () => {
	it('marca la seleccionada y avisa al elegirla', () => {
		const fixture = TestBed.createComponent(ListCardComponent);
		fixture.componentRef.setInput('title', 'a@b.com');
		fixture.componentRef.setInput('selected', true);
		const spy = vi.fn();
		fixture.componentInstance.activate.subscribe(spy);
		fixture.detectChanges();
		const button = (fixture.nativeElement as HTMLElement).querySelector('button');

		button?.click();

		expect(button?.getAttribute('aria-current')).toBe('true');
		expect(spy).toHaveBeenCalledOnce();
	});
});

describe('EmptyCardComponent', () => {
	it('sin datos no muestra el check', () => {
		const fixture = TestBed.createComponent(EmptyCardComponent);
		fixture.componentRef.setInput('title', 'Sin datos');
		fixture.componentRef.setInput('unknown', true);
		fixture.detectChanges();

		expect((fixture.nativeElement as HTMLElement).querySelector('.empty-card__mark')?.textContent?.trim()).toBe('?');
	});
});
