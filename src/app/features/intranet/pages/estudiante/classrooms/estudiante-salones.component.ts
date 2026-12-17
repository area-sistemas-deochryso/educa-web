import { Component, ChangeDetectionStrategy, inject, effect, signal, untracked, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';

import { PageHeaderComponent, PeriodToggleComponent } from '@intranet-shared/components';
import { buildCursoHubLink } from '@intranet-shared/helpers';
import { SkeletonLoaderComponent } from '@shared/components';
import { EduButton, EduStateBlock } from '@edu-ui';
import { StudentClassroomsFacade } from './services/estudiante-salones.facade';
import { EstudianteSalon, EstudianteSalonCurso, JustificarInasistenciaContext } from '../models';
import { EstudianteSalonDetalleComponent } from './components/estudiante-salon-detalle/estudiante-salon-detalle.component';

/**
 * Mi salón: el salón del año con sus cursos y las pestañas Grupos, Notas y Asistencia,
 * en la propia página (ya no en un diálogo). Regular / Verano filtra los salones.
 */
@Component({
	selector: 'app-student-classrooms',
	standalone: true,
	imports: [
		EduButton,
		EduStateBlock,
		SkeletonLoaderComponent,
		PageHeaderComponent,
		PeriodToggleComponent,
		EstudianteSalonDetalleComponent,
	],
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './estudiante-salones.component.html',
	styleUrl: './estudiante-salones.component.scss',
})
export class StudentClassroomsComponent implements OnInit {
	private readonly facade = inject(StudentClassroomsFacade);
	private readonly router = inject(Router);
	private readonly route = inject(ActivatedRoute);

	readonly vm = this.facade.vm;

	// #region Deep-link desde vista de curso
	private readonly pendingHorarioId = signal<number | null>(null);

	constructor() {
		const qpHorarioId = Number(this.route.snapshot.queryParamMap.get('horarioId'));
		if (qpHorarioId > 0) this.pendingHorarioId.set(qpHorarioId);

		effect(() => {
			const pending = this.pendingHorarioId();
			const salones = this.vm().salones;
			if (!pending || salones.length === 0) return;

			const salon = salones.find((s) => s.cursos.some((c) => c.horarioId === pending));
			this.pendingHorarioId.set(null);
			if (salon) this.onSeleccionarSalon(salon);
		});

		// Sin elección válida (primera carga o cambio de periodo) se abre el primer salón del periodo.
		effect(() => {
			const { salones, selectedSalon } = this.vm();
			if (this.pendingHorarioId()) return;
			untracked(() => {
				if (salones.length === 0) {
					if (selectedSalon) this.facade.closeDialog();
					return;
				}
				if (!selectedSalon || !salones.some((s) => s.salonId === selectedSalon.salonId)) {
					this.facade.openDialog(salones[0].salonId);
				}
			});
		});
	}
	// #endregion

	ngOnInit(): void {
		this.facade.loadData();
	}

	protected onReintentar(): void {
		this.facade.loadData();
	}

	protected onPeriodoChange(esVerano: boolean): void {
		this.facade.setEsVerano(esVerano);
	}

	protected onSeleccionarSalon(salon: EstudianteSalon): void {
		this.facade.closeDialog();
		this.facade.openDialog(salon.salonId);
	}

	protected onVerCurso(curso: EstudianteSalonCurso): void {
		const salon = this.vm().selectedSalon;
		if (!salon) return;
		// Sin franja: `curso.horarioId` es solo una del par, el hub resuelve la suya.
		const { commands, queryParams } = buildCursoHubLink(
			'estudiante',
			{ id: curso.horarioId, cursoId: curso.cursoId, salonId: salon.salonId },
			{ withSlot: false },
		);
		void this.router.navigate(commands, { queryParams });
	}

	protected onGruposChange(horarioId: number): void {
		this.facade.loadGrupos(horarioId);
	}

	protected onAsistenciaChange(horarioId: number): void {
		this.facade.loadAsistencia(horarioId);
	}

	protected onAsistenciaAbierta(horarioIds: number[]): void {
		this.facade.loadAsistenciaResumenes(horarioIds);
	}

	protected onAsistenciaResumenReintentar(horarioId: number): void {
		this.facade.loadAsistenciaResumen(horarioId);
	}

	protected onAbrirJustificar(context: JustificarInasistenciaContext): void {
		this.facade.openJustificarDialog(context);
	}

	protected onJustificarDialogVisibleChange(visible: boolean): void {
		if (!visible) this.facade.closeJustificarDialog();
	}

	protected onGuardarJustificacion(payload: { asistenciaCursoId: number; formData: FormData }): void {
		this.facade.crearSolicitudJustificacion(payload.formData);
	}
}
