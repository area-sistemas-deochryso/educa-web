import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '@config/environment';
import type { IniciarIntentoRequest, IntentoPago, IntentoPagoEstado, MisPagos } from '@data/models';

/**
 * La pantalla explica cada error con su propio texto; el toast global repetiría el mensaje crudo del servidor.
 * Los 5xx y los status 0 se siguen reportando.
 */
const SIN_TOAST = { headers: new HttpHeaders({ 'X-Skip-Error-Toast': 'true' }) };

/**
 * Cliente de `/api/mis-pagos`. El estudiante sale del token: no se manda id. La única escritura es iniciar un
 * pago en línea (INV-PG17): sin monto del cliente, lo calcula el servidor (INV-PG25).
 * Pagos no se cachea en el SW (INV-WAL-RES11): cada GET va a la red.
 */
@Injectable({ providedIn: 'root' })
export class MisPagosApiService {
	private readonly http = inject(HttpClient);
	private readonly apiUrl = `${environment.apiUrl}/api/mis-pagos`;

	estadoCuenta(): Observable<MisPagos> {
		return this.http.get<MisPagos>(`${this.apiUrl}/estado-cuenta`, SIN_TOAST);
	}

	/** `X-Idempotency-Key` obligatoria (INV-S06): un reintento con la misma clave no duplica el intento. */
	iniciarIntento(body: IniciarIntentoRequest, idempotencyKey: string): Observable<IntentoPago> {
		const headers = new HttpHeaders({
			'X-Skip-Error-Toast': 'true',
			'X-Idempotency-Key': idempotencyKey,
		});
		return this.http.post<IntentoPago>(`${this.apiUrl}/intentos`, body, { headers });
	}

	consultarIntento(id: number): Observable<IntentoPagoEstado> {
		return this.http.get<IntentoPagoEstado>(`${this.apiUrl}/intentos/${id}`, SIN_TOAST);
	}

	/** `200` con lista vacía cuando no hay: es el caso normal. */
	intentosEnCurso(): Observable<IntentoPagoEstado[]> {
		return this.http.get<IntentoPagoEstado[]>(`${this.apiUrl}/intentos/en-curso`, SIN_TOAST);
	}
}
