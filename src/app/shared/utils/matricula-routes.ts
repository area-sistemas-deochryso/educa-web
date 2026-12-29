// #region Rutas del módulo Matrícula
/**
 * Fuente única de las URLs del módulo Matrícula (`/intranet/admin/matricula`). El contrato de BE sigue en
 * `/api/pagos/fichas`; solo la pantalla vive aquí. No escribir estas URLs a mano en templates ni en `Router`.
 */
export const MATRICULA_BASE = '/intranet/admin/matricula';

/** Lista de postulantes (pantalla de entrada del módulo). */
export const MATRICULA_LISTA = MATRICULA_BASE;
/** Alumnos matriculados con su ficha del año. */
export const MATRICULA_ALUMNOS = `${MATRICULA_BASE}/alumnos`;
/** `:id` de la ficha nueva (crear). */
export const MATRICULA_FICHA_NUEVA = `${MATRICULA_BASE}/nueva`;

/** Ficha de inscripción por id, como segmentos para `routerLink`/`navigate`. */
export const rutaMatriculaFicha = (fichaId: number | string): string[] => [MATRICULA_BASE, String(fichaId)];
/** Firma en pantalla de una ficha, como segmentos para `routerLink`/`navigate`. */
export const rutaMatriculaFirmar = (fichaId: number | string): string[] => [MATRICULA_BASE, String(fichaId), 'firmar'];
// #endregion

/** Las mismas rutas agrupadas para exponerlas a los templates (`protected readonly rutas = MATRICULA_RUTAS`). */
export const MATRICULA_RUTAS = {
	lista: MATRICULA_LISTA,
	alumnos: MATRICULA_ALUMNOS,
	nueva: MATRICULA_FICHA_NUEVA,
	ficha: rutaMatriculaFicha,
	firmar: rutaMatriculaFirmar,
} as const;
