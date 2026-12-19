import {
	Component,
	ChangeDetectionStrategy,
	DestroyRef,
	ElementRef,
	Injector,
	afterNextRender,
	effect,
	inject,
	input,
	output,
	computed,
	signal,
	untracked,
	viewChild,
} from '@angular/core';
import { DatePipe } from '@angular/common';

import {
	CalificacionConNotasDto,
	PeriodoCalificacionDto,
	CalificacionDto,
	CupoPesoDto,
	TIPOS_EVALUACION,
} from '@features/intranet/pages/profesor/models';
import { formatNotaConConfig } from '@intranet-shared/services/calificacion-config';
import type { ConfiguracionCalificacionListDto } from '@data/models';
import { tipoEvaluacionLabel } from '@data/models';
import { SkeletonLoaderComponent } from '@shared/components';
import {
	FILTROS_EVALUACION,
	coincideFiltro,
	contarCalificados,
	contarPorEstado,
	diaLocal,
	estadoEvaluacion,
	fraccionAPercent,
	pesoSemanaPercent,
	tipoVisual,
	type EvaluacionEstado,
	type FiltroEvaluacion,
} from './calificaciones-panel.helpers';
import { EduButton, EduMenu, EduMenuItem, EduTag, EduTooltip } from '@edu-ui';

/** Tiempo que la evaluación ubicada queda resaltada. */
const FOCUS_HIGHLIGHT_MS = 6000;

@Component({
	selector: 'app-calificaciones-panel',
	standalone: true,
	imports: [DatePipe, EduButton, EduMenu, EduTooltip, EduTag, SkeletonLoaderComponent],
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './calificaciones-panel.component.html',
	styleUrl: './calificaciones-panel.component.scss',
})
export class CalificacionesPanelComponent {
	readonly tipoLabel = tipoEvaluacionLabel;
	readonly tipoVisual = tipoVisual;
	readonly filtros = FILTROS_EVALUACION;

	// #region Inputs
	readonly calificacionesPorSemana = input.required<Map<number, CalificacionConNotasDto[]>>();
	readonly periodos = input.required<PeriodoCalificacionDto[]>();
	readonly loading = input(false);
	readonly saving = input(false);
	readonly totalEvaluaciones = input(0);
	readonly calificacionConfig = input<ConfiguracionCalificacionListDto | null>(null);
	/** Alumnos del salón (denominador del progreso). 0 = desconocido: no se muestra progreso ni chip de estado. */
	readonly totalEstudiantes = input(0);
	/** Peso usado y cupo restante del curso (lo calcula el servidor); `null` = no disponible, la tarjeta de peso se oculta. */
	readonly cupoPeso = input<CupoPesoDto | null>(null);
	/** Evaluación a ubicar (viene del Inicio); `null` = sin foco. Se ignora mientras carga. */
	readonly focusEvaluacionId = input<number | null>(null);
	// #endregion

	// #region Outputs
	readonly crearEvaluacion = output<void>();
	readonly editarEvaluacion = output<CalificacionDto>();
	readonly calificarEstudiantes = output<CalificacionConNotasDto>();
	readonly eliminarEvaluacion = output<CalificacionConNotasDto>();
	readonly cambiarTipo = output<CalificacionConNotasDto>();
	readonly configurarPeriodos = output<void>();
	/** El foco ya se resolvió (ubicada o inexistente): quien lo pidió debe limpiarlo. */
	readonly focusConsumed = output<void>();
	// #endregion

	// #region Foco
	private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
	private readonly injector = inject(Injector);
	private readonly destroyRef = inject(DestroyRef);
	private lastResolvedFocus: number | null = null;
	private highlightTimer: ReturnType<typeof setTimeout> | null = null;

	/** Id de la evaluación resaltada (temporal); `null` si ninguna. */
	readonly highlightedId = signal<number | null>(null);
	// #endregion

	// #region Computed
	readonly semanaKeys = computed(() => {
		const map = this.calificacionesPorSemana();
		return [...map.keys()].sort((a, b) => a - b);
	});

	readonly tiposEvaluacion = TIPOS_EVALUACION;

	readonly filtro = signal<FiltroEvaluacion>('todas');
	private readonly hoy = diaLocal(new Date());

	private readonly todas = computed(() => [...this.calificacionesPorSemana().values()].flat());
	readonly conteo = computed(() => contarPorEstado(this.todas(), this.totalEstudiantes(), this.hoy));

	/** «Por calificar» = pendientes + atrasadas. */
	readonly porCalificar = computed(() => this.conteo().pendiente + this.conteo().atrasada);

