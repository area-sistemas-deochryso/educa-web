import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, finalize, of, switchMap } from 'rxjs';

import { logger } from '@core/helpers';
import { AttendanceSignalRService, StorageService } from '@core/services';
import { SwService } from '@core/services/sw';
import { EstudianteAsistencia, RevisionDiaSalon, SalonProfesor } from '@data/models';
import { AttendanceService, DayReviewFacade, DirectorAttendanceApiService } from '@intranet-shared/services';

import { AttendanceDateContext } from '../../attendance-date-context';
import { ClassroomSort, sortClassrooms, toIsoDate, toStudentRow } from './classroom-panel.models';

interface StudentsRequest {
	readonly grado: string;
	readonly seccion: string;
	readonly date: Date;
}

/** Estado del panel por salones: el día elegido, sus salones y los estudiantes del salón abierto. */
@Injectable()
export class ClassroomPanelFacade {
	private readonly api = inject(DirectorAttendanceApiService);
	private readonly attendance = inject(AttendanceService);
	private readonly dayReview = inject(DayReviewFacade);
	private readonly storage = inject(StorageService);
	private readonly sw = inject(SwService);
	private readonly signalR = inject(AttendanceSignalRService);
	private readonly dateContext = inject(AttendanceDateContext);
	private readonly destroyRef = inject(DestroyRef);
	private readonly studentRequests = new Subject<StudentsRequest | null>();

	/** Grado y sección de cada salón: la consulta por día los pide por nombre. */
	private readonly directory = signal<SalonProfesor[] | null>(null);
	private readonly students = signal<EstudianteAsistencia[]>([]);
	private readonly selectedId = signal<number | null>(null);

	readonly date = this.dateContext.fechaDia.asReadonly();
	readonly sort = signal<ClassroomSort>('pending');
	readonly studentsLoading = signal(false);
	readonly studentsFailed = signal(false);
	readonly saving = signal(false);

	readonly review = this.dayReview.review;
	readonly reviewFailed = this.dayReview.failed;
	readonly reviewBusy = this.dayReview.busy;

	readonly salons = computed(() => sortClassrooms(this.review()?.salones ?? [], this.sort()));
	readonly selected = computed<RevisionDiaSalon | null>(
		() => this.salons().find((s) => s.salonId === this.selectedId()) ?? null,
	);
	readonly rows = computed(() => {
		const missingState = this.review()?.estadoSinRegistro ?? '-';
		return this.students().map((s) => toStudentRow(s, missingState));
	});
	readonly isToday = computed(() => toIsoDate(this.date()) === toIsoDate(new Date()));

	private readonly grade = computed(
		() => this.directory()?.find((s) => s.salonId === this.selectedId()) ?? null,
		{ equal: (a, b) => a?.salonId === b?.salonId },
	);

	constructor() {
		this.studentRequests
			.pipe(
				switchMap((request) =>
					request
						? this.api.getAsistenciaDiaDirector(request.grado, request.seccion, request.date).pipe(catchError(() => of(null)))
						: of({ estudiantes: [] }),
				),
				takeUntilDestroyed(),
			)
			.subscribe((response) => {
				this.studentsFailed.set(response === null);
				this.students.set(response?.estudiantes ?? []);
				this.studentsLoading.set(false);
			});

		// * La selección se fija una sola vez: justificar cambia el orden y no debe cambiar de salón.
		effect(() => {
			const salons = this.salons();
			const directory = this.directory();
			if (!directory || salons.length === 0) return;
			untracked(() => {
				if (salons.some((s) => s.salonId === this.selectedId())) return;
				this.selectedId.set(this.defaultSalonId(salons, directory));
			});
		});

		effect(() => {
			const grade = this.grade();
			const date = this.date();
			untracked(() => {
				this.students.set([]);
				this.requestStudents(grade, date);
			});
		});
	}

	init(): void {
		this.api
			.getSalonesDirector()
			.pipe(
				catchError(() => of([])),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe((salons) => this.directory.set(salons));
		this.dayReview.load(toIsoDate(this.date()));
		this.listenNewRecords();
	}

	selectDate(date: Date): void {
		this.dateContext.fechaDia.set(date);
		this.dayReview.load(toIsoDate(date));
	}

	selectSalon(salonId: number): void {
		this.selectedId.set(salonId);
		const found = this.directory()?.find((s) => s.salonId === salonId);
		if (found) this.storage.setSelectedGradoSeccionDirector({ grado: found.grado, seccion: found.seccion });
	}

	/** Vuelve a leer el día. Antes descarta la copia del Service Worker para no mostrar el dato viejo. */
	refresh(): void {
		void this.sw.invalidateCacheByPattern('/api/ConsultaAsistencia').then(() => {
			this.dayReview.reload();
			this.requestStudents(this.grade(), this.date());
			this.dateContext.markDataChanged();
		});
	}

	justify(estudianteId: number, observacion: string, quitar: boolean): void {
		if (this.saving()) return;
		this.saving.set(true);
		this.attendance
			.justificarAsistencia(estudianteId, this.date(), observacion, quitar)
			.pipe(
				takeUntilDestroyed(this.destroyRef),
				finalize(() => this.saving.set(false)),
			)
			.subscribe({
				// * El interceptor desenvuelve la respuesta: llegar aquí ya es éxito. Los errores muestran su toast.
				next: () => this.refresh(),
				error: (err) => logger.warn('PanelSalones: no se pudo justificar', err),
			});
	}

	closeDay(salonId: number): void {
		this.dayReview.close(salonId, () => this.refresh());
	}

	reopenDay(salonId: number, observacion?: string): void {
		this.dayReview.reopen(salonId, observacion, () => this.refresh());
	}

	private requestStudents(grade: SalonProfesor | null, date: Date): void {
		this.studentsFailed.set(false);
		this.studentsLoading.set(!!grade);
		this.studentRequests.next(grade ? { grado: grade.grado, seccion: grade.seccion, date } : null);
	}

	private defaultSalonId(salons: RevisionDiaSalon[], directory: SalonProfesor[]): number {
		const stored = this.storage.getSelectedGradoSeccionDirector();
		const match = stored && directory.find((s) => s.grado === stored.grado && s.seccion === stored.seccion);
		return match && salons.some((s) => s.salonId === match.salonId) ? match.salonId : salons[0].salonId;
	}

	private listenNewRecords(): void {
		this.signalR.connect().catch((err) => logger.warn('PanelSalones: no se pudo conectar a AsistenciaHub', err));
		this.signalR.asistenciaRegistrada$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
			if (this.isToday()) this.refresh();
		});
	}
}
