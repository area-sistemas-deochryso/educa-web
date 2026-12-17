/**
 * El foro del salón nace con asunto `Foro: <salón>` (`SalonMensajeriaFacade.initForo`). Un mensaje dirigido desde el
 * foro también empieza por `Foro:`, pero sigue con su texto: ese sí admite respuesta.
 */
export function esForoDeSalon(asunto: string, salones: readonly string[]): boolean {
	const limpio = (texto: string): string => texto.replace(/(\s*-)+\s*/g, ' - ');
	return salones.some((salon) => salon !== '' && limpio(asunto) === limpio(`Foro: ${salon}`));
}
