import { Injectable } from '@angular/core';
import { Observable, finalize, from, shareReplay, tap } from 'rxjs';

interface CacheEntry {
	value: unknown;
	at: number;
}

/**
 * Caché en memoria para las consultas de los widgets de hubs e inicio.
 * - Dedupe: dos suscriptores simultáneos a la misma clave comparten una sola petición.
 * - TTL: dentro de la ventana se responde con el último valor (volver al inicio o abrir el hub no repite).
 * - `force` salta el TTL (botón refrescar). Los errores no se cachean.
 * Las claves incluyen todo lo que cambia el resultado (año, filtros, rol).
 */
@Injectable({ providedIn: 'root' })
export class HubQueryCache {
	static readonly DEFAULT_TTL_MS = 60_000;

	private readonly entries = new Map<string, CacheEntry>();
	private readonly inFlight = new Map<string, Observable<unknown>>();

	get<T>(key: string, factory: () => Observable<T>, opts: { ttlMs?: number; force?: boolean } = {}): Observable<T> {
		const ttl = opts.ttlMs ?? HubQueryCache.DEFAULT_TTL_MS;
		const hit = this.entries.get(key);
		if (!opts.force && hit && Date.now() - hit.at < ttl) {
			return from([hit.value as T]);
		}
		const pending = this.inFlight.get(key);
		if (!opts.force && pending) return pending as Observable<T>;

		const request$ = factory().pipe(
			tap((value) => this.entries.set(key, { value, at: Date.now() })),
			finalize(() => this.inFlight.delete(key)),
			shareReplay({ bufferSize: 1, refCount: false }),
		);
		this.inFlight.set(key, request$);
		return request$;
	}

	/** Descarta una clave (o todas si no se pasa prefijo). */
	invalidate(prefix = ''): void {
		for (const key of [...this.entries.keys()]) if (key.startsWith(prefix)) this.entries.delete(key);
	}
}
