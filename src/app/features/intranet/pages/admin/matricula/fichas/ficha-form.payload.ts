// #region Imports
import type { GuardarFichaPayload, PersonaFichaPayload } from '@data/models';
import { responsablesActivos, sincronizarDomicilio, viveConActivos } from './ficha-form.familia';
import { CAMPOS_TEXTO_PERSONA, type FichaForm, type PersonaForm, textoViveConDeRoles } from './ficha-form.model';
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
 * - Solo viajan los familiares activos («Cuenta con»); un familiar desactivado se manda `null` (en el `PUT`, desvincula).
 * - El domicilio de quien vive con el alumno se iguala al del alumno justo antes de mandar (INV-PG34), por si la
 *   sincronización en pantalla no alcanzó a correr.
 * - «Vive con» y responsable económico viajan como conjuntos (`viveConRoles`, `responsableRoles`, solo familiares activos) y
 *   también como los campos legados derivados (`viveConRol` canónico; `responsableRol` = primer rol) para que un servidor
 *   anterior no pierda el dato.
 * - El `responsable` legado (rol OTRO) ya no se manda: esa persona vive en `apoderado` con `responsableRoles` [APODERADO].
 * - El correo del responsable es propio de la ficha. `fechaInscripcion` `null` en el `PUT` conserva la guardada.
 * - `telefono` es el único teléfono (el del apoderado); `telefonoEmergencia` no se envía (xrepo-131 F10). `sedeId` `null` = sede
 *   principal por defecto. `tipoVerano` solo viaja en una ficha de VERANO.
 */
export function fichaAPayload(entrada: FichaForm, rowVersion: string | null): GuardarFichaPayload {
	const f = sincronizarDomicilio(entrada);
	const activos = f.familiaresActivos;
	const apoderado = activos.apoderado ? personaAPayload(f.apoderado) : null;
	const numero = textoONull(documentoNormalizado(f.documentoNumero));
	const viveConRoles = viveConActivos(f);
	const responsableRoles = responsablesActivos(f);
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
		preguntarPor: textoONull(f.preguntarPor),
		gradoId: f.gradoId,
		viveCon: textoONull(f.viveCon),
		tieneNecesidadEspecial: f.tieneNecesidadEspecial,
		necesidadEspecialDetalle: f.tieneNecesidadEspecial ? textoONull(f.necesidadEspecialDetalle) : null,
		colegioProcedencia: textoONull(f.colegioProcedencia),
		tieneHermanos: f.tieneHermanos,
		hermanosGrado: f.tieneHermanos ? textoONull(f.hermanosGrado) : null,
		padre: activos.padre ? personaAPayload(f.padre) : null,
		madre: activos.madre ? personaAPayload(f.madre) : null,
		responsableRol: responsableRoles[0] ?? null,
		responsableRoles,
		responsable: null,
		responsableCorreo: textoONull(f.responsableCorreo),
		apoderado,
		apoderadoParentesco: apoderado ? textoONull(f.apoderadoParentesco) : null,
		viveConRol: textoViveConDeRoles(viveConRoles),
		viveConRoles,
		fechaInscripcion: fechaAIso(f.fechaInscripcion),
		medioPago: f.medioPago,
		tipoVerano: f.periodo === 'VERANO' ? f.tipoVerano : null,
		rowVersion,
	};
}
// #endregion
