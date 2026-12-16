import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '@config/environment';
import { RevisionDiaEstado, RevisionDiaSalon } from '@data/models';

/** El GET falla en silencio: si el BE aún no lo tiene, la pantalla solo esconde el botón. */
const SIN_TOAST = { headers: new HttpHeaders({ 'X-Skip-Error-Toast': 'true' }) };

/** «Cerrar el día» (`INV-AD10`): confirmación de revisión de un salón. */
@Injectable({ providedIn: 'root' })
export class DayReviewApiService {
	private readonly http = inject(HttpClient);
	private readonly apiUrl = `${environment.apiUrl}/api/revision-dia-asistencia`;

	/** Estado de los salones que el usuario puede revisar; sin `fecha` (`yyyy-mm-dd`), hoy. */
	getStatus(fecha?: string): Observable<RevisionDiaEstado> {
		const params: Record<string, string> = {};
		if (fecha) params['fecha'] = fecha;
		return this.http.get<RevisionDiaEstado>(this.apiUrl, { ...SIN_TOAST, params });
	}

	close(salonId: number): Observable<RevisionDiaSalon> {
		return this.http.post<RevisionDiaSalon>(`${this.apiUrl}/${salonId}/cerrar`, null);
	}

	/** Pasado el día, el servidor exige `observacion` y solo se la acepta a un administrativo. */
	reopen(salonId: number, fecha: string, observacion?: string): Observable<RevisionDiaSalon> {
		return this.http.post<RevisionDiaSalon>(`${this.apiUrl}/${salonId}/reabrir`, { fecha, observacion });
	}
}
