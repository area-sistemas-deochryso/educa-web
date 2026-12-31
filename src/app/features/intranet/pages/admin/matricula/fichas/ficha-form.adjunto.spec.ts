import { describe, expect, it } from 'vitest';

import { ADJUNTO_MAX_BYTES, errorDeAdjunto } from './ficha-form.adjunto';

describe('ficha-form.adjunto — errorDeAdjunto', () => {
	it('acepta PDF, JPG y PNG de hasta 5 MB', () => {
		expect(errorDeAdjunto({ name: 'informe.pdf', size: 1000, type: 'application/pdf' })).toBeNull();
		expect(errorDeAdjunto({ name: 'foto.JPG', size: 1000, type: 'image/jpeg' })).toBeNull();
		expect(errorDeAdjunto({ name: 'foto.png', size: ADJUNTO_MAX_BYTES, type: 'image/png' })).toBeNull();
	});

	it('acepta un archivo sin MIME informado si la extensión es válida', () => {
		expect(errorDeAdjunto({ name: 'informe.pdf', size: 10, type: '' })).toBeNull();
	});

	it('rechaza otros tipos', () => {
		expect(errorDeAdjunto({ name: 'datos.docx', size: 10, type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })).toBe(
			'El documento debe ser un PDF, JPG o PNG.',
		);
		expect(errorDeAdjunto({ name: 'sin-extension', size: 10, type: '' })).toBe('El documento debe ser un PDF, JPG o PNG.');
		expect(errorDeAdjunto({ name: 'informe.pdf', size: 10, type: 'text/plain' })).toBe('El documento debe ser un PDF, JPG o PNG.');
	});

	it('rechaza lo que pasa de 5 MB y lo vacío', () => {
		expect(errorDeAdjunto({ name: 'a.pdf', size: ADJUNTO_MAX_BYTES + 1, type: 'application/pdf' })).toBe('El documento pesa más de 5 MB.');
		expect(errorDeAdjunto({ name: 'a.pdf', size: 0, type: 'application/pdf' })).toBe('El documento está vacío.');
	});
});
