// #region Imports
import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { formatFecha, formatFechaCorta, formatSoles } from '@features/intranet/pages/estudiante/mis-pagos/mis-pagos.logic';
import { EduButton } from '@edu-ui';
import { MisPagosFacade } from '@features/intranet/pages/estudiante/mis-pagos/services/mis-pagos.facade';
import { SkeletonLoaderComponent } from '@shared/components';

// #endregion

// #region Implementation
/**
 * Acceso a «Mis pagos» desde el inicio del Estudiante (E1-P01): las dos cifras que importan y un enlace directo.
 * Solo muestra lo que la propia cuenta ya ve en «Mis pagos» (INV-PG17/INV-PG18): las cuotas en revisión no aportan
 * importes (el BE no las suma) y se avisa con la misma nota. Si la consulta falla (red, «Ver como»), el acceso queda
 * sin cifras: nunca se inventa un monto.
 */
@Component({
	selector: 'app-estudiante-pagos-widget',
	standalone: true,
	imports: [RouterLink, SkeletonLoaderComponent, EduButton],
	providers: [MisPagosFacade],
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './estudiante-pagos-widget.component.html',
	styleUrl: './estudiante-pagos-widget.component.scss',
})
export class EstudiantePagosWidgetComponent implements OnInit {
	protected readonly facade = inject(MisPagosFacade);

	protected readonly soles = formatSoles;
	protected readonly fecha = formatFecha;
	protected readonly fechaCorta = formatFechaCorta;

	ngOnInit(): void {
		this.facade.cargar();
	}
}
// #endregion
