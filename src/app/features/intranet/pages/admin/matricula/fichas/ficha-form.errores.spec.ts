import { describe, expect, it } from 'vitest';

import { clasificarErrorGuardado } from './ficha-form.errores';

describe('clasificarErrorGuardado', () => {
	it('un duplicado trae la ficha existente y su situación para abrirla o reabrirla', () => {
		const err = { status: 409, error: { errorCode: 'FICHA_POSTULANTE_DUPLICADO', data: { fichaId: 12, situacion: 'DESCARTADO' as const } } };

		expect(clasificarErrorGuardado(err)).toEqual({ tipo: 'duplicado', fichaId: 12, situacion: 'DESCARTADO' });
	});

	it('un duplicado sin fichaId no se puede ofrecer: cae en el 409 genérico de competencia', () => {
		const err = { status: 409, error: { errorCode: 'FICHA_POSTULANTE_DUPLICADO', data: null } };

		expect(clasificarErrorGuardado(err)).toEqual({ tipo: 'conflicto' });
	});

	it('un DNI de estudiante activo trae el id para enlazar a su estado de cuenta', () => {
		const err = { status: 400, error: { errorCode: 'FICHA_POSTULANTE_ES_ESTUDIANTE', data: { estudianteId: 280 } } };

		expect(clasificarErrorGuardado(err)).toEqual({ tipo: 'estudiante', estudianteId: 280 });
	});

	it('un DNI de estudiante sin id sigue explicándose, sin enlace', () => {
		expect(clasificarErrorGuardado({ status: 400, error: { errorCode: 'FICHA_POSTULANTE_ES_ESTUDIANTE' } })).toEqual({
			tipo: 'estudiante',
			estudianteId: null,
		});
	});

	it('cualquier otro 409 (rowVersion vencido) es un conflicto de edición', () => {
		expect(clasificarErrorGuardado({ status: 409, error: { errorCode: 'FICHA_CONFLICTO' } })).toEqual({ tipo: 'conflicto' });
		expect(clasificarErrorGuardado({ status: 409, error: { errorCode: 'CONCURRENCY_CONFLICT' } })).toEqual({ tipo: 'conflicto' });
	});

	it('traduce los códigos de negocio y no muestra el texto crudo del servidor', () => {
		const resultado = clasificarErrorGuardado({ status: 400, error: { errorCode: 'FICHA_PROMOVIDA_NO_MODIFICABLE' } });

		expect(resultado).toEqual({ tipo: 'general', mensaje: 'La ficha ya se promovió a estudiante: no se puede modificar.' });
	});

	it('sin respuesta del servidor avisa que los datos siguen en pantalla', () => {
		const resultado = clasificarErrorGuardado({ status: 0 });

		expect(resultado.tipo).toBe('general');
		expect(resultado.tipo === 'general' && resultado.mensaje).toContain('siguen en pantalla');
	});

	it('FICHA_DOMICILIO_NO_COINCIDE (422, INV-PG34) explica que alumno y persona con quien vive comparten domicilio', () => {
		const resultado = clasificarErrorGuardado({ status: 422, error: { errorCode: 'FICHA_DOMICILIO_NO_COINCIDE' } });

		expect(resultado.tipo).toBe('general');
		expect(resultado.tipo === 'general' && resultado.mensaje).toContain('mismo domicilio');
		expect(resultado.tipo === 'general' && resultado.mensaje).toContain('con quien vive');
	});

	it('un código desconocido o ningún error usa el mensaje genérico', () => {
		const generico = { tipo: 'general', mensaje: 'No se pudo guardar la ficha. Revisa los datos e intenta de nuevo.' };

		expect(clasificarErrorGuardado({ status: 500, error: { errorCode: 'X' } })).toEqual(generico);
		expect(clasificarErrorGuardado(null)).toEqual(generico);
	});
});
