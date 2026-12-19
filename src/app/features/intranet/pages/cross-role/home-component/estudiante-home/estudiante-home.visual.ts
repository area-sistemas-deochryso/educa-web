// #region Helpers
const TITULOS = /^(prof(esor|esora|\.)?|profa\.?|dr\.?|dra\.?|lic\.?|sr\.?|sra\.?)$/i;
const PARTICULAS = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e', 'en']);

/** Dos letras para el avatar: «Matemática» → MA, «Ciencia y Tecnología» → CT, «Prof. Carmen Rojas» → CR. */
export function iniciales(texto: string | null | undefined): string {
	const palabras = (texto ?? '')
		.split(/\s+/)
		.filter((p) => p.length > 0 && !TITULOS.test(p) && !PARTICULAS.has(p.toLowerCase()));
	if (palabras.length === 0) return '·';
	if (palabras.length === 1) return palabras[0].slice(0, 2).toUpperCase();
	return (palabras[0][0] + palabras[1][0]).toUpperCase();
}
// #endregion
