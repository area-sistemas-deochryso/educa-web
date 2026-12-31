// #region Imports
import type { FichaForm, PersonaForm } from './ficha-form.model';
import { bloqueDeRol } from './ficha-form.familia';
import { documentoNormalizado, personaTieneDatos } from './ficha-form.payload';
// #endregion

// #region Errores
/** Clave `<bloque>.<campo>` (`postulante.nombres`, `padre.documento`, `responsable.rol`…) → mensaje en español. */
export type ErroresFicha = Readonly<Record<string, string>>;

const ANIO_MIN = 2020;
const ANIO_MAX = 2100;
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DNI = /^\d{1,8}$/;
const OTRO_DOCUMENTO = /^[A-Za-z0-9]{1,20}$/;
const UBIGEO = /^\d{6}$/;
const MAX_TELEFONO = 20;
const MAX_UBICACION = 60;
const MAX_CORREO = 100;
const MAX_PREGUNTAR_POR = 100;

/** Agrega el error `<bloque>.<campo>` si el texto supera el máximo del contrato (el servidor responde `FICHA_CAMPO_INVALIDO`). */
function validarLargo(errores: Record<string, string>, clave: string, valor: string, max: number): void {
	if (valor.trim().length > max) errores[clave] = `Usa como máximo ${max} caracteres.`;
}

/** Mensaje del formato del documento según su tipo (INV-D01 solo aplica al DNI); `null` si es válido o está vacío. */
export function errorDeDocumento(tipo: PersonaForm['documentoTipo'], numero: string): string | null {
	const limpio = documentoNormalizado(numero);
	if (limpio === '') return null;
	if (tipo === 'DNI') return DNI.test(limpio) ? null : 'El DNI son solo dígitos, hasta 8.';
	return OTRO_DOCUMENTO.test(limpio) ? null : 'Usa solo letras y dígitos, sin guiones, hasta 20.';
}

function erroresDePersona(bloque: string, p: PersonaForm, exigeNombres: boolean): Record<string, string> {
	const errores: Record<string, string> = {};
	if (exigeNombres && p.nombres.trim() === '') errores[`${bloque}.nombres`] = 'Escribe los nombres.';
	if (exigeNombres && p.apellidoPaterno.trim() === '') errores[`${bloque}.apellidoPaterno`] = 'Escribe el apellido paterno.';
	const documento = errorDeDocumento(p.documentoTipo, p.documentoNumero);
	if (documento) errores[`${bloque}.documento`] = documento;
	if (p.ubigeo.trim() !== '' && !UBIGEO.test(p.ubigeo.trim())) errores[`${bloque}.ubigeo`] = 'El ubigeo son 6 dígitos.';
	if (p.correo.trim() !== '' && !CORREO.test(p.correo.trim())) errores[`${bloque}.correo`] = 'Escribe un correo válido.';
	if (p.laboralCorreo.trim() !== '' && !CORREO.test(p.laboralCorreo.trim())) {
		errores[`${bloque}.laboralCorreo`] = 'Escribe un correo laboral válido.';
	}
	validarLargo(errores, `${bloque}.telefono`, p.telefono, MAX_TELEFONO);
	validarLargo(errores, `${bloque}.laboralTelefono`, p.laboralTelefono, MAX_TELEFONO);
	validarLargo(errores, `${bloque}.correo`, p.correo, MAX_CORREO);
	validarLargo(errores, `${bloque}.laboralCorreo`, p.laboralCorreo, MAX_CORREO);
	validarLargo(errores, `${bloque}.departamento`, p.departamento, MAX_UBICACION);
	validarLargo(errores, `${bloque}.provincia`, p.provincia, MAX_UBICACION);
	validarLargo(errores, `${bloque}.distrito`, p.distrito, MAX_UBICACION);
	return errores;
}

const mismoDocumento = (a: PersonaForm, b: PersonaForm): boolean => {
	const na = documentoNormalizado(a.documentoNumero).toUpperCase();
	return na !== '' && a.documentoTipo === b.documentoTipo && na === documentoNormalizado(b.documentoNumero).toUpperCase();
};

const MAX_PARENTESCO = 40;

/** Un apoderado «tiene datos» también si solo se escribió su parentesco: el servidor lo guarda únicamente con apoderado. */
const apoderadoTieneDatos = (f: FichaForm): boolean => personaTieneDatos(f.apoderado) || f.apoderadoParentesco.trim() !== '';

