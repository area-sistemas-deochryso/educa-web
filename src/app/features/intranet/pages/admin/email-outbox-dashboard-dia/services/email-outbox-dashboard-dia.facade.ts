import { HttpErrorResponse } from '@angular/common/http';
import { DestroyRef, inject, Injectable } from '@angular/core';
import { catchError, forkJoin, of } from 'rxjs';

import { createLoader, facadeErrorHandler, logger } from '@core/helpers';
import { ErrorHandlerService } from '@core/services/error';

import { DashboardDiaErrorCode, EmailOutboxDashboardDiaService } from '@features/intranet/pages/admin/email-outbox-shared';
import { EmailOutboxDashboardDiaStore } from './email-outbox-dashboard-dia.store';

@Injectable({ providedIn: 'root' })
export class EmailOutboxDashboardDiaFacade {
	// #region Dependencias
	private api = inject(EmailOutboxDashboardDiaService);
	private store = inject(EmailOutboxDashboardDiaStore);
	private loader = createLoader({
		tag: 'DashboardDiaFacade',
		destroyRef: inject(DestroyRef),
		errHandler: facadeErrorHandler({ tag: 'DashboardDiaFacade', errorHandler: inject(ErrorHandlerService) }),
		setLoading: (loading) => this.store.setLoading(loading),
	});
	// #endregion

	// #region Estado expuesto
	readonly vm = this.store.vm;
	// #endregion

	// #region Comandos
	loadData(): void {
		this.store.setError(null);

		const fecha = this.store.fechaConsulta() ?? undefined;
		// Para el listado de fallos necesitamos la fecha concreta; si el caller no
		// seleccionó una, usamos "hoy Lima" calculada en el cliente (el BE hará lo
		// propio para el dashboard). Es consistente con el p-datepicker maxDate.
		const fechaParaFallos = fecha ?? this.hoyLimaIso();

		const source$ = forkJoin({
			dto: this.api.obtenerDashboardDia(fecha),
			fallosDia: this.api.listarFallosDia(fechaParaFallos).pipe(catchError((err) => {
				logger.warn('[DashboardDia] listarFallosDia failed — degraded', err?.status);
				return of([]);
			})),
			fallosPorSender: this.api.obtenerFallosPorSender(fecha).pipe(catchError((err) => {
				logger.warn('[DashboardDia] obtenerFallosPorSender failed — degraded', err?.status);
				return of([]);
			})),
		});

		// Cambiar de fecha con una carga en vuelo la cancela: la respuesta vieja no pisa la nueva.
		this.loader.run(source$, {
			action: 'cargar dashboard del día',
			onData: ({ dto, fallosDia, fallosPorSender }) => {
				this.store.setDto(dto);
				this.store.setFallosDia(fallosDia);
				this.store.setFallosPorSender(fallosPorSender);
			},
			onError: (err) => this.store.setError(this.extractErrorCode(err) ?? 'UNKNOWN'),
		});
	}

	private hoyLimaIso(): string {
		// Lima es UTC-5 constante (sin DST). Convertimos "ahora" a componentes Lima.
		const now = new Date();
		const limaMs = now.getTime() + (now.getTimezoneOffset() - 300) * 60_000;
		const lima = new Date(limaMs);
		const y = lima.getUTCFullYear();
		const m = String(lima.getUTCMonth() + 1).padStart(2, '0');
		const d = String(lima.getUTCDate()).padStart(2, '0');
		return `${y}-${m}-${d}`;
	}

	refresh(): void {
		this.loadData();
	}

	setFecha(fecha: string | null): void {
		this.store.setFechaConsulta(fecha);
		this.loadData();
	}
	// #endregion

	// #region Error mapping
	private extractErrorCode(err: unknown): DashboardDiaErrorCode | null {
		if (!(err instanceof HttpErrorResponse)) return null;
		if (err.status !== 400) return null;
		const code = (err.error as { errorCode?: string } | null)?.errorCode;
		if (
			code === 'FECHA_FORMATO_INVALIDO' ||
			code === 'FECHA_FUTURA_INVALIDA' ||
			code === 'FECHA_DEMASIADO_ANTIGUA'
		) {
			return code;
		}
		return null;
	}

	// #endregion
}
