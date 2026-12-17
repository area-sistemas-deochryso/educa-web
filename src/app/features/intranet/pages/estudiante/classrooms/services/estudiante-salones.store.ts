import { Injectable, signal, computed } from '@angular/core';
import { periodoActual, esVerano, filtrarPorPeriodoAcademico } from '@shared/models';
import {
	HorarioProfesorDto,
	EstudianteSalon,
	AsistenciaResumenEstado,
	MiAsistenciaCursoResumenDto,
	EstudianteMisNotasDto,
	GruposResumenDto,
	SolicitudJustificacionAsistenciaDto,
	JustificarInasistenciaContext,
} from '../../models';

@Injectable({ providedIn: 'root' })
export class StudentClassroomsStore {
	// #region Estado privado
	private readonly _horarios = signal<HorarioProfesorDto[]>([]);
	private readonly _loading = signal(false);
	private readonly _error = signal<string | null>(null);

	private readonly _esVerano = signal(esVerano(periodoActual()));

	// Dialog
	private readonly _dialogVisible = signal(false);
	private readonly _selectedSalonId = signal<number | null>(null);

	// Asistencia tab
	private readonly _asistenciaData = signal<MiAsistenciaCursoResumenDto | null>(null);
	private readonly _asistenciaLoading = signal(false);
	private readonly _asistenciaError = signal<string | null>(null);
	private readonly _asistenciaCursoId = signal<number | null>(null);
	private readonly _asistenciaResumenes = signal<Record<number, AsistenciaResumenEstado>>({});

	// Grupos tab
	private readonly _gruposData = signal<GruposResumenDto | null>(null);
	private readonly _gruposLoading = signal(false);
	private readonly _gruposCursoId = signal<number | null>(null);
	private readonly _gruposError = signal(false);

	// Notas tab
	private readonly _notasData = signal<EstudianteMisNotasDto[]>([]);
	private readonly _notasLoading = signal(false);

	// Solicitudes de justificación
	private readonly _solicitudes = signal<SolicitudJustificacionAsistenciaDto[]>([]);
	private readonly _solicitudSaving = signal(false);
	private readonly _justificarDialogVisible = signal(false);
	private readonly _justificarContext = signal<JustificarInasistenciaContext | null>(null);
	// #endregion

	// #region Computed — Salones derivados de horarios
	readonly salones = computed<EstudianteSalon[]>(() => {
		const horarios = this._horarios();
		const map = new Map<number, EstudianteSalon>();

		for (const h of horarios) {
			if (!map.has(h.salonId)) {
				map.set(h.salonId, {
					salonId: h.salonId,
					salonDescripcion: h.salonDescripcion,
					seccion: h.salonDescripcion.split(' ').pop() ?? '',
					cantidadEstudiantes: h.cantidadEstudiantes,
					cursos: [],
				});
			}
			const salon = map.get(h.salonId);
			if (!salon) continue;
			const cursoExists = salon.cursos.some((c) => c.cursoId === h.cursoId);
			if (!cursoExists) {
				salon.cursos.push({
					cursoId: h.cursoId,
					cursoNombre: h.cursoNombre,
					horarioId: h.id,
				});
			}
		}

		return [...map.values()];
	});

	readonly salonesFiltrados = computed(() => {
		const periodo = this._esVerano() ? { tipo: 'verano' as const, anio: new Date().getFullYear() } : { tipo: 'regular' as const, anio: new Date().getFullYear() };
		return filtrarPorPeriodoAcademico(this.salones(), periodo, (s) => s.seccion);
	});

	readonly selectedSalon = computed<EstudianteSalon | null>(() => {
		const id = this._selectedSalonId();
		if (!id) return null;
		return this.salones().find((s) => s.salonId === id) ?? null;
	});

	readonly cursosForSelectedSalon = computed(() => {
		const salon = this.selectedSalon();
		if (!salon) return [];
		return salon.cursos.map((c) => ({
			label: c.cursoNombre,
			value: c.horarioId,
		}));
	});
	// #endregion

	// #region Lecturas publicas
	readonly loading = this._loading.asReadonly();
	readonly error = this._error.asReadonly();
	readonly esVerano = this._esVerano.asReadonly();
	readonly dialogVisible = this._dialogVisible.asReadonly();
	readonly asistenciaData = this._asistenciaData.asReadonly();
	readonly asistenciaLoading = this._asistenciaLoading.asReadonly();
	readonly asistenciaError = this._asistenciaError.asReadonly();
	readonly asistenciaCursoId = this._asistenciaCursoId.asReadonly();
	readonly gruposData = this._gruposData.asReadonly();
	readonly gruposLoading = this._gruposLoading.asReadonly();
	readonly gruposCursoId = this._gruposCursoId.asReadonly();
	readonly gruposError = this._gruposError.asReadonly();
	readonly asistenciaResumenes = this._asistenciaResumenes.asReadonly();
	readonly notasData = this._notasData.asReadonly();
	readonly notasLoading = this._notasLoading.asReadonly();
	readonly solicitudes = this._solicitudes.asReadonly();
	readonly solicitudSaving = this._solicitudSaving.asReadonly();
	readonly justificarDialogVisible = this._justificarDialogVisible.asReadonly();
	readonly justificarContext = this._justificarContext.asReadonly();
	readonly isEmpty = computed(() => this.salones().length === 0 && !this._loading());
	// #endregion

