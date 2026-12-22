/** True when the value is an absolute http/https URL. */
export function isHttpUrl(value: string | null | undefined): boolean {
	if (!value) return false;
	try {
		const { protocol } = new URL(value.trim());
		return protocol === 'http:' || protocol === 'https:';
	} catch {
		return false;
	}
}

function hasControlChars(v: string): boolean {
	for (let i = 0; i < v.length; i++) if (v.charCodeAt(i) <= 0x1f) return true;
	return false;
}

/** True for an internal app path: starts with a single `/` (not `//`, not `/\`). */
export function isInternalPath(value: string | null | undefined): boolean {
	if (!value) return false;
	const v = value.trim();
	return v.startsWith('/') && !v.startsWith('//') && !v.startsWith('/\\') && !hasControlChars(v);
}

/** Returns the trimmed URL if it is http(s) or an internal path; otherwise null. */
export function toSafeUrl(value: string | null | undefined): string | null {
	if (!value) return null;
	const v = value.trim();
	return isHttpUrl(v) || isInternalPath(v) ? v : null;
}

/** Returns the trimmed value only if it is an internal path; otherwise null. */
export function toSafeInternalPath(value: string | null | undefined): string | null {
	return value && isInternalPath(value) ? value.trim() : null;
}

/**
 * Open a URL in a new tab with `noopener,noreferrer`. Does nothing (returns false)
 * if the URL is not http(s) or an internal path.
 */
export function safeWindowOpen(url: string | null | undefined): boolean {
	const safe = toSafeUrl(url);
	if (!safe) return false;
	window.open(safe, '_blank', 'noopener,noreferrer');
	return true;
}
