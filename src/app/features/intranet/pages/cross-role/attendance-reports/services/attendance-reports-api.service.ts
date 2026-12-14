import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '@config';
import type { Observable } from 'rxjs';
import { formatDateLocalIso, clampSearch } from '@core/helpers';
import type { PersonaParaSeleccion } from '@data/models';
import type {
	ActualizarBimestrePayload,
	BimestreAsistencia,
	ReporteFiltrado,
	ReporteFilters,
	TendenciaAsistencia,
	TendenciaRangoTipo,
	UsuarioReporteFilters,
} from '../models';

@Injectable({ providedIn: 'root' })
export class AttendanceReportsApiService {
	private readonly http = inject(HttpClient);
	private readonly apiUrl = `${environment.apiUrl}/api/ReportesAsistencia`;
	private readonly personasUrl = `${environment.apiUrl}/api/asistencia-admin`;
	private readonly bimestresUrl = `${environment.apiUrl}/api/BimestresAsistencia`;

	// #region Consultas
	getReporte(filters: ReporteFilters): Observable<ReporteFiltrado> {
		const params = this.buildParams(filters);
		return this.http.get<ReporteFiltrado>(`${this.apiUrl}/datos`, { params });
	}

	/** Serie temporal por tipo de persona (Semana: ~5 puntos día a día, Mes: 4-5 puntos semana a semana). */
	getTendencia(
		rango: TendenciaRangoTipo,
		fecha: Date,
		sedeId?: number | null,
	): Observable<TendenciaAsistencia> {
		let params = new HttpParams().set('rango', rango).set('fecha', formatDateLocalIso(fecha));
		if (sedeId) params = params.set('sedeId', sedeId.toString());
		return this.http.get<TendenciaAsistencia>(`${this.apiUrl}/tendencia`, { params });
	}

	descargarPdf(filters: ReporteFilters): Observable<Blob> {
		const params = this.buildParams(filters);
		return this.http.get(`${this.apiUrl}/pdf`, {
			params,
			responseType: 'blob',
		});
	}

	descargarExcel(filters: ReporteFilters): Observable<Blob> {
		const params = this.buildParams(filters);
		return this.http.get(`${this.apiUrl}/excel`, {
			params,
			responseType: 'blob',
		});
	}
	// #endregion

	// #region Bimestres (Plan xrepo-116) — rango editable por año
	getBimestres(anio: number): Observable<BimestreAsistencia[]> {
		return this.http.get<BimestreAsistencia[]>(this.bimestresUrl, { params: new HttpParams().set('anio', anio.toString()) });
	}

	actualizarBimestre(id: number, payload: ActualizarBimestrePayload): Observable<BimestreAsistencia> {
		return this.http.put<BimestreAsistencia>(`${this.bimestresUrl}/${id}`, payload);
	}
	// #endregion

	// #region Reporte por usuario individual (Plan xrepo-109 F5/F6)
	/** Búsqueda de personas (cualquier rol) para el selector del reporte individual. */
	buscarPersonas(search: string): Observable<PersonaParaSeleccion[]> {
		let params = new HttpParams();
		if (search) params = params.set('search', clampSearch(search));
		return this.http.get<PersonaParaSeleccion[]>(`${this.personasUrl}/personas`, { params });
	}

	descargarPdfUsuario(filters: UsuarioReporteFilters): Observable<Blob> {
		const params = this.buildParamsUsuario(filters);
		return this.http.get(`${this.apiUrl}/usuario/pdf`, { params, responseType: 'blob' });
	}

	descargarExcelUsuario(filters: UsuarioReporteFilters): Observable<Blob> {
		const params = this.buildParamsUsuario(filters);
		return this.http.get(`${this.apiUrl}/usuario/excel`, { params, responseType: 'blob' });
	}

	private buildParamsUsuario(filters: UsuarioReporteFilters): HttpParams {
		const { persona, fechaInicio, fechaFin } = filters;
		if (!persona || !fechaInicio || !fechaFin) {
			throw new Error('buildParamsUsuario: persona, fechaInicio y fechaFin son requeridos.');
		}
		return new HttpParams()
			.set('personaCodId', persona.estudianteId.toString())
			.set('tipoPersona', persona.tipoPersona)
			.set('nombreCompleto', persona.nombreCompleto)
			.set('fechaInicio', formatDateLocalIso(fechaInicio))
			.set('fechaFin', formatDateLocalIso(fechaFin));
	}
	// #endregion

	// #region Helpers
	private buildParams(filters: ReporteFilters): HttpParams {
		const fecha = formatDateLocalIso(filters.fecha);
		let params = new HttpParams()
			.set('filtro', filters.estado)
			.set('rango', filters.rango)
			.set('fecha', fecha)
			.set('tipoPersona', filters.tipoPersona);
		if (filters.tipoPersona !== 'P' && filters.tipoPersona !== 'A'
			&& filters.tipoPersona !== 'C' && filters.tipoPersona !== 'M') {
			params = params.set('salones', filters.salonesSeleccionados.join(','));
		}
		if (filters.rango === 'bimestre' && filters.bimestreId) {
			params = params.set('bimestreId', filters.bimestreId.toString());
		}
		if (filters.sedeId) {
			params = params.set('sedeId', filters.sedeId.toString());
		}
		return params;
	}
	// #endregion
}
