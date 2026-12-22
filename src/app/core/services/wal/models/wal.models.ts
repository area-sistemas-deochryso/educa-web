import { Observable } from 'rxjs';

// #region Types
/** Supported WAL operations. */
export type WalOperation = 'CREATE' | 'UPDATE' | 'DELETE' | 'TOGGLE' | 'CUSTOM';
/** Supported HTTP methods for WAL entries. */
export type WalHttpMethod = 'POST' | 'PUT' | 'DELETE' | 'PATCH';
/** WAL entry lifecycle status. */
export type WalEntryStatus =
	| 'PENDING'
	| 'IN_FLIGHT'
	| 'COMMITTED'
	| 'FAILED'
	| 'CONFLICT'
	| 'REQUIRES_MIGRATION'
	/** El BE sigue procesando la clave (409 IDEMPOTENCIA_EN_CURSO) y se agotaron los reintentos. Verificar antes de reenviar. */
	| 'VERIFICACION_PENDIENTE';
/** Consistency level for WAL operations. */
export type WalConsistencyLevel =
	| 'optimistic'
	| 'optimistic-confirm'
	| 'server-confirmed'
	| 'serialized';
// #endregion

// #region WAL Entry (persisted in IndexedDB)
/**
 * WAL entry persisted in IndexedDB.
 */
export interface WalEntry {
	/** UUID - also used as X-Idempotency-Key header */
	id: string;
	timestamp: number;
	operation: WalOperation;
	/** Domain resource: 'usuarios', 'horarios', etc. */
	resourceType: string;
	/** For UPDATE/DELETE/TOGGLE - the specific resource ID */
	resourceId?: number | string;
	/** Full API endpoint URL */
	endpoint: string;
	method: WalHttpMethod;
	/** Request body (must be JSON-serializable) */
	payload: unknown;
	status: WalEntryStatus;
	/** Current retry count */
	retries: number;
	/** Maximum retries before marking FAILED (default: 2) */
	maxRetries: number;
	/** Last error message */
	error?: string;
	/** Timestamp when server confirmed */
	committedAt?: number;
	/** Timestamp when permanently failed */
	failedAt?: number;
	/** Next retry timestamp (exponential backoff) */
	nextRetryAt?: number;
	/** Schema version when entry was created. Used for migration on deploy changes. */
	schemaVersion?: number;
	/** Consistency level for this operation (default: 'optimistic'). */
	consistencyLevel?: WalConsistencyLevel;
	/**
	 * Id de correlación de la sesión del navegador que encoló la entrada (Plan 41 F6,
	 * ADR-0009). Opcional: las entradas previas al despliegue no lo tienen y siguen
	 * siendo válidas, por eso no sube `CURRENT_WAL_SCHEMA_VERSION` ni `DB_VERSION`.
	 */
	correlationId?: string;
	/**
	 * Identity (`rol:entityId`) of the session that queued the entry. Optional: entries
	 * from before this field existed stay valid and are treated as the current user's.
	 */
	ownerKey?: string;
}
// #endregion

// #region Mutation Config (used by facades)
/**
 * Optimistic UI handlers for WAL mutations.
 *
 * `apply` aplica el cambio visible en el store INMEDIATAMENTE (antes de
 * llamar al servidor). `rollback` revierte al snapshot previo si la
 * operación falla definitivamente.
 *
 * Regla: el cambio visible vive en `apply`. `onCommit` solo reconcilia
 * campos derivados del server (IDs, timestamps, descripciones resueltas).
 */
export interface WalOptimisticConfig {
	/** Apply optimistic update to store immediately */
	apply: () => void;
	/** Rollback optimistic update on failure */
	rollback: () => void;
}

/** Campos comunes de toda mutación WAL. */
interface WalMutationBase<T> {
	resourceType: string;
	endpoint: string;
	method: WalHttpMethod;
	/** Request body (must be JSON-serializable) */
	payload: unknown;
	/** Factory that creates the HTTP Observable (reused on retry) */
	http$: () => Observable<T>;
	/** Called when server confirms success */
	onCommit: (result: T) => void;
	/** Called on permanent failure (after max retries) */
	onError: (error: unknown) => void;
	/** Override default max retries (default: 2) */
	maxRetries?: number;
	/** Consistency level (default: 'optimistic'). */
	consistencyLevel?: WalConsistencyLevel;
}