	// #region ViewModel
	readonly vm = computed(() => ({
		salones: this.salonesFiltrados(),
		loading: this.loading(),
		error: this.error(),
		esVerano: this.esVerano(),
		isEmpty: this.isEmpty(),
		dialogVisible: this.dialogVisible(),
		selectedSalon: this.selectedSalon(),
		cursosForSelectedSalon: this.cursosForSelectedSalon(),
		asistenciaData: this.asistenciaData(),
		asistenciaLoading: this.asistenciaLoading(),
		asistenciaError: this.asistenciaError(),
		asistenciaCursoId: this.asistenciaCursoId(),
		gruposData: this.gruposData(),
		gruposLoading: this.gruposLoading(),
		gruposCursoId: this.gruposCursoId(),
		gruposError: this.gruposError(),
		asistenciaResumenes: this.asistenciaResumenes(),
		notasData: this.notasData(),
		notasLoading: this.notasLoading(),
		solicitudes: this.solicitudes(),
		solicitudSaving: this.solicitudSaving(),
		justificarDialogVisible: this.justificarDialogVisible(),
		justificarContext: this.justificarContext(),
	}));
	// #endregion

	// #region Comandos de datos
	setHorarios(horarios: HorarioProfesorDto[]): void {
		this._horarios.set(horarios);
	}

	setLoading(loading: boolean): void {
		this._loading.set(loading);
	}

	setError(error: string | null): void {
		this._error.set(error);
	}

	setEsVerano(esVerano: boolean): void {
		this._esVerano.set(esVerano);
	}

	setNotasData(notas: EstudianteMisNotasDto[]): void {
		this._notasData.set(notas);
	}

	setNotasLoading(loading: boolean): void {
		this._notasLoading.set(loading);
	}
	// #endregion

	// #region Comandos de solicitudes de justificación
	setSolicitudes(solicitudes: SolicitudJustificacionAsistenciaDto[]): void {
		this._solicitudes.set(solicitudes);
	}

	addSolicitud(solicitud: SolicitudJustificacionAsistenciaDto): void {
		this._solicitudes.update((current) => [...current, solicitud]);
	}

	setSolicitudSaving(saving: boolean): void {
		this._solicitudSaving.set(saving);
	}

	openJustificarDialog(context: JustificarInasistenciaContext): void {
		this._justificarContext.set(context);
		this._justificarDialogVisible.set(true);
	}

	closeJustificarDialog(): void {
		this._justificarDialogVisible.set(false);
		this._justificarContext.set(null);
	}
	// #endregion

	// #region Comandos de asistencia
	setAsistenciaData(data: MiAsistenciaCursoResumenDto | null): void {
		this._asistenciaData.set(data);
	}

	setAsistenciaLoading(loading: boolean): void {
		this._asistenciaLoading.set(loading);
	}

	setAsistenciaError(error: string | null): void {
		this._asistenciaError.set(error);
	}

	setAsistenciaCursoId(id: number | null): void {
		this._asistenciaCursoId.set(id);
	}

	setAsistenciaResumen(horarioId: number, estado: AsistenciaResumenEstado): void {
		this._asistenciaResumenes.update((actual) => ({ ...actual, [horarioId]: estado }));
	}
	// #endregion

	// #region Comandos de grupos
	setGruposData(data: GruposResumenDto | null): void {
		this._gruposData.set(data);
	}

	setGruposLoading(loading: boolean): void {
		this._gruposLoading.set(loading);
	}

	setGruposCursoId(id: number | null): void {
		this._gruposCursoId.set(id);
	}

	setGruposError(error: boolean): void {
		this._gruposError.set(error);
	}
	// #endregion

	// #region Comandos de UI
	openDialog(salonId: number): void {
		this._selectedSalonId.set(salonId);
		this._dialogVisible.set(true);
	}

	closeDialog(): void {
		this._dialogVisible.set(false);
		this._selectedSalonId.set(null);
		// Clear tab data
		this._asistenciaData.set(null);
		this._asistenciaError.set(null);
		this._asistenciaCursoId.set(null);
		this._asistenciaResumenes.set({});
		this._gruposData.set(null);
		this._gruposCursoId.set(null);
		this._gruposError.set(false);
	}
	// #endregion
}
