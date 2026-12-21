import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EmailBlacklistEntry } from '@data/models';

import { BlacklistListComponent } from './blacklist-list.component';

const mockEntry = (overrides: Partial<EmailBlacklistEntry> = {}): EmailBlacklistEntry => ({
	id: 1,
	correo: 'a@x.com',
	motivo: 'BOUNCE_5XX',
	motivoLabel: 'Bounce permanente 5.x.x',
	intentosFallidos: 3,
	ultimoError: null,
	estado: true,
	fechaPrimerFallo: null,
	fechaUltimoFallo: '2026-04-29T12:00:00',
	fechaReg: '2026-04-29T11:00:00',
	fechaMod: null,
	usuarioReg: 'admin',
	usuarioMod: null,
	...overrides,
});

describe('BlacklistListComponent', () => {
	let fixture: ComponentFixture<BlacklistListComponent>;
	let component: BlacklistListComponent;

	beforeEach(() => {
		TestBed.configureTestingModule({ imports: [BlacklistListComponent] });
		fixture = TestBed.createComponent(BlacklistListComponent);
		component = fixture.componentInstance;
		fixture.componentRef.setInput('items', []);
	});

	it('resume fallos, fecha y motivo de cada bloqueo', () => {
		fixture.componentRef.setInput('items', [mockEntry(), mockEntry({ id: 2, estado: false })]);
		fixture.detectChanges();

		expect(component.cards()[0]).toMatchObject({ meta: '3 fallos · 29/04', chip: { label: 'Rebote' } });
		expect(component.cards()[1].chip.label).toBe('Despejada');
	});

	it('al activar una tarjeta emite el bloqueo', () => {
		const entry = mockEntry({ id: 7 });
		fixture.componentRef.setInput('items', [entry]);
		fixture.detectChanges();
		const spy = vi.fn();
		component.viewDetail.subscribe(spy);

		fixture.nativeElement.querySelector('button.list-card').click();

		expect(spy).toHaveBeenCalledWith(entry);
	});

	it('si la carga falló no afirma que no hay bloqueos', () => {
		fixture.componentRef.setInput('loadFailed', true);
		fixture.detectChanges();

		expect(fixture.nativeElement.textContent).toContain('No se pudo cargar la lista');
	});
});
