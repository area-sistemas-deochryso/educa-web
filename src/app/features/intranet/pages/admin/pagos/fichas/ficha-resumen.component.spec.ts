import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { FichaResumenComponent } from './ficha-resumen.component';

function montar(promocion: boolean) {
	const fixture = TestBed.createComponent(FichaResumenComponent);
	fixture.componentRef.setInput('promocion', promocion);
	fixture.componentRef.setInput('faltan', [{ clave: 'documento', etiqueta: 'DNI del postulante', seccion: 'postulante', nivel: 'exigido' }]);
	fixture.detectChanges();
	return fixture.nativeElement as HTMLElement;
}

describe('FichaResumenComponent', () => {
	it('en una ficha de postulante dice qué falta para promover', () => {
		const el = montar(true);

		expect(el.textContent).toContain('por completar para promover');
		expect(el.textContent).toContain('Para poder promoverla a estudiante');
		expect(el.textContent).toContain('DNI del postulante');
	});

	it('en la ficha de un alumno no habla de promover y conserva el índice de secciones', () => {
		const el = montar(false);

		expect(el.textContent).not.toContain('promover');
		expect(el.textContent).not.toContain('DNI del postulante');
		expect(el.querySelector('nav[aria-label="Secciones de la ficha"]')).not.toBeNull();
		expect(el.textContent).toContain('Madre');
	});
});
