import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { EduStateBlock, type EduStateBlockKind } from './edu-state-block';

@Component({
	standalone: true,
	imports: [EduStateBlock],
	template: `
		<edu-state-block [kind]="kind()" title="Sin asistencias" message="Aún no hay registros." (retry)="retries = retries + 1">
			<button actions type="button" id="extra">Registrar</button>
		</edu-state-block>
	`,
})
class HostComponent {
	readonly kind = signal<EduStateBlockKind>('empty');
	retries = 0;
}

@Component({
	standalone: true,
	imports: [EduStateBlock],
	template: `<edu-state-block kind="error" title="Sin permiso" [retryable]="false" />`,
})
class NoRetryHostComponent {}

async function setup(kind: EduStateBlockKind) {
	const fixture = TestBed.createComponent(HostComponent);
	fixture.componentInstance.kind.set(kind);
	await fixture.whenStable();
	const el: HTMLElement = fixture.nativeElement;
	return { fixture, host: fixture.componentInstance, el, block: el.querySelector('.edu-state-block') as HTMLElement };
}

describe('edu-state-block', () => {
	it('vacío: role status, con título, mensaje y acciones proyectadas', async () => {
		const { el, block } = await setup('empty');
		expect(block.getAttribute('role')).toBe('status');
		expect(block.textContent).toContain('Sin asistencias');
		expect(block.textContent).toContain('Aún no hay registros.');
		expect(el.querySelector('#extra')).not.toBeNull();
		expect(block.textContent).not.toContain('Reintentar');
	});

	it('error: role alert y «Reintentar» emite retry', async () => {
		const { host, el, block } = await setup('error');
		expect(block.getAttribute('role')).toBe('alert');
		const retry = Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Reintentar'));
		expect(retry).toBeDefined();
		retry!.click();
		expect(host.retries).toBe(1);
	});

	it('error no reintentable: role alert y sin botón «Reintentar»', async () => {
		const fixture = TestBed.createComponent(NoRetryHostComponent);
		await fixture.whenStable();
		const el: HTMLElement = fixture.nativeElement;
		expect(el.querySelector('.edu-state-block')?.getAttribute('role')).toBe('alert');
		expect(el.textContent).not.toContain('Reintentar');
	});

	it('cargando: aria-busy, skeleton y el título solo para lector de pantalla', async () => {
		const { el, block } = await setup('loading');
		expect(block.getAttribute('aria-busy')).toBe('true');
		expect(block.getAttribute('role')).toBeNull();
		expect(el.querySelectorAll('edu-skeleton').length).toBeGreaterThan(0);
		expect(block.querySelector('.edu-state-block__title')?.textContent).toContain('Sin asistencias');
	});
});
