// #region Imports
import { ChangeDetectionStrategy, Component, ElementRef, computed, input, output, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';

import type { PagosSalonOpcion } from '@data/models';
import { EduSelect } from '@edu-ui';
// #endregion

const ALL_SALONES = { salonId: null, nombre: 'Todos los salones' };

/** Búsqueda por texto + filtro por salón. Presentacional: el debounce vive en el facade. */
@Component({
	selector: 'app-quienes-deben-filters',
	standalone: true,
	imports: [FormsModule, EduSelect],
	template: `
		<div class="filters">
			<label class="filters__field">
				<span class="filters__label">Buscar alumno</span>
				<input
					maxlength="200"
					#buscador
					type="search"
					class="filters__input"
					placeholder="Nombre o DNI"
					[value]="buscar()"
					(input)="onInput($event)"
				/>
			</label>
			@if (mostrarSalon()) {
				<div class="filters__field">
					<span class="filters__label">Salón</span>
					<edu-select
						[options]="options()"
						[ngModel]="salonId()"
						(ngModelChange)="salonChange.emit($event)"
						optionLabel="nombre"
						optionValue="salonId"
						placeholder="Todos los salones"
							[pt]="{ root: { 'aria-label': 'Salón' } }"
						appendTo="body"
						class="filters__select"
					/>
				</div>
			}
		</div>
	`,
	styleUrl: './quienes-deben-filters.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuienesDebenFiltersComponent {
	readonly buscar = input('');
	readonly salonId = input<number | null>(null);
	readonly salones = input<PagosSalonOpcion[]>([]);
	/** Una lista sin salón (p. ej. «cargos sin matrícula») oculta el selector. */
	readonly mostrarSalon = input(true);

	readonly searchChange = output<string>();
	readonly salonChange = output<number | null>();

	protected readonly options = computed(() => [ALL_SALONES, ...this.salones()]);

	private readonly buscador = viewChild<ElementRef<HTMLInputElement>>('buscador');

	/** Lleva el foco al buscador: tras «Quitar filtros» el botón desaparece y el foco no debe caer al `body` (A3-P08). */
	focusBuscar(): void {
		this.buscador()?.nativeElement.focus();
	}

	/** La persona está escribiendo en el buscador: un error de carga no debe quitarle el foco a mitad de la búsqueda. */
	estaEscribiendo(): boolean {
		const input = this.buscador()?.nativeElement;
		return !!input && input.ownerDocument.activeElement === input;
	}

	protected onInput(event: Event): void {
		this.searchChange.emit((event.target as HTMLInputElement).value);
	}
}
