import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { EduGridNav } from './edu-grid-nav';

// Cuadrícula 3×3; la celda (1,1) no tiene botón (decorativa) y (2,2) está deshabilitada.
@Component({
	standalone: true,
	imports: [EduGridNav],
	template: `
		<div role="grid" eduGridNav>
			<div role="row">
				<div role="gridcell"><button id="b00">a</button></div>
				<div role="gridcell"><button id="b01">b</button></div>
				<div role="gridcell"><button id="b02">c</button></div>
			</div>
			<div role="row">
				<div role="gridcell"><button id="b10">d</button></div>
				<div role="gridcell" aria-hidden="true">vacía</div>
				<div role="gridcell"><button id="b12">e</button></div>
			</div>
			<div role="row">
				<div role="gridcell"><button id="b20">f</button></div>
				<div role="gridcell"><button id="b21">g</button></div>
				<div role="gridcell"><button id="b22" disabled>h</button></div>
			</div>
		</div>
	`,
})
class HostComponent {}

async function setup() {
	const fixture = TestBed.createComponent(HostComponent);
	await fixture.whenStable();
	const el: HTMLElement = fixture.nativeElement;
	const btn = (id: string) => el.querySelector<HTMLButtonElement>(`#${id}`)!;
	const press = (from: string, key: string, init: KeyboardEventInit = {}) => {
		btn(from).focus();
		const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
		btn(from).dispatchEvent(event);
		return event;
	};
	return { el, btn, press };
}

describe('eduGridNav', () => {
	it('deja una sola parada de Tab: el primer ítem tiene tabindex 0 y el resto -1', async () => {
		const { el } = await setup();
		const tabbable = Array.from(el.querySelectorAll<HTMLElement>('button:not(:disabled)')).filter((b) => b.tabIndex === 0);
		expect(tabbable.map((b) => b.id)).toEqual(['b00']);
	});

	it('mueve la parada de Tab al ítem enfocado', async () => {
		const { btn, press } = await setup();
		press('b00', 'ArrowRight');
		expect(btn('b01').tabIndex).toBe(0);
		expect(btn('b00').tabIndex).toBe(-1);
	});

	it('flechas horizontales y verticales mueven el foco', async () => {
		const { btn, press } = await setup();
		press('b00', 'ArrowRight');
		expect(document.activeElement).toBe(btn('b01'));
		press('b01', 'ArrowDown');
		expect(document.activeElement).toBe(btn('b21'));
		press('b21', 'ArrowLeft');
		expect(document.activeElement).toBe(btn('b20'));
		press('b20', 'ArrowUp');
		expect(document.activeElement).toBe(btn('b10'));
	});

	it('salta la celda sin ítem enfocable en horizontal', async () => {
		const { btn, press } = await setup();
		press('b10', 'ArrowRight');
		expect(document.activeElement).toBe(btn('b12'));
	});

	it('salta un botón deshabilitado y no se pasa del borde', async () => {
		const { btn, press } = await setup();
		press('b21', 'ArrowRight');
		expect(document.activeElement).toBe(btn('b21'));
		const event = press('b02', 'ArrowRight');
		expect(document.activeElement).toBe(btn('b02'));
		expect(event.defaultPrevented).toBe(true);
	});

	it('Home/End van a los extremos de la fila; Ctrl+Home/End a las esquinas', async () => {
		const { btn, press } = await setup();
		press('b01', 'End');
		expect(document.activeElement).toBe(btn('b02'));
		press('b02', 'Home');
		expect(document.activeElement).toBe(btn('b00'));
		press('b01', 'End', { ctrlKey: true });
		expect(document.activeElement).toBe(btn('b21'));
		press('b21', 'Home', { ctrlKey: true });
		expect(document.activeElement).toBe(btn('b00'));
	});

	it('no intercepta teclas que no maneja', async () => {
		const { press } = await setup();
		expect(press('b00', 'a').defaultPrevented).toBe(false);
		expect(press('b00', 'Enter').defaultPrevented).toBe(false);
	});
});
