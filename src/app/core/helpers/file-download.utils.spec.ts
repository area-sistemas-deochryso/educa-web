import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { openBlobInNewTabOrDownload } from './file-download.utils';

describe('openBlobInNewTabOrDownload', () => {
	const blob = new Blob(['%PDF'], { type: 'application/pdf' });

	beforeEach(() => {
		vi.useFakeTimers();
		window.URL.createObjectURL = vi.fn(() => 'blob:x');
		window.URL.revokeObjectURL = vi.fn();
	});

	afterEach(() => {
		vi.useRealTimers();
		vi.restoreAllMocks();
	});

	it('abre una pestaña nueva y revoca la URL más tarde, no de inmediato', () => {
		const abrir = vi.spyOn(window, 'open').mockReturnValue({} as Window);

		expect(openBlobInNewTabOrDownload(blob, 'f.pdf')).toBe('abierto');
		expect(abrir).toHaveBeenCalledWith('blob:x', '_blank');
		expect(window.URL.revokeObjectURL).not.toHaveBeenCalled();
		vi.advanceTimersByTime(60_000);
		expect(window.URL.revokeObjectURL).toHaveBeenCalledWith('blob:x');
	});

	it('si el navegador bloquea la ventana, descarga el archivo con su nombre', () => {
		vi.spyOn(window, 'open').mockReturnValue(null);
		const clic = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

		expect(openBlobInNewTabOrDownload(blob, 'ficha-inscripcion-5.pdf')).toBe('descargado');
		expect(clic).toHaveBeenCalledTimes(1);
		expect(window.URL.revokeObjectURL).toHaveBeenCalled();
	});
});
