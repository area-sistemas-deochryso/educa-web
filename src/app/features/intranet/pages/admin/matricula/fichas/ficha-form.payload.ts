// #region Imports
import type { GuardarFichaPayload, PersonaFichaPayload } from '@data/models';
import { FICHA_RESPONSABLE_ROL } from '@data/models';
import { CAMPOS_TEXTO_PERSONA, type FichaForm, type PersonaForm } from './ficha-form.model';
// #endregion

// #region Helpers
/** Texto recortado; vacío → `null` (un campo en blanco no se manda como dato). */
export const textoONull = (valor: string): string | null => {
	const limpio = valor.trim();
	return limpio === '' ? null : limpio;
};

/** Fecha local → `YYYY-MM-DD`. Sin `toISOString`: pasaría por UTC y correría un día a ciertas horas. */
export function fechaAIso(fecha: Date | null): string | null {
	if (!fecha || Number.isNaN(fecha.getTime())) return null;
	const mes = String(fecha.getMonth() + 1).padStart(2, '0');
	const dia = String(fecha.getDate()).padStart(2, '0');
	return `${fecha.getFullYear()}-${mes}-${dia}`;
}

/** Documento sin espacios. El relleno a 8 dígitos del DNI lo hace el servidor. */
export const documentoNormalizado = (numero: string): string => numero.replace(/\s+/g, '');
// #endregion

// #region Persona
/**
 * Una persona «tiene datos» si algún campo trae algo. El tipo de documento sin número y «vive» no cuentan: son valores
 * por defecto o de una sola casilla, y un bloque que solo los trae equivale a no registrar a la persona.
 */
export function personaTieneDatos(p: PersonaForm): boolean {
	if (documentoNormalizado(p.documentoNumero) !== '') return true;
	if (p.fechaNacimiento !== null) return true;
	return CAMPOS_TEXTO_PERSONA.some((campo) => p[campo].trim() !== '');
}

/** `null` cuando el bloque no tiene datos: en el `PUT` eso desvincula a la persona. */
export function personaAPayload(p: PersonaForm): PersonaFichaPayload | null {
	if (!personaTieneDatos(p)) return null;
	const numero = textoONull(documentoNormalizado(p.documentoNumero));
	return {
		documentoTipo: numero ? p.documentoTipo : null,
		documentoNumero: numero,
		nombres: textoONull(p.nombres),
		apellidoPaterno: textoONull(p.apellidoPaterno),
		apellidoMaterno: textoONull(p.apellidoMaterno),
		fechaNacimiento: fechaAIso(p.fechaNacimiento),
		paisNacimiento: textoONull(p.paisNacimiento),
		nacionalidad: textoONull(p.nacionalidad),
		ubigeo: textoONull(p.ubigeo),
		domicilio: textoONull(p.domicilio),
		telefono: textoONull(p.telefono),
		correo: textoONull(p.correo),
		estadoCivil: textoONull(p.estadoCivil),
		religion: textoONull(p.religion),
		gradoInstruccion: textoONull(p.gradoInstruccion),
		ocupacion: textoONull(p.ocupacion),
		laboralCentro: textoONull(p.laboralCentro),
		laboralCargo: textoONull(p.laboralCargo),
		laboralDireccion: textoONull(p.laboralDireccion),
		laboralTelefono: textoONull(p.laboralTelefono),
		laboralCorreo: textoONull(p.laboralCorreo),
		departamento: textoONull(p.departamento),
		provincia: textoONull(p.provincia),
		distrito: textoONull(p.distrito),
		vive: p.vive,
		confirmarActualizacion: p.confirmarActualizacion,
	};
}
// #endregion

// #region Ficha
/**
 * Cuerpo de `POST`/`PUT /api/pagos/fichas`. `rowVersion` es el del último detalle leído (obligatorio en el `PUT`).
 * El responsable «otro» solo viaja con ese rol; el correo del responsable es propio de la ficha.
 */
export function fichaAPayload(f: FichaForm, rowVersion: string | null): GuardarFichaPayload {
	const numero = textoONull(documentoNormalizado(f.documentoNumero));
	return {
		anio: f.anio ?? 0,
		periodo: f.periodo,
		sedeId: f.sedeId,
		nombres: textoONull(f.nombres),
		apellidoPaterno: textoONull(f.apellidoPaterno),
		apellidoMaterno: textoONull(f.apellidoMaterno),
		documentoTipo: numero ? f.documentoTipo : null,
		documentoNumero: numero,
		fechaNacimiento: fechaAIso(f.fechaNacimiento),
		sexo: f.sexo,
		paisNacimiento: textoONull(f.paisNacimiento),
		nacionalidad: textoONull(f.nacionalidad),
		ubigeo: textoONull(f.ubigeo),
		domicilio: textoONull(f.domicilio),
		departamento: textoONull(f.departamento),
		provincia: textoONull(f.provincia),
		distrito: textoONull(f.distrito),
		telefono: textoONull(f.telefono),
		telefonoEmergencia: textoONull(f.telefonoEmergencia),
		preguntarPor: textoONull(f.preguntarPor),
		gradoId: f.gradoId,
		viveCon: textoONull(f.viveCon),
		tieneNecesidadEspecial: f.tieneNecesidadEspecial,
		necesidadEspecialDetalle: f.tieneNecesidadEspecial ? textoONull(f.necesidadEspecialDetalle) : null,
		colegioProcedencia: textoONull(f.colegioProcedencia),
		tieneHermanos: f.tieneHermanos,
		hermanosGrado: f.tieneHermanos ? textoONull(f.hermanosGrado) : null,
		padre: personaAPayload(f.padre),
		madre: personaAPayload(f.madre),
		responsableRol: f.responsableRol,
		responsable: f.responsableRol === FICHA_RESPONSABLE_ROL.Otro ? personaAPayload(f.responsable) : null,
		responsableCorreo: textoONull(f.responsableCorreo),
		rowVersion,
	};
}
// #endregion