/**
 * CREATE: el store no tiene el ID del servidor todavía.
 * `optimistic.apply` típicamente solo cierra el dialog o agrega con temp ID.
 * `optimistic` es opcional (válido aplicarlo en `onCommit` si no hay tempId).
 */
export interface WalCreateConfig<T> extends WalMutationBase<T> {
	operation: 'CREATE';
	resourceId?: never;
	optimistic?: WalOptimisticConfig;
}

/**
 * UPDATE / DELETE / TOGGLE: el recurso ya existe en el store.
 * `optimistic` es OBLIGATORIO — el cambio se ve antes del round-trip
 * y existe un rollback determinista al snapshot previo.
 *
 * Si una operación requiere esperar al servidor por reglas de negocio
 * (ej: cierre de periodo irreversible, pago), usar `consistencyLevel:
 * 'server-confirmed'` — en ese caso `optimistic` sigue siendo requerido
 * para consistencia de tipos, pero `apply` puede ser un no-op.
 */
export interface WalMutateConfig<T> extends WalMutationBase<T> {
	operation: 'UPDATE' | 'DELETE' | 'TOGGLE';
	resourceId: number | string;
	optimistic: WalOptimisticConfig;
}

/**
 * CUSTOM: operación no-CRUD (ej: bulk import, assignment).
 * `optimistic` opcional — usar con juicio.
 */
export interface WalCustomConfig<T> extends WalMutationBase<T> {
	operation: 'CUSTOM';
	resourceId?: number | string;
	optimistic?: WalOptimisticConfig;
}

/**
 * WAL mutation configuration for facades.
 *
 * Union discriminado por `operation`. TypeScript fuerza `optimistic`
 * obligatorio en UPDATE/DELETE/TOGGLE y `resourceId` obligatorio allí.
 */
export type WalMutationConfig<T = unknown> =
	| WalCreateConfig<T>
	| WalMutateConfig<T>
	| WalCustomConfig<T>;
// #endregion

// #region Process Result
/** Result of processing a WAL entry. */
export type WalProcessResult =
	| {
			status: 'COMMITTED';
			entryId: string;
			/** Domain resource type (e.g. 'usuarios', 'horarios') */
			resourceType?: string;
			/** False when committed post-reload without onCommit callback */
			hadCallback?: boolean;
	  }
	| { status: 'RETRYING'; entryId: string; retries: number; nextRetryAt: number }
	| { status: 'FAILED'; entryId: string; error: string }
	| { status: 'CONFLICT'; entryId: string }
	| { status: 'VERIFICATION_PENDING'; entryId: string }
	| { status: 'REQUIRES_MIGRATION'; entryId: string; fromVersion: number };
// #endregion

// #region Stats
/** Aggregated WAL counts by status. */
export interface WalStats {
	pending: number;
	inFlight: number;
	failed: number;
	committed: number;
	conflict: number;
	verificationPending: number;
}
// #endregion

// #region Cache Invalidation Map
/**
 * Maps WAL resourceType to SW cache patterns for automatic invalidation.
 * After a WAL entry commits or fails (rollback), the sync engine
 * invalidates all matching cache patterns so subsequent GETs hit the network.
 *
 * Relación con `MODULE_URL_PATTERNS` (ver `config/cache-versions.config.ts`):
 * son taxonomías distintas que se solapan parcialmente. Este mapa cubre
 * resourceTypes con mutaciones (entities); el otro cubre módulos de
 * versionado de cache (incluye lecturas puras). Si un módulo nuevo tiene
 * mutaciones, agregar a ambos con patrón consistente — pero NO derivar
 * uno del otro.
 */
export const WAL_CACHE_MAP: Record<string, string[]> = {
	usuarios: ['/api/sistema/usuarios'],
	horarios: ['/api/horario'],
	cursos: ['/api/sistema/cursos'],
	vistas: ['/api/sistema/permisos/vistas'],
	permisosRol: ['/api/sistema/permisos/rol'],
	permisosUsuario: ['/api/sistema/permisos/usuario'],
	cursoContenido: ['/api/CursoContenido'],
	cursoContenidoArchivo: ['/api/CursoContenido'],
	cursoContenidoSemana: ['/api/CursoContenido'],
	cursoContenidoTarea: ['/api/CursoContenido'],
	tareaArchivo: ['/api/CursoContenido'],
	asistenciaCurso: ['/api/AsistenciaCurso'],
	calificacion: ['/api/Calificacion'],
	grupoContenido: ['/api/GrupoContenido'],
	conversaciones: ['/api/conversaciones'],
	aprobacionEstudiante: ['/api/AprobacionEstudiante'],
	calificacionSalon: ['/api/Calificacion'],
	crosschexSync: ['/api/asistencia-admin'],
};
// #endregion

