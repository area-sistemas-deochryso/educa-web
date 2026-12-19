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

/**
 * Subtítulo del salón: «Salón · año · N estudiantes». Año y cantidad vienen del servidor (el año se omite si la descripción ya lo trae); si faltan
 * (aún no cargó mis-estudiantes) se omiten en vez de mostrar «0 estudiantes».
 */
export function resumenSalon(salon: { salonDescripcion: string; anio?: number; cantidadEstudiantes: number }): string {
	const partes = [salon.salonDescripcion];
	if (salon.anio && !salon.salonDescripcion.includes(String(salon.anio))) partes.push(String(salon.anio));
	if (salon.cantidadEstudiantes > 0) {
		partes.push(`${salon.cantidadEstudiantes} ${salon.cantidadEstudiantes === 1 ? 'estudiante' : 'estudiantes'}`);
	}
	return partes.join(' · ');
}

/** Siglas para la insignia de la barra lateral: iniciales de las dos primeras palabras (o 2 letras si es una sola). */
export function iniciales(texto: string): string {
	const palabras = texto.trim().split(/\s+/).filter(Boolean);
	if (palabras.length === 0) return '';
	const siglas = palabras.length === 1 ? palabras[0].slice(0, 2) : palabras[0][0] + palabras[1][0];
	return siglas.toUpperCase();
}
