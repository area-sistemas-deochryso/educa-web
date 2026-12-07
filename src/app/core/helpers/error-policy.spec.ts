// * Tests for DEFAULT_ERROR_POLICY.resolveMessage — el fallback del facade debe ser alcanzable.
// #region Imports
import { HttpErrorResponse } from '@angular/common/http';
import { describe, expect, it, vi } from 'vitest';

import type { ErrorHandlerService } from '@core/services/error';
import { DEFAULT_ERROR_POLICY, facadeErrorHandler } from './error-policy';
import { resolveErrorMessage } from './error.utils';
// #endregion

describe('DEFAULT_ERROR_POLICY.resolveMessage', () => {
	it('uses facade fallback when HttpErrorResponse has no curated backend message', () => {
		const err = new HttpErrorResponse({ error: { success: false }, status: 500 });
		expect(DEFAULT_ERROR_POLICY.resolveMessage(err, 'No se pudo guardar')).toBe('No se pudo guardar');
	});

	it('uses backend detail when present', () => {
		const err = new HttpErrorResponse({ error: { detail: 'Ya existe' }, status: 409 });
		expect(DEFAULT_ERROR_POLICY.resolveMessage(err, 'No se pudo guardar')).toBe('Ya existe');
	});

	it('uses fallback for non-HTTP errors', () => {
		expect(DEFAULT_ERROR_POLICY.resolveMessage(new Error('boom'), 'No se pudo guardar')).toBe('No se pudo guardar');
	});
});

describe('facadeErrorHandler.notify', () => {
	function setup() {
		const showError = vi.fn();
		const handler = facadeErrorHandler({ tag: 'Test', errorHandler: { showError } as unknown as ErrorHandlerService });
		return { handler, showError };
	}

	it('shows the fixed summary and the detail as fallback, then runs cleanup', () => {
		const { handler, showError } = setup();
		const cleanup = vi.fn();
		handler.notify(new Error('boom'), { summary: 'Error', detail: 'No se pudo cargar' }, cleanup);
		expect(showError).toHaveBeenCalledWith('Error', 'No se pudo cargar');
		expect(cleanup).toHaveBeenCalledOnce();
	});

	it('prefers the catalogued backend errorCode message over the fallback detail', () => {
		const { handler, showError } = setup();
		const err = new HttpErrorResponse({ error: { errorCode: 'CONCURRENCY_CONFLICT' }, status: 409 });
		handler.notify(err, { summary: 'Error', detail: 'No se pudo cargar' });
		const catalogued = resolveErrorMessage(err, 'No se pudo cargar');
		expect(catalogued).not.toBe('No se pudo cargar');
		expect(showError).toHaveBeenCalledWith('Error', catalogued);
	});
});
