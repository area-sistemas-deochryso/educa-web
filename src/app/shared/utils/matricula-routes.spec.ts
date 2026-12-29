import { describe, expect, it } from 'vitest';

import {
	MATRICULA_ALUMNOS,
	MATRICULA_BASE,
	MATRICULA_FICHA_NUEVA,
	MATRICULA_LISTA,
	rutaMatriculaFicha,
	rutaMatriculaFirmar,
} from './matricula-routes';

describe('matricula-routes', () => {
	it('las rutas estáticas cuelgan de /intranet/admin/matricula', () => {
		expect(MATRICULA_BASE).toBe('/intranet/admin/matricula');
		expect(MATRICULA_LISTA).toBe('/intranet/admin/matricula');
		expect(MATRICULA_ALUMNOS).toBe('/intranet/admin/matricula/alumnos');
		expect(MATRICULA_FICHA_NUEVA).toBe('/intranet/admin/matricula/nueva');
	});

	it('arma la ruta de una ficha y de su firma', () => {
		expect(rutaMatriculaFicha(9).join('/')).toBe('/intranet/admin/matricula/9');
		expect(rutaMatriculaFirmar('9').join('/')).toBe('/intranet/admin/matricula/9/firmar');
	});
});
