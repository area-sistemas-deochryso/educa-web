import { DestroyRef, inject, Injectable } from '@angular/core';
import { UserProfileService } from '@core/services';
import { ErrorHandlerService } from '@core/services/error';
import { createLoader, downloadBlob, facadeErrorHandler, type Loader, sanitizeFileNameSegment } from '@core/helpers';
import {
	DirectorAttendanceApiService,
	TeacherAttendanceApiService,
} from '@intranet-shared/services';
import { isAdminRole } from '@shared/utils';
import { esGradoAsistenciaDiaria } from '@shared/constants';
import { forkJoin, tap, type Observable } from 'rxjs';
import { AttendanceReportsApiService } from './attendance-reports-api.service';
import { AttendanceReportsStore } from './attendance-reports.store';
import { ESTADO_OPTIONS, RANGO_OPTIONS, TIPO_PERSONA_OPTIONS } from '../config/attendance-reports.config';
import {
	elegirBimestreDefault,
	type ActualizarBimestrePayload,
	type BimestreAsistencia,
	type ReporteFilters,
	type ReporteFiltrado,
} from '../models';

@Injectable({ providedIn: 'root' })
export class AttendanceReportsFacade {
	// #region Dependencias
	private readonly store = inject(AttendanceReportsStore);
	private readonly api = inject(AttendanceReportsApiService);
	private readonly directorApi = inject(DirectorAttendanceApiService);
	private readonly profesorApi = inject(TeacherAttendanceApiService);
	private readonly userProfile = inject(UserProfileService);
	private readonly destroyRef = inject(DestroyRef);
	private readonly errHandler = facadeErrorHandler({ tag: 'AttendanceReports', errorHandler: inject(ErrorHandlerService) });
	private readonly salonesLoader = this.loaderFor((loading) => this.store.setLoadingSalones(loading));
	private readonly bimestresLoader = this.loaderFor((loading) => this.store.setLoadingBimestres(loading));
	private readonly reporteLoader = this.loaderFor((loading) => this.store.setLoading(loading));
	private readonly pdfLoader = this.loaderFor((loading) => this.store.setExportingPdf(loading));
	private readonly excelLoader = this.loaderFor((loading) => this.store.setExportingExcel(loading));
	// #endregion

	// #region Estado expuesto
	readonly vm = this.store.vm;
	// #endregion

	// #region Carga de salones
	loadSalones(): void {
		if (this.store.loadingSalones()) return;

		const rol = this.userProfile.userRole();

		if (isAdminRole(rol)) {
			this.salonesLoader.run(this.directorApi.getSalonesDirector(), {
				action: 'cargar salones',
				onData: (salones) =>
					this.store.setSalonesDisponibles(salones.filter((s) => esGradoAsistenciaDiaria(s.graOrden))),
				notify: false,
			});
		} else {
			const source$ = forkJoin([
				this.profesorApi.getSalonesProfesor(),
				this.profesorApi.getSalonesProfesorPorHorario(),
			]);
			this.salonesLoader.run(source$, {
				action: 'cargar salones',
				onData: ([tutoria, horario]) => {
					const unique = new Map<string, (typeof tutoria)[0]>();
					[...tutoria, ...horario].forEach((s) => {
						unique.set(`${s.grado}-${s.seccion}`, s);
					});
					this.store.setSalonesDisponibles([...unique.values()].filter((s) => esGradoAsistenciaDiaria(s.graOrden)));
				},
				notify: false,
			});
		}
	}
	// #endregion

	// #region Bimestres (Plan xrepo-116)
	/** Carga los bimestres del año en curso y preselecciona el vigente si el usuario aún no eligió uno. */
	loadBimestres(): void {
		if (this.store.loadingBimestres()) return;

		this.bimestresLoader.run(this.api.getBimestres(new Date().getFullYear()), {
			action: 'cargar bimestres',
			onData: (bimestres) => {
				this.store.setBimestres(bimestres);
				this.seleccionarBimestreSiFalta(bimestres);
			},
			notify: false,
		});
	}

	/** Guarda el rango de un bimestre y refresca la lista; el reporte ya generado no se regenera solo. */
	actualizarBimestre(id: number, payload: ActualizarBimestrePayload): Observable<BimestreAsistencia> {
		return this.api.actualizarBimestre(id, payload).pipe(
			tap((guardado) => {
				const lista = this.store.bimestres().map((b) => (b.id === guardado.id ? guardado : b));
				this.store.setBimestres(lista);
			}),
		);
	}

	private seleccionarBimestreSiFalta(bimestres: BimestreAsistencia[]): void {
		const actual = this.store.filters().bimestreId;
		if (actual != null && bimestres.some((b) => b.id === actual)) return;
		this.store.updateFilters({ bimestreId: elegirBimestreDefault(bimestres, new Date())?.id ?? null });
	}
	// #endregion

