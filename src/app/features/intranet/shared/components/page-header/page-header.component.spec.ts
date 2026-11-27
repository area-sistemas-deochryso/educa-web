import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { PageHeaderComponent } from './page-header.component';

describe('PageHeaderComponent — encabezado principal (F12 F4 E1-P07)', () => {
	it('el título de la página es un h1', () => {
		const fixture = TestBed.createComponent(PageHeaderComponent);
		fixture.componentRef.setInput('icon', 'pi pi-wallet');
		fixture.componentRef.setInput('title', 'Mis pagos');
		fixture.detectChanges();
		const el = fixture.nativeElement as HTMLElement;
		expect(el.querySelector('h1')?.textContent?.trim()).toBe('Mis pagos');
		expect(el.querySelector('h2')).toBeNull();
	});
});
