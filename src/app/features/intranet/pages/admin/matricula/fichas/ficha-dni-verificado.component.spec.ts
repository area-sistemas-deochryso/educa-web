import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { CampoDni } from './ficha-dni.logic';
import { fichaVacia } from './ficha-form.model';
import { FichaPersonaComponent } from './ficha-persona.component';
import { FichaPostulanteComponent } from './ficha-postulante.component';

const TODOS: ReadonlySet<CampoDni> = new Set<CampoDni>(['nombres', 'apellidoPaterno', 'apellidoMaterno']);
const TEXTO_VERIFICADO = 'Nombres y apellidos verificados por consulta de DNI.';

function crearCampos() {
	return TestBed.runInInjectionContext(() => form(signal(fichaVacia(new Date()))));
}

/** Lo mismo se exige en las dos pantallas donde se ven nombres y apellidos: la línea «verificado» y su «Corregir». */
function comportamientoComun(
	montar: (entradas: Record<string, unknown>) => ComponentFixture<{ corregir: { subscribe: (fn: () => void) => unknown } }>,
): void {
	const q = (fixture: ComponentFixture<unknown>, testid: string): HTMLElement | null =>
		(fixture.nativeElement as HTMLElement).querySelector(`[data-testid="${testid}"]`);

	it('sin campos bloqueados no muestra la línea de verificado ni «Corregir»', () => {
		const fixture = montar({});

		expect(q(fixture, 'dni-verificado')).toBeNull();
		expect(q(fixture, 'dni-corregir')).toBeNull();
	});

	it('con campos bloqueados muestra «Nombres y apellidos verificados por consulta de DNI.» como estado y un botón «Corregir»', () => {
		const fixture = montar({ bloqueados: TODOS });

		const linea = q(fixture, 'dni-verificado');
		expect(linea?.getAttribute('role')).toBe('status');
		expect(linea?.textContent).toContain(TEXTO_VERIFICADO);
		const boton = q(fixture, 'dni-corregir') as HTMLButtonElement;
		expect(boton.textContent?.trim()).toBe('Corregir');
		expect(boton.getAttribute('type')).toBe('button');
	});

	it('«Corregir» emite `corregir`', () => {
		const fixture = montar({ bloqueados: TODOS });
		const emitido = vi.fn();
		fixture.componentInstance.corregir.subscribe(emitido);

		(q(fixture, 'dni-corregir') as HTMLButtonElement).click();

		expect(emitido).toHaveBeenCalledTimes(1);
	});

	it('en solo lectura sigue diciendo que está verificado pero no ofrece «Corregir»', () => {
		const fixture = montar({ bloqueados: TODOS, soloLectura: true });

		expect(q(fixture, 'dni-verificado')?.textContent).toContain(TEXTO_VERIFICADO);
		expect(q(fixture, 'dni-corregir')).toBeNull();
	});

	it('el aviso de la consulta (cupo agotado o fuente caída) es informativo y aparece sin la línea de verificado', () => {
		const fixture = montar({ mensajeDni: 'Límite de consultas alcanzado.' });

		const aviso = q(fixture, 'mensaje-dni');
		expect(aviso?.getAttribute('role')).toBe('status');
		expect(aviso?.textContent).toContain('Límite de consultas alcanzado.');
		expect(q(fixture, 'dni-verificado')).toBeNull();
		expect(q(fixture, 'dni-corregir')).toBeNull();
	});
}

describe('FichaPersonaComponent — consulta de DNI (modo personal)', () => {
	beforeEach(() => TestBed.resetTestingModule());

	function montar(entradas: Record<string, unknown>) {
		TestBed.configureTestingModule({ imports: [FichaPersonaComponent] });
		const fixture = TestBed.createComponent(FichaPersonaComponent);
		fixture.componentRef.setInput('bloque', 'padre');
		fixture.componentRef.setInput('persona', crearCampos().padre);
		for (const [clave, valor] of Object.entries(entradas)) fixture.componentRef.setInput(clave, valor);
		fixture.detectChanges();
		return fixture;
	}

	comportamientoComun(montar);

	it('en modo laboral no muestra la línea de verificado', () => {
		const fixture = montar({ modo: 'laboral', bloqueados: TODOS });

		expect(fixture.nativeElement.querySelector('[data-testid="dni-verificado"]')).toBeNull();
	});
});

describe('FichaPostulanteComponent — consulta de DNI (parte datos)', () => {
	beforeEach(() => TestBed.resetTestingModule());

	function montar(entradas: Record<string, unknown>) {
		TestBed.configureTestingModule({ imports: [FichaPostulanteComponent] });
		const fixture = TestBed.createComponent(FichaPostulanteComponent);
		fixture.componentRef.setInput('campos', crearCampos());
		fixture.componentRef.setInput('parte', 'datos');
		for (const [clave, valor] of Object.entries(entradas)) fixture.componentRef.setInput(clave, valor);
		fixture.detectChanges();
		return fixture;
	}

	comportamientoComun(montar);

	it('en otras partes (teléfonos) no muestra la línea de verificado', () => {
		const fixture = montar({ parte: 'telefonos', bloqueados: TODOS });

		expect(fixture.nativeElement.querySelector('[data-testid="dni-verificado"]')).toBeNull();
	});
});
