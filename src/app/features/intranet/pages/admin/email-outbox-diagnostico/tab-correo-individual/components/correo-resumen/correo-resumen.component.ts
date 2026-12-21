import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { EmailDiagnosticoResumen } from '../../models/correo-individual.models';

/** Cifras históricas del destinatario, en una línea bajo la lista. */
@Component({
	selector: 'app-correo-resumen',
	standalone: true,
	imports: [DatePipe],
	templateUrl: './correo-resumen.component.html',
	styleUrl: './correo-resumen.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CorreoResumenComponent {
	readonly resumen = input.required<EmailDiagnosticoResumen>();
}
