// #region Imports
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, type Observable, Subject, catchError, map, merge, of, switchMap } from 'rxjs';

import { logger } from '@core/helpers';
import type { EstadoCuenta } from '@data/models';
import { PagosApiService } from '../services/pagos-api.service';
import type { PaymentReceipt, ReceiptAccounts, ReceiptSnapshot } from './payment-receipt.logic';
import { StudentAccountService } from './student-account.service';
// #endregion

/** Relectura terminada de un alumno cubierto: su cuenta, o `null` si falló. */
interface CoveredRead {
	paymentId: number;
	studentId: number;
	account: EstadoCuenta | null;
}

/**
 * Pantalla de éxito de «Registrar pago» (A1-P03). Servicio con alcance de componente, como `StudentAccountService`: no
 * decide nada del pago, solo guarda su recibo y lo que se releyó después.
 * - El recibo es la instantánea tomada al enviar, confirmada con el id del servidor (T10).
 * - Para marcar «(parcial)» relee en paralelo la cuenta de cada alumno cubierto además del que paga; el fallo de una no
 *   toca a las demás. La del pagador no se lee acá: es la relectura de `StudentAccountService` (una sola lectura).
 * - Cerrar el recibo cancela las relecturas en vuelo: una respuesta tardía ya no aplica.
 */
@Injectable()
export class PaymentReceiptService {
	private readonly api = inject(PagosApiService);
	private readonly payerAccount = inject(StudentAccountService);
	private readonly destroyRef = inject(DestroyRef);
	/** `null` cancela las relecturas en vuelo. */
	private readonly reads$ = new Subject<PaymentReceipt | null>();

	private readonly _receipt = signal<PaymentReceipt | null>(null);
	private readonly _covered = signal<ReadonlyMap<number, EstadoCuenta | null>>(new Map());

	readonly receipt = this._receipt.asReadonly();
	/**
	 * Cuentas releídas tras el pago, por alumno: la del pagador, en cuanto llega su relectura, y las de los demás
	 * cubiertos. Ausente = todavía se lee; `null` = no se pudo leer. Nunca las cifras de antes del pago (T14).
	 */
	readonly accounts = computed<ReceiptAccounts>(() => {
		const receipt = this._receipt();
		if (!receipt) return new Map();
		const accounts = new Map(this._covered());
		if (!this.payerAccount.loading() && !this.payerAccount.stale()) {
			const account = this.payerAccount.account();
			accounts.set(receipt.payer.id, account?.estudianteId === receipt.payer.id ? account : null);
		}
		return accounts;
	});

	constructor() {
		this.reads$
			.pipe(
				switchMap((receipt) => (receipt === null ? EMPTY : merge(...this.readCovered(receipt)))),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe((read) => this.apply(read));
	}

	/** Muestra el recibo del pago recién registrado y relee la cuenta de los demás alumnos que cubrió. */
	open(snapshot: ReceiptSnapshot, paymentId: number): void {
		const receipt: PaymentReceipt = { ...snapshot, paymentId };
		this._covered.set(new Map());
		this._receipt.set(receipt);
		this.reads$.next(receipt);
	}

	/** Sin recibo: cancela las relecturas en vuelo. */
	clear(): void {
		this.reads$.next(null);
		this._receipt.set(null);
		this._covered.set(new Map());
	}

	/** Una lectura por alumno cubierto que no es el que paga, cada una con su propio manejo de error. */
	private readCovered(receipt: PaymentReceipt): Observable<CoveredRead>[] {
		const others = [...new Set(receipt.charges.map((c) => c.studentId))].filter((id) => id !== receipt.payer.id);
		return others.map((studentId) =>
			this.api.estadoCuenta(studentId).pipe(
				map((account): CoveredRead => ({ paymentId: receipt.paymentId, studentId, account })),
				catchError((err: unknown) => {
					logger.error('[PaymentReceiptService] Error al releer la cuenta de un alumno cubierto', err);
					return of<CoveredRead>({ paymentId: receipt.paymentId, studentId, account: null });
				}),
			),
		);
	}

	private apply(read: CoveredRead): void {
		if (read.paymentId !== this._receipt()?.paymentId) return;
		// Guarda de llegada: la cuenta de otro alumno no marca nada en este.
		const account = read.account?.estudianteId === read.studentId ? read.account : null;
		this._covered.update((accounts) => new Map(accounts).set(read.studentId, account));
	}
}
