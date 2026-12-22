import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';

import { generatePassword, getInitialsFromParts } from '@core/helpers';
import { UserProfileService } from '@core/services';
import { canEditPassword } from '@shared/models';
import { ToneChipComponent } from '@shared/components';
import { SalonListDto } from '@features/intranet/pages/admin/schedules/models/salon.interface';
import { CursoListaDto } from '@features/intranet/pages/admin/schedules/models/curso.interface';
import { type ProfesorCursoListaDto } from '@data/models';
import {
	MatriculaOfertaComponent,
	type MatriculaOfertaContexto,
	type MatriculaOfertaResultado,
} from '@features/intranet/pages/admin/pagos/matricula-oferta';
import { EduAvatar, EduButton, EduDialog } from '@edu-ui';
import type { SedeSimpleDto, UsuarioDetalle } from '../../models';
import { FormValidationErrors, UserFormComponent, UsuarioFormData } from '../usuario-form/usuario-form.component';
import {
	UsuarioPerfilFamiliaComponent,
	UsuarioPerfilResumenComponent,
	UsuarioPerfilTabsComponent,
} from '../usuario-perfil';

/**
 * Detalle de una persona del directorio en un modal: cabecera (avatar, nombre y pills), perfil por pestañas
 * (Resumen / Datos / Familia) y pie con Guardar / Descartar / Cerrar. Sin `usuario` es un alta.
 * Presentacional: guarda, descarta y cierra la página; aquí solo se pinta y se avisa.
 * Cerrar con cambios (X, Esc, clic fuera o «Cerrar») pregunta dentro del propio diálogo (`dirty`).
 */
@Component({
	selector: 'app-usuario-modal',
	standalone: true,
	imports: [
		EduAvatar,
		EduButton,
		EduDialog,
		ToneChipComponent,
		MatriculaOfertaComponent,
		UserFormComponent,
		UsuarioPerfilTabsComponent,
		UsuarioPerfilResumenComponent,
		UsuarioPerfilFamiliaComponent,
	],
	templateUrl: './usuario-modal.component.html',
	styleUrl: './usuario-modal.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UsuarioModalComponent {
	private readonly userProfile = inject(UserProfileService);

	/** El modal está abierto (hay una persona o un alta en edición). */
	readonly visible = input(false);
	/** Persona abierta; `null` en un alta. */
	readonly usuario = input<UsuarioDetalle | null>(null);
	readonly isEditing = input.required<boolean>();
	readonly formData = input.required<UsuarioFormData>();
	readonly errors = input.required<FormValidationErrors>();
	readonly isFormValid = input.required<boolean>();
	/** Hay cambios sin guardar en el formulario. */
	readonly dirty = input(false);
	/** Guardado en vuelo: el formulario se bloquea hasta que el servidor confirme. */
	readonly saving = input(false);
	readonly salones = input<SalonListDto[]>([]);
	readonly sedes = input<SedeSimpleDto[]>([]);
	readonly profesorCursos = input<ProfesorCursoListaDto[]>([]);
	readonly cursosDisponibles = input<CursoListaDto[]>([]);
	readonly profesorCursosLoading = input(false);
	/** Paso 2 del alta de un estudiante: oferta de generar su matrícula e inscripción (P123 F8). */
	readonly matriculaOferta = input<MatriculaOfertaContexto | null>(null);
	/** Al crear con salón se ofrecerá generar la matrícula (permiso de pagos). */
	readonly ofreceMatricula = input(false);
	/** Cambia al abrir otra persona o descartar: recrea el formulario y sus estados locales. */
	readonly formKey = input('');

	readonly fieldChange = output<{ field: string; value: unknown }>();
	readonly save = output<void>();
	readonly discard = output<void>();
	/** El modal se cerró (ya confirmado si había cambios). */
	readonly closeModal = output<void>();
	readonly toggleEstado = output<void>();
	readonly asignarCursos = output<number[]>();
	readonly desasignarCurso = output<number>();
	readonly ofertaTerminada = output<MatriculaOfertaResultado>();

	/** Estilo del panel: ancho cómodo para el formulario; en móvil el diálogo ya sube como hoja a todo el ancho. */
	protected readonly dialogStyle = { width: '920px', maxWidth: '95vw' };

	/** Con cambios sin guardar el diálogo pregunta antes de cerrar (la oferta de matrícula ya no los tiene). */
	readonly confirmClose = computed(() => this.dirty() && !this.matriculaOferta());

	readonly canResetPassword = computed(() => this.isEditing() && canEditPassword(this.userProfile.userRole()));

	readonly initials = computed(() => {
		const u = this.usuario();
		const d = this.formData();
		return getInitialsFromParts(u?.apellidos ?? d.apellidos ?? '', u?.nombres ?? d.nombres ?? '');
	});

	readonly title = computed(() => {
		const u = this.usuario();
		if (u) return u.nombreCompleto;
		const d = this.formData();
		const typed = `${d.nombres ?? ''} ${d.apellidos ?? ''}`.trim();
		return typed || 'Nueva persona';
	});

	readonly salonLabel = computed(() => {
		const u = this.usuario();
		if (!u) return null;
		if (u.salones && u.salones.length > 0) {
			const first = u.salones[0].salonNombre;
			return u.salones.length > 1 ? `${first} +${u.salones.length - 1}` : first;
		}
		return u.salonNombre ?? null;
	});

	/** En un alta la barra siempre está (crear o cancelar); al editar, solo con cambios o guardando. */
	readonly showSaveBar = computed(() => !this.isEditing() || this.dirty() || this.saving());

	onVisibleChange(visible: boolean): void {
		if (!visible) this.closeModal.emit();
	}

	onResetPassword(): void {
		const d = this.formData();
		this.fieldChange.emit({ field: 'contrasena', value: generatePassword(d.apellidos ?? '', d.dni ?? '') });
	}
}
