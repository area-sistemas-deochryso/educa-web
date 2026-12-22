import { Injectable, inject } from '@angular/core';
import { logger } from '@core/helpers';
import { SessionCorrelationService } from '@core/services/trace';
import { WalDbService } from './wal-db.service';
import { WalIdentityService } from './wal-identity.service';
import { WalStatusStore } from './wal-status.store';
import {
	WalEntry,
	WalEntryStatus,
	WalConsistencyLevel,
	WalStats,
	WAL_DEFAULTS,
	CURRENT_WAL_SCHEMA_VERSION,
} from './models';

/**
 * Thrown by {@link WalService.append} when the WAL is in `'frozen'` mode
 * (storage cap reached — see `WalStorageMonitor`). Callers (notably
 * `WalFacadeHelper.execute`) special-case this to warn the user instead of
 * silently falling back, the same way they already handle
 * `QuotaExceededError` from IndexedDB itself.
 */
export class WalStorageFullError extends Error {
	constructor() {
		super('WAL storage lleno — no se pueden encolar más operaciones offline');
		this.name = 'WalStorageFullError';
	}
}

/**
 * Write-Ahead Log lifecycle management.
 *
 * Manages entries from PENDING to COMMITTED or FAILED.
 */
@Injectable({ providedIn: 'root' })
export class WalService {
	private db = inject(WalDbService);
	private statusStore = inject(WalStatusStore);
	private sessionCorrelation = inject(SessionCorrelationService);
	private identity = inject(WalIdentityService);

	// #region Append

	/**
	 * Append a new WAL entry with PENDING status.
	 * The entry id is used as the X-Idempotency-Key header.
	 *
	 * Rejects when {@link WalStatusStore.mode} is `'frozen'` (storage cap
	 * reached, see `WalStorageMonitor`) — writing more entries to a storage
	 * that's already at quota would likely fail anyway, so we fail fast
	 * with a clear message instead of attempting the write.
	 *
	 * @param config Entry configuration without id and timestamps.
	 * @returns Persisted WAL entry.
	 * @throws {Error} When the WAL is in `'frozen'` mode.
	 */
	async append(
		config: Omit<WalEntry, 'id' | 'timestamp' | 'status' | 'retries' | 'maxRetries' | 'schemaVersion' | 'correlationId' | 'ownerKey'> & {
			maxRetries?: number;
			consistencyLevel?: WalConsistencyLevel;
		},
	): Promise<WalEntry> {
		if (this.statusStore.mode() === 'frozen') {
			throw new WalStorageFullError();
		}

		const entry: WalEntry = {
			...config,
			id: crypto.randomUUID(),
			timestamp: Date.now(),
			status: 'PENDING',
			retries: 0,
			maxRetries: config.maxRetries ?? WAL_DEFAULTS.MAX_RETRIES,
			schemaVersion: CURRENT_WAL_SCHEMA_VERSION,
			correlationId: this.sessionCorrelation.id,
			ownerKey: this.identity.currentOwner() ?? undefined,
			consistencyLevel: config.consistencyLevel ?? 'optimistic',
			endpoint: config.endpoint,
		};

		await this.db.put(entry);
		logger.log(
			`[WAL] Appended: ${entry.operation} ${entry.resourceType}`,
			entry.id,
		);
		return entry;
	}

	// #endregion

	// #region Status Transitions
	/**
	 * Mark an entry as IN_FLIGHT.
	 *
	 * @param id Entry id.
	 */
	async markInFlight(id: string): Promise<void> {
		await this.updateStatus(id, 'IN_FLIGHT');
	}
	/**
	 * Mark an entry as COMMITTED and set committedAt.
	 *
	 * @param id Entry id.
	 */
	async markCommitted(id: string): Promise<void> {
		const entry = await this.db.get(id);
		if (!entry) return;

		entry.status = 'COMMITTED';
		entry.committedAt = Date.now();
		await this.db.put(entry);

		logger.log(
			`[WAL] Committed: ${entry.operation} ${entry.resourceType}`,
			id,
		);
	}

	/**
	 * Commit and immediately delete an entry.
	 * Avoids accumulating COMMITTED entries in IndexedDB.
	 *
	 * @param id Entry id.
	 */
	async commitAndClean(id: string): Promise<void> {
		const entry = await this.db.get(id);
		if (!entry) return;

		logger.log(
			`[WAL] Committed: ${entry.operation} ${entry.resourceType}`,
			id,
		);
		await this.db.delete(id);
	}
	/**
	 * Mark an entry as FAILED and store the error.
	 *
	 * @param id Entry id.
	 * @param error Error message.
	 */
	async markFailed(id: string, error: string): Promise<void> {
		const entry = await this.db.get(id);
		if (!entry) return;

		entry.status = 'FAILED';
		entry.failedAt = Date.now();
		entry.error = error;
		await this.db.put(entry);

		logger.error(
			`[WAL] Failed: ${entry.operation} ${entry.resourceType} - ${error}`,
			id,
		);
	}
	/**
	 * Mark an entry as CONFLICT after a 409 response.
	 *
	 * @param id Entry id.
	 */
	async markConflict(id: string): Promise<void> {
		const entry = await this.db.get(id);
		if (!entry) return;

		entry.status = 'CONFLICT';
		entry.error = 'Server returned 409 Conflict';
		await this.db.put(entry);

		logger.warn(
			`[WAL] Conflict: ${entry.operation} ${entry.resourceType}`,
			id,
		);
	}

