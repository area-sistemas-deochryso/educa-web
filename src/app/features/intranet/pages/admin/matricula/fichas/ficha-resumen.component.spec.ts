import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { fichaVacia } from './ficha-form.model';
import { resumenDeFicha, type PasoId } from './ficha-form.pasos';
import type { ItemFalta } from './ficha-form.resumen';
import { FichaResumenComponent } from './ficha-resumen.component';

function montar(entradas: { promocion?: boolean; vacacional?: boolean; completa?: boolean } = {}) {
	const ficha = fichaVacia(new Date());
	if (entradas.completa) {
		ficha.documentoNumero = '70123456';
		ficha.gradoId = 1;
		ficha.sedeId = 7;
		ficha.telefono = '999111222';
		ficha.familiaresActivos = { ...ficha.familiaresActivos, madre: true };
		ficha.responsableRol = 'MADRE';
		ficha.madre.telefono = '977666555';
	}
	const fixture = TestBed.createComponent(FichaResumenComponent);
	fixture.componentRef.setInput('resumen', resumenDeFicha(ficha, { vacacional: entradas.vacacional ?? false }));
	fixture.componentRef.setInput('promocion', entradas.promocion ?? true);
	fixture.detectChanges();
	return { fixture, el: fixture.nativeElement as HTMLElement };
}

const textos = (el: Element, selector: string): (string | undefined)[] => Array.from(el.querySelectorAll(selector)).map((n) => n.textContent?.trim());

describe('FichaResumenComponent', () => {
	it('arriba dice cuántos datos esenciales faltan y cuántos quedan para después', () => {
		const { el } = montar();

		expect(el.querySelector('[data-testid="resumen-total"]')?.textContent).toContain('Faltan 5 esenciales');
		expect(el.querySelector('[data-testid="resumen-total"]')?.textContent).toContain('para después');
	});

	it('agrupa por paso, con el estado de cada uno, y no lista familiares que no están marcados', () => {
		const { el } = montar();

		expect(textos(el, '.grupo__nombre')).toEqual(['Alumno', 'Inscripción', 'Más datos']);
		expect(el.querySelector('[data-testid="resumen-grupo-alumno"] .grupo__estado')?.textContent).toContain('Sin datos');
	});

	it('en cada paso lista los datos concretos que faltan, lo esencial primero', () => {
		const { el } = montar();
		const alumno = el.querySelector('[data-testid="resumen-grupo-alumno"]') as HTMLElement;
		const items = textos(alumno, '.item__texto');

		expect(items[0]).toContain('DNI del alumno');
		expect(items.indexOf('Grado del alumno')).toBeLessThan(items.indexOf('Teléfono de emergencia'));
		expect(alumno.querySelector('[data-testid="resumen-item-gradoId"]')?.textContent).toContain('Esencial');
		expect(alumno.querySelector('[data-testid="resumen-item-telefonoEmergencia"]')?.textContent).toContain('Para después');
	});

	it('marca lo que exige matricular, salvo en la ficha de un alumno que ya es estudiante', () => {
		expect(montar().el.querySelector('[data-testid="resumen-item-documentoNumero"]')?.textContent).toContain('Necesario para matricular');
		expect(montar({ promocion: false }).el.textContent).not.toContain('Necesario para matricular');
	});

	it('cada dato es un botón que emite el ítem para llevar al paso y al campo', () => {
		const { fixture, el } = montar();
		const emitidos: ItemFalta[] = [];
		fixture.componentInstance.ir.subscribe((i) => emitidos.push(i));

		(el.querySelector('[data-testid="resumen-item-gradoId"]') as HTMLButtonElement).click();

		expect(emitidos).toEqual([expect.objectContaining({ paso: 'alumno', campo: 'gradoId' })]);
	});

	it('el nombre del paso lleva al paso, sin enfocar nada', () => {
		const { fixture, el } = montar();
		const pasos: PasoId[] = [];
		fixture.componentInstance.irPaso.subscribe((p) => pasos.push(p));

		(el.querySelector('[data-testid="resumen-grupo-inscripcion"] .grupo__paso') as HTMLButtonElement).click();

		expect(pasos).toEqual(['inscripcion']);
	});

	it('«Ir al siguiente dato esencial» emite el primero que falta', () => {
		const { fixture, el } = montar();
		const emitidos: ItemFalta[] = [];
		fixture.componentInstance.ir.subscribe((i) => emitidos.push(i));

		(el.querySelector('[data-testid="resumen-siguiente"]') as HTMLButtonElement).click();

		expect(emitidos[0]).toEqual(expect.objectContaining({ paso: 'alumno', nivel: 'esencial' }));
	});

	it('con lo esencial completo lo dice y los pasos de los familiares marcados aparecen', () => {
		const { el } = montar({ completa: true });

		expect(el.querySelector('[data-testid="resumen-total"]')?.textContent).toContain('Lo esencial está completo');
		expect(el.querySelector('[data-testid="resumen-siguiente"]')).toBeNull();
		expect(textos(el, '.grupo__nombre')).toEqual(['Alumno', 'Madre', 'Inscripción', 'Más datos']);
	});

	it('en el modo vacacional solo agrupa Alumno e Inscripción', () => {
		const { el } = montar({ vacacional: true });

		expect(textos(el, '.grupo__nombre')).toEqual(['Alumno', 'Inscripción']);
		expect(el.querySelector('[data-testid="resumen-total"]')?.textContent).toContain('Faltan 4 esenciales');
	});
});
