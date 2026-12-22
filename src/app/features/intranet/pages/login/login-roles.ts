import type { RolOption } from '@intranet-shared/components/login';

/** Roles disponibles en el login: los dos de uso diario primero, luego el personal administrativo. */
export const LOGIN_ROLES: RolOption[] = [
	{ label: 'Estudiante', value: 'Estudiante' },
	{ label: 'Profesor', value: 'Profesor' },
	{ label: 'Asistente Administrativo', value: 'Asistente Administrativo' },
	{ label: 'Coordinador Académico', value: 'Coordinador Académico' },
	{ label: 'Promotor', value: 'Promotor' },
	{ label: 'Director', value: 'Director' },
	{ label: 'Administrador', value: 'Administrador' },
];

/** Cantidad de roles de uso diario al inicio de `LOGIN_ROLES`. */
export const LOGIN_PRIMARY_ROLES = 2;
