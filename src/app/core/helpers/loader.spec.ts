// * Tests for createLoader — loading, error, overlapping reloads and destroy.
// #region Imports
import { DestroyRef } from '@angular/core';
import { Subject, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import type { FacadeErrorHandler, FacadeToast } from './error-policy';
import { createLoader } from './loader';
// #endregion

// #region Helpers
function setup() {
	let onDestroy: (() => void) | null = null;
	const destroyRef = { onDestroy: (fn: () => void) => { onDestroy = fn; return () => {}; } } as unknown as DestroyRef;
	const handle = vi.fn((_err: unknown, _accion: string, cleanup?: () => void) => cleanup?.());
	const notify = vi.fn((_err: unknown, _toast: FacadeToast, cleanup?: () => void) => cleanup?.());
	const errHandler: FacadeErrorHandler = { handle, notify };
	const loading: boolean[] = [];
	const loader = createLoader({ tag: 'Test', destroyRef, errHandler, setLoading: (v) => loading.push(v) });
	return { loader, handle, notify, loading, destroy: () => onDestroy?.() };
}
// #endregion

describe('createLoader', () => {
	it('success → data stored, loading off', () => {
		const { loader, loading } = setup();
		const onData = vi.fn();
		loader.run(of(42), { action: 'cargar', onData });
		expect(onData).toHaveBeenCalledWith(42);
		expect(loading).toEqual([true, false]);
	});

	it('error with default notify → toast via errHandler, onError runs, loading off', () => {
		const { loader, handle, loading } = setup();
		const onError = vi.fn();
		const err = new Error('boom');
		loader.run(throwError(() => err), { action: 'cargar cursos', onData: vi.fn(), onError });
		expect(onError).toHaveBeenCalledWith(err);
		expect(handle).toHaveBeenCalledWith(err, 'cargar cursos', expect.any(Function));
		expect(loading).toEqual([true, false]);
	});

	it('error with notify:false → no toast, onError runs, loading off', () => {
		const { loader, handle, loading } = setup();
		const onError = vi.fn();
		loader.run(throwError(() => new Error('boom')), { action: 'cargar', onData: vi.fn(), onError, notify: false });
		expect(handle).not.toHaveBeenCalled();
		expect(onError).toHaveBeenCalled();
		expect(loading).toEqual([true, false]);
	});

	it('error with toast → fixed text via notify (not handle), onError runs before, loading off', () => {
		const { loader, handle, notify, loading } = setup();
		const order: string[] = [];
		const err = new Error('boom');
		const toast = { summary: 'Error', detail: 'No se pudo cargar los horarios' };
		notify.mockImplementationOnce((_e, _t, cleanup) => { order.push('notify'); cleanup?.(); });
		loader.run(throwError(() => err), { action: 'cargar', onData: vi.fn(), onError: () => order.push('onError'), toast });
		expect(notify).toHaveBeenCalledWith(err, toast, expect.any(Function));
		expect(handle).not.toHaveBeenCalled();
		expect(order).toEqual(['onError', 'notify']);
		expect(loading).toEqual([true, false]);
	});

	it('error with toast and notify:false → no toast at all, loading off', () => {
		const { loader, handle, notify, loading } = setup();
		loader.run(throwError(() => new Error('boom')), {
			action: 'cargar',
			onData: vi.fn(),
			notify: false,
			toast: { summary: 'Error', detail: 'x' },
		});
		expect(notify).not.toHaveBeenCalled();
		expect(handle).not.toHaveBeenCalled();
		expect(loading).toEqual([true, false]);
	});

	it('overlapping reload → old request neither writes data nor turns loading off', () => {
		const { loader, loading } = setup();
		const first$ = new Subject<string>();
		const second$ = new Subject<string>();
		const onData = vi.fn();
		loader.run(first$, { action: 'cargar', onData });
		loader.run(second$, { action: 'cargar', onData });

		first$.next('old');
		first$.complete();
		expect(onData).not.toHaveBeenCalled();
		expect(loading).toEqual([true, true]);

		second$.next('new');
		second$.complete();
		expect(onData).toHaveBeenCalledExactlyOnceWith('new');
		expect(loading).toEqual([true, true, false]);
	});

	it('destroy → in-flight response is not written', () => {
		const { loader, destroy } = setup();
		const source$ = new Subject<number>();
		const onData = vi.fn();
		loader.run(source$, { action: 'cargar', onData });
		destroy();
		source$.next(1);
		expect(onData).not.toHaveBeenCalled();
	});

	it('cancel → in-flight dropped, loading off', () => {
		const { loader, loading } = setup();
		const source$ = new Subject<number>();
		const onData = vi.fn();
		loader.run(source$, { action: 'cargar', onData });
		loader.cancel();
		source$.next(1);
		expect(onData).not.toHaveBeenCalled();
		expect(loading).toEqual([true, false]);
	});
});
