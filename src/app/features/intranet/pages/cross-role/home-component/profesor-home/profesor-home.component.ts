// #region Imports
import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { EduStateBlock, EduStatusChip } from '@edu-ui';
import { CursoChipComponent } from '@intranet-shared/components';
import { AttendanceScopeStudentNoticeComponent } from '@intranet-shared/components/attendance-scope-student-notice';
import { FormatTimePipe } from '@intranet-shared/pipes';

import { ProfesorInicioFacade } from './profesor-inicio.facade';
import { enlaceAsistencia, enlaceCalificaciones, enlaceCurso, repartoSalon } from './profesor-inicio.logic';
// #endregion

// #region Implementation
/**
 * Inicio del profesor (P127 F13), «panel del día»: la clase en curso, su marcación, el salón del que es tutor,
 * las calificaciones pendientes y el horario de hoy. Cada bloque tiene carga, error y vacío propios; qué clase
 * está en curso lo dice el servidor.
 */
@Component({
	selector: 'app-profesor-home',
	standalone: true,
	imports: [
		DatePipe,
		RouterLink,
		EduStateBlock,
		EduStatusChip,
		CursoChipComponent,
		AttendanceScopeStudentNoticeComponent,
		FormatTimePipe,
	],
	providers: [ProfesorInicioFacade],
	templateUrl: './profesor-home.component.html',
	styleUrl: './profesor-home.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfesorHomeComponent implements OnInit {
	protected readonly inicio = inject(ProfesorInicioFacade);

	readonly title = input.required<string>();

	protected readonly reparto = repartoSalon;
	protected readonly enlaceAsistencia = enlaceAsistencia;
	protected readonly enlaceCurso = enlaceCurso;
	protected readonly enlaceCalificaciones = enlaceCalificaciones;

	ngOnInit(): void {
		this.inicio.iniciar();
	}
}
// #endregion
