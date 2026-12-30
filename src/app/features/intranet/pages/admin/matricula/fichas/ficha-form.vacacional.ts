// #region Imports
import { COLEGIO_PROCEDENCIA_POR_DEFECTO, type FichaForm } from './ficha-form.model';
import { personaTieneDatos } from './ficha-form.payload';
// #endregion

/**
 * Modo vacacional: en el periodo de verano la ficha se reduce a lo que realmente se pide en mostrador (documento del
 * postulante, apellidos, nombres, teléfono, teléfono de emergencia, fecha de inscripción, método de pago, sede, grado y
 * año/periodo). Lo demás queda oculto tras «Mostrar ficha completa».
 *
 * Una ficha cargada que ya trae datos de fuera de esa lista se abre completa: ocultarlos podría hacer pensar que no están.
 * El colegio de procedencia «Educa» (valor por defecto) no cuenta como dato extra.
 */
export function tieneDatosFueraDeVacacional(f: FichaForm): boolean {
	const texto = (v: string): boolean => v.trim() !== '';
	const colegio = f.colegioProcedencia.trim();
	return (
		f.sexo !== null ||
		f.fechaNacimiento !== null ||
		[f.paisNacimiento, f.nacionalidad, f.ubigeo, f.domicilio, f.departamento, f.provincia, f.distrito, f.preguntarPor, f.viveCon, f.necesidadEspecialDetalle, f.hermanosGrado, f.responsableCorreo].some(texto) ||
		(colegio !== '' && colegio !== COLEGIO_PROCEDENCIA_POR_DEFECTO) ||
		f.tieneNecesidadEspecial ||
		f.tieneHermanos ||
		f.viveConRoles.length > 0 ||
		f.responsableRoles.length > 0 ||
		f.familiaresActivos.padre ||
		f.familiaresActivos.madre ||
		f.familiaresActivos.apoderado ||
		personaTieneDatos(f.padre) ||
		personaTieneDatos(f.madre) ||
		personaTieneDatos(f.apoderado)
	);
}
