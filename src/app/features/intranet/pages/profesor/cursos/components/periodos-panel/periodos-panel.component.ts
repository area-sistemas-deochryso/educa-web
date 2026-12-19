import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CrearPeriodoDto, PeriodoCalificacionDto } from '@features/intranet/pages/profesor/models';
import { EduButton, EduInputNumber, EduInputText, EduTooltip } from '@edu-ui';

/**
 * Periodos de promedio inline (rediseño F16b): reemplaza al diálogo dentro de la pestaña
 * Calificaciones del hub. Agrupan semanas para promediar; no son los periodos académicos del nivel.
 */
@Component({
	selector: 'app-periodos-panel',
	standalone: true,
	imports: [FormsModule, EduButton, EduInputText, EduInputNumber, EduTooltip],
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './periodos-panel.component.html',
	styleUrl: './periodos-panel.component.scss',
})
export class PeriodosPanelComponent {
	// #region Inputs / Outputs
	readonly saving = input(false);
	readonly periodos = input<PeriodoCalificacionDto[]>([]);
	readonly contenidoId = input<number | null>(null);
	readonly totalSemanas = input(16);

	readonly crearPeriodo = output<CrearPeriodoDto>();
	readonly eliminarPeriodo = output<number>();
	readonly cerrar = output<void>();
	// #endregion

	// #region Estado
	readonly nuevo = signal({ nombre: '', semanaInicio: 1, semanaFin: 4 });

	readonly siguienteOrden = computed(() => {
		const ordenes = this.periodos().map((p) => p.orden);
		return ordenes.length > 0 ? Math.max(...ordenes) + 1 : 1;
	});

	readonly esValido = computed(() => {
		const p = this.nuevo();
		return (
			p.nombre.trim().length > 0 &&
			p.semanaInicio >= 1 &&
			p.semanaFin >= p.semanaInicio &&
			p.semanaFin <= this.totalSemanas()
		);
	});

	/** Pista cuando el rango no cierra, para no dejar el botón apagado sin explicación. */
	readonly errorRango = computed(() => {
		const p = this.nuevo();
		if (p.semanaFin < p.semanaInicio) return 'La semana fin debe ser igual o posterior a la de inicio.';
		if (p.semanaFin > this.totalSemanas()) return `El curso tiene ${this.totalSemanas()} semanas.`;
		return null;
	});
	// #endregion

	// #region Handlers
	actualizar(campo: 'nombre' | 'semanaInicio' | 'semanaFin', valor: string | number | null): void {
		this.nuevo.update((p) => ({ ...p, [campo]: valor ?? (campo === 'nombre' ? '' : 0) }));
	}

	onCrear(): void {
		const contenidoId = this.contenidoId();
		if (!this.esValido() || !contenidoId || this.saving()) return;
		const p = this.nuevo();
		this.crearPeriodo.emit({
			cursoContenidoId: contenidoId,
			nombre: p.nombre.trim(),
			orden: this.siguienteOrden(),
			semanaInicio: p.semanaInicio,
			semanaFin: p.semanaFin,
		});
		this.nuevo.set({ nombre: '', semanaInicio: 1, semanaFin: 4 });
	}
	// #endregion
}
