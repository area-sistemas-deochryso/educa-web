// #region Imports
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '@config/environment';
import { clampSearch } from '@core/helpers';
import type {
	ConsultaDniResultado,
	DniCuotaEstado,
	FichaAlumnosFiltros,
	FichaAlumnosLista,
	FichaDetalle,
	FichaDocumentoTipo,
	FichaFiltros,
	FichaFirmaCongelada,
	FichaFirmaDatos,
	FichaFirmanteRol,
	FichaLista,
	FichaPeriodo,
	FichaPeriodoVigente,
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
	private readonly consultaDniUrl = `${environment.apiUrl}/api/pagos/consulta-dni`;

	/**
	 * Periodo sugerido para una ficha nueva según la fecha de hoy (ventana de verano configurada en el servidor). No
	 * bloquea nada: quien llama cae a `REGULAR` si falla o tarda.
	 */
	periodoVigente(): Observable<FichaPeriodoVigente> {
		return this.http.get<FichaPeriodoVigente>(`${this.apiUrl}/periodo-vigente`, SIN_TOAST);
	}

	/** Lista paginada (`pageSize` máx. 100). `buscar`: 8 dígitos = DNI exacto; otro texto = nombre. */
	listar(filtros: FichaFiltros): Observable<FichaLista> {
		let params = new HttpParams();
		if (filtros.anio != null) params = params.set('anio', filtros.anio);
		if (filtros.periodo) params = params.set('periodo', filtros.periodo);
		if (filtros.situacion) params = params.set('situacion', filtros.situacion);
		const buscar = filtros.buscar?.trim();
		if (buscar) params = params.set('buscar', clampSearch(buscar));
		if (filtros.page != null) params = params.set('page', filtros.page);
		if (filtros.pageSize != null) params = params.set('pageSize', filtros.pageSize);
		return this.http.get<FichaLista>(this.apiUrl, { params, ...SIN_TOAST });
	}

	/**
	 * Alumnos activos con su ficha del año y periodo (xrepo-125 F9). `pageSize` máx. 100. `estado` `PENDIENTE|FIRMADA`
	 * solo entre quienes ya tienen ficha. El nombre del alumno puede viajar en `buscar`: no se registra en logs.
	 */
	alumnos(filtros: FichaAlumnosFiltros): Observable<FichaAlumnosLista> {
		let params = new HttpParams().set('anio', filtros.anio).set('periodo', filtros.periodo);
		if (filtros.estado) params = params.set('estado', filtros.estado);
		if (filtros.sedeId != null) params = params.set('sedeId', filtros.sedeId);
		if (filtros.gradoId != null) params = params.set('gradoId', filtros.gradoId);
		const buscar = filtros.buscar?.trim();
		if (buscar) params = params.set('buscar', clampSearch(buscar));
		if (filtros.page != null) params = params.set('page', filtros.page);
		if (filtros.pageSize != null) params = params.set('pageSize', filtros.pageSize);
		return this.http.get<FichaAlumnosLista>(`${this.apiUrl}/estudiantes`, { params, ...SIN_TOAST });
	}

	/**
	 * Abre la ficha del alumno del año y periodo (xrepo-125 F7). Idempotente: si ya existe la devuelve sin cambiarla.
	 * Si no, la precarga con lo que ya se sabe del alumno.
	 */
	abrirDeAlumno(estudianteId: number, anio: number, periodo: FichaPeriodo): Observable<FichaDetalle> {
		return this.http.post<FichaDetalle>(`${this.apiUrl}/estudiantes/${estudianteId}`, { anio, periodo }, SIN_TOAST);
	}

	detalle(id: number): Observable<FichaDetalle> {
		return this.http.get<FichaDetalle>(`${this.apiUrl}/${id}`, SIN_TOAST);
	}

	/** Persona por tipo + número exactos; `null` si no existe (no es un error). */
	personaPorDocumento(tipo: FichaDocumentoTipo, numero: string): Observable<PersonaPorDocumento | null> {
		const params = new HttpParams().set('tipo', tipo).set('numero', numero.trim());
		return this.http.get<PersonaPorDocumento | null>(`${this.apiUrl}/personas`, { params, ...SIN_TOAST });
	}

	/**
	 * Autocompletar por DNI (xrepo-130): el BE resuelve sistema → cache → proveedor y descuenta del contador global; el
	 * cliente solo manda tipo y número (nunca nada de cuota). Va por POST para que el número no viaje en la URL. Siempre
	 * `200` con un `estado`; 429 = límite anti-abuso por usuario. El número no se registra en logs.
	 */
	consultarDni(numero: string): Observable<ConsultaDniResultado> {
		return this.http.post<ConsultaDniResultado>(this.consultaDniUrl, { documentoTipo: 'DNI', documentoNumero: numero.trim() }, SIN_TOAST);
	}

	/** Cuota restante por proveedor. Solo Administrador (403 para el resto); solo lectura, no gasta cuota. */
	cuotaDni(): Observable<DniCuotaEstado> {
		return this.http.get<DniCuotaEstado>(`${this.consultaDniUrl}/cuota`, SIN_TOAST);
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

	// #region Adjunto de la necesidad educativa especial (xrepo-131 F10)
	/**
	 * Sube el documento adjunto (PDF, JPG o PNG, hasta 5 MB): `multipart/form-data` con el campo `archivo`. La ficha ya debe
	 * tener la casilla de necesidad especial marcada y guardada. El servidor decide tipo y tamaño y comparte el adjunto con la
	 * ficha del otro periodo del mismo año. Devuelve el detalle actualizado (nuevo `rowVersion`).
	 */
	subirAdjuntoNee(id: number, archivo: File): Observable<FichaDetalle> {
		const cuerpo = new FormData();
		cuerpo.append('archivo', archivo, archivo.name);
		return this.http.post<FichaDetalle>(`${this.apiUrl}/${id}/necesidad-especial/adjunto`, cuerpo, SIN_TOAST);
	}

	/** El documento adjunto (`no-store`): quien llama lo abre o descarga con un object URL que revoca. */
	descargarAdjuntoNee(id: number): Observable<Blob> {
		return this.http.get(`${this.apiUrl}/${id}/necesidad-especial/adjunto`, { responseType: 'blob', ...SIN_TOAST });
	}

	/** Borra el documento adjunto. Devuelve el detalle actualizado. */
	quitarAdjuntoNee(id: number): Observable<FichaDetalle> {
		return this.http.delete<FichaDetalle>(`${this.apiUrl}/${id}/necesidad-especial/adjunto`, SIN_TOAST);
	}
	// #endregion

	// #region Firma en pantalla (xrepo-125 F8/F10, INV-PG28)
	/** Estado de la firma, texto a aceptar, quién puede firmar e historial. `version` se devuelve al firmar. */
	firma(id: number): Observable<FichaFirmaDatos> {
		return this.http.get<FichaFirmaDatos>(`${this.apiUrl}/${id}/firma`, SIN_TOAST);
	}

	/**
	 * Firma la ficha: `multipart/form-data` con `imagen` (PNG, máx. 500 KB), `firmante` y `version` (la del GET). Los
	 * POST llevan el token CSRF por la configuración XSRF global de `provideHttpClient`; aquí no se agrega nada propio.
	 * Requiere conexión: una imagen no se reaplica con seguridad desde una cola.
	 */
	firmar(id: number, imagen: Blob, firmante: FichaFirmanteRol, version: string): Observable<FichaFirmaDatos> {
		const cuerpo = new FormData();
		cuerpo.append('imagen', imagen, 'firma.png');
		cuerpo.append('firmante', firmante);
		cuerpo.append('version', version);
		return this.http.post<FichaFirmaDatos>(`${this.apiUrl}/${id}/firma`, cuerpo, SIN_TOAST);
	}

	/** Lo congelado de una firma: texto aceptado y foto de los datos al firmar. */
	firmaCongelada(id: number, firmaId: number): Observable<FichaFirmaCongelada> {
		return this.http.get<FichaFirmaCongelada>(`${this.apiUrl}/${id}/firma/${firmaId}`, SIN_TOAST);
	}

	/** PNG de la firma servido por el API (`no-store`, nunca una URL pública): quien llama crea y revoca su object URL. */
	firmaImagen(id: number, firmaId: number): Observable<Blob> {
		return this.http.get(`${this.apiUrl}/${id}/firma/${firmaId}/imagen`, { responseType: 'blob', ...SIN_TOAST });
	}

	/** PDF tipo reporte de lo guardado (`no-store`): quien llama lo abre o descarga con un object URL que revoca. */
	pdf(id: number): Observable<Blob> {
		return this.http.get(`${this.apiUrl}/${id}/pdf`, { responseType: 'blob', ...SIN_TOAST });
	}
	// #endregion
}
