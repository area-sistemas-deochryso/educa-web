import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '@config/environment';

import {
	ActualizarFaqRequest,
	CrearFaqRequest,
	FaqAdminDto,
	FaqImagenSubida,
} from '../models/faq-admin.models';

/**
 * Gateway del CRUD admin de FAQ + wizard (`AYUDA_FAQ_API_MANAGE`).
 * `apiResponseInterceptor` ya desenvuelve `ApiResponse<T>` — los métodos
 * devuelven el payload directo.
 */
@Injectable({ providedIn: 'root' })
export class FaqAdminService {
	private readonly http = inject(HttpClient);
	private readonly apiUrl = `${environment.apiUrl}/api/admin/faq`;

	getAll(): Observable<FaqAdminDto[]> {
		return this.http.get<FaqAdminDto[]>(this.apiUrl);
	}

	getById(id: number): Observable<FaqAdminDto> {
		return this.http.get<FaqAdminDto>(`${this.apiUrl}/${id}`);
	}

	crear(request: CrearFaqRequest): Observable<FaqAdminDto> {
		return this.http.post<FaqAdminDto>(this.apiUrl, request);
	}

	actualizar(id: number, request: ActualizarFaqRequest): Observable<FaqAdminDto> {
		return this.http.put<FaqAdminDto>(`${this.apiUrl}/${id}`, request);
	}

	eliminar(id: number): Observable<void> {
		return this.http.delete<void>(`${this.apiUrl}/${id}`);
	}

	/**
	 * Sube capturas de pasos al contenedor público de ayuda. Con `nombreUnico` el nombre lleva fecha y hora
	 * (subida desde un paso); sin él conserva el nombre original y reemplaza si ya existe (carga masiva).
	 */
	subirImagenes(archivos: File[], nombreUnico: boolean): Observable<FaqImagenSubida[]> {
		const body = new FormData();
		archivos.forEach((f) => body.append('archivos', f, f.name));
		body.append('nombreUnico', String(nombreUnico));
		return this.http.post<FaqImagenSubida[]>(`${this.apiUrl}/imagenes`, body);
	}
}
