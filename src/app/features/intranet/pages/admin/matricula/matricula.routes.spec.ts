import { describe, expect, it } from 'vitest';

import rutasPagos from '../pagos/pagos.routes';
import rutasMatricula from './matricula.routes';

describe('matricula.routes', () => {
	it('las estáticas van antes de «:id» y «:id/firmar» antes de «:id»', () => {
		const paths = rutasMatricula.map((r) => r.path);

		expect(paths).toEqual(['', 'alumnos', ':id/firmar', ':id']);
	});

	it('«firmar» y la ficha piden confirmación al salir con cambios sin guardar', () => {
		for (const path of [':id/firmar', ':id']) {
			expect(rutasMatricula.find((r) => r.path === path)?.canDeactivate).toHaveLength(1);
		}
	});
});

describe('pagos.routes — URLs viejas de fichas', () => {
	const redirigen = (path: string) => rutasPagos.find((r) => r.path === path) as { redirectTo?: string } | undefined;

	it.each([
		['fichas', '/intranet/admin/matricula'],
		['fichas/alumnos', '/intranet/admin/matricula/alumnos'],
		['fichas/:id/firmar', '/intranet/admin/matricula/:id/firmar'],
		['fichas/:id', '/intranet/admin/matricula/:id'],
	])('«%s» redirige a «%s»', (path, destino) => {
		expect(redirigen(path)?.redirectTo).toBe(destino);
	});

	it('las estáticas de fichas van antes de «fichas/:id»', () => {
		const paths = rutasPagos.map((r) => r.path);

		expect(paths.indexOf('fichas/alumnos')).toBeLessThan(paths.indexOf('fichas/:id'));
		expect(paths.indexOf('fichas/:id/firmar')).toBeLessThan(paths.indexOf('fichas/:id'));
	});
});
