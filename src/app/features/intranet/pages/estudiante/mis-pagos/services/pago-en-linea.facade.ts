import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { type Subscription } from 'rxjs';

import {
	type ErrorFichaRequerida,
	type FaltanteFichaEstudiante,
	faltantesEstudianteDe,
} from '@shared/utils';
import type { IntentoPago, IntentoPagoEstado, MedioPago } from '@data/models';
import type { ErrorHttp } from '../mis-pagos.logic';
import { type TipoErrorIntento, clasificarErrorIntento } from '../pago-en-linea.logic';
import { PASARELA_CHECKOUT, type ResultadoCliente } from '../pasarela/pasarela-checkout';
import { MisPagosApiService } from './mis-pagos-api.service';

export type FasePago =
	| 'seleccion'
	| 'iniciando'
	| 'confirmarTotal'
	| 'pendiente'
	| 'aprobado'
	| 'rechazado'
	| 'revision'
	| 'errorRed';

/** Primeros 2 min cada 3 s; luego cada 10 s hasta los 10 min. Después se detiene y ofrece «Actualizar». */
const CADA_RAPIDO_MS = 3_000;
const CADA_LENTO_MS = 10_000;
const FIN_RAPIDO_MS = 2 * 60_000;
const FIN_TOTAL_MS = 10 * 60_000;

export interface PedidoPago {
	cargoIds: number[];
	medio: MedioPago;
	totalEsperado: number;
}

/**
 * Máquina de estados del pago en línea (xrepo-126 F5). Se provee a nivel de componente, **separada** de
 * `MisPagosFacade` y con flags propios (`consultando`), para no pisar su `loading`.
 *
 * Reglas: nada se marca «aprobado» por lo que diga el navegador, solo por `APROBADO` del BE (INV-PG24); la clave de
 * idempotencia se genera una vez por intento del usuario y se reusa en el reintento de red; sin WAL ni cola.
 */
@Injectable()
export class PagoEnLineaFacade {
	private readonly api = inject(MisPagosApiService);
	private readonly pasarela = inject(PASARELA_CHECKOUT);
	private readonly destroyRef = inject(DestroyRef);

	readonly fase = signal<FasePago>('seleccion');
	readonly intento = signal<IntentoPago | null>(null);
	/** Texto para la persona cuando se vuelve a `seleccion` o `errorRed` tras un fallo. */
	readonly aviso = signal<string | null>(null);
	readonly tipoError = signal<TipoErrorIntento | null>(null);
	/**
	 * `FICHA_FIRMA_REQUERIDA` (INV-PG29): año y periodo de las fichas sin firmar. `null` = el último rechazo fue otro.
	 * Vacía = el servidor no dio filas usables: el aviso dice solo que falta firmar. Se limpia con el aviso.
	 */
	readonly faltantesFicha = signal<FaltanteFichaEstudiante[] | null>(null);
	readonly consultando = signal(false);
	/** El polling llegó a los 10 min sin respuesta final. */
	readonly detenido = signal(false);
	/** Total que calculó el servidor cuando difiere del que vio la persona. */
	readonly totalDelServidor = signal<number | null>(null);

	private clave: string | null = null;
	private pedido: PedidoPago | null = null;
	private timer: ReturnType<typeof setTimeout> | null = null;
	private inicioPolling = 0;
	private consulta: Subscription | null = null;
	private alCambiarCuenta: () => void = () => {};

	constructor() {
		this.destroyRef.onDestroy(() => this.detenerPolling());
	}

	/** El componente enlaza aquí el refresco de `estado-cuenta`: tras aprobar o cuando las cuotas cambiaron. */
	alRefrescarCuenta(fn: () => void): void {
		this.alCambiarCuenta = fn;
	}

	iniciar(pedido: PedidoPago): void {
		this.detenerPolling();
		this.pedido = pedido;
		this.clave = crypto.randomUUID();
		this.enviar();
	}

	/** Tras un error de red en el `POST`: **misma** clave, así el servidor no crea dos intentos. */
	reintentarInicio(): void {
		if (!this.pedido || !this.clave) return;
		this.enviar();
	}

	/** Tras un rechazo: clave nueva. */
	volverAIntentar(): void {
		this.detenerPolling();
		this.clave = null;
		this.intento.set(null);
		this.limpiarAviso();
		this.fase.set('seleccion');
	}

	/** La persona acepta el total que calculó el servidor. */
	confirmarTotal(): void {
		const intento = this.intento();
		if (intento) void this.entregarALaPasarela(intento);
	}

	/** «Actualizar» tras el corte del polling, o consulta manual. */
	actualizar(): void {
		if (!this.intento()) return;
		this.detenido.set(false);
		this.inicioPolling = Date.now();
		this.consultar();
	}

	cerrar(): void {
		this.detenerPolling();
		this.fase.set('seleccion');
		this.intento.set(null);
		this.clave = null;
		this.pedido = null;
		this.limpiarAviso();
	}

