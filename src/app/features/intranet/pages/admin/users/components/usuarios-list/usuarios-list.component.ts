import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { getInitialsFromParts } from '@core/helpers';
import { ToneChipComponent } from '@shared/components';
import { EduAvatar, EduPaginator, type EduPaginatorPageEvent } from '@edu-ui';
import { FullNamePipe } from '@shared/pipes';
import type { UsuarioLista } from '../../models';
import { buildUsuarioKey } from '../../services/usuarios-pending-saves';
import { hasMissingGuardianEmail, MISSING_GUARDIAN_EMAIL_LABEL } from '../../helpers/usuario-contact.utils';

/** Filas de skeleton mientras llega la primera página. */
const SKELETON_ROWS = Array.from({ length: 8 }, (_, i) => i);

/**
 * Tabla de personas del directorio a ancho completo: persona, DNI, rol, salón, correo y estado, con paginador.
 * Cada fila abre el detalle (clic o Enter); en móvil las filas se apilan como tarjetas.
 * La página la sirve el servidor: aquí solo se pinta y se avisa qué fila se eligió o qué página se pidió.
 */
@Component({
	selector: 'app-users-list',
	standalone: true,
	imports: [EduAvatar, EduPaginator, ToneChipComponent, FullNamePipe],
	templateUrl: './usuarios-list.component.html',
	styleUrl: './usuarios-list.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UsersListComponent {
	readonly usuarios = input.required<UsuarioLista[]>();
	readonly loading = input(false);
	/** Primera carga: se pintan filas de skeleton en vez de la lista. */
	readonly skeleton = input(false);
	readonly totalRecords = input.required<number>();
	readonly rows = input(10);
	readonly first = input(0);
	/** Clave `rol:id` de la persona abierta en el modal. */
	readonly selectedKey = input<string | null>(null);
	/** Claves `rol:id` con un guardado en vuelo. */
	readonly pendingSaveKeys = input<ReadonlySet<string>>(new Set());

	readonly selectUsuario = output<UsuarioLista>();
	readonly pageChange = output<{ page: number; pageSize: number }>();

	readonly skeletonRows = SKELETON_ROWS;
	readonly rowsPerPageOptions = [10, 25, 50];
	readonly missingGuardianEmailLabel = MISSING_GUARDIAN_EMAIL_LABEL;
	readonly hasMissingGuardianEmail = hasMissingGuardianEmail;

	keyOf(usuario: UsuarioLista): string {
		return buildUsuarioKey(usuario.rol, usuario.id);
	}

	isSelected(usuario: UsuarioLista): boolean {
		return this.selectedKey() === this.keyOf(usuario);
	}

	isSavePending(usuario: UsuarioLista): boolean {
		return this.pendingSaveKeys().has(this.keyOf(usuario));
	}

	initials(usuario: UsuarioLista): string {
		return getInitialsFromParts(usuario.apellidos, usuario.nombres);
	}

	/** Estudiante: su salón. Profesor con varios: el primero y cuántos más. */
	salonLabel(usuario: UsuarioLista): string | null {
		const nombres = usuario.salonesNombres;
		if (nombres && nombres.length > 1) return `${nombres[0]} +${nombres.length - 1}`;
		return usuario.salonNombre ?? nombres?.[0] ?? null;
	}

	/** Estudiante: correo del apoderado (el que recibe los avisos). Otros roles: su correo. */
	emailLabel(usuario: UsuarioLista): string {
		const email = usuario.rol === 'Estudiante' ? usuario.correoApoderado : usuario.correo;
		return email?.trim() || '—';
	}

	onOpen(usuario: UsuarioLista): void {
		if (!this.isSavePending(usuario)) this.selectUsuario.emit(usuario);
	}

	/** Enter abre la fila; si el foco está en un control interno, ese control manda. */
	onRowEnter(event: Event, usuario: UsuarioLista): void {
		if (event.target !== event.currentTarget) return;
		event.preventDefault();
		this.onOpen(usuario);
	}

	onPage(event: EduPaginatorPageEvent): void {
		this.pageChange.emit({ page: event.page + 1, pageSize: event.rows });
	}
}
