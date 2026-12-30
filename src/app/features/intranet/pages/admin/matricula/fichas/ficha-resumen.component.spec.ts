import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { FichaResumenComponent, seccionesVisibles } from './ficha-resumen.component';

function montar(entradas: { promocion?: boolean; familiares?: ('padre' | 'madre' | 'apoderado')[]; reducido?: boolean } = {}) {
	const fixture = TestBed.createComponent(FichaResumenComponent);
	fixture.componentRef.setInput('promocion', entradas.promocion ?? true);
	fixture.componentRef.setInput('familiares', entradas.familiares ?? ['padre', 'madre', 'apoderado']);
	fixture.componentRef.setInput('reducido', entradas.reducido ?? false);
	fixture.componentRef.setInput('faltan', [{ clave: 'documento', etiqueta: 'DNI del postulante', seccion: 'postulante', nivel: 'exigido' }]);
	fixture.detectChanges();
	return fixture.nativeElement as HTMLElement;
}

const indice = (el: HTMLElement): (string | undefined)[] => Array.from(el.querySelectorAll('nav button')).map((b) => b.textContent?.trim());

describe('FichaResumenComponent', () => {
	it('en una ficha de postulante dice qué falta para promover', () => {
		const el = montar({ promocion: true });

		expect(el.textContent).toContain('por completar para promover');
		expect(el.textContent).toContain('Para poder promoverla a estudiante');
		expect(el.textContent).toContain('DNI del postulante');
	});

	it('en la ficha de un alumno no habla de promover y conserva el índice de secciones', () => {
		const el = montar({ promocion: false });

		expect(el.textContent).not.toContain('promover');
		expect(el.textContent).not.toContain('DNI del postulante');
		expect(el.querySelector('nav[aria-label="Secciones de la ficha"]')).not.toBeNull();
		expect(el.textContent).toContain('Madre');
	});

	it('el índice solo lista a los familiares activos', () => {
		const el = montar({ familiares: ['madre'] });

		expect(indice(el)).toEqual(['Postulante', 'Familia', 'Madre', 'Responsable económico', 'Datos laborales', 'Hermanos']);
	});

	it('con el apoderado activo lo lista, sin una entrada por tipo de parentesco', () => {
		const el = montar({ familiares: ['padre', 'apoderado'] });

		expect(indice(el)).toEqual(['Postulante', 'Familia', 'Padre', 'Apoderado', 'Responsable económico', 'Datos laborales', 'Hermanos']);
	});

	it('en el modo vacacional reducido solo indexa al postulante', () => {
		const el = montar({ reducido: true, familiares: ['padre'] });

		expect(indice(el)).toEqual(['Postulante']);
	});

	it('seccionesVisibles conserva el orden de la ficha', () => {
		expect(seccionesVisibles([], false).map((s) => s.id)).toEqual(['postulante', 'familia', 'responsable', 'laboral', 'hermanos']);
	});
});
