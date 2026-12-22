import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { FormFieldErrorComponent } from '@intranet-shared/components';
import { UppercaseInputDirective } from '@intranet-shared/directives';
import { ToneChipComponent } from '@shared/components';
import { EduButton, EduInputText } from '@edu-ui';
import type { UsuarioDetalle } from '../../models';
import { apoderadoFrom } from './usuario-perfil.logic';

/** Campos del apoderado del borrador del panel (subconjunto de `UsuarioFormData`). */
export interface FamiliaDraft {
	nombreApoderado?: string;
	telefonoApoderado?: string;
	correoApoderado?: string;
}

/** Errores del borrador que esta pestaña pinta (subconjunto de `FormValidationErrors`). */
export interface FamiliaErrors {
	correoApoderadoError?: string | null;
}

/**
 * Pestaña «Familia» del perfil de un estudiante: apoderado y contacto de la familia.
 * Muestra el borrador del panel (lo que se ve es lo que se guardaría) y permite editarlo en el sitio
 * con los mismos campos y validaciones de «Datos»: emite `fieldChange` y el panel guarda como siempre.
 * Sin `formData` la pestaña es de solo lectura.
 */
@Component({
	selector: 'app-usuario-perfil-familia',
	standalone: true,
	imports: [FormsModule, EduButton, EduInputText, UppercaseInputDirective, FormFieldErrorComponent, ToneChipComponent],
	templateUrl: './usuario-perfil-familia.component.html',
	styleUrl: './usuario-perfil-familia.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UsuarioPerfilFamiliaComponent {
	readonly usuario = input<UsuarioDetalle | null>(null);
	/** Borrador del panel; si se omite, se muestra lo guardado y no se puede editar. */
	readonly formData = input<FamiliaDraft | null>(null);
	readonly errors = input<FamiliaErrors | null>(null);
	/** Guardado en vuelo: los campos se bloquean. */
	readonly locked = input(false);

	readonly fieldChange = output<{ field: string; value: unknown }>();

	protected readonly editing = signal(false);
	protected readonly canEdit = computed(() => this.formData() !== null);

	protected readonly apoderado = computed(() => apoderadoFrom(this.formData() ?? this.usuario() ?? {}));

	protected toggleEditing(): void {
		this.editing.update((v) => !v);
	}

	protected onChange(field: keyof FamiliaDraft, value: unknown): void {
		this.fieldChange.emit({ field, value });
	}
}
