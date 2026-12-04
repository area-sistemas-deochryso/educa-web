// #region Confirm dialog message builders

export const buildDeletePermisosUsuarioMessage = (nombre: string, rol: string): string => {
	return [
		`¿Está seguro de eliminar los permisos personalizados de "${nombre}"?`,
		`El usuario seguirá teniendo los permisos de su rol "${rol}".`,
	].join('\n\n');
};

export const buildDeletePermisoRolMessage = (rol: string): string => {
	return `¿Está seguro de eliminar los permisos del rol "${rol}"?`;
};

export const buildDeleteVistaMessage = (nombre: string): string => {
	return `¿Está seguro de eliminar la vista "${nombre}"?`;
};

export const buildDeleteCursoMessage = (nombre: string): string => {
	return `¿Está seguro de eliminar el curso "${nombre}"?`;
};

export const buildToggleUsuarioMessage = (nombre: string, estadoActual: boolean): string => {
	return `¿Está seguro de ${estadoActual ? 'desactivar' : 'activar'} al usuario "${nombre}"?`;
};

/**
 * Archivar un horario es un soft-delete reversible (INV-D03: `HorEstado = false`):
 * el mensaje lo dice para que no se lea como un borrado definitivo.
 */
export const buildArchivarHorarioMessage = (archivar: boolean, descripcion: string): string => {
	return archivar
		? `¿Archivar ${descripcion}? Dejará de aparecer en la grilla y en los listados.`
		: `¿Restaurar ${descripcion}? Volverá a estar activo.`;
};

export const buildDuplicateNameMessage = (
	nombre: string,
	dniPartial: string,
	grado: string | null,
	seccion: string | null,
): string => {
	const ubicacion = grado && seccion ? ` (${grado} ${seccion})` : '';
	return [
		`Ya existe una persona con el nombre "${nombre}" en esta sede${ubicacion}.`,
		`DNI parcial: ...${dniPartial}`,
		'¿Desea continuar con el registro de todas formas?',
	].join('\n\n');
};

// #endregion

// #region Confirm dialog constants

export const UI_CONFIRM_HEADERS = {
	delete: 'Confirmar Eliminación',
	assign: 'Confirmar Asignación',
	activateUser: 'Activar Usuario',
	deactivateUser: 'Desactivar Usuario',
	restoreHorario: 'Restaurar Horario',
	archiveHorario: 'Archivar Horario',
	duplicateName: 'Posible Duplicado',
} as const;

export const UI_CONFIRM_LABELS = {
	yes: 'Sí',
	no: 'No',
	cancel: 'Cancelar',
	yesDelete: 'Sí, eliminar',
	yesAssignAll: 'Sí, asignar todos',
	yesContinue: 'Sí, continuar',
} as const;

export const UI_HORARIOS_CONFIRM_MESSAGES = {
	assignAllEstudiantes: '¿Asignar todos los estudiantes del salón a este horario?',
	unassignProfesor: '¿Desasignar al profesor de este horario?',
	unassignEstudiante: '¿Desasignar a este estudiante del horario?',
} as const;

// #endregion