/** El postulante se identifica por DNI (tipo DNI con número) o por nombres y apellido paterno (INV-PG22). */
export const tieneDniPostulante = (f: FichaForm): boolean => f.documentoTipo === 'DNI' && documentoNormalizado(f.documentoNumero) !== '';

/**
 * Reglas de la ficha antes de enviar (INV-PG22, enmendada por xrepo-131): para guardar hacen falta el año y, del
 * postulante, el DNI **o** nombres y apellido paterno. Una persona activa con algún dato exige los suyos. «Vive con» exige
 * que ese familiar esté activo. El servidor repite estas reglas; esto evita el viaje y marca el campo exacto. Sin Angular,
 * para probarla sola. Los familiares desactivados no se validan: no viajan.
 */
export function validarFicha(f: FichaForm): ErroresFicha {
	const errores: Record<string, string> = {};

	if (f.anio === null || f.anio < ANIO_MIN || f.anio > ANIO_MAX) {
		errores['postulante.anio'] = `El año de inscripción debe estar entre ${ANIO_MIN} y ${ANIO_MAX}.`;
	}
	if (!tieneDniPostulante(f)) {
		const sinNombres = f.nombres.trim() === '';
		const sinPaterno = f.apellidoPaterno.trim() === '';
		const ambos = sinNombres && sinPaterno;
		if (sinNombres) {
			errores['postulante.nombres'] = ambos ? 'Escribe el DNI del postulante o sus nombres y apellido paterno.' : 'Escribe los nombres del postulante.';
		}
		if (sinPaterno) {
			errores['postulante.apellidoPaterno'] = ambos ? 'Escribe el DNI del postulante o sus nombres y apellido paterno.' : 'Escribe el apellido paterno del postulante.';
		}
	}
	const documento = errorDeDocumento(f.documentoTipo, f.documentoNumero);
	if (documento) errores['postulante.documento'] = documento;
	if (f.ubigeo.trim() !== '' && !UBIGEO.test(f.ubigeo.trim())) errores['postulante.ubigeo'] = 'El ubigeo son 6 dígitos.';
	validarLargo(errores, 'postulante.telefono', f.telefono, MAX_TELEFONO);
	validarLargo(errores, 'postulante.preguntarPor', f.preguntarPor, MAX_PREGUNTAR_POR);
	validarLargo(errores, 'postulante.departamento', f.departamento, MAX_UBICACION);
	validarLargo(errores, 'postulante.provincia', f.provincia, MAX_UBICACION);
	validarLargo(errores, 'postulante.distrito', f.distrito, MAX_UBICACION);
	if (f.fechaInscripcion !== null) {
		const anio = f.fechaInscripcion.getFullYear();
		if (Number.isNaN(anio) || anio < ANIO_MIN || anio > ANIO_MAX) {
			errores['inscripcion.fecha'] = `La fecha de inscripción debe estar entre los años ${ANIO_MIN} y ${ANIO_MAX}.`;
		}
	}

	const activos = f.familiaresActivos;
	if (activos.padre) Object.assign(errores, erroresDePersona('padre', f.padre, personaTieneDatos(f.padre)));
	if (activos.madre) Object.assign(errores, erroresDePersona('madre', f.madre, personaTieneDatos(f.madre)));
	if (activos.apoderado) {
		Object.assign(errores, erroresDePersona('apoderado', f.apoderado, apoderadoTieneDatos(f)));
		validarLargo(errores, 'apoderado.parentesco', f.apoderadoParentesco, MAX_PARENTESCO);
	}
	if (activos.padre && activos.madre && mismoDocumento(f.padre, f.madre)) {
		errores['madre.documento'] = 'El padre y la madre no pueden tener el mismo documento.';
	}
	if (activos.apoderado && activos.padre && mismoDocumento(f.apoderado, f.padre)) {
		errores['apoderado.documento'] = 'El apoderado y el padre no pueden tener el mismo documento.';
	}
	if (activos.apoderado && activos.madre && mismoDocumento(f.apoderado, f.madre)) {
		errores['apoderado.documento'] = 'El apoderado y la madre no pueden tener el mismo documento.';
	}

	const NOMBRE_ROL = { PADRE: 'el padre', MADRE: 'la madre', APODERADO: 'el apoderado' } as const;
	const viveSinActivar = f.viveConRoles.filter((rol) => !activos[bloqueDeRol(rol)]);
	if (viveSinActivar.length > 0) {
		errores['familia.viveCon'] = `Marcaste con quién vive el alumno (${viveSinActivar.map((rol) => NOMBRE_ROL[rol]).join(' y ')}), pero no está activo en «Cuenta con».`;
	}

	// Cada responsable económico exige a su persona activa y con datos.
	for (const rol of f.responsableRoles) {
		const bloque = bloqueDeRol(rol);
		const tiene = bloque === 'apoderado' ? apoderadoTieneDatos(f) : personaTieneDatos(f[bloque]);
		if (!activos[bloque]) {
			errores['responsable.rol'] = `Elegiste a ${NOMBRE_ROL[rol]} como responsable, pero no está activo en «Cuenta con».`;
			break;
		}
		if (!tiene) {
			errores['responsable.rol'] = `Elegiste a ${NOMBRE_ROL[rol]} como responsable, pero no registraste sus datos.`;
			break;
		}
	}
	if (f.responsableCorreo.trim() !== '' && !CORREO.test(f.responsableCorreo.trim())) {
		errores['responsable.correo'] = 'Escribe un correo válido.';
	}
	return errores;
}
// #endregion

