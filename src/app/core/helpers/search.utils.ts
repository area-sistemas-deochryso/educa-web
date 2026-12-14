// #region Search Utilities

/**
 * Compara si el texto contiene el término de búsqueda (case-insensitive).
 *
 * @example
 * searchMatch('Juan Pérez', 'juan')  // true
 * searchMatch(null, 'test')          // false
 * searchMatch('Hola', '')            // true (vacío matchea todo)
 */
export function searchMatch(text: string | null | undefined, term: string): boolean {
	if (!text) return false;
	if (!term) return true;
	return text.toLowerCase().includes(term.toLowerCase());
}

/**
 * Compara si alguno de los textos contiene el término (case-insensitive).
 *
 * @example
 * searchMatchAny(['Juan Pérez', 'DNI: 12345'], 'juan')  // true
 * searchMatchAny(['Evento A', 'Descripción B'], 'desc') // true
 */
export function searchMatchAny(texts: (string | null | undefined)[], term: string): boolean {
	if (!term) return true;
	const lower = term.toLowerCase();
	return texts.some((t) => t?.toLowerCase().includes(lower));
}
// #endregion

// #region Server search limit

/**
 * Tope de caracteres de un término de búsqueda que viaja al servidor como query string.
 *
 * IIS rechaza con 404 las URLs que superan `maxQueryString` (2048). 200 caracteres,
 * aun con tildes/ñ (6 caracteres codificados c/u), dejan margen para el resto de la query.
 * Los `<input>` de búsqueda deben declarar `maxlength="200"` (mismo valor).
 */
export const SEARCH_MAX_LENGTH = 200;

/**
 * Recorta un término de búsqueda al tope enviable al servidor (defensa para
 * pegar/autocompletar que eluden el `maxlength` del input).
 *
 * @example
 * clampSearch('juan')                  // 'juan'
 * clampSearch('a'.repeat(3000))        // 'a' × 200
 * clampSearch(undefined)               // undefined
 */
export function clampSearch(term: string): string;
export function clampSearch(term: string | null | undefined): string | null | undefined;
export function clampSearch(term: string | null | undefined): string | null | undefined {
	return term && term.length > SEARCH_MAX_LENGTH ? term.slice(0, SEARCH_MAX_LENGTH) : term;
}
// #endregion
