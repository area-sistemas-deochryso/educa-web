// #region Imports
import { COLEGIO_PROCEDENCIA_POR_DEFECTO, type FichaForm, esPaisPorDefecto } from './ficha-form.model';
import { personaTieneDatos } from './ficha-form.payload';
// #endregion

/**
 * Modo vacacional: en la pestaña de verano la ficha se reduce a lo que realmente se pide en mostrador (documento del
 * postulante —opcional pero presente—, apellidos, nombres, UN teléfono —el del apoderado—, fecha de inscripción, método
 * de pago, necesidad educativa especial con su adjunto, tipo de verano, sede, grado y año). Lo demás queda oculto tras
 * «Mostrar ficha completa».
 *
 * Una ficha cargada que ya trae datos de fuera de esa lista se abre completa: ocultarlos podría hacer pensar que no están.
 * No cuentan como dato extra los valores que no escribió la persona: país Perú con nacionalidad «peruano» y el colegio de
 * procedencia «Educa» (el que el servidor manda para un alumno que ya estuvo).
 */
export function tieneDatosFueraDeVacacional(f: FichaForm): boolean {
	const texto = (v: string): boolean => v.trim() !== '';
	const colegio = f.colegioProcedencia.trim();
	const origenEscrito = (texto(f.paisNacimiento) || texto(f.nacionalidad)) && !esPaisPorDefecto(f.paisNacimiento, f.nacionalidad);
	return (
		f.sexo !== null ||
		f.fechaNacimiento !== null ||
		origenEscrito ||
		[f.ubigeo, f.domicilio, f.departamento, f.provincia, f.distrito, f.preguntarPor, f.viveCon, f.hermanosGrado, f.responsableCorreo].some(texto) ||
		(colegio !== '' && colegio !== COLEGIO_PROCEDENCIA_POR_DEFECTO) ||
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
