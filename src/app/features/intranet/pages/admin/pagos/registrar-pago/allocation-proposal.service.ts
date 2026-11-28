// #region Imports
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, type Observable, Subject, catchError, map, of, switchMap, tap, timer } from 'rxjs';

import { logger } from '@core/helpers';
import type { RepartoAplicacion, RepartoPropuesto } from '@data/models';
import { PagosApiService } from '../services/pagos-api.service';
import {
	ALLOCATION_DEBOUNCE_MS,
	type AllocationEdit,
	type AllocationInput,
	type AllocationStatus,
	type AllocationTrigger,
	type AppliedAllocation,
	allocationKey,
	allocationStatus,
} from './allocation.logic';
import { toSoles } from './registrar-pago.logic';
// #endregion

interface AllocationRequest {
	input: AllocationInput;
	key: string;
	immediate: boolean;
}

/** Pedido terminado: la propuesta del servidor, o `null` si falló. */
interface AllocationResult {
	request: AllocationRequest;
	proposal: RepartoPropuesto | null;
}

/**
 * Pedidos de reparto de «Registrar pago» (A1-P11). Servicio con alcance de componente, como `StudentAccountService`: es
 * la fuente del reparto en pantalla y no decide cuándo se puede pedir (eso lo decide `RegistrarPagoFacade`).
 * - Un solo stream: el debounce va dentro del `switchMap`, así cada pedido nuevo (o `null`) cancela a la vez la espera y
 *   la respuesta en vuelo del anterior. Una respuesta vieja nunca pisa a la nueva (T01).
 * - Cada propuesta guarda la entrada para la que se calculó; la página la compara con la entrada actual (T07).
 * - Sin pedidos repetidos: no se pide lo que ya está en pantalla, lo que ya se pidió ni lo que acaba de fallar. Lo
 *   fallido solo se vuelve a pedir a mano: nunca un reintento automático, tampoco tras un 429 (T02, T03).
 */
@Injectable()
export class AllocationProposalService {
	private readonly api = inject(PagosApiService);
	private readonly destroyRef = inject(DestroyRef);
	/** `null` cancela el pedido que espera o está en vuelo. */
	private readonly request$ = new Subject<AllocationRequest | null>();
	/** Pedido que espera o está en vuelo; `sent` dice si ya salió al servidor. */
	private pendingRequest: AllocationRequest | null = null;
	private sent = false;

	private readonly _applications = signal<RepartoAplicacion[]>([]);
	private readonly _applied = signal<AppliedAllocation | null>(null);
	private readonly _pending = signal(false);
	private readonly _failed = signal<AllocationInput | null>(null);
	private readonly _edited = signal(false);
	private readonly _editsDiscarded = signal(false);

	/** Lo que está en pantalla: la propuesta del servidor con lo que el cajero haya editado. */
	readonly applications = this._applications.asReadonly();
	/** La propuesta tal como llegó, con la entrada para la que se calculó. `null` sin propuesta. */
	readonly applied = this._applied.asReadonly();
	readonly surplus = computed(() => this._applied()?.proposal.sobrante ?? 0);
	/** Un pedido espera a que se deje de escribir o está en vuelo. */
	readonly pending = this._pending.asReadonly();
	/** Entrada del último pedido que falló (`null` si no falló). El reparto anterior queda a la vista. */
	readonly failed = this._failed.asReadonly();
	/** El cajero cambió algún importe: ninguna propuesta automática lo reemplaza. */
	readonly edited = this._edited.asReadonly();
	/** Se borró un reparto editado porque cambiaron los alumnos marcados: la página lo avisa. */
	readonly editsDiscarded = this._editsDiscarded.asReadonly();

