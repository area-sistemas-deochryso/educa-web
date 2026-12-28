import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { AuthService } from '@core/services/auth';
import { DemoBannerComponent } from './demo-banner.component';

function render(esDemo: boolean): HTMLElement {
	TestBed.configureTestingModule({
		imports: [DemoBannerComponent],
		providers: [{ provide: AuthService, useValue: { esDemo: signal(esDemo).asReadonly() } }],
	});
	const fixture = TestBed.createComponent(DemoBannerComponent);
	fixture.detectChanges();
	return fixture.nativeElement as HTMLElement;
}

describe('DemoBannerComponent', () => {
	it('muestra el aviso en la sede demo', () => {
		const el = render(true);
		expect(el.querySelector('.demo-banner')).not.toBeNull();
		expect(el.textContent).toContain('Sede demo');
	});

	it('no muestra nada en una sede real', () => {
		expect(render(false).querySelector('.demo-banner')).toBeNull();
	});
});
