import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { EmailDashboardResumen } from '@features/intranet/pages/admin/email-outbox-shared';
import { DEFER_FAIL_DAY_CRITICAL, DEFER_FAIL_DAY_WARNING } from '../../dashboard-dia.conclusion';

interface StatCardDef {
	key: keyof EmailDashboardResumen;
	label: string;
	sublabel: string;
	icon: string;
	variant: 'neutral' | 'success' | 'danger' | 'warning' | 'info';
}

// * Cards generales (zona 1) — siempre visibles, grandes, comunican el estado del día.
const GENERAL_CARDS: StatCardDef[] = [
	{
		key: 'enviados',
		label: 'Enviados',
		sublabel: 'entregas exitosas',
		icon: 'pi pi-check-circle',
		variant: 'success',
	},
	{
		key: 'fallidos',
		label: 'Fallidos',
		sublabel: 'no entregaron',
		icon: 'pi pi-times-circle',
		variant: 'danger',
	},
	{
		key: 'pendientes',
		label: 'Pendientes',
		sublabel: 'aún por procesar',
		icon: 'pi pi-clock',
		variant: 'neutral',
	},
];

// * Cards de desglose (zona 3) — secundarias, solo útiles si hay fallos.
const BREAKDOWN_CARDS: StatCardDef[] = [
	{
		key: 'reintentando',
		label: 'Reintentando',
		sublabel: 'esperando nuevo intento',
		icon: 'pi pi-refresh',
		variant: 'warning',
	},
	{
		key: 'formatoInvalido',
		label: 'Formato inválido',
		sublabel: 'dirección mal escrita',
		icon: 'pi pi-exclamation-triangle',
		variant: 'warning',
	},
	{
		key: 'sinCorreo',
		label: 'Sin correo',
		sublabel: 'destinatario sin correo',
		icon: 'pi pi-user-minus',
		variant: 'neutral',
	},
	{
		key: 'blacklisteados',
		label: 'Bloqueados',
		sublabel: 'rebotaron 3 o más veces',
		icon: 'pi pi-ban',
		variant: 'danger',
	},
	{
		key: 'throttleHost',
		label: 'Límite del servidor',
		sublabel: 'superaron la cuota de envío',
		icon: 'pi pi-shield',
		variant: 'warning',
	},
	{
		key: 'otrosFallos',
		label: 'Otros fallos',
		sublabel: 'servidor, red o acceso',
		icon: 'pi pi-question-circle',
		variant: 'neutral',
	},
];

@Component({
	selector: 'app-dashboard-resumen',
	standalone: true,
	templateUrl: './dashboard-resumen.component.html',
	styleUrl: './dashboard-resumen.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardResumenComponent {
	readonly resumen = input.required<EmailDashboardResumen>();

	readonly generalCards = computed(() => {
		const r = this.resumen();
		return GENERAL_CARDS.map((def) => ({ ...def, value: r[def.key] ?? 0 }));
	});

	readonly breakdownCards = computed(() => {
		const r = this.resumen();
		return BREAKDOWN_CARDS.map((def) => ({ ...def, value: Number(r[def.key] ?? 0) }));
	});

	/** Solo las causas con casos se pintan como tarjeta; las demás se nombran en una línea. */
	readonly activeCauses = computed(() => this.breakdownCards().filter((c) => c.value > 0));
	readonly zeroCauses = computed(() =>
		this.breakdownCards()
			.filter((c) => c.value === 0)
			.map((c) => c.label)
			.join(', '),
	);

	readonly totalFallos = computed(() => this.resumen().fallidos);

	// #region Defer/Fail cPanel semáforo
	readonly deferFailCount = computed(() => this.resumen().deferFailContadorCpanel);

	readonly deferFailLevel = computed<'ok' | 'warning' | 'critical'>(() => {
		const count = this.deferFailCount();
		if (count >= DEFER_FAIL_DAY_CRITICAL) return 'critical';
		if (count >= DEFER_FAIL_DAY_WARNING) return 'warning';
		return 'ok';
	});

	readonly deferFailMessage = computed(() => {
		const count = this.deferFailCount();
		return this.deferFailLevel() === 'critical'
			? `${count} rechazos o retrasos en el día. El servidor admite muy pocos por hora: revisa la bandeja y los bloqueados.`
			: `${count} rechazos o retrasos en el día. Vigila si sigue subiendo.`;
	});
	// #endregion
}
