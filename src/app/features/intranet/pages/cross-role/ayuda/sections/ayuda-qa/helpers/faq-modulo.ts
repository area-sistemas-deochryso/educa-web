import { FaqDto } from '@features/intranet/pages/cross-role/ayuda/models/faq.models';

/** Módulo de la intranet al que pertenece una guía; agrupa la lista sin depender del rol. */
export interface FaqModulo {
	id: string;
	titulo: string;
	icon: string;
}

export const MODULO_PRIMEROS_PASOS: FaqModulo = { id: 'primeros-pasos', titulo: 'Primeros pasos', icon: 'pi pi-compass' };
const PERSONAS: FaqModulo = { id: 'personas', titulo: 'Personas', icon: 'pi pi-users' };
const ACADEMICO: FaqModulo = { id: 'academico', titulo: 'Académico', icon: 'pi pi-book' };
const ASISTENCIA: FaqModulo = { id: 'asistencia', titulo: 'Asistencia', icon: 'pi pi-check-square' };
const COMUNICACION: FaqModulo = { id: 'comunicacion', titulo: 'Comunicación', icon: 'pi pi-comments' };
const PAGOS: FaqModulo = { id: 'pagos', titulo: 'Pagos', icon: 'pi pi-wallet' };
const PERMISOS: FaqModulo = { id: 'permisos', titulo: 'Permisos', icon: 'pi pi-lock' };
const SISTEMA: FaqModulo = { id: 'ayuda-sistema', titulo: 'Ayuda y sistema', icon: 'pi pi-question-circle' };

/** Orden en que se muestran las tarjetas y los grupos. */
export const MODULOS: readonly FaqModulo[] = [
	MODULO_PRIMEROS_PASOS,
	PERSONAS,
	ACADEMICO,
	ASISTENCIA,
	COMUNICACION,
	PAGOS,
	PERMISOS,
	SISTEMA,
];

/**
 * Reglas capability → módulo, de la más específica a la más general (gana la primera que coincida).
 * Una capability nueva que no calce cae en «Ayuda y sistema» en vez de quedar sin grupo.
 */
const REGLAS: readonly { patron: RegExp; modulo: FaqModulo }[] = [
	{ patron: /^USUARIOS_API_IMPERSONATE/, modulo: PERMISOS },
	{ patron: /^PERMISOS_SALUD/, modulo: ASISTENCIA },
	{ patron: /^PERMISOS_/, modulo: PERMISOS },
	{ patron: /^USUARIOS_/, modulo: PERSONAS },
	{ patron: /^(CURSOS|SALONES|HORARIOS|RENDIMIENTO|CALIFICACIONES|REPORTES)_/, modulo: ACADEMICO },
	{ patron: /^(ASISTENCIA|JUSTIFICACION)_/, modulo: ASISTENCIA },
	{ patron: /^(NOTIFICACIONES|EVENTOS_CALENDARIO|CALENDARIO|FORO|MENSAJERIA|VIDEOCONFERENCIAS)_/, modulo: COMUNICACION },
	{ patron: /^PAGOS_/, modulo: PAGOS },
];

/** Módulo de una guía: por su capability; sin capability (genérica) es de «Primeros pasos». */
export function moduloDe(faq: Pick<FaqDto, 'capabilityCode'>): FaqModulo {
	const code = faq.capabilityCode?.trim().toUpperCase();
	if (!code) return MODULO_PRIMEROS_PASOS;
	return REGLAS.find((r) => r.patron.test(code))?.modulo ?? SISTEMA;
}