	constructor() {
		this.request$
			.pipe(
				switchMap((request) => (request === null ? EMPTY : this.send(request))),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe((result) => this.apply(result));
	}

	/**
	 * Pide la propuesta para `input` y devuelve si arrancó un pedido. `auto` y `now` no piden lo ya pedido, lo que está en
	 * pantalla ni lo que acaba de fallar; en los dos últimos casos, lo que esperaba para otra entrada se cancela, porque
	 * la entrada actual es esta. `now` adelanta el mismo pedido si aún esperaba. `forced` pide siempre.
	 */
	request(input: AllocationInput, trigger: AllocationTrigger): boolean {
		const key = allocationKey(input);
		if (trigger !== 'forced') {
			if (this.pendingRequest?.key === key && (trigger === 'auto' || this.sent)) return false;
			const failed = this._failed();
			const applied = this._applied();
			if ((failed && allocationKey(failed) === key) || (applied && allocationKey(applied.input) === key)) {
				this.cancel();
				return false;
			}
		}
		if (trigger === 'forced') this._editsDiscarded.set(false);
		const request: AllocationRequest = { input, key, immediate: trigger !== 'auto' };
		// Antes de emitir: con una respuesta síncrona, `apply` corre dentro de `next`.
		this.pendingRequest = request;
		this.sent = false;
		this._pending.set(true);
		this.request$.next(request);
		return true;
	}

	/** Cancela el pedido que espera o está en vuelo. El reparto en pantalla no cambia. */
	cancel(): void {
		if (!this.pendingRequest) return;
		this.pendingRequest = null;
		this._pending.set(false);
		this.request$.next(null);
	}

	/**
	 * Sin reparto: cancela lo pendiente y olvida la propuesta, el fallo y las ediciones, así volver a la misma entrada la
	 * pide de nuevo. Con `noticeIfEdited`, si lo borrado estaba editado queda el aviso para el cajero.
	 */
	clear(noticeIfEdited = false): void {
		const discarded = noticeIfEdited && this._edited();
		this.cancel();
		this._applications.set([]);
		this._applied.set(null);
		this._failed.set(null);
		this._edited.set(false);
		this._editsDiscarded.set(discarded);
	}

	/** El reparto en pantalla frente a la entrada actual del formulario (`null` si está incompleta) y los marcados. */
	status(current: AllocationInput | null, marked: ReadonlySet<number>): AllocationStatus {
		return allocationStatus({
			applications: this._applications(),
			applied: this._applied()?.input ?? null,
			surplus: this.surplus(),
			failed: this._failed(),
			pending: this._pending(),
			edited: this._edited(),
			current,
			marked,
		});
	}

	/** El cajero cambia un importe. Manda sobre cualquier propuesta pendiente, que se cancela para no pisarlo (T07). */
	edit({ index, field, value }: AllocationEdit): void {
		this.cancel();
		this._applications.update((apps) => apps.map((a, i) => (i === index ? { ...a, [field]: Math.max(0, value) } : a)));
		this._edited.set(true);
		this._failed.set(null);
		this._editsDiscarded.set(false);
	}

	private send(request: AllocationRequest): Observable<AllocationResult> {
		const wait$ = request.immediate ? of(request) : timer(ALLOCATION_DEBOUNCE_MS).pipe(map(() => request));
		const { amountCents, paymentDate, studentIds } = request.input;
		return wait$.pipe(
			tap(() => {
				if (request === this.pendingRequest) this.sent = true;
			}),
			switchMap(() =>
				this.api.proponerReparto(toSoles(amountCents), paymentDate, [...studentIds]).pipe(
					map((proposal): AllocationResult => ({ request, proposal })),
					// Dentro del pedido: un error no corta el stream y los pedidos siguientes funcionan.
					catchError((err: unknown) => {
						logger.error('[AllocationProposalService] Error al proponer el reparto', err);
						return of<AllocationResult>({ request, proposal: null });
					}),
				),
			),
		);
	}

	private apply({ request, proposal }: AllocationResult): void {
		if (request !== this.pendingRequest) return;
		this.pendingRequest = null;
		this._pending.set(false);
		if (!proposal) {
			this._failed.set(request.input);
			return;
		}
		this._applications.set(proposal.aplicaciones);
		this._applied.set({ input: request.input, proposal });
		this._failed.set(null);
		this._edited.set(false);
	}
}
