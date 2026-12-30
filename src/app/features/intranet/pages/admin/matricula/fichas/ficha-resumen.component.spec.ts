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
		ficha.responsableRoles = ['MADRE'];
		ficha.madre.telefono = '977666555';
	}
	const resumen = resumenDeFicha(ficha, { vacacional: entradas.vacacional ?? false });
	const fixture = TestBed.createComponent(FichaResumenComponent);
	fixture.componentRef.setInput('resumen', resumen);
	fixture.componentRef.setInput('promocion', entradas.promocion ?? true);
	fixture.detectChanges();
	const el = fixture.nativeElement as HTMLElement;
	const verMas = (): void => {
		(el.querySelector('[data-testid="resumen-ver-mas"]') as HTMLButtonElement).click();
		fixture.detectChanges();
	};
	return { fixture, el, resumen, verMas };
}

const textos = (el: Element, selector: string): (string | undefined)[] => Array.from(el.querySelectorAll(selector)).map((n) => n.textContent?.trim());

describe('FichaResumenComponent', () => {
	it('arriba dice cuántos datos faltan para matricular', () => {
		const { el } = montar();

		expect(el.querySelector('[data-testid="resumen-total"]')?.textContent).toContain('Faltan 5 datos para matricular');
	});

	it('por defecto muestra solo lo necesario, sin grupos ni lo demás', () => {
		const { el } = montar();

		expect(textos(el, '[data-testid="resumen-necesarios"] .item__texto')).toEqual([
			'DNI del alumno (o sus nombres y apellido paterno)',
			'Sede',
			'Grado del alumno',
			'Un teléfono de contacto',
			'Con quién cuenta el alumno y cuál es el responsable económico',
		]);
		expect(el.querySelector('[data-testid="resumen-mas"]')).toBeNull();
		expect(el.querySelector('[data-testid="resumen-item-telefonoEmergencia"]')).toBeNull();
		expect(el.querySelectorAll('.grupo').length).toBe(0);
	});

	it('cada dato necesario dice dónde se completa (paso y subpestaña)', () => {
		const { el } = montar();
		const donde = (campo: string): string | undefined => el.querySelector(`[data-testid="resumen-item-${campo}"] .item__donde`)?.textContent?.trim();

		expect(donde('documentoNumero')).toBe('Alumno · Datos');
		expect(donde('telefono')).toBe('Alumno · Contacto');
		expect(donde('responsableRoles')).toBe('Alumno · Familia');
		expect(donde('gradoId')).toBe('Inscripción');
	});

	it('«Ver más (N)» despliega el resto agrupado por paso, y «Ver menos» lo pliega', () => {
		const { el, resumen, verMas } = montar();
		const boton = el.querySelector('[data-testid="resumen-ver-mas"]') as HTMLButtonElement;

		expect(boton.textContent).toContain(`Ver más (${resumen.totales.otros})`);
		expect(boton.getAttribute('aria-expanded')).toBe('false');

		verMas();

		expect(boton.getAttribute('aria-expanded')).toBe('true');
		expect(boton.textContent).toContain('Ver menos');
		expect(textos(el, '.grupo__nombre')).toEqual(['Alumno', 'Inscripción']);
		const alumno = el.querySelector('[data-testid="resumen-grupo-alumno"]') as HTMLElement;
		expect(alumno.querySelector('[data-testid="resumen-item-telefonoEmergencia"]')).not.toBeNull();
		expect(alumno.querySelector('[data-testid="resumen-item-documentoNumero"]')).toBeNull();
		expect(el.querySelector('[data-testid="resumen-grupo-inscripcion"] [data-testid="resumen-item-medioPago"]')).not.toBeNull();

		verMas();

		expect(el.querySelector('[data-testid="resumen-mas"]')).toBeNull();
		expect(boton.textContent).toContain('Ver más');
	});

	it('el estado de cada paso se dice con texto accesible, no solo con color', () => {
		const { el, verMas } = montar();
		verMas();

		const estado = el.querySelector('[data-testid="resumen-grupo-alumno"] .estado') as HTMLElement;

		expect(estado.getAttribute('aria-label')).toBe('Sin datos');
	});

	it('cada dato necesario es un botón que emite el ítem para llevar al paso y al campo', () => {
		const { fixture, el } = montar();
		const emitidos: ItemFalta[] = [];
		fixture.componentInstance.ir.subscribe((i) => emitidos.push(i));

		(el.querySelector('[data-testid="resumen-item-gradoId"]') as HTMLButtonElement).click();

		expect(emitidos).toEqual([expect.objectContaining({ paso: 'inscripcion', campo: 'gradoId', nivel: 'necesario' })]);
	});

	it('un dato de «Ver más» también emite el ítem, con su subpestaña', () => {
		const { fixture, el, verMas } = montar();
		const emitidos: ItemFalta[] = [];
		fixture.componentInstance.ir.subscribe((i) => emitidos.push(i));
		verMas();

		(el.querySelector('[data-testid="resumen-item-telefonoEmergencia"]') as HTMLButtonElement).click();

		expect(emitidos).toEqual([expect.objectContaining({ paso: 'alumno', subpaso: 'contacto', campo: 'telefonoEmergencia', nivel: 'otro' })]);
	});

	it('el nombre del paso lleva al paso, sin enfocar nada', () => {
		const { fixture, el, verMas } = montar();
		const pasos: PasoId[] = [];
		fixture.componentInstance.irPaso.subscribe((p) => pasos.push(p));
		verMas();

		(el.querySelector('[data-testid="resumen-grupo-inscripcion"] .grupo__paso') as HTMLButtonElement).click();

		expect(pasos).toEqual(['inscripcion']);
	});

	it('«Completar el siguiente» emite el primer dato necesario', () => {
		const { fixture, el } = montar();
		const emitidos: ItemFalta[] = [];
		fixture.componentInstance.ir.subscribe((i) => emitidos.push(i));

		(el.querySelector('[data-testid="resumen-siguiente"]') as HTMLButtonElement).click();

		expect(emitidos[0]).toEqual(expect.objectContaining({ paso: 'alumno', campo: 'documentoNumero', nivel: 'necesario' }));
	});

	it('con lo necesario completo lo dice, sin botón de siguiente, y los pasos de los familiares marcados aparecen en «Ver más»', () => {
		const { el, verMas } = montar({ completa: true });

		expect(el.querySelector('[data-testid="resumen-total"]')?.textContent).toContain('Listo para matricular');
		expect(el.querySelector('[data-testid="resumen-nada"]')).not.toBeNull();
		expect(el.querySelector('[data-testid="resumen-siguiente"]')).toBeNull();
		expect(el.querySelector('[data-testid="resumen-necesarios"]')).toBeNull();

		verMas();

		expect(textos(el, '.grupo__nombre')).toContain('Madre');
	});

	it('si no queda nada más por completar no ofrece «Ver más»', () => {
		const { el, resumen } = montar({ completa: true });

		expect(resumen.totales.otros).toBeGreaterThan(0);
		expect(el.querySelector('[data-testid="resumen-ver-mas"]')).not.toBeNull();

		const sinOtros = TestBed.createComponent(FichaResumenComponent);
		sinOtros.componentRef.setInput('resumen', { ...resumen, totales: { ...resumen.totales, otros: 0 } });
		sinOtros.detectChanges();

		expect((sinOtros.nativeElement as HTMLElement).querySelector('[data-testid="resumen-ver-mas"]')).toBeNull();
	});

	it('en el modo vacacional pide solo 4 datos y «Ver más» solo agrupa Alumno e Inscripción', () => {
		const { el, verMas } = montar({ vacacional: true });

		expect(el.querySelector('[data-testid="resumen-total"]')?.textContent).toContain('Faltan 4 datos para matricular');
		verMas();
		expect(textos(el, '.grupo__nombre')).toEqual(['Alumno', 'Inscripción']);
	});

	it('en la ficha de un alumno que ya es estudiante el título no habla de matricular', () => {
		const { el } = montar({ promocion: false });

		expect(el.querySelector('[data-testid="resumen-total"]')?.textContent).not.toContain('matricular');
	});
});
