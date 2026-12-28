// * Tests for GlobalErrorHandler — recarga única ante chunk lazy inexistente y reporte del resto.
import { DOCUMENT } from '@angular/common';
import { NgZone } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { StorageService } from '@core/services/storage';
import { ErrorHandlerService } from './error-handler.service';
import { GlobalErrorHandler, isChunkLoadError } from './global-error-handler';

describe('isChunkLoadError', () => {
	it.each([
		'Loading chunk 12 failed.',
		'Failed to fetch dynamically imported module: https://educa.com.pe/chunk-CxnjLVAd.js',
		'error loading dynamically imported module: https://educa.com.pe/chunk-A.js',
		'Importing a module script failed.',
	])('reconoce: %s', (message) => {
		expect(isChunkLoadError(message)).toBe(true);
	});

	it('no confunde otros errores ni mensajes vacíos', () => {
		expect(isChunkLoadError("Cannot read properties of null (reading 'getItem')")).toBe(false);
		expect(isChunkLoadError(undefined)).toBe(false);
	});
});

describe('GlobalErrorHandler — chunk lazy inexistente', () => {
	const handleClientError = vi.fn();
	const reload = vi.fn();
	let handler: GlobalErrorHandler;

	let storedAt: number | null;
	let storageBlocked: boolean;
	const storage = {
		getChunkReloadAt: () => storedAt,
		setChunkReloadAt: (at: number) => {
			if (storageBlocked) return false;
			storedAt = at;
			return true;
		},
	};

	beforeEach(() => {
		storedAt = null;
		storageBlocked = false;
		handleClientError.mockClear();
		reload.mockClear();
		TestBed.configureTestingModule({
			providers: [
				GlobalErrorHandler,
				{ provide: StorageService, useValue: storage },
				{ provide: DOCUMENT, useValue: { location: { reload } } },
				{ provide: ErrorHandlerService, useValue: { handleClientError } },
				{ provide: NgZone, useValue: { run: (fn: () => void) => fn() } },
			],
		});
		handler = TestBed.inject(GlobalErrorHandler);
	});

	afterEach(() => vi.restoreAllMocks());

	const chunkError = () => new Error('Failed to fetch dynamically imported module: https://educa.com.pe/chunk-X.js');

	it('recarga una vez y no reporta el error', () => {
		handler.handleError(chunkError());

		expect(reload).toHaveBeenCalledTimes(1);
		expect(handleClientError).not.toHaveBeenCalled();
	});

	it('si el chunk sigue faltando dentro de la ventana, no recarga en bucle y lo reporta', () => {
		handler.handleError(chunkError());
		handler.handleError(chunkError());

		expect(reload).toHaveBeenCalledTimes(1);
		expect(handleClientError).toHaveBeenCalledTimes(1);
	});

	it('con el storage bloqueado no recarga (no podría registrar el intento) y lo reporta', () => {
		storageBlocked = true;

		handler.handleError(chunkError());

		expect(reload).not.toHaveBeenCalled();
		expect(handleClientError).toHaveBeenCalledTimes(1);
	});

	it('pasada la ventana de un minuto vuelve a recargar', () => {
		storedAt = Date.now() - 61_000;

		handler.handleError(chunkError());

		expect(reload).toHaveBeenCalledTimes(1);
	});

	it('un error ajeno al chunk se reporta sin recargar', () => {
		handler.handleError(new Error('boom'));

		expect(reload).not.toHaveBeenCalled();
		expect(handleClientError).toHaveBeenCalledTimes(1);
	});
});
