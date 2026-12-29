// #region Imports
import { describe, it, expect, beforeEach } from 'vitest';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { form, FormField } from '@angular/forms/signals';
import { EduDatePicker, EduInputText, EduSelect, EduSelectButton, EduTextarea } from '@edu-ui';

// #endregion
// #region Implementation
// * Spike de P125 F3 (brief 1002): los controles que usa la ficha, bajo `[formField]`, con el spec de tres casos de
// * `.claude/reference/signal-forms.md` (modelo→vista, vista→modelo, `touched`). Si alguno falla, la ficha usa `ngModel`.
const GRADOS = [
	{ id: 1, nombre: 'Primero' },
	{ id: 2, nombre: 'Segundo' },
];
const SEXOS = [
	{ valor: 'M', etiqueta: 'Masculino' },
	{ valor: 'F', etiqueta: 'Femenino' },
];

interface Modelo {
	nombres: string;
	detalle: string;
	gradoId: number | null;
	sexo: string | null;
	nacimiento: Date | null;
}

@Component({
	selector: 'app-ficha-controles-host',
	standalone: true,
	imports: [FormField, EduInputText, EduTextarea, EduSelect, EduSelectButton, EduDatePicker],
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<input eduInputText id="nombres" [formField]="f.nombres" />
		<textarea eduTextarea id="detalle" [formField]="f.detalle"></textarea>
		<edu-select
			id="grado"
			[formField]="f.gradoId"
			[options]="grados"
			optionLabel="nombre"
			optionValue="id"
			placeholder="Grado"
		/>
		<edu-select-button
			id="sexo"
			[formField]="f.sexo"
			[options]="sexos"
			optionLabel="etiqueta"
			optionValue="valor"
		/>
		<edu-datepicker id="nacimiento" [formField]="f.nacimiento" [showIcon]="false" dateFormat="dd/mm/yyyy" />
	`,
})
class HostComponent {
	readonly grados = GRADOS;
	readonly sexos = SEXOS;
	readonly model = signal<Modelo>({ nombres: '', detalle: '', gradoId: null, sexo: null, nacimiento: null });
	readonly f = form(this.model);
}

describe('Signal Forms + controles de la ficha (P125 F3)', () => {
	let fixture: ComponentFixture<HostComponent>;
	let host: HostComponent;

	const el = <T extends HTMLElement>(selector: string): T => fixture.nativeElement.querySelector(selector);
	const settle = async (): Promise<void> => {
		fixture.detectChanges();
		await fixture.whenStable();
		fixture.detectChanges();
	};

	beforeEach(async () => {
		await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
		fixture = TestBed.createComponent(HostComponent);
		host = fixture.componentInstance;
		await settle();
	});

	describe('input y textarea nativos', () => {
		it('should write the model value into the input (model → view)', async () => {
			host.model.update((m) => ({ ...m, nombres: 'Lucía' }));
			await settle();

			expect(el<HTMLInputElement>('#nombres').value).toBe('Lucía');
		});

		it('should push the input value into the model and mark it touched (view → model)', () => {
			const input = el<HTMLInputElement>('#nombres');
			input.value = 'Mateo';
			input.dispatchEvent(new Event('input'));
			input.dispatchEvent(new Event('blur'));

			expect(host.model().nombres).toBe('Mateo');
			expect(host.f.nombres().touched()).toBe(true);
		});

		it('should bind the textarea in both directions', async () => {
			host.model.update((m) => ({ ...m, detalle: 'Usa lentes' }));
			await settle();
			expect(el<HTMLTextAreaElement>('#detalle').value).toBe('Usa lentes');

			const area = el<HTMLTextAreaElement>('#detalle');
			area.value = 'Asma';
			area.dispatchEvent(new Event('input'));

			expect(host.model().detalle).toBe('Asma');
		});
	});

	describe('EduSelect', () => {
		const trigger = (): HTMLElement => el('#grado .edu-select');

		it('should show the label of the model value (model → view)', async () => {
			host.model.update((m) => ({ ...m, gradoId: 2 }));
			await settle();

			expect(trigger().textContent).toContain('Segundo');
		});

		it('should push the chosen option into the model (view → model)', async () => {
			trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
			await settle();
			trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
			trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
			await settle();

			expect(host.model().gradoId).not.toBeNull();
		});

		it('should mark the field as touched once an option is chosen', async () => {
			expect(host.f.gradoId().touched()).toBe(false);

			trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
			await settle();
			trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
			trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
			await settle();

			expect(host.f.gradoId().touched()).toBe(true);
		});
	});

	describe('EduSelectButton', () => {
		const opciones = (): HTMLButtonElement[] =>
			Array.from(fixture.nativeElement.querySelectorAll('#sexo button.edu-select-button__option'));

		it('should mark the option of the model value as pressed (model → view)', async () => {
			host.model.update((m) => ({ ...m, sexo: 'F' }));
			await settle();

			expect(opciones()[1].getAttribute('aria-pressed')).toBe('true');
			expect(opciones()[0].getAttribute('aria-pressed')).toBe('false');
		});

		it('should push the clicked option into the model and mark it touched (view → model)', async () => {
			opciones()[0].click();
			await settle();

			expect(host.model().sexo).toBe('M');
			expect(host.f.sexo().touched()).toBe(true);
		});
	});

	describe('EduDatePicker', () => {
		const campo = (): HTMLInputElement => el('#nacimiento .edu-datepicker__input');

		it('should show the model date in the input (model → view)', async () => {
			host.model.update((m) => ({ ...m, nacimiento: new Date(2015, 2, 9) }));
			await settle();

			expect(campo().value).toBe('09/03/2015');
		});

		it('should push the typed date into the model (view → model)', async () => {
			campo().dispatchEvent(new Event('focus'));
			campo().value = '21/11/2014';
			campo().dispatchEvent(new Event('input'));
			campo().dispatchEvent(new Event('blur'));
			await settle();

			const fecha = host.model().nacimiento;
			expect(fecha).toBeInstanceOf(Date);
			expect(fecha?.getFullYear()).toBe(2014);
			expect(fecha?.getMonth()).toBe(10);
			expect(fecha?.getDate()).toBe(21);
		});

		it('should mark the field as touched once a date is committed (blur without typing does not)', async () => {
			campo().dispatchEvent(new Event('focus'));
			campo().dispatchEvent(new Event('blur'));
			await settle();
			expect(host.f.nacimiento().touched()).toBe(false);

			campo().dispatchEvent(new Event('focus'));
			campo().value = '05/01/2016';
			campo().dispatchEvent(new Event('input'));
			campo().dispatchEvent(new Event('blur'));
			await settle();

			expect(host.f.nacimiento().touched()).toBe(true);
		});
	});
});
// #endregion
