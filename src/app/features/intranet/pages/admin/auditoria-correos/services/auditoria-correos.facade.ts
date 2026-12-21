import { DestroyRef, Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';

import { createLoader, facadeErrorHandler, resolveErrorMessage } from '@core/helpers';
import { ErrorHandlerService } from '@core/services/error';

import { AuditoriaCorreoAsistenciaDto, TipoOrigenAuditoria } from '../models';
import { AuditoriaCorreosService } from './auditoria-correos.service';
import { AuditoriaCorreosStore } from './auditoria-correos.store';

@Injectable({ providedIn: 'root' })
export class AuditoriaCorreosFacade {
	// #region Dependencias
	private readonly api = inject(AuditoriaCorreosService);
	private readonly store = inject(AuditoriaCorreosStore);
	private readonly errorHandler = inject(ErrorHandlerService);
	private readonly router = inject(Router);
	private readonly loader = createLoader({
		tag: 'AuditoriaCorreosFacade',
		destroyRef: inject(DestroyRef),
		errHandler: facadeErrorHandler({ tag: 'AuditoriaCorreosFacade', errorHandler: this.errorHandler }),
		setLoading: (loading) => this.store.setLoading(loading),
	});
	// #endregion

	// #region Estado expuesto
	readonly vm = this.store.vm;
	// #endregion

	// #region Carga de datos
	loadAuditoria(onSuccess?: () => void): void {
		if (this.store.loading()) return;

		this.store.setError(null);

		// Toast propio (título + sugerencia), distinto del de `facadeErrorHandler`: se conserva tal cual.
		this.loader.run(this.api.listar(), {
			action: 'cargar auditoría',
			onData: (items) => {
				this.store.setItems(items);
				this.store.setTableReady(true);
				onSuccess?.();
			},
			onError: (err) => {
				// Sin esto un fallo se leería como «no hay correos inválidos» (INV-S07).
				this.store.setError('No se pudo cargar la validación de datos.');
				this.store.setTableReady(true);
				this.errorHandler.showError(
					resolveErrorMessage(err, 'No se pudo cargar la validación de datos'),
					'Intenta refrescar. Si el problema persiste, revisa la consola.',
				);
			},
			notify: false,
		});
	}

	refresh(onSuccess?: () => void): void {
		this.loadAuditoria(onSuccess);
	}
	// #endregion

	// #region Filtros
	setFilterTipo(tipo: TipoOrigenAuditoria | null): void {
		this.store.setFilterTipo(tipo);
	}

	setSearchTerm(term: string): void {
		this.store.setSearchTerm(term);
	}

	clearFilters(): void {
		this.store.clearFilters();
	}
	// #endregion

	// #region Navegación
	/**
	 * Plan 43 Chat 2.1 (A13) / Brief 387: navega a `/admin/usuarios` con queryParams
	 * para auto-abrir el dialog de edición del usuario afectado. El DNI viene
	 * enmascarado del BE, así que pasamos `entidadId + tipoOrigen + nombreCompleto`
	 * para que el page destino haga el lookup por id+rol y abra el form
	 * (`openUserName` además pre-filtra el listado como ayuda visual).
	 */
	navegarAUsuario(item: AuditoriaCorreoAsistenciaDto): void {
		this.router.navigate(['/intranet/admin/usuarios'], {
			queryParams: {
				autoOpen: 'true',
				openUserId: item.entidadId,
				openUserRol: item.tipoOrigen,
				openUserName: item.nombreCompleto,
			},
		});
	}

	/**
	 * Brief 688: navega a Recipient View por `entidadId + tipoOrigen` (endpoint
	 * `recipient/by-entidad`), no por `correoActual` — evita cualquier problema
	 * de encoding/normalización del correo en la URL (`Educa.API` brief 687).
	 */
	navegarAHistorialCorreo(item: AuditoriaCorreoAsistenciaDto): void {
		this.router.navigate(['/intranet/admin/monitoreo/correos/persona/by-entidad'], {
			queryParams: {
				entidadId: item.entidadId,
				tipoOrigen: item.tipoOrigen,
			},
		});
	}
	// #endregion
}
