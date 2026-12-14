// #region Constantes de política (valores de partida de brief 1040 — validar con la medición en TEST local)

/** Intentos de reenvío (5xx / red) antes de descartar la entrada. */
export const OUTBOX_MAX_ATTEMPTS = 5;
/** Vida máxima de una entrada desde que se encoló. */
export const OUTBOX_TTL_MS = 7 * 24 * 60 * 60 * 1000;
/** Reenvíos por minuto, presupuesto separado del de reportes nuevos. */
export const OUTBOX_FLUSH_MAX_PER_MINUTE = 6;
/** Espera tras el primer fallo; se duplica por intento hasta el tope. */
export const OUTBOX_BACKOFF_BASE_MS = 60_000;
export const OUTBOX_BACKOFF_MAX_MS = 15 * 60_000;

const FLUSH_WINDOW_MS = 60_000;

// #endregion

// #region Tipos

/** Metadatos de reenvío de una entrada del outbox. */
export interface OutboxMeta {
	queuedAt: number;
	attempts: number;
	nextAttemptAt: number;
}

/**
 * Qué hacer con una entrada según la respuesta del reenvío.
 * - `discard`: el servidor la rechazó; reenviarla igual fallaría siempre.
 * - `discard-and-stop`: 429; se descarta y se corta el ciclo (las demás esperan).
 * - `keep`: fallo transitorio (red, 5xx, 408); se conserva con contador y backoff.
 */
export type FlushVerdict = 'discard' | 'discard-and-stop' | 'keep';

// #endregion

// #region Clasificación

export function classifyFlushError(status: number | undefined): FlushVerdict {
	if (status === 429) return 'discard-and-stop';
	if (status === 408) return 'keep';
	if (status !== undefined && status >= 400 && status < 500) return 'discard';
	return 'keep';
}

/** Un fallo vale la pena guardarlo en el outbox solo si un reenvío futuro puede tener éxito. */
export function isRetryableStatus(status: number | undefined): boolean {
	return classifyFlushError(status) === 'keep';
}

export function isExpired(meta: OutboxMeta, now: number): boolean {
	return now - meta.queuedAt >= OUTBOX_TTL_MS;
}

/** Metadatos tras un fallo transitorio; `null` si alcanzó el tope de intentos (se descarta). */
export function nextMetaAfterFailure(meta: OutboxMeta, now: number): OutboxMeta | null {
	const attempts = meta.attempts + 1;
	if (attempts >= OUTBOX_MAX_ATTEMPTS) return null;
	const backoff = Math.min(OUTBOX_BACKOFF_BASE_MS * 2 ** (attempts - 1), OUTBOX_BACKOFF_MAX_MS);
	return { ...meta, attempts, nextAttemptAt: now + backoff };
}

/**
 * Presupuesto de reenvíos en ventana deslizante de 1 minuto. Muta `timestamps`:
 * descarta los vencidos y, si hay cupo, registra el consumo.
 */
export function consumeFlushBudget(timestamps: number[], now: number): boolean {
	while (timestamps.length > 0 && now - timestamps[0] >= FLUSH_WINDOW_MS) timestamps.shift();
	if (timestamps.length >= OUTBOX_FLUSH_MAX_PER_MINUTE) return false;
	timestamps.push(now);
	return true;
}

// #endregion
