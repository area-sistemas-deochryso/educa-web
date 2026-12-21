import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ConclusionBlockComponent } from './conclusion-block.component';

describe('ConclusionBlockComponent', () => {
	beforeEach(() => {
		TestBed.configureTestingModule({ providers: [provideRouter([])] });
	});

	function mount(inputs: Record<string, unknown>) {
		const fixture = TestBed.createComponent(ConclusionBlockComponent);
		fixture.componentRef.setInput('eyebrow', 'Bandeja · hoy');
		fixture.componentRef.setInput('conclusion', '3 correos no llegaron');
		for (const [key, value] of Object.entries(inputs)) fixture.componentRef.setInput(key, value);
		fixture.detectChanges();
		return { fixture, el: fixture.nativeElement as HTMLElement };
	}

	it('dice el tono con texto, no solo con color', () => {
		const { el } = mount({ tone: 'unknown' });

		expect(el.querySelector('.conclusion__tone')?.textContent).toContain('Sin datos');
		expect(el.querySelector('h2')?.textContent).toContain('3 correos no llegaron');
	});

	it('sin actionLabel no pinta acción', () => {
		const { el } = mount({});

		expect(el.querySelector('.conclusion__action')).toBeNull();
	});

	it('sin actionLink la acción es un botón que emite', () => {
		const { fixture, el } = mount({ actionLabel: 'Ver fallidos' });
		const spy = vi.fn();
		fixture.componentInstance.action.subscribe(spy);

		el.querySelector<HTMLButtonElement>('button.conclusion__action')?.click();

		expect(spy).toHaveBeenCalledOnce();
	});

	it('con actionLink la acción es un enlace con sus query params', () => {
		const { el } = mount({ actionLabel: 'Abrir', actionLink: '/x', actionQueryParams: { from: 'hub' } });

		expect(el.querySelector('a.conclusion__action')?.getAttribute('href')).toBe('/x?from=hub');
	});
});
