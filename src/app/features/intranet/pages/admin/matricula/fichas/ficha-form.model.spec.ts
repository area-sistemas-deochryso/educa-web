import { describe, expect, it } from 'vitest';

import type { FichaDetalle } from '@data/models';
import { COLEGIO_PROCEDENCIA_POR_DEFECTO, OPCIONES_MEDIO_PAGO, OPCIONES_PERIODO_FICHA, fichaDesdeDetalle, fichaVacia } from './ficha-form.model';

const hoy = new Date(2026, 11, 2, 15, 40);

describe('ficha-form.model', () => {
	it('el selector de periodo dice solo «Regular» y «Verano», sin meses', () => {
		expect(OPCIONES_PERIODO_FICHA).toEqual([
			{ valor: 'REGULAR', etiqueta: 'Regular' },
			{ valor: 'VERANO', etiqueta: 'Verano' },
		]);
	});

	it('una ficha nueva parte en periodo «Regular»', () => {
		expect(fichaVacia(hoy).periodo).toBe('REGULAR');
	});

	describe('fichaVacia (ficha nueva)', () => {
		it('el colegio de procedencia parte en «Educa»', () => {
			expect(fichaVacia(hoy).colegioProcedencia).toBe(COLEGIO_PROCEDENCIA_POR_DEFECTO);
			expect(COLEGIO_PROCEDENCIA_POR_DEFECTO).toBe('Educa');
		});

		it('la fecha de inscripción es hoy, sin hora', () => {
			const f = fichaVacia(hoy).fechaInscripcion;

			expect([f?.getFullYear(), f?.getMonth(), f?.getDate(), f?.getHours()]).toEqual([2026, 11, 2, 0]);
		});

		it('sin familiares, sin «vive con», sin responsable ni medio de pago', () => {
			const f = fichaVacia(hoy);

			expect(f.familiaresActivos).toEqual({ padre: false, madre: false, apoderado: false });
			expect(f.viveConRol).toBeNull();
			expect(f.responsableRol).toBeNull();
			expect(f.medioPago).toBeNull();
			expect(f.apoderadoParentesco).toBe('');
		});

		it('el año es el siguiente y el periodo regular', () => {
			expect(fichaVacia(hoy)).toMatchObject({ anio: 2027, periodo: 'REGULAR' });
		});
	});

	describe('fichaDesdeDetalle (ficha cargada)', () => {
		const detalle = (parcial: Record<string, unknown> = {}) =>
			({
				id: 5, anio: 2027, situacion: 'EN_PROCESO', nombres: 'Lucía', apellidoPaterno: 'Rojas', tieneNecesidadEspecial: false, tieneHermanos: false,
				padre: null, madre: null, responsableRol: null, responsable: null, rowVersion: 'V1', ...parcial,
			}) as unknown as FichaDetalle;
		const persona = { id: 1, nombres: 'Mario', apellidoPaterno: 'Rojas', vive: true };

		it('no pisa el colegio de una ficha cargada con «Educa»: usa lo guardado, aunque esté vacío', () => {
			expect(fichaDesdeDetalle(detalle({ colegioProcedencia: null })).colegioProcedencia).toBe('');
			expect(fichaDesdeDetalle(detalle({ colegioProcedencia: 'San Juan' })).colegioProcedencia).toBe('San Juan');
		});

		it('los interruptores «Cuenta con» parten según los familiares que traiga la ficha', () => {
			const f = fichaDesdeDetalle(detalle({ padre: persona, apoderado: { ...persona, id: 2 } }));

			expect(f.familiaresActivos).toEqual({ padre: true, madre: false, apoderado: true });
		});

		it('una ficha vieja sin los campos nuevos los deja vacíos', () => {
			const f = fichaDesdeDetalle(detalle());

			expect(f).toMatchObject({ viveConRol: null, fechaInscripcion: null, medioPago: null, apoderadoParentesco: '' });
		});

		it('lee con quién vive, fecha de inscripción y medio de pago', () => {
			const f = fichaDesdeDetalle(detalle({ padre: persona, viveConRol: 'PADRE', fechaInscripcion: '2027-01-08T00:00:00', medioPago: 'TARJETA' }));

			expect(f.viveConRol).toBe('PADRE');
			expect(f.medioPago).toBe('TARJETA');
			expect([f.fechaInscripcion?.getFullYear(), f.fechaInscripcion?.getMonth(), f.fechaInscripcion?.getDate()]).toEqual([2027, 0, 8]);
		});
	});

	it('ofrece los siete medios de pago del contrato', () => {
		expect(OPCIONES_MEDIO_PAGO.map((o) => o.valor)).toEqual(['EFECTIVO', 'TARJETA', 'YAPE', 'PLIN', 'TRANSFERENCIA', 'DEPOSITO', 'OTRO']);
	});
});
