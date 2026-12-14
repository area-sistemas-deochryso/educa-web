import type { OutboxMeta } from './error-reporter-outbox-policy.helper';

const DB_NAME = 'educa-error-outbox';
const STORE_NAME = 'pending';
const DB_VERSION = 1;
export const MAX_PENDING = 50;
/** Campo reservado dentro del registro IDB; nunca viaja al servidor. */
const META_FIELD = '__outbox';

function idbRequest<T>(req: IDBRequest<T>): Promise<T> {
	return new Promise((resolve, reject) => {
		req.onsuccess = () => resolve(req.result);
		req.onerror = () => reject(req.error);
	});
}

function idbTransaction(tx: IDBTransaction): Promise<void> {
	return new Promise((resolve, reject) => {
		tx.oncomplete = () => resolve();
		tx.onerror = () => reject(tx.error);
	});
}

function openDb(): Promise<IDBDatabase> {
	return new Promise((resolve, reject) => {
		const req = indexedDB.open(DB_NAME, DB_VERSION);
		req.onupgradeneeded = () => {
			const db = req.result;
			if (!db.objectStoreNames.contains(STORE_NAME)) {
				db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
			}
		};
		req.onsuccess = () => resolve(req.result);
		req.onerror = () => reject(req.error);
	});
}

function freshMeta(): OutboxMeta {
	return { queuedAt: Date.now(), attempts: 0, nextAttemptAt: 0 };
}

/** Save a report to the offline outbox, estampando el momento de encolado. Silently drops if IDB unavailable or outbox full. */
export async function saveReportToOutbox<T extends object>(payload: T): Promise<void> {
	try {
		const db = await openDb();
		const tx = db.transaction(STORE_NAME, 'readwrite');
		const store = tx.objectStore(STORE_NAME);
		const count = await idbRequest<number>(store.count());
		if (count >= MAX_PENDING) {
			db.close();
			return;
		}
		store.add({ ...payload, [META_FIELD]: freshMeta() });
		await idbTransaction(tx);
		db.close();
	} catch {
		// IDB unavailable
	}
}

/**
 * Read all pending reports with their keys and retry metadata. Empty array if IDB unavailable.
 * Las entradas heredadas (sin estampa) se estampan al leerlas, sin migración de esquema.
 */
export async function readPendingReports<T>(): Promise<{ key: number; value: T; meta: OutboxMeta }[]> {
	try {
		const db = await openDb();
		const tx = db.transaction(STORE_NAME, 'readonly');
		const store = tx.objectStore(STORE_NAME);
		const keys = await idbRequest<IDBValidKey[]>(store.getAllKeys());
		const records = await idbRequest<Record<string, unknown>[]>(store.getAll());
		db.close();

		const stamped: { key: number; record: Record<string, unknown> }[] = [];
		const result = keys.map((k, i) => {
			const { [META_FIELD]: storedMeta, id: _id, ...value } = records[i];
			let meta = storedMeta as OutboxMeta | undefined;
			if (!meta) {
				meta = freshMeta();
				stamped.push({ key: k as number, record: { ...records[i], [META_FIELD]: meta } });
			}
			return { key: k as number, value: value as T, meta };
		});

		if (stamped.length > 0) await putRecords(stamped);
		return result;
	} catch {
		return [];
	}
}

async function putRecords(entries: { key: number; record: Record<string, unknown> }[]): Promise<void> {
	try {
		const db = await openDb();
		const tx = db.transaction(STORE_NAME, 'readwrite');
		const store = tx.objectStore(STORE_NAME);
		for (const { record } of entries) store.put(record);
		await idbTransaction(tx);
		db.close();
	} catch {
		// Ignore: la estampa se reintenta en la próxima lectura
	}
}

/** Actualiza el contador de intentos / backoff de una entrada ya encolada. */
export async function updateOutboxMeta(key: number, meta: OutboxMeta): Promise<void> {
	try {
		const db = await openDb();
		const tx = db.transaction(STORE_NAME, 'readwrite');
		const store = tx.objectStore(STORE_NAME);
		const record = await idbRequest<Record<string, unknown> | undefined>(store.get(key));
		if (record) store.put({ ...record, [META_FIELD]: meta });
		await idbTransaction(tx);
		db.close();
	} catch {
		// Ignore
	}
}

/** Remove a sent report from the outbox. */
export async function removeReportFromOutbox(key: number): Promise<void> {
	try {
		const db = await openDb();
		const tx = db.transaction(STORE_NAME, 'readwrite');
		tx.objectStore(STORE_NAME).delete(key);
		await idbTransaction(tx);
		db.close();
	} catch {
		// Ignore
	}
}
