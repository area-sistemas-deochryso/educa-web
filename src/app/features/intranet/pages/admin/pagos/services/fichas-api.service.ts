// #region Imports
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '@config/environment';
import { clampSearch } from '@core/helpers';
import type {
	FichaDetalle,
	FichaDocumentoTipo,
	FichaFiltros,
	FichaLista,
	GuardarFichaPayload,
	GuardarFichaResultado,
	PersonaPorDocumento,
	PromocionFichaResultado,
	SedeFicha,
} from '@data/models';
// #endregion

/**
 * La pantalla de fichas muestra cada rechazo en línea por `errorCode` (duplicado, estudiante existente, conflicto):
 * el toast global repetiría el texto crudo del servidor. Los 5xx y los status 0 se siguen reportando.
 */
const SIN_TOAST = { headers: new HttpHeaders({ 'X-Skip-Error-Toast': 'true' }) };

/**
 * Cliente de `/api/pagos/fichas` (xrepo-125 F2). Mismo permiso que el resto de pagos (`PAGOS_API_MANAGE`, INV-PG21).
 * Las respuestas `ApiResponse<T>` las desenvuelve el interceptor. Pagos no se cachea en el SW (INV-WAL-RES11): cada
 * GET va a la red. Quien llama no reintenta 4xx/429. Los números de documento nunca se registran en logs.
 */
@Injectable({ providedIn: 'root' })
export class FichasApiService {
	private readonly http = inject(HttpClient);
	private readonly apiUrl = `${environment.apiUrl}/api/pagos/fichas`;

	/** Lista paginada (`pageSize` máx. 100). `buscar`: 8 dígitos = DNI exacto; otro texto = nombre. */
	listar(filtros: FichaFiltros): Observable<FichaLista> {
		let params = new HttpParams();
		if (filtros.anio != null) params = params.set('anio', filtros.anio);
		if (filtros.situacion) params = params.set('situacion', filtros.situacion);
		const buscar = filtros.buscar?.trim();
		if (buscar) params = params.set('buscar', clampSearch(buscar));
		if (filtros.page != null) params = params.set('page', filtros.page);
		if (filtros.pageSize != null) params = params.set('pageSize', filtros.pageSize);
		return this.http.get<FichaLista>(this.apiUrl, { params, ...SIN_TOAST });
	}

	detalle(id: number): Observable<FichaDetalle> {
		return this.http.get<FichaDetalle>(`${this.apiUrl}/${id}`, SIN_TOAST);
	}

	/** Persona por tipo + número exactos; `null` si no existe (no es un error). */
	personaPorDocumento(tipo: FichaDocumentoTipo, numero: string): Observable<PersonaPorDocumento | null> {
		const params = new HttpParams().set('tipo', tipo).set('numero', numero.trim());
		return this.http.get<PersonaPorDocumento | null>(`${this.apiUrl}/personas`, { params, ...SIN_TOAST });
	}

	/** Crea la ficha. Responde `200` (no `201`). */
	crear(payload: GuardarFichaPayload): Observable<GuardarFichaResultado> {
		return this.http.post<GuardarFichaResultado>(this.apiUrl, payload, SIN_TOAST);
	}

	/** Reemplaza la ficha completa; `payload.rowVersion` es obligatorio (INV-S05). */
	actualizar(id: number, payload: GuardarFichaPayload): Observable<GuardarFichaResultado> {
		return this.http.put<GuardarFichaResultado>(`${this.apiUrl}/${id}`, payload, SIN_TOAST);
	}

	descartar(id: number): Observable<FichaDetalle> {
		return this.http.post<FichaDetalle>(`${this.apiUrl}/${id}/descartar`, null, SIN_TOAST);
	}

	reabrir(id: number): Observable<FichaDetalle> {
		return this.http.post<FichaDetalle>(`${this.apiUrl}/${id}/reabrir`, null, SIN_TOAST);
	}

	/** Sedes activas para elegir al promover; mismo permiso de pagos (no pide el de Usuarios). */
	sedes(): Observable<SedeFicha[]> {
		return this.http.get<SedeFicha[]>(`${this.apiUrl}/sedes`, SIN_TOAST);
	}

	/**
	 * Promueve la ficha a estudiante (`INV-PG22`). Idempotente: repetir devuelve el mismo estudiante y no matricula de
	 * nuevo. Con `salonId` el estudiante queda cursando en ese salón y su sede es la del salón. No genera cargos.
	 */
	promover(id: number, sedeId: number, salonId: number | null = null): Observable<PromocionFichaResultado> {
		return this.http.post<PromocionFichaResultado>(`${this.apiUrl}/${id}/promover`, { sedeId, salonId }, SIN_TOAST);
	}
}
