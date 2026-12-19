// #region Imports
import {
	ChangeDetectionStrategy,
	Component,
	DestroyRef,
	ElementRef,
	OnInit,
	computed,
	inject,
	output,
	signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Observable, Subject, catchError, finalize, forkJoin, of, switchMap } from 'rxjs';

import { logger } from '@core/helpers';
import { AttendanceSignalRService, StorageService, UserProfileService } from '@core/services';
import { SwService } from '@core/services/sw';
import { ViewAsContextService } from '@core/services/view-as';
import { EstudianteAsistencia, RevisionDiaSalon, SalonProfesor } from '@data/models';
import { EduConfirmDialog, EduConfirmationService, EduPeriodNav, EduSelectButton, EduStateBlock } from '@edu-ui';
import { SalonSelectorComponent } from '@features/intranet/components/attendance/salon-selector/salon-selector.component';
import { AttendanceDataService, FECHA_INICIO_REGISTRO } from '@features/intranet/services/attendance/attendance-data.service';
import { AttendancePdfService } from '@features/intranet/services/attendance/attendance-pdf.service';
import { AttendanceScopeStudentNoticeComponent } from '@intranet-shared/components/attendance-scope-student-notice';
import { AttendanceService, DayReviewFacade } from '@intranet-shared/services';
import { esGradoAsistenciaDiaria } from '@shared/constants';
import { filtrarPorPeriodoAcademico, periodoEnMes } from '@shared/models';

import { PageHeaderComponent } from '@intranet-shared/components/page-header/page-header.component';
import { DayReviewBannerComponent } from '@intranet-shared/components/day-review-banner/day-review-banner.component';
import { RegisterSelection, TeacherRegisterDetailComponent } from './components/teacher-register-detail/teacher-register-detail.component';
import { TeacherRegisterExportComponent } from './components/teacher-register-export/teacher-register-export.component';
import { TeacherRegisterGridComponent } from './components/teacher-register-grid/teacher-register-grid.component';
import { MONTH_LABEL, REGISTER_LEGEND, SORT_OPTIONS, firstOfMonth } from './teacher-register.constants';
import { RegisterSort, buildTeacherRegister, registerTotals, sortRegisterRows } from './teacher-register.mapper';
// #endregion

type LoadState = 'loading' | 'ready' | 'error';

/**
 * «Cuaderno del mes» del profesor (P127 F7): estudiantes × días, porcentaje del servidor (`INV-C19`),
 * «Justificar» con motivo (`INV-AD11`) y «Cerrar el día» (`INV-AD10`).
 */
