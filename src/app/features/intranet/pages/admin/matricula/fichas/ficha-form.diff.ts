// #region Imports
import type { AdvertenciaFicha, PersonaFichaDetalle } from '@data/models';
import { CAMPOS_TEXTO_PERSONA, type CampoTextoPersona, type PersonaForm, fechaDesdeIso } from './ficha-form.model';
import { fechaAIso } from './ficha-form.payload';
// #endregion

/** Campo de una persona que puede diferir de lo guardado. */
export type CampoComparable = CampoTextoPersona | 'fechaNacimiento';

/** Valor guardado por campo que difiere de lo escrito (solo los campos con diferencia). */
export type DiferenciasPersona = Partial<Record<CampoComparable, string>>;

export const ETIQUETA_CAMPO: Readonly<Record<string, string>> = {
	documentoTipo: 'Tipo de documento',
	documentoNumero: 'Documento',
	nombres: 'Nombres',
	apellidoPaterno: 'Apellido paterno',
	apellidoMaterno: 'Apellido materno',
	fechaNacimiento: 'Fecha de nacimiento',
	paisNacimiento: 'País de nacimiento',
	nacionalidad: 'Nacionalidad',
	ubigeo: 'Ubigeo',
	domicilio: 'Domicilio',
	telefono: 'Teléfono',
	correo: 'Correo',
	estadoCivil: 'Estado civil',
	religion: 'Religión',
	gradoInstruccion: 'Grado de instrucción',
	ocupacion: 'Ocupación',
	laboralCentro: 'Centro de trabajo',
	laboralCargo: 'Cargo',
	laboralDireccion: 'Dirección del trabajo',
	laboralTelefono: 'Teléfono del trabajo',
	laboralCorreo: 'E-mail laboral',
	departamento: 'Departamento',
	provincia: 'Provincia',
	distrito: 'Distrito',
	vive: 'Vive',
};

const ETIQUETA_PERSONA: Readonly<Record<AdvertenciaFicha['persona'], string>> = {
	PADRE: 'del padre',
	MADRE: 'de la madre',
	APODERADO: 'del apoderado',
	RESPONSABLE: 'del responsable',
};

/** Comparación tolerante a espacios y mayúsculas: «Mario » y «mario» son lo mismo. */
const clave = (valor: string | null | undefined): string => (valor ?? '').trim().toLowerCase();

function fechaLegible(fecha: Date): string {
	const dia = String(fecha.getDate()).padStart(2, '0');
	const mes = String(fecha.getMonth() + 1).padStart(2, '0');
	return `${dia}/${mes}/${fecha.getFullYear()}`;
}

/**
 * Datos escritos que **difieren** de los de la persona ya guardada (INV-PG20). Un campo en blanco nunca cuenta: no
 * borra lo guardado. El servidor lo vuelve a comprobar al guardar; esto solo permite avisarlo mientras se escribe.
 */
export function diferenciasPersona(actual: PersonaForm, guardada: PersonaFichaDetalle): DiferenciasPersona {
	const diferencias: DiferenciasPersona = {};
	for (const campo of CAMPOS_TEXTO_PERSONA) {
		const escrito = clave(actual[campo]);
		const valorGuardado = guardada[campo] ?? '';
		if (escrito !== '' && clave(valorGuardado) !== '' && escrito !== clave(valorGuardado)) {
			diferencias[campo] = valorGuardado;
		}
	}
	const guardadaIso = guardada.fechaNacimiento ? fechaAIso(fechaDesdeIso(guardada.fechaNacimiento)) : null;
	const escritaIso = fechaAIso(actual.fechaNacimiento);
	if (escritaIso && guardadaIso && escritaIso !== guardadaIso) {
		const fecha = fechaDesdeIso(guardada.fechaNacimiento);
		if (fecha) diferencias.fechaNacimiento = fechaLegible(fecha);
	}
	return diferencias;
}

/** Rellena solo lo que está en blanco con lo que ya se conoce de la persona; no toca el documento ni lo escrito. */
export function rellenarVacios(actual: PersonaForm, guardada: PersonaFichaDetalle): PersonaForm {
	const resultado: PersonaForm = { ...actual };
	for (const campo of CAMPOS_TEXTO_PERSONA) {
		if (actual[campo].trim() === '') resultado[campo] = guardada[campo] ?? '';
	}
	if (actual.fechaNacimiento === null) resultado.fechaNacimiento = fechaDesdeIso(guardada.fechaNacimiento);
	if (actual.vive === null) resultado.vive = guardada.vive;
	return resultado;
}

/** «No se cambió correo de la madre: sigue «a@b.pe», escrito «c@d.pe».» */
export function textoDeAdvertencia(a: AdvertenciaFicha): string {
	const campo = (ETIQUETA_CAMPO[a.campo] ?? a.campo).toLowerCase();
	const persona = ETIQUETA_PERSONA[a.persona];
	if (a.actualizado) return `Se actualizó ${campo} ${persona}: antes «${a.valorGuardado ?? ''}», ahora «${a.valorIngresado ?? ''}».`;
	return `No se cambió ${campo} ${persona}: sigue «${a.valorGuardado ?? ''}»; escribiste «${a.valorIngresado ?? ''}».`;
}
