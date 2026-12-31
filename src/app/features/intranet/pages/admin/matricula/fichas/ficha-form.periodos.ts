import type { FichaPeriodo, FichaTipoVerano } from '@data/models';
import type { FichaForm } from './ficha-form.model';

/** Tipos de verano, en el orden en que se muestran. */
export const OPCIONES_TIPO_VERANO: readonly { valor: FichaTipoVerano; etiqueta: string }[] = [
	{ valor: 'NIVELACION', etiqueta: 'Nivelación' },
	{ valor: 'REFORZAMIENTO', etiqueta: 'Reforzamiento' },
	{ valor: 'ADELANTO', etiqueta: 'Adelanto' },
];

/**
 * Ficha de la otra pestaña cuando todavía no existe: parte de los datos COMPARTIDOS de `origen` (alumno, familia, domicilio,
 * país, nacionalidad, procedencia, necesidad especial y teléfono del apoderado) y deja en blanco los PROPIOS del periodo (sede,
 * método de pago, tipo de verano); la fecha de inscripción es hoy. Se crea al guardar.
 */
export function fichaHermana(origen: FichaForm, periodo: FichaPeriodo, hoy: Date): FichaForm {
	return {
		...origen,
		periodo,
		sedeId: null,
		medioPago: null,
		tipoVerano: null,
		fechaInscripcion: new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()),
		padre: { ...origen.padre, confirmarActualizacion: false },
		madre: { ...origen.madre, confirmarActualizacion: false },
		apoderado: { ...origen.apoderado, confirmarActualizacion: false },
	};
}
