import { Injectable, inject } from '@angular/core';
import { logger, resolveErrorMessage } from '@core/helpers';
import { ErrorHandlerService } from '@core/services/error';
import { WalFacadeHelper } from '@core/services/wal';
import { environment } from '@config/environment';
import { EmailOutboxLista } from '@data/models';

import { EmailOutboxApiService } from '@features/intranet/pages/admin/email-outbox-shared';
import { EmailOutboxStore } from './email-outbox.store';

const OUTBOX_BASE = `${environment.apiUrl}/api/sistema/email-outbox`;

/**
 * Borrado manual de un correo de la bandeja (solo SENT/FAILED; el backend omite los pendientes).
 *
 * **Nota sobre consistencia**: `server-confirmed` por diseño. Es un borrado definitivo (la fila y sus
 * intentos manuales) y es el servidor quien decide si procede según el estado del correo en ese momento
 * (un PENDING/PROCESSING no se borra). Un rollback local no puede reconstruir la fila borrada, así que no
 * se simula el borrado: la fila sale de la lista solo cuando el servidor confirma.
 */
@Injectable({ providedIn: 'root' })
export class EmailOutboxDeleteFacade {
	private readonly api = inject(EmailOutboxApiService);
	private readonly store = inject(EmailOutboxStore);
	private readonly wal = inject(WalFacadeHelper);
	private readonly errorHandler = inject(ErrorHandlerService);

	eliminar(item: EmailOutboxLista): void {
		this.wal.execute({
			operation: 'CUSTOM',
			resourceType: 'email-outbox',
			resourceId: item.id,
			endpoint: OUTBOX_BASE,
			method: 'DELETE',
			payload: [item.id],
			consistencyLevel: 'server-confirmed',
			http$: () => this.api.eliminar([item.id]),
			onCommit: (eliminados) => {
				if (eliminados && eliminados > 0) {
					this.store.removeItem(item.id);
					this.errorHandler.showSuccess('Correo eliminado', `Se eliminó el correo a ${item.destinatario}.`);
				} else {
					this.errorHandler.showWarning('No se eliminó', 'El correo ya no existe o sigue en proceso de envío.');
				}
			},
			onError: (err) => {
				logger.error('[EmailOutboxDeleteFacade] Error al eliminar', err);
				this.errorHandler.showError(
					'Error al eliminar',
					resolveErrorMessage(err, `No se pudo eliminar el correo a ${item.destinatario}.`),
				);
			},
		});
	}
}
