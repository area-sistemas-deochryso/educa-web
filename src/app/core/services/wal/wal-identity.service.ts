import { Injectable, inject } from '@angular/core';
import { StorageService } from '@core/services/storage';
import { WalEntry } from './models';

/**
 * Identity of the session that owns WAL entries.
 *
 * Entries are replayed with whatever cookie the browser holds when they are sent,
 * so an entry queued by user A must never be replayed after user B logs in on the
 * same device. The owner key (`rol:entityId`) is stamped at enqueue time and compared
 * against the live session before any entry is sent.
 */
@Injectable({ providedIn: 'root' })
export class WalIdentityService {
	private readonly storage = inject(StorageService);

	/** Owner key of the current session, or `null` when nobody is logged in. */
	currentOwner(): string | null {
		const user = this.storage.getUser();
		return user ? `${user.rol}:${user.entityId}` : null;
	}

	/**
	 * Classify an entry against the current session.
	 * - `own`: legacy entry (no owner) or owned by the current user — safe to send.
	 * - `foreign`: owned by a different logged-in user — must be discarded.
	 * - `unowned-session`: nobody is logged in — keep it, but do not send it.
	 */
	classify(entry: WalEntry): 'own' | 'foreign' | 'unowned-session' {
		if (!entry.ownerKey) return 'own';
		const current = this.currentOwner();
		if (current === null) return 'unowned-session';
		return entry.ownerKey === current ? 'own' : 'foreign';
	}
}