	// #endregion

	// #region Retry Management

	/**
	 * Increment retry count and schedule next retry time.
	 *
	 * @param id Entry id.
	 * @returns Updated entry or null when not found.
	 */
	async incrementRetry(id: string): Promise<WalEntry | null> {
		const entry = await this.db.get(id);
		if (!entry) return null;

		entry.retries++;

		if (entry.retries >= entry.maxRetries) {
			entry.status = 'FAILED';
			entry.failedAt = Date.now();
			entry.error = `Max retries (${entry.maxRetries}) exceeded`;
			await this.db.put(entry);
			logger.error(`[WAL] Max retries exceeded for ${id}`);
			return entry;
		}

		const backoffMs = Math.min(
			WAL_DEFAULTS.BASE_BACKOFF_MS * Math.pow(2, entry.retries),
			WAL_DEFAULTS.MAX_BACKOFF_MS,
		);
		entry.status = 'PENDING';
		entry.nextRetryAt = Date.now() + backoffMs;
		await this.db.put(entry);

		logger.log(
			`[WAL] Retry ${entry.retries}/${entry.maxRetries} for ${id}, next in ${backoffMs}ms`,
		);
		return entry;
	}

	/**
	 * Reintento de una entry cuyo 409 fue `IDEMPOTENCIA_EN_CURSO` (INV-S06).
	 * Conserva la clave (entry.id) y el callback. Tras `IN_FLIGHT_MAX_RETRIES` pasa a
	 * VERIFICACION_PENDIENTE: no es FAILED ni CONFLICT, y no se hace rollback porque
	 * no se sabe si la mutación confirmó.
	 *
	 * @param id Entry id.
	 * @returns Updated entry or null when not found.
	 */
	async scheduleInFlightRetry(id: string): Promise<WalEntry | null> {
		const entry = await this.db.get(id);
		if (!entry) return null;

		entry.retries++;

		if (entry.retries > WAL_DEFAULTS.IN_FLIGHT_MAX_RETRIES) {
			entry.status = 'VERIFICACION_PENDIENTE';
			entry.nextRetryAt = undefined;
			entry.error = 'Operación en curso en el servidor (IDEMPOTENCIA_EN_CURSO)';
			await this.db.put(entry);
			logger.warn(`[WAL] Verificación pendiente para ${id}`);
			return entry;
		}

		const backoffMs = Math.min(
			WAL_DEFAULTS.BASE_BACKOFF_MS * Math.pow(2, entry.retries),
			WAL_DEFAULTS.MAX_BACKOFF_MS,
		);
		entry.status = 'PENDING';
		entry.nextRetryAt = Date.now() + backoffMs;
		await this.db.put(entry);

		logger.log(
			`[WAL] En curso en el servidor: reintento ${entry.retries}/${WAL_DEFAULTS.IN_FLIGHT_MAX_RETRIES} con la misma clave, en ${backoffMs}ms`,
		);
		return entry;
	}

	/**
	 * Manual retry for a FAILED entry (reset counters to PENDING).
	 *
	 * @param id Entry id.
	 */
	async retryEntry(id: string): Promise<void> {
		const entry = await this.db.get(id);
		if (!entry) return;

		entry.status = 'PENDING';
		entry.retries = 0;
		entry.error = undefined;
		entry.failedAt = undefined;
		entry.nextRetryAt = undefined;
		await this.db.put(entry);

		logger.log(`[WAL] Manual retry for ${id}`);
	}

	/**
	 * Discard a FAILED entry permanently.
	 *
	 * @param id Entry id.
	 */
	async discardEntry(id: string): Promise<void> {
		await this.db.delete(id);
		logger.log(`[WAL] Discarded entry ${id}`);
	}

	/**
	 * Update the payload of an existing entry (used by coalescence).
	 *
	 * @param id Entry id.
	 * @param payload New merged payload.
	 */
	async updateEntryPayload(id: string, payload: unknown): Promise<void> {
		const entry = await this.db.get(id);
		if (!entry) return;

		entry.payload = payload;
		await this.db.put(entry);
	}

	// #endregion

	// #region Queries
	/**
	 * Get PENDING entries ordered by timestamp.
	 */
	async getPendingEntries(): Promise<WalEntry[]> {
		return this.db.getPending();
	}
	/**
	 * Get FAILED entries.
	 */
	async getFailedEntries(): Promise<WalEntry[]> {
		return this.db.getFailed();
	}

