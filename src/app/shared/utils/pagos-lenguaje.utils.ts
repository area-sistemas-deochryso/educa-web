/**
 * Lenguaje y formato comunes del módulo de pagos (F12 · F3): una sola forma de escribir el concepto
 * y los números, para el administrador y para la familia. Ninguna pantalla inventa su propio formato.
 */

// #region Concepto
const CONCEPTOS: Record<string, string> = {
	MATRICULA: 'Matrícula',
	INSCRIPCION: 'Inscripción',
	PENSION: 'Pensión',
	UTILES: 'Útiles',
	VERANO_ENERO: 'Verano - Enero',
	VERANO_FEBRERO: 'Verano - Febrero',
};

/** Sin tildes y en mayúsculas: `Matrícula` → `MATRICULA`. Sirve para comparar el concepto venga como venga. */
export function normalizarConcepto(texto: string): string {
	return texto
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.toUpperCase()
		.trim();
}

/**
 * Nombre del concepto con tilde («Matricula»/«MATRICULA» → «Matrícula»). Un concepto que no está en la tabla
 * se devuelve tal cual; vacío o ausente es «—». No decide qué concepto es: solo cómo se escribe.
 */
export function etiquetaConcepto(concepto: string | null | undefined): string {
	if (!concepto?.trim()) return '—';
	return CONCEPTOS[normalizarConcepto(concepto)] ?? concepto;
}
// #endregion

// #region Números
const SOLES = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN', minimumFractionDigits: 2 });
const CANTIDAD = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 0 });

/** `S/ 1,234.50`. Siempre 2 decimales; el servidor ya entrega los importes calculados, aquí no se hace aritmética. */
export function formatSoles(monto: number): string {
	return SOLES.format(monto);
}

/** Cantidad entera con separador de miles: `2604` → `2,604`. */
export function formatCantidad(cantidad: number): string {
	return CANTIDAD.format(cantidad);
}

/** Importe para un campo de edición: dos decimales y punto, sin símbolo ni separador de miles (`300` → `300.00`). */
export function importeEditable(monto: number): string {
	return monto.toFixed(2);
}
// #endregion
