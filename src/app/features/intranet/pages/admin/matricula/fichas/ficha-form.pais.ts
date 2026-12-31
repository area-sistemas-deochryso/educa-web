// #region País y nacionalidad (xrepo-131 F10)
/** País por defecto del alumno y su gentilicio. */
export const PAIS_POR_DEFECTO = 'Perú';
export const NACIONALIDAD_POR_DEFECTO = 'peruano';

/** Países que ofrece el selector, en el orden en que se muestran: Perú, Colombia y Venezuela primero; luego alfabético. */
export const PAISES_FICHA: readonly string[] = [
	'Perú',
	'Colombia',
	'Venezuela',
	'Argentina',
	'Bolivia',
	'Brasil',
	'Chile',
	'Ecuador',
	'España',
	'Estados Unidos',
	'México',
];

/** Gentilicio de cada país de la lista (lo que se escribe solo en «Nacionalidad» al elegir el país). */
export const GENTILICIO_POR_PAIS: Readonly<Record<string, string>> = {
	Perú: 'peruano',
	Colombia: 'colombiano',
	Venezuela: 'venezolano',
	Argentina: 'argentino',
	Bolivia: 'boliviano',
	Brasil: 'brasileño',
	Chile: 'chileno',
	Ecuador: 'ecuatoriano',
	España: 'español',
	'Estados Unidos': 'estadounidense',
	México: 'mexicano',
};

/** Gentilicio del país; `null` si el país no está en la lista (texto libre antiguo): ahí la nacionalidad no se toca. */
export function gentilicioDePais(pais: string): string | null {
	return GENTILICIO_POR_PAIS[pais.trim()] ?? null;
}

/**
 * Opciones del selector de país. Un valor guardado que no está en la lista (texto libre antiguo) se conserva como una
 * opción extra al final: nunca se pierde.
 */
export function opcionesPais(valorActual: string): { valor: string; etiqueta: string }[] {
	const actual = valorActual.trim();
	const lista = actual !== '' && !PAISES_FICHA.includes(actual) ? [...PAISES_FICHA, actual] : [...PAISES_FICHA];
	return lista.map((p) => ({ valor: p, etiqueta: p }));
}

/** País y nacionalidad al mostrar una ficha: un país vacío se muestra como Perú; una nacionalidad vacía, como su gentilicio. */
export function paisYNacionalidadMostrados(
	pais: string | null | undefined,
	nacionalidad: string | null | undefined,
): { paisNacimiento: string; nacionalidad: string } {
	const paisLimpio = (pais ?? '').trim();
	const nacLimpia = (nacionalidad ?? '').trim();
	if (paisLimpio === '') return { paisNacimiento: PAIS_POR_DEFECTO, nacionalidad: nacLimpia !== '' ? nacLimpia : NACIONALIDAD_POR_DEFECTO };
	return { paisNacimiento: paisLimpio, nacionalidad: nacLimpia !== '' ? nacLimpia : (gentilicioDePais(paisLimpio) ?? '') };
}

/** `true` si el país y la nacionalidad son los de una ficha en blanco: no cuentan como «datos escritos por la persona». */
export function esPaisPorDefecto(pais: string, nacionalidad: string): boolean {
	return pais.trim() === PAIS_POR_DEFECTO && nacionalidad.trim() === NACIONALIDAD_POR_DEFECTO;
}
// #endregion
