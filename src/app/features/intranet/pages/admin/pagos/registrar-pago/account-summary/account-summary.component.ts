// #region Imports
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { EstadoCuenta } from '@data/models';
import { EduButton } from '@edu-ui';
import { summarizeAccount } from '../student-account.logic';
// #endregion

/**
 * Lo que debe el alumno que paga, en cuanto se lo elige (A1-P01): la deuda vencida y sus cuotas, o el pendiente
 * total, y los cargos «por confirmar» solo contados (con un enlace para confirmarlos), nunca con su monto (INV-PG14). Informa sin bloquear: si la lectura
 * falla, el pago se registra igual. Una sola región `role="status"` (cortés): cambiar de alumno no interrumpe al lector
 * de pantalla como lo haría un `role="alert"`.
 */
@Component({
	selector: 'app-account-summary',
	standalone: true,
	imports: [RouterLink, EduButton],
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<p class="account__line" [class.account__line--debt]="hasDebt()" role="status" data-testid="resumen-cuenta">
			@if (loading()) {
				Leyendo el estado de cuenta…
			} @else if (stale()) {
				Actualizando el estado de cuenta…
			} @else if (failed()) {
				No se pudo leer lo que debe el alumno. Puedes registrar el pago igual.
			} @else if (ready(); as resumen) {
				{{ resumen.text }}
			}
		</p>
		@if (ready(); as resumen) {
			@if (resumen.pendingConfirmation > 0) {
				<p class="account__confirm" data-testid="cargos-por-confirmar">
					{{ textoPorConfirmar() }}: no se cobran aquí.
					<a routerLink="/intranet/admin/pagos/sin-dato" data-testid="confirmar-cargos">Confirmarlos</a>
				</p>
			}
		}
		@if (ready()?.missingParameters) {
			<p class="account__hint">
				Faltan los parámetros de cobranza de algún año: no se calcula recargo ni deuda de esos cargos.
			</p>
		}
		<div class="account__actions">
			@if (showUseAmount()) {
				<edu-button
					label="Usar este monto"
					size="small"
					[outlined]="true"
					[disabled]="disabled()"
					(click)="emitAmount()"
				/>
			}
			<a
				[routerLink]="['/intranet/admin/pagos/estado-cuenta', studentId()]"
				target="_blank"
				rel="opener"
				data-testid="ver-estado-cuenta-resumen"
			>
				Ver estado de cuenta (se abre en otra pestaña)
			</a>
		</div>
	`,
	styleUrl: './account-summary.component.scss',
})
export class AccountSummaryComponent {
	readonly studentId = input.required<number>();
	readonly account = input<EstadoCuenta | null>(null);
	readonly loading = input(false);
	/** Hay cifras, pero de antes del último pago: no se muestran ni se usan hasta releerlas (T14). */
	readonly stale = input(false);
	readonly failed = input(false);
	/** `false` en un cobro rápido: el monto ya es el del concepto elegido, y la deuda lo pisaría (T12). */
	readonly offerAmount = input(true);
	/** Mientras se guarda el pago no cambia el monto. */
	readonly disabled = input(false);

	/** Llenar el monto del pago con la deuda vencida. */
	readonly useAmount = output<number>();

	/** Resumen a la vista: solo con la cuenta al día (nunca mientras carga, se relee o tras un fallo). */
	protected readonly ready = computed(() => {
		const account = this.account();
		return account && !this.loading() && !this.stale() && !this.failed() ? summarizeAccount(account) : null;
	});
	/** «7 cargos por confirmar» / «1 cargo por confirmar». */
	protected readonly textoPorConfirmar = computed(() => {
		const cantidad = this.ready()?.pendingConfirmation ?? 0;
		return `${cantidad} ${cantidad === 1 ? 'cargo por confirmar' : 'cargos por confirmar'}`;
	});
	protected readonly hasDebt = computed(() => (this.ready()?.overdueDebt ?? 0) > 0);
	protected readonly showUseAmount = computed(() => this.offerAmount() && this.hasDebt());

	protected emitAmount(): void {
		const summary = this.ready();
		if (this.disabled() || !summary || summary.overdueDebt <= 0) return;
		this.useAmount.emit(summary.overdueDebt);
	}
}
