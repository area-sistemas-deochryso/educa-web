import type { Params } from '@angular/router';

import type { AuditoriaCorreoAsistenciaDto } from '../../auditoria-correos/models';
import type { UsuarioLista } from '../models';
import { validarUsuarios } from '../usuarios-validation.helpers';

// #region Tipos
export type CalidadKey = 'correos' | 'dni' | 'sin-salon' | 'sin-apoderado' | 'altas-mes';
export type CalidadTone = 'danger' | 'warn' | 'info';

export interface CalidadCaso {
	/** Clave estable para `track`. */
	id: string;
	nombre: string;
	/** Rol de la persona (o tipo de origen en la auditoría de correos). */
	rol: string;
	detalle: string;
	/** Query params del Directorio que seleccionan a la persona (contrato `autoOpen`). */
	queryParams: Params;
}

export interface CalidadCard {
	key: CalidadKey;
	titulo: string;
	descripcion: string;
	icon: string;
	tone: CalidadTone;
	/** `null` = el dato no está disponible (la carga falló): la tarjeta no se muestra. */
	casos: CalidadCaso[] | null;
}

export interface CalidadSources {
	usuarios: readonly UsuarioLista[] | null;
	auditoria: readonly AuditoriaCorreoAsistenciaDto[] | null;
}
// #endregion

export const DIRECTORIO_ROUTE = '/intranet/admin/usuarios';
export const CALIDAD_ROUTE = '/intranet/admin/usuarios/calidad';

/** Query params del Directorio que abren la ficha de una persona (los mismos que usa la auditoría de correos). */
export function openPersonQuery(id: number, rol: string, nombre: string): Params {
	return { autoOpen: 'true', openUserId: id, openUserRol: rol, openUserName: nombre };
}

const isBlank = (value: string | undefined | null): boolean => !value?.trim();

// #region Casos por tarjeta
export function casosCorreos(items: readonly AuditoriaCorreoAsistenciaDto[]): CalidadCaso[] {
	return items.map((item) => ({
		id: `correo-${item.tipoOrigen}-${item.entidadId}-${item.tipoFallo}`,
		nombre: item.nombreCompleto,
		rol: item.tipoOrigen,
		detalle: item.razon,
		queryParams: openPersonQuery(item.entidadId, item.tipoOrigen, item.nombreCompleto),
	}));
}

/** Reutiliza `validarUsuarios` y conserva solo los errores de DNI (los de correo ya los cubre la auditoría). */
export function casosDniInvalido(usuarios: readonly UsuarioLista[]): CalidadCaso[] {
	const casos: CalidadCaso[] = [];
	for (const u of usuarios) {
		const [validacion] = validarUsuarios([u]);
		const errores = validacion?.errores.filter((e) => e.startsWith('DNI')) ?? [];
		if (errores.length === 0) continue;
		casos.push({
			id: `dni-${u.rol}-${u.id}`,
			nombre: u.nombreCompleto,
			rol: u.rol,
			detalle: errores.join(', '),
			queryParams: openPersonQuery(u.id, u.rol, u.nombreCompleto),
		});
	}
	return casos;
}

function activeStudents(usuarios: readonly UsuarioLista[]): UsuarioLista[] {
	return usuarios.filter((u) => u.rol === 'Estudiante' && u.estado);
}

export function casosSinSalon(usuarios: readonly UsuarioLista[]): CalidadCaso[] {
	return activeStudents(usuarios)
		.filter((u) => isBlank(u.salonNombre))
		.map((u) => ({
			id: `sin-salon-${u.id}`,
			nombre: u.nombreCompleto,
			rol: u.rol,
			detalle: 'Sin salón asignado',
			queryParams: openPersonQuery(u.id, u.rol, u.nombreCompleto),
		}));
}

export function casosSinApoderado(usuarios: readonly UsuarioLista[]): CalidadCaso[] {
	return activeStudents(usuarios)
		.filter((u) => isBlank(u.nombreApoderado))
		.map((u) => ({
			id: `sin-apoderado-${u.id}`,
			nombre: u.nombreCompleto,
			rol: u.rol,
			detalle: 'Sin nombre de apoderado',
			queryParams: openPersonQuery(u.id, u.rol, u.nombreCompleto),
		}));
}

/** `fechaRegistro` es ISO (`2026-12-03T…`): se compara año y mes del texto para no depender de la zona horaria. */
export function isSameMonth(fechaRegistro: string | undefined, now: Date): boolean {
	if (!fechaRegistro) return false;
	const prefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
	return fechaRegistro.startsWith(prefix);
}

export function casosAltasDelMes(usuarios: readonly UsuarioLista[], now: Date): CalidadCaso[] {
	return usuarios
		.filter((u) => isSameMonth(u.fechaRegistro, now))
		.map((u) => ({
			id: `alta-${u.rol}-${u.id}`,
			nombre: u.nombreCompleto,
			rol: u.rol,
			detalle: `Alta del ${u.fechaRegistro.slice(0, 10)}`,
			queryParams: openPersonQuery(u.id, u.rol, u.nombreCompleto),
		}));
}
// #endregion

/** Las cinco tarjetas de calidad; una fuente que no cargó deja `casos: null` en las tarjetas que dependen de ella. */
export function buildCalidadCards({ usuarios, auditoria }: CalidadSources, now: Date = new Date()): CalidadCard[] {
	return [
		{
			key: 'correos',
			titulo: 'Correos inválidos o ausentes',
			descripcion: 'Sin un correo válido no llegan los avisos de asistencia.',
			icon: 'pi pi-envelope',
			tone: 'danger',
			casos: auditoria ? casosCorreos(auditoria) : null,
		},
		{
			key: 'dni',
			titulo: 'DNI inválidos',
			descripcion: 'DNI vacíos, mal formados o que no pasan la verificación.',
			icon: 'pi pi-id-card',
			tone: 'danger',
			casos: usuarios ? casosDniInvalido(usuarios) : null,
		},
		{
			key: 'sin-salon',
			titulo: 'Estudiantes sin salón',
			descripcion: 'Estudiantes activos que no figuran en ningún salón.',
			icon: 'pi pi-building',
			tone: 'warn',
			casos: usuarios ? casosSinSalon(usuarios) : null,
		},
		{
			key: 'sin-apoderado',
			titulo: 'Estudiantes sin apoderado',
			descripcion: 'Estudiantes activos sin nombre de apoderado registrado.',
			icon: 'pi pi-user-minus',
			tone: 'warn',
			casos: usuarios ? casosSinApoderado(usuarios) : null,
		},
		{
			key: 'altas-mes',
			titulo: 'Altas del mes',
			descripcion: 'Personas registradas este mes, para revisar sus datos.',
			icon: 'pi pi-user-plus',
			tone: 'info',
			casos: usuarios ? casosAltasDelMes(usuarios, now) : null,
		},
	];
}

/** Total de casos de las tarjetas que son problema (excluye las altas, que solo informan). */
export function totalProblemas(cards: readonly CalidadCard[]): number {
	return cards.filter((c) => c.tone !== 'info').reduce((sum, c) => sum + (c.casos?.length ?? 0), 0);
}

export function isCalidadKey(value: string | null | undefined): value is CalidadKey {
	return value === 'correos' || value === 'dni' || value === 'sin-salon' || value === 'sin-apoderado' || value === 'altas-mes';
}
