import { Injectable, computed, signal } from '@angular/core';
import type { ConfiguracionCalificacionListDto } from '@data/models';
import {
	CalificacionConNotasDto,
	PeriodoCalificacionDto,
	CalificacionDto,
	EvaluacionPrefill,
	ProfesorEstudianteSalonDto,
	GrupoContenidoDto,
	CupoPesoDto,
} from '../../models';
import type { SalonPeriodoContexto } from './periodo-cerrado-message';

interface CalificacionesState {
	calificaciones: CalificacionConNotasDto[];
	periodos: PeriodoCalificacionDto[];
	salonEstudiantes: ProfesorEstudianteSalonDto[];
	gruposForCalificar: GrupoContenidoDto[];
	/** `gruposForCalificar` ya respondió: distingue «cargando» de «el curso no tiene grupos». */
	gruposForCalificarCargados: boolean;
	/** Config de escala/umbral del nivel del salón actual — null hasta resolverse o si no hay salón. */
	calificacionConfig: ConfiguracionCalificacionListDto | null;
	/** Grado y año del salón actual — null hasta resolverse o si no hay salón. */
	salonContexto: SalonPeriodoContexto | null;
	/** Peso usado y cupo restante del curso (lo calcula el servidor, INV-C04); `null` si no cargó. */
	cupoPeso: CupoPesoDto | null;
	loading: boolean;
	saving: boolean;
	// #region Dialog state
	calificacionDialogVisible: boolean;
	calificarDialogVisible: boolean;
	periodosDialogVisible: boolean;
	selectedCalificacion: CalificacionConNotasDto | null;
	editingCalificacion: CalificacionDto | null;
	/** Evaluación nueva que nace de una tarea; `null` en el alta normal. */
	calificacionPrefill: EvaluacionPrefill | null;
	// #endregion
}

const initialState: CalificacionesState = {
	calificaciones: [],
	periodos: [],
	salonEstudiantes: [],
	gruposForCalificar: [],
	gruposForCalificarCargados: false,
	calificacionConfig: null,
	salonContexto: null,
	cupoPeso: null,
	loading: false,
	saving: false,
	calificacionDialogVisible: false,
	calificarDialogVisible: false,
	periodosDialogVisible: false,
	selectedCalificacion: null,
	editingCalificacion: null,
	calificacionPrefill: null,
};

@Injectable({ providedIn: 'root' })
export class CalificacionesStore {
	// #region Estado privado
	private readonly _state = signal<CalificacionesState>(initialState);
	// #endregion

	// #region Lecturas publicas
	readonly calificaciones = computed(() => this._state().calificaciones);
	readonly periodos = computed(() => this._state().periodos);
	readonly salonEstudiantes = computed(() => this._state().salonEstudiantes);
	readonly gruposForCalificar = computed(() => this._state().gruposForCalificar);
	readonly gruposForCalificarCargados = computed(() => this._state().gruposForCalificarCargados);
	readonly calificacionConfig = computed(() => this._state().calificacionConfig);
	readonly salonContexto = computed(() => this._state().salonContexto);
	readonly cupoPeso = computed(() => this._state().cupoPeso);
	readonly loading = computed(() => this._state().loading);
	readonly saving = computed(() => this._state().saving);
	readonly calificacionDialogVisible = computed(() => this._state().calificacionDialogVisible);
	readonly calificarDialogVisible = computed(() => this._state().calificarDialogVisible);
	readonly periodosDialogVisible = computed(() => this._state().periodosDialogVisible);
	readonly selectedCalificacion = computed(() => this._state().selectedCalificacion);
	readonly editingCalificacion = computed(() => this._state().editingCalificacion);
	readonly calificacionPrefill = computed(() => this._state().calificacionPrefill);
	// #endregion

	// #region Computed
	readonly calificacionesPorSemana = computed(() => {
		const cals = this.calificaciones();
		const grouped = new Map<number, CalificacionConNotasDto[]>();
		for (const cal of cals) {
			const key = cal.numeroSemana;
			const list = grouped.get(key) ?? [];
			list.push(cal);
			grouped.set(key, list);
		}
		return grouped;
	});

	readonly totalEvaluaciones = computed(() => this.calificaciones().length);
	// #endregion

