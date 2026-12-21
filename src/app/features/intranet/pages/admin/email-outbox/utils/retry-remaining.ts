/** Cuánto falta para el reintento, en texto. `null` si no hay fecha válida. */
export function retryRemaining(retryAfter: string | null | undefined, now: Date): string | null {
	const target = retryAfter ? Date.parse(retryAfter) : Number.NaN;
	if (Number.isNaN(target)) return null;

	const minutes = Math.ceil((target - now.getTime()) / 60_000);
	if (minutes <= 0) return 'ya disponible';
	if (minutes < 60) return `en ${minutes} min`;

	const hours = Math.floor(minutes / 60);
	if (hours < 24) return minutes % 60 ? `en ${hours} h ${minutes % 60} min` : `en ${hours} h`;

	const days = Math.floor(hours / 24);
	return hours % 24 ? `en ${days} d ${hours % 24} h` : `en ${days} d`;
}