	// #region Generar reporte
	generarReporte(): void {
		if (this.store.loading()) return;

		const filters = this.store.filters();

		if (filters.rango === 'bimestre' && !filters.bimestreId) {
			this.store.setError('Debe seleccionar un bimestre.');
			return;
		}

		// Profesores y Asistentes administrativos no se agrupan por salón — BE ignora el selector
		const requiereSalones =
			filters.tipoPersona !== 'P' && filters.tipoPersona !== 'A'
			&& filters.tipoPersona !== 'C' && filters.tipoPersona !== 'M';
		if (requiereSalones && filters.salonesSeleccionados.length === 0) {
			this.store.setError('Debe seleccionar al menos un salón.');
			return;
		}

		this.store.setError(null);

		this.reporteLoader.run(this.api.getReporte(filters), {
			action: 'generar reporte',
			onData: (resultado) => this.store.setResultado(resultado),
			onError: () => this.store.setError('Error al generar el reporte.'),
			notify: false,
		});
	}
	// #endregion

	// #region Exportar PDF
	exportarPdf(): void {
		if (this.store.exportingPdf()) return;

		const filters = this.store.filters();
		const resultado = this.store.resultado();
		if (!resultado) return;

		this.pdfLoader.run(this.api.descargarPdf(filters), {
			action: 'exportar PDF',
			onData: (blob) => downloadBlob(blob, `${this.buildReportFileName(resultado)}.pdf`),
			notify: false,
		});
	}
	// #endregion

	// #region Exportar Excel
	exportarExcel(): void {
		if (this.store.exportingExcel()) return;

		const filters = this.store.filters();
		const resultado = this.store.resultado();
		if (!resultado) return;

		this.excelLoader.run(this.api.descargarExcel(filters), {
			action: 'exportar Excel',
			onData: (blob) => downloadBlob(blob, `${this.buildReportFileName(resultado)}.xlsx`),
			notify: false,
		});
	}
	// #endregion

	// #region Loaders
	/** Un loader por carga: salones, bimestres, reporte y cada export son independientes. */
	private loaderFor(setLoading: (loading: boolean) => void): Loader {
		return createLoader({ tag: 'AttendanceReports', destroyRef: this.destroyRef, errHandler: this.errHandler, setLoading });
	}
	// #endregion

	// #region Helpers — Naming de archivos exportados
	/** Reporte_Asistencia_{Tipo}_{Rango}_{Fecha(s)}_{ReportarSobre}, ej: Reporte_Asistencia_Todos_Mes_Septiembre_2026_Estudiantes */
	private buildReportFileName(resultado: ReporteFiltrado): string {
		const tipo = sanitizeFileNameSegment(
			ESTADO_OPTIONS.find((o) => o.value === resultado.filtroEstado)?.label ?? resultado.filtroEstado,
		);
		const rango = sanitizeFileNameSegment(
			RANGO_OPTIONS.find((o) => o.value === resultado.rangoTipo)?.label ?? resultado.rangoTipo,
		);
		const reportarSobre = sanitizeFileNameSegment(
			TIPO_PERSONA_OPTIONS.find((o) => o.value === resultado.tipoPersona)?.label ?? resultado.tipoPersona,
		);
		const fecha = this.buildFileNameFecha(resultado);

		return `Reporte_Asistencia_${tipo}_${rango}_${fecha}_${reportarSobre}`;
	}

	/**
	 * Precisión del segmento fecha según el rango: Día → un solo día, Semana → rango de días,
	 * Mes → nombre del mes en español + año (el BE ya calcula `nombreMes`, ej. "Septiembre").
	 * FechaInicio/FechaFin llegan del BE como DateTime ISO ("2026-09-01T00:00:00") — se recortan
	 * con slice, no con `Date`, para evitar corrimientos de huso horario.
	 */
	private buildFileNameFecha(resultado: ReporteFiltrado): string {
		const inicio = resultado.fechaInicio.slice(0, 10);
		const fin = resultado.fechaFin.slice(0, 10);

		if (resultado.rangoTipo === 'mes') {
			const anio = inicio.slice(0, 4);
			return resultado.nombreMes ? `${resultado.nombreMes}_${anio}` : inicio.slice(0, 7);
		}
		if (resultado.rangoTipo === 'semana') return `${inicio}_${fin}`;
		if (resultado.rangoTipo === 'bimestre') {
			const nombre = (resultado.nombreBimestre ?? 'Bimestre')
				.split(/\s+/)
				.map((palabra) => sanitizeFileNameSegment(palabra))
				.filter(Boolean)
				.join('_');
			return `${nombre}_${inicio}_${fin}`;
		}
		return inicio;
	}
	// #endregion

	// #region Filtros
	updateFilters(partial: Partial<ReporteFilters>): void {
		this.store.updateFilters(partial);
	}
	// #endregion
}
