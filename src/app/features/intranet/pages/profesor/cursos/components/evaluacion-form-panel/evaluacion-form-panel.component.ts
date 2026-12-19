import { DatePipe } from '@angular/common';
import {
	AfterViewInit,
	ChangeDetectionStrategy,
	Component,
	ElementRef,
	computed,
	effect,
	inject,
	input,
	output,
	signal,
	untracked,
	viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ErrorHandlerService } from '@core/services';
import {
	CalificacionDto,
	CrearCalificacionDto,
	CursoContenidoSemanaDto,
	EvaluacionPrefill,
	TIPOS_EVALUACION,
	TIPO_EVALUACION_LABEL,
} from '@features/intranet/pages/profesor/models';
import { EduButton, EduDatePicker, EduInputNumber, EduInputText, EduSelect, EduToggle } from '@edu-ui';
import type { EduInputNumberInputEvent } from '@edu-ui';
import { PORCENTAJE_MAXIMO, PORCENTAJE_MINIMO, pesoAPorcentaje } from '../evaluacion-form-dialog/peso-porcentaje';
import {
	EvaluacionFormData,
	FORM_VACIO,
	TITULO_PLACEHOLDER,
	disponiblePercent,
	formADto,
	formCambio,
	formEsValido,
	formInicial,
	rangoDeSemana,
} from './evaluacion-form-panel.helpers';

/**
 * Formulario inline de Nueva/Editar evaluación (rediseño F16b): reemplaza al diálogo dentro
 * de la pestaña Calificaciones del hub y aparece entre el encabezado y la lista.
 */
@Component({
	selector: 'app-evaluacion-form-panel',
	standalone: true,
	imports: [DatePipe, FormsModule, EduButton, EduInputText, EduInputNumber, EduSelect, EduDatePicker, EduToggle],
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './evaluacion-form-panel.component.html',
	styleUrl: './evaluacion-form-panel.component.scss',
})
export class EvaluacionFormPanelComponent implements AfterViewInit {
	private readonly errorHandler = inject(ErrorHandlerService);

	// #region Inputs / Outputs
	readonly saving = input(false);
	readonly editing = input<CalificacionDto | null>(null);
	/** Alta que nace de una tarea: prellena título, semana, fecha y enlace; el peso queda vacío. */
	readonly prefill = input<EvaluacionPrefill | null>(null);
	readonly semanas = input<CursoContenidoSemanaDto[]>([]);
	readonly contenidoId = input<number | null>(null);
	/** Cupo que calculó el servidor (fracción 0–1); `null` si aún no llegó. */
	readonly cupoRestante = input<number | null>(null);

	readonly save = output<CrearCalificacionDto>();
	readonly cancelar = output<void>();
	// #endregion

	// #region Estado
	readonly formData = signal<EvaluacionFormData>({ ...FORM_VACIO });
	private readonly baseline = signal<EvaluacionFormData | null>(null);
	/** Bloquea un segundo envío hasta que el `saving` del padre vuelva. */
	private readonly submitting = signal(false);
	/** Último valor crudo tecleado en Peso: el input solo recorta al salir, `(onInput)` emite el valor sin recortar. */
	private lastRawPeso: number | null = null;

	private readonly tituloInput = viewChild<ElementRef<HTMLInputElement>>('tituloInput');

	readonly tiposOptions = TIPOS_EVALUACION.map((t) => ({ label: TIPO_EVALUACION_LABEL[t], value: t }));
	readonly PORCENTAJE_MINIMO = PORCENTAJE_MINIMO;
	readonly PORCENTAJE_MAXIMO = PORCENTAJE_MAXIMO;
	// #endregion

	// #region Computed
	readonly isEditing = computed(() => !!this.editing());
	readonly titulo = computed(() => (this.isEditing() ? 'Editar evaluación' : 'Nueva evaluación'));
	readonly tituloPlaceholder = computed(() => TITULO_PLACEHOLDER[this.formData().tipo]);
	readonly rangoSemana = computed(() => rangoDeSemana(this.semanas(), this.formData().semanaId));
	readonly isFormValid = computed(() => formEsValido(this.formData()));

	readonly semanaOptions = computed(() =>
		this.semanas().map((s) => ({
			label: `Semana ${s.numeroSemana}${s.titulo ? ' - ' + s.titulo : ''}`,
			value: s.id,
		})),
	);

	/** Cupo que queda para esta evaluación (al editar, su propio peso vuelve al cupo). */
	readonly disponible = computed(() => {
		const edit = this.editing();
		return disponiblePercent(this.cupoRestante(), edit ? pesoAPorcentaje(edit.peso) : null);
	});

	readonly excedeCupo = computed(() => {
		const disponible = this.disponible();
		const peso = this.formData().peso;
		return disponible !== null && peso !== null && peso > disponible;
	});

	readonly dirty = computed(() => {
		const base = this.baseline();
		return base ? formCambio(base, this.formData()) : false;
	});
	// #endregion

	constructor() {
		effect(() => {
			const initial = formInicial(
				this.editing(),
				this.prefill(),
				untracked(() => this.semanas()),
			);
			this.formData.set(initial);
			this.baseline.set(initial);
		});

		effect(() => {
			if (!this.saving()) this.submitting.set(false);
		});
	}

	ngAfterViewInit(): void {
		this.tituloInput()?.nativeElement.focus();
	}

	// #region Handlers
	updateField<K extends keyof EvaluacionFormData>(field: K, value: EvaluacionFormData[K]): void {
		this.formData.update((f) => ({ ...f, [field]: value }));
	}

	onSemanaChange(semanaId: number | null): void {
		this.updateField('semanaId', semanaId);
		const fecha = this.formData().fechaEvaluacion;
		const rango = this.rangoSemana();
		if (fecha && rango && (fecha < rango.min || fecha > rango.max)) {
			this.updateField('fechaEvaluacion', null);
		}
	}

	onPesoInput(event: EduInputNumberInputEvent): void {
		this.lastRawPeso = typeof event.value === 'number' ? event.value : null;
	}

	onPesoBlur(): void {
		const raw = this.lastRawPeso;
		this.lastRawPeso = null;
		if (raw === null) return;
		if (raw > PORCENTAJE_MAXIMO) {
			this.errorHandler.showWarning('Peso ajustado', `El peso máximo es ${PORCENTAJE_MAXIMO} %, se ajustó automáticamente.`);
		} else if (raw < PORCENTAJE_MINIMO) {
			this.errorHandler.showWarning('Peso ajustado', `El peso mínimo es ${PORCENTAJE_MINIMO} %, se ajustó automáticamente.`);
		}
	}

	onSave(): void {
		if (this.submitting()) return;
		const contenidoId = this.contenidoId();
		const dto = contenidoId ? formADto(this.formData(), contenidoId) : null;
		if (!dto) return;
		this.submitting.set(true);
		this.save.emit(dto);
	}
	// #endregion
}