	// #region ViewModel
	readonly vm = computed(() => ({
		calificaciones: this.calificaciones(),
		calificacionesPorSemana: this.calificacionesPorSemana(),
		periodos: this.periodos(),
		salonEstudiantes: this.salonEstudiantes(),
		gruposForCalificar: this.gruposForCalificar(),
		gruposForCalificarCargados: this.gruposForCalificarCargados(),
		calificacionConfig: this.calificacionConfig(),
		cupoPeso: this.cupoPeso(),
		loading: this.loading(),
		saving: this.saving(),
		totalEvaluaciones: this.totalEvaluaciones(),
		calificacionDialogVisible: this.calificacionDialogVisible(),
		calificarDialogVisible: this.calificarDialogVisible(),
		periodosDialogVisible: this.periodosDialogVisible(),
		selectedCalificacion: this.selectedCalificacion(),
		editingCalificacion: this.editingCalificacion(),
		calificacionPrefill: this.calificacionPrefill(),
	}));
	// #endregion

	// #region Comandos de mutacion
	setCalificaciones(calificaciones: CalificacionConNotasDto[]): void {
		this._state.update((s) => ({ ...s, calificaciones }));
	}

	setPeriodos(periodos: PeriodoCalificacionDto[]): void {
		this._state.update((s) => ({ ...s, periodos }));
	}

	setSalonEstudiantes(estudiantes: ProfesorEstudianteSalonDto[]): void {
		this._state.update((s) => ({ ...s, salonEstudiantes: estudiantes }));
	}

	setGruposForCalificar(grupos: GrupoContenidoDto[]): void {
		this._state.update((s) => ({ ...s, gruposForCalificar: grupos, gruposForCalificarCargados: true }));
	}

	setCalificacionConfig(config: ConfiguracionCalificacionListDto | null): void {
		this._state.update((s) => ({ ...s, calificacionConfig: config }));
	}

	setCupoPeso(cupoPeso: CupoPesoDto | null): void {
		this._state.update((s) => ({ ...s, cupoPeso }));
	}

	setSalonContexto(salonContexto: SalonPeriodoContexto | null): void {
		this._state.update((s) => ({ ...s, salonContexto }));
	}

	setLoading(loading: boolean): void {
		this._state.update((s) => ({ ...s, loading }));
	}

	setSaving(saving: boolean): void {
		this._state.update((s) => ({ ...s, saving }));
	}

	addCalificacion(cal: CalificacionConNotasDto): void {
		this._state.update((s) => ({
			...s,
			calificaciones: [...s.calificaciones, cal],
		}));
	}

	removeCalificacion(calificacionId: number): void {
		this._state.update((s) => ({
			...s,
			calificaciones: s.calificaciones.filter((c) => c.id !== calificacionId),
		}));
	}

	/** Update notas for a specific calificacion after batch grading. */
	updateCalificacionNotas(calificacionId: number, notas: CalificacionConNotasDto['notas']): void {
		this._state.update((s) => ({
			...s,
			calificaciones: s.calificaciones.map((c) =>
				c.id === calificacionId ? { ...c, notas } : c,
			),
		}));
	}

	/** Replace a calificacion in-place (e.g. after type change). */
	replaceCalificacion(cal: CalificacionConNotasDto): void {
		this._state.update((s) => ({
			...s,
			calificaciones: s.calificaciones.map((c) => (c.id === cal.id ? cal : c)),
		}));
	}

	addPeriodo(periodo: PeriodoCalificacionDto): void {
		this._state.update((s) => ({
			...s,
			periodos: [...s.periodos, periodo].sort((a, b) => a.orden - b.orden),
		}));
	}

	removePeriodo(periodoId: number): void {
		this._state.update((s) => ({
			...s,
			periodos: s.periodos.filter((p) => p.id !== periodoId),
		}));
	}
	// #endregion

	// #region Comandos de UI
	openCalificacionDialog(editing: CalificacionDto | null = null, prefill: EvaluacionPrefill | null = null): void {
		this._state.update((s) => ({
			...s,
			calificacionDialogVisible: true,
			editingCalificacion: editing,
			calificacionPrefill: prefill,
		}));
	}

	closeCalificacionDialog(): void {
		this._state.update((s) => ({
			...s,
			calificacionDialogVisible: false,
			editingCalificacion: null,
			calificacionPrefill: null,
		}));
	}

	openCalificarDialog(cal: CalificacionConNotasDto): void {
		this._state.update((s) => ({
			...s,
			calificarDialogVisible: true,
			selectedCalificacion: cal,
			gruposForCalificar: [],
			gruposForCalificarCargados: false,
		}));
	}

	closeCalificarDialog(): void {
		this._state.update((s) => ({
			...s,
			calificarDialogVisible: false,
			selectedCalificacion: null,
			gruposForCalificar: [],
			gruposForCalificarCargados: false,
		}));
	}

	openPeriodosDialog(): void {
		this._state.update((s) => ({ ...s, periodosDialogVisible: true }));
	}

	closePeriodosDialog(): void {
		this._state.update((s) => ({ ...s, periodosDialogVisible: false }));
	}

	reset(): void {
		this._state.set(initialState);
	}
	// #endregion
}
