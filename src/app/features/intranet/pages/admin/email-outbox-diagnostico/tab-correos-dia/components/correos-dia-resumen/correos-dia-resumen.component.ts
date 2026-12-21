import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { DiagnosticoCorreosDiaResumen } from '../../models/correos-dia.models';

/** Alcance de la fecha, en una línea bajo la conclusión. */
@Component({
	selector: 'app-correos-dia-resumen',
	standalone: true,
	templateUrl: './correos-dia-resumen.component.html',
	styleUrl: './correos-dia-resumen.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CorreosDiaResumenComponent {
	readonly resumen = input.required<DiagnosticoCorreosDiaResumen>();
}
