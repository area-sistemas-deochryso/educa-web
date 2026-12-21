import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
	EMAIL_OUTBOX_ESTADOS,
	EMAIL_OUTBOX_TIPO_LABELS,
	EMAIL_OUTBOX_TIPOS,
	EmailOutboxEstado,
	EmailOutboxTipo,
} from '@data/models';

import { TIPOS_FALLO } from '../../models/tipo-fallo.models';
import { TipoFalloLabelPipe } from '@features/intranet/pages/admin/email-outbox-shared';
import { EduDatePicker, EduInputText, EduSelect } from '@edu-ui';

const ESTADO_LABELS: Record<EmailOutboxEstado, string> = {
	PENDING: 'Pendiente',
	PROCESSING: 'Procesando',
	SENT: 'Enviado',
	FAILED: 'Fallido',
};

interface SelectOption {
	label: string;
	value: string | null;
}

@Component({
	selector: 'app-email-outbox-filters',
	standalone: true,
	imports: [FormsModule, EduInputText, EduSelect, EduDatePicker],
	templateUrl: './email-outbox-filters.component.html',
	styleUrl: './email-outbox-filters.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmailOutboxFiltersComponent {
	// #region Inputs
	readonly filterTipo = input<EmailOutboxTipo | null>(null);
	readonly filterEstado = input<EmailOutboxEstado | null>(null);
	readonly filterTipoFallo = input<string | null>(null);
	readonly filterLastSmtpCode = input<string | null>(null);
	readonly filterCorrelationId = input<string | null>(null);
	// #endregion

	// #region Outputs
	readonly searchChange = output<string>();
	readonly filterTipoChange = output<string | null>();
	readonly filterEstadoChange = output<string | null>();
	readonly filterTipoFalloChange = output<string | null>();
	readonly filterLastSmtpCodeChange = output<string | null>();
	readonly filterCorrelationIdChange = output<string | null>();
	readonly filterDesdeChange = output<string | null>();
	readonly filterHastaChange = output<string | null>();
	readonly clearFiltersChange = output<void>();
	// #endregion

	// #region Estado local (edu-datepicker es CVA puro -- sin (onSelect)/(onClear), se
	// controla vía [(ngModel)])
	readonly desde = signal<Date | null>(null);
	readonly hasta = signal<Date | null>(null);
	// #endregion

	// #region Filtros secundarios (plegados salvo que alguno esté aplicado)
	private readonly moreRequested = signal(false);

	readonly advancedCount = computed(
		() =>
			[this.filterEstado(), this.filterTipoFallo(), this.filterLastSmtpCode(), this.filterCorrelationId(), this.desde(), this.hasta()].filter(
				Boolean,
			).length,
	);

	/** Un filtro aplicado (p. ej. por enlace con `correlationId`) nunca queda escondido. */
	readonly showAdvanced = computed(() => this.moreRequested() || this.advancedCount() > 0);

	toggleAdvanced(): void {
		this.moreRequested.update((open) => !open);
	}
	// #endregion

	// #region Opciones
	readonly tipoOptions: SelectOption[] = [
		{ label: 'Todos', value: null },
		...EMAIL_OUTBOX_TIPOS.map((t) => ({ label: EMAIL_OUTBOX_TIPO_LABELS[t], value: t }))];

	readonly estadoOptions: SelectOption[] = [
		{ label: 'Todos', value: null },
		...EMAIL_OUTBOX_ESTADOS.map((e) => ({ label: ESTADO_LABELS[e], value: e }))];

	readonly tipoFalloOptions: SelectOption[] = (() => {
		const labelPipe = new TipoFalloLabelPipe();
		return [
			{ label: 'Todos', value: null },
			...TIPOS_FALLO.map((t) => ({ label: labelPipe.transform(t), value: t }))];
	})();
	readonly smtpCodeOptions: SelectOption[] = [
		{ label: 'Todos', value: null },
		{ label: '421 — Rate limit', value: '421' },
		{ label: '535 — Auth failure', value: '535' },
		{ label: '550 — Mailbox not found', value: '550' }];
	// #endregion

	// #region Handlers
	onDesdeChange(date: Date | null): void {
		this.desde.set(date);
		this.filterDesdeChange.emit(date ? date.toISOString().split('T')[0] : null);
	}

	onHastaChange(date: Date | null): void {
		this.hasta.set(date);
		this.filterHastaChange.emit(date ? date.toISOString().split('T')[0] : null);
	}

	onCorrelationIdInput(value: string): void {
		const trimmed = value.trim();
		this.filterCorrelationIdChange.emit(trimmed.length === 0 ? null : trimmed);
	}

	onClearFilters(): void {
		this.desde.set(null);
		this.hasta.set(null);
		this.clearFiltersChange.emit();
	}
	// #endregion
}
