import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '@config/environment';
import { SolicitudJustificacionAsistenciaDto } from '@data/models';

/**
 * Gateway de la bandeja de aprobación (Profesor + roles administrativos),
 * protegida por `JUSTIFICACION_ASISTENCIA_API_APPROVE` (Plan 101 F4). Dominio
 * `/api/justificacion-asistencia`, distinto del `EstudianteApiService`
 * (mismo controller BE, endpoints de autoservicio vs. bandeja).
 */
@Injectable({ providedIn: 'root' })
export class JustificacionAsistenciaBandejaApiService {
	private readonly http = inject(HttpClient);
	private readonly baseUrl = `${environment.apiUrl}/api/justificacion-asistencia`;

	getBandeja(): Observable<SolicitudJustificacionAsistenciaDto[]> {
		return this.http.get<SolicitudJustificacionAsistenciaDto[]>(`${this.baseUrl}/bandeja`);
	}

	/** Solo el conteo de pendientes (COUNT en SQL): para widgets que no necesitan la lista. */
	getResumen(): Observable<{ pendientes: number }> {
		return this.http.get<{ pendientes: number }>(`${this.baseUrl}/bandeja/resumen`);
	}

	aprobar(id: number): Observable<SolicitudJustificacionAsistenciaDto> {
		return this.http.post<SolicitudJustificacionAsistenciaDto>(`${this.baseUrl}/${id}/aprobar`, {});
	}

	rechazar(id: number, motivo: string): Observable<SolicitudJustificacionAsistenciaDto> {
		return this.http.post<SolicitudJustificacionAsistenciaDto>(`${this.baseUrl}/${id}/rechazar`, {
			motivo,
		});
	}
}
