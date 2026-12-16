// #region Imports
import { Injectable, inject, signal } from '@angular/core';

import { logger } from '@core/helpers';
import type { GenerarCargosPayload, MatriculadoSinCargoFila, VistaPreviaGeneracion } from '@data/models';
import { PagosApiService } from '../services/pagos-api.service';
import { type ErrorHttpLike, mensajeDeError, vistaPreviaDesactualizada } from '../utils/carga-inicial.logic';
// #endregion

/** Un salón no supera esta cantidad de alumnos: se trae entero al desplegarlo. */
const ALUMNOS_POR_SALON = 100;

/** «Matriculados sin cargo» por salón: alumnos al desplegar y generación de cargos del salón (vista previa → confirmar). */
@Injectable()
export class ConsistenciaSalonesFacade {
	private readonly api = inject(PagosApiService);

	readonly alumnos = signal<MatriculadoSinCargoFila[] | null>(null);
	readonly errorAlumnos = signal(false);
	readonly vistaPrevia = signal<VistaPreviaGeneracion | null>(null);
	readonly calculando = signal(false);
	readonly generando = signal(false);
	readonly error = signal<string | null>(null);

	private pedidoAlumnos = 0;
	private pedidoPrevia = 0;

	cargarAlumnos(salonId: number): void {
		const pedido = ++this.pedidoAlumnos;
		this.alumnos.set(null);
		this.errorAlumnos.set(false);
		this.api.matriculadosSinCargo({ buscar: '', salonId, page: 1, pageSize: ALUMNOS_POR_SALON }).subscribe({
			next: (data) => {
				if (pedido === this.pedidoAlumnos) this.alumnos.set(data.filas.data);
			},
			error: (err: unknown) => {
				logger.error('[ConsistenciaSalonesFacade] Error al cargar el salón', err);
				if (pedido === this.pedidoAlumnos) this.errorAlumnos.set(true);
			},
		});
	}

	previsualizar(payload: GenerarCargosPayload, aviso: string | null = null): void {
		const pedido = ++this.pedidoPrevia;
		this.vistaPrevia.set(null);
		this.error.set(aviso);
		if (!payload.conceptos?.length) {
			this.calculando.set(false);
			return;
		}
		this.calculando.set(true);
		this.api.vistaPreviaGeneracion(payload).subscribe({
			next: (vp) => {
				if (pedido !== this.pedidoPrevia) return;
				this.vistaPrevia.set(vp);
				this.calculando.set(false);
			},
			error: (err: ErrorHttpLike) => {
				if (pedido !== this.pedidoPrevia) return;
				logger.error('[ConsistenciaSalonesFacade] Error en la vista previa', err);
				this.error.set(mensajeDeError(err, 'vista-previa'));
				this.calculando.set(false);
			},
		});
	}

	generar(payload: GenerarCargosPayload, alTerminar: () => void): void {
		const vp = this.vistaPrevia();
		if (!vp || this.generando()) return;
		this.generando.set(true);
		this.error.set(null);
		this.api.generarCargos(payload, vp.aCrear).subscribe({
			next: () => {
				this.generando.set(false);
				alTerminar();
			},
			error: (err: ErrorHttpLike) => {
				logger.error('[ConsistenciaSalonesFacade] Error al generar los cargos', err);
				this.generando.set(false);
				const mensaje = mensajeDeError(err, 'generar');
				if (vistaPreviaDesactualizada(err) || err.status === 0) this.previsualizar(payload, mensaje);
				else this.error.set(mensaje);
			},
		});
	}
}
