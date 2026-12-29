import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Observable, of, throwError } from 'rxjs';

import { ErrorHandlerService } from '@core/services/error';
import { WalFacadeHelper } from '@core/services/wal';
import { EmailOutboxLista } from '@data/models';

import { EmailOutboxApiService } from '@features/intranet/pages/admin/email-outbox-shared';
import { EmailOutboxDeleteFacade } from './email-outbox-delete.facade';
import { EmailOutboxStore } from './email-outbox.store';

interface WalCfg {
	http$: () => Observable<number>;
	onCommit: (r: number) => void;
	onError: (e: unknown) => void;
}

describe('EmailOutboxDeleteFacade', () => {
	const item = { id: 7, destinatario: 'a@b.com', estado: 'SENT' } as EmailOutboxLista;
	let api: { eliminar: ReturnType<typeof vi.fn> };
	let store: EmailOutboxStore;
	let errorHandler: { showSuccess: ReturnType<typeof vi.fn>; showWarning: ReturnType<typeof vi.fn>; showError: ReturnType<typeof vi.fn> };
	let facade: EmailOutboxDeleteFacade;

	beforeEach(() => {
		api = { eliminar: vi.fn().mockReturnValue(of(1)) };
		errorHandler = { showSuccess: vi.fn(), showWarning: vi.fn(), showError: vi.fn() };
		TestBed.configureTestingModule({
			providers: [
				EmailOutboxDeleteFacade,
				EmailOutboxStore,
				{ provide: EmailOutboxApiService, useValue: api },
				{ provide: ErrorHandlerService, useValue: errorHandler },
				{
					provide: WalFacadeHelper,
					useValue: {
						execute: (cfg: WalCfg) => cfg.http$().subscribe({ next: (r) => cfg.onCommit(r), error: (e) => cfg.onError(e) }),
					},
				},
			],
		});
		store = TestBed.inject(EmailOutboxStore);
		store.setItems([item, { ...item, id: 8 }]);
		facade = TestBed.inject(EmailOutboxDeleteFacade);
	});

	it('quita la fila de la lista solo cuando el servidor confirma', () => {
		facade.eliminar(item);

		expect(api.eliminar).toHaveBeenCalledWith([7]);
		expect(store.items().map((i) => i.id)).toEqual([8]);
		expect(errorHandler.showSuccess).toHaveBeenCalled();
	});

	it('si el servidor no borró nada (0), conserva la fila y avisa', () => {
		api.eliminar.mockReturnValue(of(0));

		facade.eliminar(item);

		expect(store.items().map((i) => i.id)).toEqual([7, 8]);
		expect(errorHandler.showWarning).toHaveBeenCalled();
	});

	it('si falla la petición, conserva la fila y muestra el error', () => {
		api.eliminar.mockReturnValue(throwError(() => new Error('boom')));

		facade.eliminar(item);

		expect(store.items().map((i) => i.id)).toEqual([7, 8]);
		expect(errorHandler.showError).toHaveBeenCalled();
	});
});