	/**
	 * Get PENDING entries ready for retry.
	 */
	async getRetryableEntries(): Promise<WalEntry[]> {
		return this.db.getRetryable();
	}
	/**
	 * Get a WAL entry by id.
	 *
	 * @param id Entry id.
	 */
	async getEntry(id: string): Promise<WalEntry | undefined> {
		return this.db.get(id);
	}
	/**
	 * Check if there are active (PENDING/IN_FLIGHT) entries for a resource type.
	 * Used by facades to skip cache updates that would overwrite optimistic state.
	 */
	async hasPendingForResource(resourceType: string): Promise<boolean> {
		return this.db.hasActiveByResourceType(resourceType);
	}

	/**
	 * Get current WAL counts by status.
	 */
	async getStats(): Promise<WalStats> {
		const [pending, inFlight, failed, committed, conflict, verificationPending] = await Promise.all([
			this.db.count('PENDING'),
			this.db.count('IN_FLIGHT'),
			this.db.count('FAILED'),
			this.db.count('COMMITTED'),
			this.db.count('CONFLICT'),
			this.db.count('VERIFICACION_PENDIENTE'),
		]);
		return { pending, inFlight, failed, committed, conflict, verificationPending };
	}

	// #endregion

	// #region Schema Migration

	/**
	 * Check pending entries for schema version mismatch.
	 * Entries from older versions are marked REQUIRES_MIGRATION.
	 *
	 * @returns Number of entries that require migration.
	 */
	async checkSchemaMigrations(): Promise<number> {
		const pending = await this.db.getPending();
		let migrationNeeded = 0;

		for (const entry of pending) {
			const entryVersion = entry.schemaVersion ?? 0;
			if (entryVersion < CURRENT_WAL_SCHEMA_VERSION) {
				entry.status = 'REQUIRES_MIGRATION';
				entry.error = `Schema v${entryVersion} < current v${CURRENT_WAL_SCHEMA_VERSION}`;
				await this.db.put(entry);
				migrationNeeded++;
			}
		}

		if (migrationNeeded > 0) {
			logger.warn(`[WAL] ${migrationNeeded} entries require schema migration`);
		}
		return migrationNeeded;
	}

	/**
	 * Get entries that need schema migration.
	 */
	async getMigrationEntries(): Promise<WalEntry[]> {
		return this.db.getByStatus('REQUIRES_MIGRATION');
	}

	/**
	 * Discard all entries that require migration.
	 *
	 * @returns Number of entries discarded.
	 */
	async discardMigrationEntries(): Promise<number> {
		const entries = await this.getMigrationEntries();
		for (const entry of entries) {
			await this.db.delete(entry.id);
		}
		if (entries.length > 0) {
			logger.log(`[WAL] Discarded ${entries.length} entries requiring migration`);
		}
		return entries.length;
	}

	// #endregion

	// #region Cleanup

	/**
	 * Delete COMMITTED entries older than the TTL.
	 *
	 * @returns Number of entries deleted.
	 */
	async cleanup(): Promise<number> {
		const cutoff = Date.now() - WAL_DEFAULTS.COMMITTED_TTL_MS;
		const deleted = await this.db.deleteCommittedOlderThan(cutoff);
		if (deleted > 0) {
			logger.log(`[WAL] Cleaned up ${deleted} committed entries`);
		}
		return deleted;
	}

	/**
	 * Remove ALL entries of a specific resource type from IndexedDB.
	 * One-time cleanup for entries that migrated from optimistic to server-confirmed
	 * and should never have been in the WAL.
	 */
	async purgeByResourceType(resourceType: string): Promise<number> {
		const purged = await this.db.purgeByResourceType(resourceType);
		if (purged > 0) {
			logger.log(`[WAL] Purged ${purged} entries for resourceType "${resourceType}"`);
		}
		return purged;
	}

	/**
	 * Reset IN_FLIGHT entries back to PENDING after restart.
	 *
	 * @returns Number of entries recovered.
	 */
	async recoverInFlight(): Promise<number> {
		const inFlight = await this.db.getByStatus('IN_FLIGHT');
		let recovered = 0;

		for (const entry of inFlight) {
			entry.status = 'PENDING';
			entry.nextRetryAt = undefined;
			await this.db.put(entry);
			recovered++;
		}

		if (recovered > 0) {
			logger.log(`[WAL] Recovered ${recovered} in-flight entries`);
		}
		return recovered;
	}

	// #endregion

	// #region Private Helpers
	/**
	 * Update status for a single entry.
	 *
	 * @param id Entry id.
	 * @param status New status.
	 */
	private async updateStatus(id: string, status: WalEntryStatus): Promise<void> {
		const entry = await this.db.get(id);
		if (!entry) return;

		entry.status = status;
		await this.db.put(entry);
	}

	// #endregion
}