	// #region Interno
	private enviar(): void {
		const pedido = this.pedido;
		const clave = this.clave;
		if (!pedido || !clave) return;
		this.limpiarAviso();
		this.fase.set('iniciando');

		this.api
			.iniciarIntento({ cargoIds: pedido.cargoIds, medio: pedido.medio }, clave)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (intento) => this.alIniciar(intento, pedido),
				error: (err: ErrorHttp) => this.alFallarInicio(err),
			});
	}

	private alIniciar(intento: IntentoPago, pedido: PedidoPago): void {
		this.intento.set(intento);
		// El monto del servidor manda: si difiere de lo que vio la persona, se avisa y no se cobra sin otra confirmación.
		if (Math.round(intento.monto * 100) !== Math.round(pedido.totalEsperado * 100)) {
			this.totalDelServidor.set(intento.monto);
			this.fase.set('confirmarTotal');
			return;
		}
		void this.entregarALaPasarela(intento);
	}

	private async entregarALaPasarela(intento: IntentoPago): Promise<void> {
		this.totalDelServidor.set(null);
		let resultado: ResultadoCliente;
		try {
			resultado = await this.pasarela.iniciar(intento);
		} catch {
			resultado = 'falloLocal';
		}
		if (resultado === 'enviado') {
			this.fase.set('pendiente');
			this.empezarPolling();
			return;
		}
		// El intento ya existe en el servidor: si vuelve a pagar, `PAGO_INTENTO_EN_CURSO` lo retoma en `pendiente`.
		this.clave = null;
		this.fase.set('seleccion');
		this.aviso.set(
			resultado === 'cancelado'
				? 'Cancelaste el pago. Puedes intentarlo de nuevo.'
				: 'No se pudo abrir el pago. Inténtalo de nuevo.',
		);
	}

	private alFallarInicio(err: ErrorHttp): void {
		const clasificado = clasificarErrorIntento(err);
		this.tipoError.set(clasificado.tipo);

		switch (clasificado.tipo) {
			case 'red':
				// Misma clave: no pagar de nuevo hasta saber si el primer envío llegó.
				this.aviso.set(clasificado.texto);
				this.fase.set('errorRed');
				return;
			case 'enCurso':
				this.retomarIntentoEnCurso(clasificado.texto);
				return;
			case 'fichaFirma':
				// 4xx de negocio: no se reintenta. Clave nueva, y el botón de pagar sigue disponible tras el aviso.
				this.clave = null;
				this.faltantesFicha.set(faltantesEstudianteDe(err as ErrorFichaRequerida));
				this.fase.set('seleccion');
				return;
			case 'cuotasCambiaron':
				this.clave = null;
				this.aviso.set(clasificado.texto);
				this.fase.set('seleccion');
				this.alCambiarCuenta();
				return;
			default:
				this.clave = null;
				this.aviso.set(clasificado.texto || null);
				this.fase.set('seleccion');
		}
	}

	/** 409: ya hay un intento sin resolver; se sigue ese en vez de crear otro. */
	private retomarIntentoEnCurso(texto: string): void {
		this.api
			.intentosEnCurso()
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (lista) => {
					const intento = lista[0];
					this.aviso.set(texto);
					if (!intento) {
						this.clave = null;
						this.fase.set('seleccion');
						return;
					}
					this.intento.set(intento);
					this.fase.set('pendiente');
					this.empezarPolling();
				},
				error: () => {
					this.aviso.set(texto);
					this.fase.set('seleccion');
				},
			});
	}

	private empezarPolling(): void {
		this.detenido.set(false);
		this.inicioPolling = Date.now();
		this.programar();
	}

	private programar(): void {
		const transcurrido = Date.now() - this.inicioPolling;
		if (transcurrido >= FIN_TOTAL_MS) {
			this.detenido.set(true);
			return;
		}
		const espera = transcurrido < FIN_RAPIDO_MS ? CADA_RAPIDO_MS : CADA_LENTO_MS;
		this.timer = setTimeout(() => this.consultar(), espera);
	}

	private consultar(): void {
		const intento = this.intento();
		if (!intento) return;
		this.consulta?.unsubscribe();
		this.consultando.set(true);

		this.consulta = this.api
			.consultarIntento(intento.intentoId)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (estado) => {
					this.consultando.set(false);
					this.aplicarEstado(estado);
				},
				// Error al consultar: reintento silencioso hasta el corte; «Actualizar» queda disponible.
				error: () => {
					this.consultando.set(false);
					this.programar();
				},
			});
	}

	private aplicarEstado(estado: IntentoPagoEstado): void {
		switch (estado.estado) {
			case 'APROBADO':
				this.detenerPolling();
				this.fase.set('aprobado');
				this.alCambiarCuenta();
				return;
			case 'RECHAZADO':
				this.detenerPolling();
				this.fase.set('rechazado');
				return;
			case 'REVISION':
				this.detenerPolling();
				this.fase.set('revision');
				return;
			default:
				this.programar();
		}
	}

	private detenerPolling(): void {
		if (this.timer) clearTimeout(this.timer);
		this.timer = null;
		this.consulta?.unsubscribe();
		this.consulta = null;
		this.consultando.set(false);
	}

	private limpiarAviso(): void {
		this.aviso.set(null);
		this.faltantesFicha.set(null);
		this.tipoError.set(null);
		this.totalDelServidor.set(null);
		this.detenido.set(false);
	}
	// #endregion
}
