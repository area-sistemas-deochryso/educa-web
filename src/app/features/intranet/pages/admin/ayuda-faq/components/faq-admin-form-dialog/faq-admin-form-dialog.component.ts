// #region Imports
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { toSafeUrl } from '@core/helpers';
import { CapabilityCatalogItem } from '@core/services/permissions';

import {
	ActualizarFaqRequest,
	CrearFaqRequest,
	FaqAdminDto,
	WizardPasoInput,
} from '../../models/faq-admin.models';
import { FaqAdminFacade } from '../../services/faq-admin.facade';
import { EduButton, EduDialog, EduInputText, EduSelect, EduTextarea, EduTooltip } from '@edu-ui';
import { deriveStepTitle } from '@features/intranet/pages/cross-role/ayuda/sections/ayuda-qa/helpers/faq-guide';
// #endregion

/** Máximo de caracteres del título de un paso (contrato `wizard.pasos[].titulo`). */
export const PASO_TITULO_MAX_LENGTH = 120;

/** Máximo de caracteres de las palabras clave (contrato `palabrasClave`). */
export const PALABRAS_CLAVE_MAX_LENGTH = 500;

interface CapabilityOption {
	label: string;
	value: number | null;
}

/**
 * Dialog crear/editar FAQ + wizard asociado (opcional). Texto plano para
 * pregunta/respuesta (sin WYSIWYG — decisión de la brief). El wizard se
 * reemplaza en bloque al guardar: no hay edición incremental de pasos contra
 * el servidor, solo en memoria hasta confirmar "Guardar".
 */
