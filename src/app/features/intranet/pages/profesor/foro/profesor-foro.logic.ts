export type EstadoForo = 'cargando' | 'error' | 'vacio' | 'listo';

/**
 * Qué pantalla toca. El error solo manda si no hay datos que mostrar: con los salones ya en el store,
 * un fallo al refrescar no los esconde. Sin esto, un fallo de carga se leía como «no tienes salones».
 */
export function estadoForo(entrada: { loading: boolean; error: string | null; salones: number }): EstadoForo {
	if (entrada.loading) return 'cargando';
	if (entrada.salones > 0) return 'listo';
	return entrada.error ? 'error' : 'vacio';
}
