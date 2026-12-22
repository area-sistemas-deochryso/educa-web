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
import { EduAvatar, EduButton } from '@edu-ui';
import type { SedeSimpleDto, UsuarioDetalle } from '../../models';
import { FormValidationErrors, UserFormComponent, UsuarioFormData } from '../usuario-form/usuario-form.component';
import {
	UsuarioPerfilFamiliaComponent,
	UsuarioPerfilResumenComponent,
	UsuarioPerfilTabsComponent,
} from '../usuario-perfil';

/**
 * Panel de detalle del directorio: cabecera de la persona, perfil por pestañas y barra de guardado.
 * Reemplaza al cajón y al diálogo: se ve y se edita en el mismo lugar. Sin `usuario` es un alta.
 * Presentacional: guarda, descarta y cierra la página; aquí solo se pinta y se avisa.
 */
@Component({
	selector: 'app-usuario-panel',
	standalone: true,
	imports: [
		EduAvatar,
		EduButton,
		ToneChipComponent,
		MatriculaOfertaComponent,
		UserFormComponent,
		UsuarioPerfilTabsComponent,
		UsuarioPerfilResumenComponent,
		UsuarioPerfilFamiliaComponent,
	],
	templateUrl: './usuario-panel.component.html',
	styleUrl: './usuario-panel.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UsuarioPanelComponent {
	private readonly userProfile = inject(UserProfileService);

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
	/** Cerrar el panel (en móvil, volver a la lista). */
	readonly closePanel = output<void>();
	readonly toggleEstado = output<void>();
	readonly asignarCursos = output<number[]>();
	readonly desasignarCurso = output<number>();
	readonly ofertaTerminada = output<MatriculaOfertaResultado>();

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

	onResetPassword(): void {
		const d = this.formData();
		this.fieldChange.emit({ field: 'contrasena', value: generatePassword(d.apellidos ?? '', d.dni ?? '') });
	}
}