// #region Qué falta para promover
export interface FaltaParaPromover {
	clave: string;
	etiqueta: string;
	/** `exigido`: sin esto la promoción responde `FICHA_PROMOCION_INCOMPLETA`. `recomendado`: no bloquea, pero deja datos vacíos. */
	nivel: 'exigido' | 'recomendado';
	/** Id de la sección del formulario donde se completa. */
	seccion: 'postulante' | 'responsable';
}

/**
 * Lo que la ficha debe tener para promoverla a estudiante, según el contrato de F4 (`POST /api/pagos/fichas/{id}/promover`,
 * `INV-PG22`): un **DNI** (un carné de extranjería u otro documento no promueve: el estudiante se identifica con DNI,
 * `INV-D01`), nombres y apellido paterno, y —en una ficha de VERANO— el tipo de verano (xrepo-131 F10; el servidor responde
 * un faltante `tipoVerano`). La sede ya no se exige (sin sede, el servidor usa la de la ficha o la principal). El grado y
 * el responsable económico no bloquean, pero sin ellos el estudiante nace sin grado y con el apoderado vacío (y el
 * correo del apoderado agrupa a los hermanos, `INV-PG04`), por eso se piden como «recomendado».
 * Vive en una sola función para cambiarla en un solo sitio.
 */
export function faltaParaPromover(f: FichaForm): FaltaParaPromover[] {
	const falta: FaltaParaPromover[] = [];
	if (f.nombres.trim() === '' || f.apellidoPaterno.trim() === '') {
		falta.push({ clave: 'nombre', etiqueta: 'Nombres y apellido paterno del postulante', nivel: 'exigido', seccion: 'postulante' });
	}
	if (documentoNormalizado(f.documentoNumero) === '') {
		falta.push({ clave: 'documento', etiqueta: 'DNI del postulante', nivel: 'exigido', seccion: 'postulante' });
	} else if (f.documentoTipo !== 'DNI') {
		falta.push({
			clave: 'documento',
			etiqueta: 'DNI del postulante: un carné de extranjería u otro documento no se puede promover',
			nivel: 'exigido',
			seccion: 'postulante',
		});
	}
	if (f.periodo === 'VERANO' && f.tipoVerano === null) {
		falta.push({ clave: 'tipoVerano', etiqueta: 'Tipo de verano (nivelación, reforzamiento o adelanto)', nivel: 'exigido', seccion: 'postulante' });
	}
	if (f.gradoId === null) falta.push({ clave: 'grado', etiqueta: 'Grado', nivel: 'recomendado', seccion: 'postulante' });
	if (f.responsableRoles.length === 0) {
		falta.push({ clave: 'responsable', etiqueta: 'Responsable económico', nivel: 'recomendado', seccion: 'responsable' });
	}
	if (f.responsableCorreo.trim() === '') {
		falta.push({ clave: 'correo', etiqueta: 'Correo del responsable económico', nivel: 'recomendado', seccion: 'responsable' });
	}
	return falta;
}
// #endregion