	readonly pesoUsadoPercent = computed(() => {
		const cupo = this.cupoPeso();
		return cupo ? fraccionAPercent(cupo.pesoUsado) : null;
	});
	readonly cupoRestantePercent = computed(() => {
		const cupo = this.cupoPeso();
		return cupo ? fraccionAPercent(cupo.cupoRestante) : null;
	});

	/** Semanas con sus evaluaciones ya filtradas; las semanas sin coincidencias se omiten. */
	readonly semanasVisibles = computed(() => {
		const filtro = this.filtro();
		const total = this.totalEstudiantes();
		const mapa = this.calificacionesPorSemana();
		return this.semanaKeys()
			.map((numero) => {
				const todas = mapa.get(numero) ?? [];
				const evaluaciones = todas.filter((c) => coincideFiltro(estadoEvaluacion(c, total, this.hoy), filtro));
				return { numero, evaluaciones, peso: pesoSemanaPercent(todas) };
			})
			.filter((s) => s.evaluaciones.length > 0);
	});

	private readonly menu = viewChild.required<EduMenu>('rowMenu');
	private readonly menuTarget = signal<CalificacionConNotasDto | null>(null);

	/** Acciones del menú ⋯ para la evaluación seleccionada (mismas que ofrecía la fila). */
	readonly menuItems = computed<EduMenuItem[]>(() => {
		const cal = this.menuTarget();
		if (!cal) return [];
		return [
			{ label: 'Editar evaluación', icon: 'pi pi-file-edit', command: () => this.editarEvaluacion.emit(cal) },
			{
				label: cal.esGrupal ? 'Cambiar a individual' : 'Cambiar a grupal',
				icon: cal.esGrupal ? 'pi pi-user' : 'pi pi-users',
				command: () => this.cambiarTipo.emit(cal),
			},
			{ label: 'Eliminar evaluación', icon: 'pi pi-trash', command: () => this.eliminarEvaluacion.emit(cal) },
		];
	});
	// #endregion

	constructor() {
		this.destroyRef.onDestroy(() => this.clearHighlightTimer());
		effect(() => {
			const id = this.focusEvaluacionId();
			if (id === null) {
				this.lastResolvedFocus = null;
				return;
			}
			if (this.loading() || id === this.lastResolvedFocus) return;
			const map = this.calificacionesPorSemana();
			untracked(() => this.resolveFocus(id, map));
		});
	}

	// #region Helpers
	getPesoPercent(peso: number): string {
		return `${fraccionAPercent(peso)}%`;
	}

	getNotasCount = contarCalificados;

	getProgresoPercent(cal: CalificacionConNotasDto): number {
		const total = this.totalEstudiantes();
		if (total <= 0) return 0;
		return Math.min(100, Math.round((contarCalificados(cal) / total) * 100));
	}

	getEstado(cal: CalificacionConNotasDto): EvaluacionEstado | null {
		return estadoEvaluacion(cal, this.totalEstudiantes(), this.hoy);
	}

	getEstadoLabel(estado: EvaluacionEstado): string {
		return { atrasada: 'Atrasada', pendiente: 'Pendiente', completa: 'Completa' }[estado];
	}

	setFiltro(filtro: FiltroEvaluacion): void {
		this.filtro.set(filtro);
	}

	/** Ubica y resalta la evaluación; si no existe (borrada, otro periodo) no hace nada salvo liberar el foco. */
	private resolveFocus(id: number, map: Map<number, CalificacionConNotasDto[]>): void {
		this.lastResolvedFocus = id;
		const exists = [...map.values()].some((cals) => cals.some((c) => c.id === id));
		this.focusConsumed.emit();
		if (!exists) return;
		this.clearHighlightTimer();
		this.highlightedId.set(id);
		afterNextRender(
			() => {
				const card = this.host.nativeElement.querySelector<HTMLElement>(`[data-evaluacion-id="${id}"]`);
				if (!card) return;
				const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
				card.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
				card.focus({ preventScroll: true });
			},
			{ injector: this.injector },
		);
		this.highlightTimer = setTimeout(() => this.highlightedId.set(null), FOCUS_HIGHLIGHT_MS);
	}

	private clearHighlightTimer(): void {
		if (this.highlightTimer === null) return;
		clearTimeout(this.highlightTimer);
		this.highlightTimer = null;
	}

	openMenu(event: Event, cal: CalificacionConNotasDto): void {
		this.menuTarget.set(cal);
		this.menu().toggle(event);
	}

	getPromedio(cal: CalificacionConNotasDto): string {
		if (cal.notas.length === 0) return '-';
		const sum = cal.notas.reduce((acc, n) => acc + n.nota, 0);
		const promedio = Math.round((sum / cal.notas.length) * 10) / 10;
		return formatNotaConConfig(promedio, this.calificacionConfig());
	}
	// #endregion
}