// #region Implementation
@Component({
	selector: 'app-attendance-profesor-estudiantes',
	standalone: true,
	imports: [
		FormsModule,
		SalonSelectorComponent,
		AttendanceScopeStudentNoticeComponent,
		DayReviewBannerComponent,
		PageHeaderComponent,
		TeacherRegisterDetailComponent,
		TeacherRegisterExportComponent,
		TeacherRegisterGridComponent,
		EduConfirmDialog,
		EduPeriodNav,
		EduSelectButton,
		EduStateBlock,
	],
	providers: [AttendancePdfService, DayReviewFacade, EduConfirmationService],
	templateUrl: './attendance-profesor-estudiantes.component.html',
	styleUrl: './attendance-profesor-estudiantes.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AttendanceProfesorEstudiantesComponent implements OnInit {
	private readonly asistenciaService = inject(AttendanceService);
	private readonly dayReview = inject(DayReviewFacade);
	private readonly attendanceData = inject(AttendanceDataService);
	private readonly pdf = inject(AttendancePdfService);
	private readonly confirmation = inject(EduConfirmationService);
	private readonly signalR = inject(AttendanceSignalRService);
	private readonly sw = inject(SwService);
	private readonly storage = inject(StorageService);
	private readonly userProfile = inject(UserProfileService);
	private readonly viewAsContext = inject(ViewAsContextService);
	private readonly destroyRef = inject(DestroyRef);
	private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

	/**
	 * Emite cuando se terminó de cargar la lista de salones del profesor.
	 * El shell usa esto para decidir si mostrar el tab "Mis estudiantes".
	 */
	readonly salonesLoaded = output<SalonProfesor[]>();

	protected readonly sortOptions = SORT_OPTIONS;
	protected readonly legend = REGISTER_LEGEND;

	/** Bajo "ver como" debe mostrar el nombre del profesor impersonado (INV-VIEWAS01). */
	readonly nombreProfesor = computed(
		() => this.viewAsContext.activeContext()?.nombreCompleto ?? this.userProfile.userName(),
	);
	/** Con «ver como» el servidor rechaza las escrituras: no se ofrecen. */
	readonly readOnly = computed(() => !!this.viewAsContext.activeContext());

	// #region Estado
	private readonly today = signal(new Date());
	readonly month = signal<Date>(firstOfMonth(new Date()));
	readonly loadingSalones = signal(true);
	readonly state = signal<LoadState>('loading');
	readonly students = signal<EstudianteAsistencia[]>([]);
	readonly sort = signal<RegisterSort>('name');
	readonly selectedKey = signal<string | null>(null);
	readonly saving = signal(false);
	readonly closing = this.dayReview.busy;

	private readonly loadRequest = new Subject<void>();
	// #endregion

	// #region Salones
	/** Salón pendiente de selección (viene de query param antes de que carguen los salones) */
	private pendingSalonId: number | null = null;
	private readonly allSalones = signal<SalonProfesor[]>([]);
	readonly salones = computed(() => {
		const all = this.allSalones().filter((s) => s.totalEstudiantes > 0 && esGradoAsistenciaDiaria(s.graOrden));
		const periodo = periodoEnMes(this.month().getMonth() + 1);
		return filtrarPorPeriodoAcademico(all, periodo, (s) => s.seccion);
	});
	/** Distingue "sin salones" de "salones fuera de alcance" en el template. */
	readonly hasAnySalonAsignado = computed(() => this.allSalones().length > 0);
	readonly selectedSalonId = signal<number | null>(null);
	/** Se busca en todos: el query param puede apuntar a un salón fuera del filtro de verano. */
	readonly selectedSalon = computed(
		() => this.allSalones().find((s) => s.salonId === this.selectedSalonId()) ?? null,
	);
	/** Plan 27 · INV-C11 — salón sin asistencia biométrica. */
	readonly salonFueraAlcance = computed(() => {
		const salon = this.selectedSalon();
		return !!salon && !esGradoAsistenciaDiaria(salon.graOrden);
	});
	// #endregion

	// #region Cuaderno
	readonly monthNumber = computed(() => this.month().getMonth() + 1);
	readonly year = computed(() => this.month().getFullYear());
	readonly monthLabel = computed(() => MONTH_LABEL.format(this.month()));
	readonly prevDisabled = computed(() => this.month().getTime() <= firstOfMonth(FECHA_INICIO_REGISTRO).getTime());
	readonly nextDisabled = computed(() => this.month().getTime() >= firstOfMonth(this.today()).getTime());

	private readonly register = computed(() =>
		buildTeacherRegister({
			students: this.students(),
			month: this.monthNumber(),
			year: this.year(),
			today: this.today(),
			estadoDiaSinRegistro: (date, keys) => this.attendanceData.estadoDiaSinRegistro(date, keys),
		}),
	);
	readonly days = computed(() => this.register().days);
	readonly rows = computed(() => sortRegisterRows(this.register().rows, this.sort()));
	readonly totals = computed(() => registerTotals(this.students()));
	/** Subtítulo del prototipo: salón · cantidad de estudiantes · alcance de la vista. */
	readonly subtitleText = computed(() => {
		const name = this.selectedSalon()?.nombreSalon;
		if (!name || this.state() !== 'ready' || this.rows().length === 0) return name ?? '';
		return `${name} · ${this.rows().length} estudiantes · un vistazo a todo el mes`;
	});
	readonly caption = computed(
		() => `Asistencia de ${this.selectedSalon()?.nombreSalon ?? 'el salón'} en ${this.monthLabel()}`,
	);

	readonly selection = computed<RegisterSelection | null>(() => {
		const key = this.selectedKey();
		if (!key) return null;
		for (const row of this.register().rows) {
			const cell = row.cells.find((c) => c.key === key);
			if (cell) return { estudianteId: row.estudianteId, studentName: row.nombre, cell };
		}
		return null;
	});

	/** La revisión es solo del día de hoy: no se muestra al mirar otro mes. */
	readonly salonReview = computed<RevisionDiaSalon | null>(() => {
		if (this.month().getTime() !== firstOfMonth(this.today()).getTime()) return null;
		return this.dayReview.review()?.salones.find((s) => s.salonId === this.selectedSalonId()) ?? null;
	});
	// #endregion

	// #region Ciclo de vida
	ngOnInit(): void {
		this.pdf.init(() => {
			const salon = this.selectedSalon();
			return salon ? { grado: salon.grado, gradoCodigo: salon.gradoCodigo, seccion: salon.seccion } : null;
		});
		this.listenLoadRequests();
		this.listenSignalR();
		this.loadSalones();
		this.dayReview.load();
	}
	// #endregion

	// #region Carga
	private listenLoadRequests(): void {
		// * switchMap: al cambiar rápido de mes o salón, solo vale la última respuesta.
		this.loadRequest
			.pipe(
				switchMap(() => this.fetchStudents()),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe((students) => {
				this.students.set(students ?? []);
				this.state.set(students ? 'ready' : 'error');
			});
	}

	/** `null` = la carga falló. */
	private fetchStudents(): Observable<EstudianteAsistencia[] | null> {
		const salon = this.selectedSalon();
		if (!salon) return of([]);
		return this.asistenciaService
			.getAsistenciasGrado(salon.grado, salon.seccion, this.monthNumber(), this.year())
			.pipe(
				catchError((err) => {
					logger.warn('CuadernoProfesor: no se pudo cargar el mes', err);
					return of(null);
				}),
			);
	}

	/** `silent`: refresca sin volver al estado «cargando» (tras justificar o una marcación nueva). */
	loadMonth(silent = false): void {
		this.today.set(new Date());
		if (!silent) {
			this.state.set('loading');
			this.selectedKey.set(null);
		}
		this.loadRequest.next();
	}

	private refresh(): void {
		void this.sw.invalidateCacheByPattern('/api/ConsultaAsistencia').then(() => {
			this.loadMonth(true);
			this.dayReview.load();
		});
	}

	private listenSignalR(): void {
		this.signalR.connect().catch((err) => logger.warn('CuadernoProfesor: sin conexión a AsistenciaHub', err));
		this.signalR.asistenciaRegistrada$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
			if (this.month().getTime() === firstOfMonth(new Date()).getTime()) this.refresh();
		});
	}

	private loadSalones(): void {
		// * Fetch from both ProfesorSalon (tutor) and Horarios (teaching), then merge.
		forkJoin({
			tutoria: this.asistenciaService.getSalonesProfesor(),
			horario: this.asistenciaService.getSalonesProfesorPorHorario(),
		})
			.pipe(
				takeUntilDestroyed(this.destroyRef),
				finalize(() => this.loadingSalones.set(false)),
			)
			.subscribe({
				next: ({ tutoria, horario }) => {
					const ids = new Set(tutoria.map((s) => s.salonId));
					const merged = [...tutoria, ...horario.filter((s) => !ids.has(s.salonId))];
					this.allSalones.set(merged);
					this.salonesLoaded.emit(merged);
					this.selectInitialSalon();
				},
				error: () => this.salonesLoaded.emit([]),
			});
	}
	// #endregion

	// #region Selección de salón, mes y celda
	private selectInitialSalon(): void {
		const pending = this.pendingSalonId;
		this.pendingSalonId = null;
		const stored = this.storage.getSelectedSalonId();
		const id =
			this.allSalones().find((s) => s.salonId === pending)?.salonId ??
			this.salones().find((s) => s.salonId === stored)?.salonId ??
			this.salones()[0]?.salonId ??
			null;
		if (id === null) return;
		this.selectedSalonId.set(id);
		this.storage.setSelectedSalonId(id);
		this.loadMonth();
	}

	selectSalon(salonId: number): void {
		if (this.selectedSalonId() === salonId) return;
		this.selectedSalonId.set(salonId);
		this.storage.setSelectedSalonId(salonId);
		this.loadMonth();
	}

	/** Pre-selecciona un salón desde query param (ej: navegación desde horarios). */
	selectSalonFromQueryParam(salonId: number): void {
		if (this.salones().length > 0) this.selectSalon(salonId);
		else this.pendingSalonId = salonId;
	}

	/** `-1` = mes anterior, `1` = mes siguiente. */
	goToMonth(offset: -1 | 1): void {
		const current = this.month();
		this.month.set(new Date(current.getFullYear(), current.getMonth() + offset, 1));
		// * El filtro de verano puede dejar fuera al salón elegido.
		if (!this.salones().some((s) => s.salonId === this.selectedSalonId())) {
			this.selectedSalonId.set(this.salones()[0]?.salonId ?? null);
		}
		this.loadMonth();
	}

	toggleCell(key: string): void {
		this.selectedKey.update((current) => (current === key ? null : key));
	}

	/** Cierra el detalle y devuelve el foco a la celda: si no, el teclado vuelve al inicio de la página. */
	closeDetail(): void {
		const cell = this.host.nativeElement.querySelector<HTMLElement>('table button[aria-pressed="true"]');
		this.selectedKey.set(null);
		cell?.focus();
	}

	/** Lo llama el shell (botón «Recargar» de la cabecera). */
	reload(): void {
		this.refresh();
	}
	// #endregion

	// #region Justificar
	justify(observacion: string): void {
		this.sendJustification(observacion, false);
	}

	removeJustification(): void {
		this.sendJustification('', true);
	}

	private sendJustification(observacion: string, quitar: boolean): void {
		const selection = this.selection();
		if (!selection || this.readOnly() || this.saving()) return;

		this.saving.set(true);
		this.asistenciaService
			.justificarAsistencia(selection.estudianteId, selection.cell.day.date, observacion, quitar)
			.pipe(
				takeUntilDestroyed(this.destroyRef),
				finalize(() => this.saving.set(false)),
			)
			.subscribe({
				// * El interceptor desenvuelve la respuesta: llegar aquí ya es éxito. Los errores muestran su toast.
				next: () => {
					this.closeDetail();
					this.refresh();
				},
				error: (err) => logger.warn('CuadernoProfesor: no se pudo justificar', err),
			});
	}
	// #endregion

	// #region Cerrar el día
	confirmCloseDay(): void {
		const salon = this.salonReview();
		if (!salon || this.readOnly()) return;
		const pending = salon.sinRegistro === 1 ? '1 estudiante queda' : `${salon.sinRegistro} estudiantes quedan`;
		this.confirmation.confirm({
			header: 'Cerrar el día',
			message: `${pending} sin registro en ${salon.nombreSalon}. Cerrar el día solo confirma que lo revisaste: no cambia ningún estado ni envía correos.`,
			acceptLabel: 'Cerrar el día',
			accept: () => this.dayReview.close(salon.salonId),
		});
	}

	reopenDay(): void {
		const salon = this.salonReview();
		if (!salon || this.readOnly()) return;
		this.dayReview.reopen(salon.salonId);
	}
	// #endregion
}
// #endregion
