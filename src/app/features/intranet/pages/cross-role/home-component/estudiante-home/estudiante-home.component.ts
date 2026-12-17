// #region Imports
import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { environment } from '@config/environment';
import { EduStateBlock, EduStatusChip } from '@edu-ui';
import { CursoChipComponent } from '@intranet-shared/components';
import { AttendanceScopeStudentNoticeComponent } from '@intranet-shared/components/attendance-scope-student-notice';

import { EstudiantePagosWidgetComponent } from '../components/estudiante-pagos-widget/estudiante-pagos-widget.component';
import { EstudianteInicioFacade } from './estudiante-inicio.facade';
// #endregion

const MAX_TAREAS = 5;

// #region Implementation
/**
 * Inicio del estudiante (P127 F8): qué toca ahora. Cada bloque tiene carga, error y vacío propios; qué clase está
 * en curso y si la sala está abierta lo dice el servidor.
 */
@Component({
	selector: 'app-estudiante-home',
	standalone: true,
	imports: [
		DatePipe,
		RouterLink,
		EduStateBlock,
		EduStatusChip,
		CursoChipComponent,
		AttendanceScopeStudentNoticeComponent,
		EstudiantePagosWidgetComponent,
	],
	providers: [EstudianteInicioFacade],
	templateUrl: './estudiante-home.component.html',
	styleUrl: './estudiante-home.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstudianteHomeComponent implements OnInit {
	protected readonly inicio = inject(EstudianteInicioFacade);

	readonly title = input.required<string>();
	readonly showPagos = input(false);

	protected readonly videoconferencias = environment.features.videoconferencias;
	protected readonly tareasVisibles = computed(() => this.inicio.tareas().slice(0, MAX_TAREAS));
	protected readonly tareasOcultas = computed(() => Math.max(0, this.inicio.tareas().length - MAX_TAREAS));

	ngOnInit(): void {
		this.inicio.iniciar();
	}
}
// #endregion
