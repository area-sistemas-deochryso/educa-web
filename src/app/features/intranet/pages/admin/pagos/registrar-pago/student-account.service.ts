// #region Imports
import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, catchError, map, of, switchMap } from 'rxjs';

import { logger } from '@core/helpers';
import type { EstadoCuenta } from '@data/models';
import { PagosApiService } from '../services/pagos-api.service';
// #endregion

/** Lectura terminada: la cuenta del alumno pedido, o `null` si falló. */
interface AccountRead {
	studentId: number;
	account: EstadoCuenta | null;
}

type AccountCallback = (account: EstadoCuenta | null) => void;

/**
 * Estado de cuenta del alumno que paga en «Registrar pago». Servicio con alcance de componente («Ephemeral / Scoped»
 * de architecture.md), no una facade: no decide nada del pago, solo es la fuente de esa cuenta. `RegistrarPagoFacade`
 * delega en él y el resumen lo lee; una facade no puede depender de otra (regla `facade-no-cross-facade`).
 * - Una sola lectura por alumno elegido: el resumen de lo que debe (A1-P01), el cobro rápido y «Cobrar inscripción»
 *   usan el mismo resultado. Dos lecturas por alumno gastarían el límite de pedidos del servidor.
 * - `switchMap` descarta la lectura de un alumno anterior, y una respuesta solo se aplica si es del alumno pedido.
 * - Tras un pago la cuenta queda desactualizada (`stale`) hasta que llega la relectura. Si la relectura falla se
 *   borran las cifras: nunca quedan a la vista las de antes del pago.
 */
@Injectable()
export class StudentAccountService {
	private readonly api = inject(PagosApiService);
	private readonly destroyRef = inject(DestroyRef);
	/** `null` cancela la lectura en vuelo. */
	private readonly read$ = new Subject<number | null>();
	private studentId: number | null = null;
	/** Lo que espera a la lectura en vuelo (el cobro rápido, «Cobrar inscripción»). Solo uno: el último manda. */
	private pending: AccountCallback | null = null;

	private readonly _account = signal<EstadoCuenta | null>(null);
	private readonly _loading = signal(false);
	private readonly _error = signal(false);
	private readonly _stale = signal(false);

	readonly account = this._account.asReadonly();
	/** Primera lectura del alumno: todavía no hay cifras. */
	readonly loading = this._loading.asReadonly();
	/** La última lectura falló: no hay cifras. No bloquea registrar el pago. */
	readonly error = this._error.asReadonly();
	/** Hay cifras, pero son de antes del último pago: la relectura está en camino. */
	readonly stale = this._stale.asReadonly();

	constructor() {
		this.read$
			.pipe(
				switchMap((studentId) =>
					studentId === null
						? EMPTY
						: this.api.estadoCuenta(studentId).pipe(
								map((account): AccountRead => ({ studentId, account })),
								catchError((err: unknown) => {
									logger.error('[StudentAccountService] Error al leer el estado de cuenta', err);
									return of<AccountRead>({ studentId, account: null });
								}),
							),
				),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe((read) => this.apply(read));
	}

	/** Lee la cuenta del alumno recién elegido. Descarta la anterior y lo que esperaba por ella. */
	load(studentId: number): void {
		this.studentId = studentId;
		this.pending = null;
		this._account.set(null);
		this._error.set(false);
		this._stale.set(false);
		this._loading.set(true);
		this.read$.next(studentId);
	}

	/** Relee la cuenta del alumno actual (tras un pago); mientras tanto la que hay queda `stale`. Sin alumno, nada. */
	refresh(): void {
		if (this.studentId === null) return;
		const hayCuenta = this._account() !== null;
		this._error.set(false);
		this._stale.set(hayCuenta);
		this._loading.set(!hayCuenta);
		this.read$.next(this.studentId);
	}

	/** Sin alumno elegido: cancela la lectura en vuelo y lo que esperaba por ella. */
	clear(): void {
		this.studentId = null;
		this.pending = null;
		this.read$.next(null);
		this._account.set(null);
		this._error.set(false);
		this._stale.set(false);
		this._loading.set(false);
	}

	/**
	 * Corre `callback` con la cuenta al día: al llegar la lectura en vuelo, o en el acto si no hay ninguna (`null` si la
	 * última falló). Nunca lee por su cuenta: reintentar es decisión de quien llama. Sin alumno no hace nada.
	 */
	whenReady(callback: AccountCallback): void {
		if (this.studentId === null) return;
		if (this._loading() || this._stale()) {
			this.pending = callback;
			return;
		}
		callback(this._account());
	}

	private apply(read: AccountRead): void {
		if (read.studentId !== this.studentId) return;
		// Guarda de llegada: nunca se muestra (ni se cobra sobre) la cuenta de otro alumno.
		const account = read.account?.estudianteId === read.studentId ? read.account : null;
		if (read.account && !account) {
			logger.error('[StudentAccountService] La cuenta recibida no es del alumno pedido', {
				pedido: read.studentId,
				recibida: read.account.estudianteId,
			});
		}
		this._account.set(account);
		this._error.set(account === null);
		this._stale.set(false);
		this._loading.set(false);
		const pending = this.pending;
		this.pending = null;
		pending?.(account);
	}
}
