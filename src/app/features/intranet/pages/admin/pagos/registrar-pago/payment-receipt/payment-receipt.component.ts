// #region Imports
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

import { EduButton, EduMessage } from '@edu-ui';
import {
	type PaymentReceipt,
	type ReceiptAccounts,
	receiptAmountLine,
	receiptCoveredLine,
	receiptDebtLine,
} from '../payment-receipt.logic';
// #endregion

/**
 * Pantalla de éxito de «Registrar pago» (A1-P03): qué se registró, qué cubrió y lo que el pagador sigue debiendo. Todo
 * sale del recibo (lo que se envió) y de las cuentas releídas tras el pago, nunca del formulario. Una sola acción
 * principal, «Siguiente alumno» (R4). Lo proyectado (el aviso de la constancia y el voucher) va entre el resumen y las
 * acciones, como antes.
 */
@Component({
	selector: 'app-payment-receipt',
	standalone: true,
	imports: [RouterLink, EduButton, EduMessage],
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<edu-message severity="success" [text]="'Pago N.º ' + paymentId() + ' registrado.'" data-testid="pago-registrado" />
		@if (lines(); as resumen) {
			<div class="receipt__summary" data-testid="resumen-pago">
				<p class="receipt__line receipt__line--amount">{{ resumen.amount }}</p>
				@if (resumen.covered) {
					<p class="receipt__line">{{ resumen.covered }}</p>
				}
				@if (resumen.debt) {
					<p class="receipt__line" role="status" data-testid="deuda-tras-pago">{{ resumen.debt }}</p>
				}
			</div>
		}
		<ng-content />
		<div class="receipt__actions">
			<edu-button
				label="Siguiente alumno"
				icon="pi pi-arrow-right"
				iconPos="right"
				severity="success"
				data-testid="siguiente-alumno"
				(click)="nextStudent.emit()"
			/>
			<edu-button
				label="Descargar constancia"
				icon="pi pi-file-pdf"
				[outlined]="true"
				[loading]="downloading() === paymentId()"
				[disabled]="downloading() !== null"
				data-testid="constancia-pago"
				(click)="download.emit()"
			/>
			<edu-button label="Registrar otro pago" icon="pi pi-plus" [outlined]="true" (click)="anotherPayment.emit()" />
			@if (offerEnrollment()) {
				<edu-button
					label="Cobrar inscripción"
					icon="pi pi-wallet"
					[outlined]="true"
					[disabled]="accountPending()"
					data-testid="cobrar-inscripcion"
					(click)="emitChargeEnrollment()"
				/>
			}
			@if (receipt(); as recibo) {
				<a
					class="edu-button-link edu-button-link--text receipt__account"
					[routerLink]="['/intranet/admin/pagos/estado-cuenta', recibo.payer.id]"
					data-testid="ver-estado-cuenta"
				>
					<span>Ver estado de cuenta</span>
				</a>
			}
		</div>
	`,
	styleUrl: './payment-receipt.component.scss',
})
export class PaymentReceiptComponent {
	readonly paymentId = input.required<number>();
	/** Lo que se envió, con el id del pago. `null` solo si no hay instantánea: queda el número del pago. */
	readonly receipt = input<PaymentReceipt | null>(null);
	/** Cuentas releídas tras el pago, por alumno (ausente = todavía se lee; `null` = no se pudo leer). */
	readonly accounts = input<ReceiptAccounts>(new Map());
	/** Pago cuya constancia se está descargando (`null` si ninguna): mientras tanto no se pide otra. */
	readonly downloading = input<number | null>(null);
	readonly offerEnrollment = input(false);
	/** La cuenta del pagador se relee tras el pago: la inscripción se cobra con la cuenta al día (T14, T32). */
	readonly accountPending = input(false);

	readonly nextStudent = output<void>();
	readonly download = output<void>();
	readonly anotherPayment = output<void>();
	readonly chargeEnrollment = output<void>();

	/** Las líneas del resumen: monto, medio y comprobante; qué cubrió; lo que el pagador sigue debiendo. */
	protected readonly lines = computed(() => {
		const receipt = this.receipt();
		if (!receipt) return null;
		const accounts = this.accounts();
		return {
			amount: receiptAmountLine(receipt),
			covered: receiptCoveredLine(receipt, accounts),
			debt: receiptDebtLine(receipt, accounts),
		};
	});

	/** El clic llega al host aunque el botón interno esté deshabilitado: hasta tener la cuenta al día no se cobra. */
	protected emitChargeEnrollment(): void {
		if (!this.accountPending()) this.chargeEnrollment.emit();
	}
}
