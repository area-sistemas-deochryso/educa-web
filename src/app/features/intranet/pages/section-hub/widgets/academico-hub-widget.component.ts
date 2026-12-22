import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Observable, catchError, of } from 'rxjs';

import { UserPermissionsService } from '@core/services/permissions';
import type { HorarioResponseDto, SalonAdminListDto } from '@data/models';
import { EduSkeleton } from '@edu-ui';
import { esVerano, periodoActual } from '@shared/models';
import type { ReporteRendimientoDto } from '../../admin/admin-rendimiento/models';
import {
	type AcademicoData,
	activeSalones,
	buildDesvios,
	buildEstudiantesPorGrado,
	buildSalonesSegments,
	countHorariosSinProfesor,
	countSalonesSinHorario,
	mapAtencion,
	mapKpis,
	summarizePerformance,
} from './academico-hub-widget.logic';
import { ChartBarsComponent, ChartDonutComponent } from './charts';
import { HubWidgetsFacade } from './hub-widgets.facade';

/** Widget en vivo del hub «Académico»: KPIs de cursos, salones, horarios y rendimiento, y filas que requieren atención. Falla en silencio. */
@Component({
	selector: 'app-academico-hub-widget',
	standalone: true,
	imports: [RouterLink, EduSkeleton, ChartDonutComponent, ChartBarsComponent],
	templateUrl: './academico-hub-widget.component.html',
	styleUrl: './academico-hub-widget.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AcademicoHubWidgetComponent implements OnInit {
	private readonly perms = inject(UserPermissionsService);
	private readonly hubData = inject(HubWidgetsFacade);
	private readonly destroyRef = inject(DestroyRef);

	private readonly canCursos = this.perms.hasCapability('CURSOS_PAGE_VIEW');
	private readonly canSalones = this.perms.hasCapability('SALONES_PAGE_VIEW');
	private readonly canHorarios = this.perms.hasCapability('HORARIOS_PAGE_VIEW');
	private readonly canRendimiento = this.perms.hasCapability('RENDIMIENTO_ADMIN_PAGE_VIEW');

	protected readonly allowed = this.canCursos || this.canSalones || this.canHorarios || this.canRendimiento;
	protected readonly loading = signal(this.allowed);

	private readonly cursos = signal<number | null>(null);
	private readonly salones = signal<SalonAdminListDto[] | null>(null);
	private readonly horarios = signal<HorarioResponseDto[] | null>(null);
	private readonly rendimiento = signal<ReporteRendimientoDto[] | null>(null);

	private readonly data = computed<AcademicoData>(() => {
		const salones = this.salones();
		const horarios = this.horarios();
		const rendimiento = this.rendimiento();
		const perf = rendimiento ? summarizePerformance(rendimiento) : null;
		return {
			cursosActivos: this.cursos(),
			salonesActivos: salones ? activeSalones(salones).length : null,
			salonesSinHorario: salones && horarios ? countSalonesSinHorario(salones, horarios) : null,
			horariosSinProfesor: horarios ? countHorariosSinProfesor(horarios) : null,
			cursosFueraDeRango: perf ? perf.fuera : null,
			peorCurso: perf ? perf.peor : null,
		};
	});

	protected readonly kpis = computed(() => mapKpis(this.data()));
	protected readonly atencion = computed(() => mapAtencion(this.data()));
	protected readonly salonesSegments = computed(() => {
		const d = this.data();
		return buildSalonesSegments(d.salonesActivos, d.salonesSinHorario);
	});
	protected readonly salonesTotal = computed(() => String(this.salonesSegments().reduce((n, s) => n + s.value, 0)));
	protected readonly gradoBars = computed(() => {
		const salones = this.salones();
		return salones ? buildEstudiantesPorGrado(salones) : [];
	});
	protected readonly desvioBars = computed(() => {
		const r = this.rendimiento();
		return r ? buildDesvios(r) : [];
	});
	protected readonly hasCharts = computed(() => this.salonesSegments().length > 0 || this.gradoBars().length > 0 || this.desvioBars().length > 0);
	/** Sin ningún dato (todas las fuentes fallaron) el widget se oculta. */
	protected readonly hasData = computed(() => this.kpis().length > 0);

	ngOnInit(): void {
		if (this.allowed) this.load();
	}

	protected load(): void {
		const periodo = periodoActual();
		this.loading.set(true);
		let pending = 0;
		const track = <T>(source: Observable<T>, store: (value: T | null) => void): void => {
			pending += 1;
			source
				.pipe(
					catchError(() => of(null)),
					takeUntilDestroyed(this.destroyRef),
				)
				.subscribe((value) => {
					store(value);
					pending -= 1;
					if (pending === 0) this.loading.set(false);
				});
		};
		if (this.canCursos) track(this.hubData.getCursosStats(), (s) => this.cursos.set(s ? s.cursosActivos : null));
		if (this.canSalones) track(this.hubData.getSalonesAdmin(periodo.anio, esVerano(periodo)), (s) => this.salones.set(s));
		if (this.canHorarios) track(this.hubData.getHorarios(), (h) => this.horarios.set(h));
		if (this.canRendimiento) track(this.hubData.getInstitutionalPerformance(), (r) => this.rendimiento.set(r));
	}
}
