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

/** Ícono de cada rol (tarjetas del paso 1 y resumen del paso 2). */
export const LOGIN_ROLE_ICONS: Record<string, string> = {
	Estudiante: 'pi pi-graduation-cap',
	Profesor: 'pi pi-book',
	'Asistente Administrativo': 'pi pi-clipboard',
	'Coordinador Académico': 'pi pi-sitemap',
	Promotor: 'pi pi-megaphone',
	Director: 'pi pi-star',
	Administrador: 'pi pi-shield',
};