// #region Constants
/**
 * Current WAL entry schema version.
 * Increment when deploy changes DTO structure, endpoint paths, or payload format.
 * Entries with older versions are marked REQUIRES_MIGRATION on recovery.
 */
export const CURRENT_WAL_SCHEMA_VERSION = 1;

/** Default WAL configuration values. */
export const WAL_DEFAULTS = {
	MAX_RETRIES: 2,
	/** Max backoff delay in ms (30 seconds) */
	MAX_BACKOFF_MS: 30_000,
	/** Base backoff delay in ms */
	BASE_BACKOFF_MS: 1_000,
	/** How long to keep committed entries (24 hours) */
	COMMITTED_TTL_MS: 24 * 60 * 60 * 1_000,
	/** Sync engine polling interval (10 seconds) */
	SYNC_INTERVAL_MS: 10_000,
	/** Idempotency header name */
	IDEMPOTENCY_HEADER: 'X-Idempotency-Key',
	/** Clock skew threshold in ms (5 minutes) */
	CLOCK_SKEW_THRESHOLD_MS: 5 * 60 * 1_000,
	/** Circuit breaker: consecutive retryable failures to open. */
	CIRCUIT_FAILURE_THRESHOLD: 5,
	/** Circuit breaker: cooldown ms before half-open probe. */
	CIRCUIT_COOLDOWN_MS: 30_000,
	/** HTTP timeout for WAL sync-engine requests (15 seconds) */
	HTTP_TIMEOUT_MS: 15_000,
	/**
	 * Reintentos con la misma clave ante 409 IDEMPOTENCIA_EN_CURSO antes de pasar a
	 * VERIFICACION_PENDIENTE. Con el backoff del WAL suman ~60 s, por encima del timeout HTTP.
	 */
	IN_FLIGHT_MAX_RETRIES: 5,
} as const;
// #endregion

// #region Resilience Types
/**
 * Storage mode for the WAL backend.
 * - `persistent`: IndexedDB is healthy and entries survive reload.
 * - `ephemeral`: in-memory fallback (M3) — entries lost on reload.
 * - `frozen`: storage initialized but unusable for new writes.
 */
export type WalMode = 'persistent' | 'ephemeral' | 'frozen';

/**
 * Circuit breaker state for the WAL sync pipeline (M2).
 * - `closed`: normal processing.
 * - `open`: paused after N consecutive retryable failures.
 * - `half-open`: probing one entry to check if the server recovered.
 */
export type WalCircuitState = 'closed' | 'open' | 'half-open';
// #endregion

// #region Migration Types
/**
 * Migration function that transforms a WAL entry from an older schema version.
 * Return the migrated entry or null to discard it.
 */
export type WalMigrationFn = (entry: WalEntry) => WalEntry | null;

/**
 * Registry of migrations keyed by source version.
 * Each migration upgrades from version N to N+1.
 */
export type WalMigrationRegistry = Map<number, WalMigrationFn>;
// #endregion

// #region Metrics Types
/** Snapshot of WAL sync metrics (development only). */
export interface WalMetrics {
	/** Total entries processed since app start. */
	totalProcessed: number;
	/** Total commits since app start. */
	totalCommits: number;
	/** Total failures since app start. */
	totalFailures: number;
	/** Total conflicts since app start. */
	totalConflicts: number;
	/** Average sync latency in ms (last 50 entries). */
	avgLatencyMs: number;
	/** Oldest pending entry age in ms, or 0. */
	oldestPendingAgeMs: number;
	/** Estimated WAL size in bytes. */
	estimatedSizeBytes: number;
	/** Clock skew delta in ms (server - local). Positive = local is behind. */
	clockSkewMs: number;
	/** Number of coalesced (merged) entries since app start. */
	totalCoalesced: number;
	/** Active storage backend. `ephemeral` means data is lost on reload (M3). */
	mode: WalMode;
}
// #endregion