@Component({
	selector: 'app-faq-admin-form-dialog',
	standalone: true,
	imports: [FormsModule, EduButton, EduDialog, EduInputText, EduSelect, EduTextarea, EduTooltip],
	templateUrl: './faq-admin-form-dialog.component.html',
	styleUrl: './faq-admin-form-dialog.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FaqAdminFormDialogComponent {
	private readonly facade = inject(FaqAdminFacade);

	// #region Inputs / Outputs
	readonly visible = input.required<boolean>();
	readonly faq = input<FaqAdminDto | null>(null);
	readonly capabilities = input<CapabilityCatalogItem[]>([]);
	readonly saving = input(false);

	readonly visibleChange = output<boolean>();
	readonly saveFaq = output<{ id: number | null; request: CrearFaqRequest | ActualizarFaqRequest }>();
	readonly cancelForm = output<void>();
	// #endregion

	// #region State
	/** Posición del paso cuya imagen se está subiendo, o `null`. */
	readonly subiendoPaso = signal<number | null>(null);
	readonly pregunta = signal('');
	readonly respuesta = signal('');
	readonly categoria = signal('');
	readonly palabrasClave = signal('');
	readonly capabilityId = signal<number | null>(null);
	readonly wizardTitulo = signal('');
	readonly pasos = signal<WizardPasoInput[]>([]);

	readonly pasoTituloMaxLength = PASO_TITULO_MAX_LENGTH;
	readonly palabrasClaveMaxLength = PALABRAS_CLAVE_MAX_LENGTH;

	readonly isEditing = computed(() => this.faq() !== null);
	readonly headerLabel = computed(() => (this.isEditing() ? 'Editar FAQ' : 'Nueva FAQ'));

	readonly capabilityOptions = computed<CapabilityOption[]>(() => [
		{ label: 'Todos (sin capability)', value: null },
		...this.capabilities().map((c) => ({ label: `${c.nombre} (${c.codigo})`, value: c.id }))]);

	readonly isValid = computed(() => this.pregunta().trim().length > 0 && this.respuesta().trim().length > 0);
	// #endregion

	constructor() {
		effect(() => {
			const faq = this.faq();
			if (faq) {
				this.pregunta.set(faq.pregunta);
				this.respuesta.set(faq.respuesta);
				this.categoria.set(faq.categoria ?? '');
				this.palabrasClave.set(faq.palabrasClave ?? '');
				this.capabilityId.set(faq.capabilityId);
				this.wizardTitulo.set(faq.wizard?.titulo ?? '');
				this.pasos.set(faq.wizard?.pasos.map((p) => ({ ...p })) ?? []);
			} else {
				this.resetForm();
			}
		});
	}

	// #region Wizard steps
	addPaso(): void {
		const nextOrden = this.pasos().length + 1;
		this.pasos.update((list) => [...list, { orden: nextOrden, titulo: null, texto: '', imagenUrl: null }]);
	}

	removePaso(index: number): void {
		this.pasos.update((list) =>
			list.filter((_, i) => i !== index).map((p, i) => ({ ...p, orden: i + 1 })),
		);
	}

	movePaso(index: number, direction: -1 | 1): void {
		const list = [...this.pasos()];
		const target = index + direction;
		if (target < 0 || target >= list.length) return;
		[list[index], list[target]] = [list[target], list[index]];
		this.pasos.set(list.map((p, i) => ({ ...p, orden: i + 1 })));
	}

	updatePasoTitulo(index: number, titulo: string): void {
		this.pasos.update((list) => list.map((p, i) => (i === index ? { ...p, titulo } : p)));
	}

	/** Título que la guía mostraría hoy si el paso no tiene uno propio. */
	derivedTitulo(paso: WizardPasoInput): string {
		return deriveStepTitle(paso.texto);
	}

	updatePasoTexto(index: number, texto: string): void {
		this.pasos.update((list) => list.map((p, i) => (i === index ? { ...p, texto } : p)));
	}

	updatePasoImagen(index: number, imagenUrl: string): void {
		this.pasos.update((list) =>
			list.map((p, i) => (i === index ? { ...p, imagenUrl: imagenUrl || null } : p)),
		);
	}

	/** Sube la imagen elegida y la deja como URL del paso; el nombre lleva fecha y hora para no pisar otras capturas. */
	onImagenPasoSeleccionada(index: number, event: Event): void {
		const input = event.target as HTMLInputElement;
		const archivo = input.files?.[0];
		input.value = '';
		if (!archivo) return;

		this.subiendoPaso.set(index);
		this.facade.subirImagenes([archivo], true, ([subida]) => {
			this.subiendoPaso.set(null);
			this.updatePasoImagen(index, subida.url);
		});
	}
	// #endregion

	// #region Handlers
	onHide(): void {
		this.visibleChange.emit(false);
	}

	onCancel(): void {
		this.cancelForm.emit();
		this.visibleChange.emit(false);
	}

	onSave(): void {
		if (!this.isValid()) return;

		const wizard =
			this.pasos().length > 0
				? { titulo: this.wizardTitulo().trim() || null, pasos: this.buildPasos() }
				: null;

		const base = {
			pregunta: this.pregunta().trim(),
			respuesta: this.respuesta().trim(),
			categoria: this.categoria().trim() || null,
			palabrasClave: this.palabrasClave().trim() || null,
			capabilityId: this.capabilityId(),
			wizard,
		};

		const current = this.faq();
		if (current) {
			this.saveFaq.emit({
				id: current.id,
				request: { ...base, rowVersion: current.rowVersion } as ActualizarFaqRequest,
			});
		} else {
			this.saveFaq.emit({ id: null, request: base as CrearFaqRequest });
		}
	}
	// #endregion

	// #region Private helpers
	/** El PUT reemplaza el wizard en bloque: cada paso viaja con su título (vacío → null) y `orden` 1..N. */
	private buildPasos(): WizardPasoInput[] {
		return this.pasos().map((p, i) => ({
			...p,
			orden: i + 1,
			titulo: p.titulo?.trim() || null,
			// Solo http(s) o ruta interna; cualquier otro esquema (javascript:, data:) se descarta antes de enviar.
			imagenUrl: toSafeUrl(p.imagenUrl),
		}));
	}

	private resetForm(): void {
		this.pregunta.set('');
		this.respuesta.set('');
		this.categoria.set('');
		this.palabrasClave.set('');
		this.capabilityId.set(null);
		this.wizardTitulo.set('');
		this.pasos.set([]);
	}
	// #endregion
}
