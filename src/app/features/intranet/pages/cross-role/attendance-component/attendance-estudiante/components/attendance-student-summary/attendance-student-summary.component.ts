// #region Imports
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import type { EduStatusTone } from '@edu-ui';
import type { ResumenAsistenciaDiaria } from '@data/models';
// #endregion

interface Figure {
	readonly label: string;
	readonly hint: string;
	readonly value: number;
	readonly tone: EduStatusTone;
}

/**
 * Cifra del mes del estudiante: porcentaje + cuatro conteos, tal como los entrega el servidor (INV-C19).
 * Presentacional: no suma, no divide y no redondea nada. `porcentaje: null` es «Sin registros»;
 * `resumen` ausente (BE sin la cifra nueva) es «no disponible», nunca 0 % ni «Sin registros».
 */
@Component({
	selector: 'app-attendance-student-summary',
	standalone: true,
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './attendance-student-summary.component.html',
	styleUrl: './attendance-student-summary.component.scss',
})
export class AttendanceStudentSummaryComponent {
	/** Mes en texto, p. ej. «diciembre de 2026». */
	readonly monthLabel = input.required<string>();
	readonly resumen = input<ResumenAsistenciaDiaria | null | undefined>(null);

	protected readonly figures = computed<Figure[]>(() => {
		const r = this.resumen();
		if (!r) return [];
		return [
			{ label: 'A tiempo', hint: 'Llegaste dentro de la hora de ingreso.', value: r.presentes, tone: 'success' },
			{ label: 'Tardanzas', hint: 'Cuentan como asistencia.', value: r.tardanzas, tone: 'warn' },
			{ label: 'Faltas', hint: 'Días sin entrada ni salida.', value: r.faltas, tone: 'danger' },
			{ label: 'Justificados', hint: 'Faltas que el colegio aceptó.', value: r.justificados, tone: 'violet' },
		];
	});
}
