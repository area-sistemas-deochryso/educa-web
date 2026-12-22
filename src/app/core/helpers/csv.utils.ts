/**
 * Neutralize CSV/spreadsheet formula injection: text cells starting with
 * `=`, `+`, `-`, `@`, TAB or CR are prefixed with a single quote so Excel
 * treats them as text. Numbers are left untouched (a negative number is not a formula).
 */
export function neutralizeCsvFormula(value: unknown): string {
	if (value == null) return '';
	const text = String(value);
	if (typeof value === 'number' || typeof value === 'bigint') return text;
	return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
}

/**
 * Single CSV cell escaper: neutralizes formulas, doubles quotes and wraps in quotes
 * when needed (or always, with `alwaysQuote`).
 *
 * @example
 * escapeCsvCell('=HYPERLINK("x")'); // '"\'=HYPERLINK(""x"")"'
 */
export function escapeCsvCell(value: unknown, options: { separator?: string; alwaysQuote?: boolean } = {}): string {
	const { separator = ',', alwaysQuote = false } = options;
	const text = neutralizeCsvFormula(value);
	if (alwaysQuote || text.includes(separator) || text.includes('"') || text.includes('\n') || text.includes('\r')) {
		return `"${text.replace(/"/g, '""')}"`;
	}
	return text;
}
