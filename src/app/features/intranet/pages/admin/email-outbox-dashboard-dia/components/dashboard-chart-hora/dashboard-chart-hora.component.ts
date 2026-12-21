import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import type { HourActivity } from '../../dashboard-dia.horas';

/** «Actividad por hora»: una casilla por hora con su total; las que tienen envíos se pueden elegir. */
@Component({
	selector: 'app-dashboard-chart-hora',
	standalone: true,
	templateUrl: './dashboard-chart-hora.component.html',
	styleUrl: './dashboard-chart-hora.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardChartHoraComponent {
	readonly hours = input.required<HourActivity[]>();
	readonly selectedHour = input<number | null>(null);
	readonly pick = output<number>();
}
