// #region Imports
import { Injectable, inject, signal } from '@angular/core';

import { logger } from '@core/helpers';
import type { GenerarCargosAlumnoPayload, VistaPreviaGeneracion } from '@data/models';
import { PagosApiService } from '../services/pagos-api.service';
import { type ErrorHttpLike, mensajeDeError, vistaPreviaDesactualizada } from '../utils/carga-inicial.logic';
// #endregion

/** INV-PG26: vista previa y generación de los cargos de verano de un alumno. */
@Injectable()
export class VeranoFacade {
	private readonly api = inject(PagosApiService);

	readonly vistaPrevia = signal<VistaPreviaGeneracion | null>(null);
	readonly calculando = signal(false);
	readonly guardando = signal(false);
	readonly error = signal<string | null>(null);

	/** Descarta la respuesta de una vista previa que ya no corresponde a lo marcado. */
	private pedido = 0;

	calcular(payload: GenerarCargosAlumnoPayload, aviso: string | null = null): void {
		const pedido = ++this.pedido;
		this.vistaPrevia.set(null);
		this.error.set(aviso);
		// Sin meses marcados no se pide nada: el BE trataría la solicitud como matrícula.
		if (!payload.verano?.length) {
			this.calculando.set(false);
			return;
		}
		this.calculando.set(true);
		this.api.vistaPreviaGeneracionAlumno(payload).subscribe({
			next: (vp) => {
				if (pedido !== this.pedido) return;
				this.vistaPrevia.set(vp);
				this.calculando.set(false);
			},
			error: (err: ErrorHttpLike) => {
				if (pedido !== this.pedido) return;
				logger.error('[VeranoFacade] Error en la vista previa', err);
				this.error.set(mensajeDeError(err, 'vista-previa'));
				this.calculando.set(false);
			},
		});
	}

	generar(payload: GenerarCargosAlumnoPayload, alTerminar: () => void): void {
		const vp = this.vistaPrevia();
		if (!vp || this.guardando()) return;
		this.guardando.set(true);
		this.error.set(null);
		this.api.generarCargosAlumno(payload, vp.aCrear).subscribe({
			next: () => {
				this.guardando.set(false);
				alTerminar();
			},
			error: (err: ErrorHttpLike) => {
				logger.error('[VeranoFacade] Error al generar los cargos', err);
				this.guardando.set(false);
				const mensaje = mensajeDeError(err, 'generar');
				if (vistaPreviaDesactualizada(err) || err.status === 0) this.calcular(payload, mensaje);
				else this.error.set(mensaje);
			},
		});
	}
}
