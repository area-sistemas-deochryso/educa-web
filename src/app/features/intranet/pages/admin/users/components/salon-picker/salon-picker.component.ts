import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';

import type { SalonListDto } from '@features/intranet/pages/admin/schedules/models/salon.interface';
import { EduPopover } from '@edu-ui';
import { buildSalonTree, defaultYear, listSedes, listYears, salonLabel } from './salon-picker.logic';

/**
 * Selector de salón jerárquico: Sede → Grado → Sección dentro de un popover. Con una sola sede
 * no muestra el nivel de sede. Presentacional: emite el `salonId` elegido (o `null` = todos).
 */
@Component({
	selector: 'app-salon-picker',
	standalone: true,
	imports: [EduPopover],
	templateUrl: './salon-picker.component.html',
	styleUrl: './salon-picker.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SalonPickerComponent {
	readonly salones = input.required<SalonListDto[]>();
	readonly value = input<number | null>(null);
	readonly valueChange = output<number | null>();

	protected readonly sedeFilter = signal<number | null>(null);
	/** `undefined` = aún sin elegir: se usa el año del salón seleccionado o el más reciente. */
	private readonly yearChoice = signal<number | undefined>(undefined);

	protected readonly sedes = computed(() => listSedes(this.salones()));
	protected readonly multiSede = computed(() => this.sedes().length > 1);
	protected readonly years = computed(() => listYears(this.salones()));
	protected readonly multiYear = computed(() => this.years().length > 1);
	protected readonly year = computed(() => this.yearChoice() ?? defaultYear(this.salones(), this.value()));
	protected readonly tree = computed(() => buildSalonTree(this.salones(), this.sedeFilter(), this.multiYear() ? this.year() : null));
	protected readonly label = computed(() => salonLabel(this.salones(), this.value()));
	protected readonly total = computed(() => this.salones().length);

	protected setYear(anio: number): void {
		this.yearChoice.set(anio);
	}

	protected pick(salonId: number | null, pop: { hide(): void }): void {
		this.valueChange.emit(salonId);
		pop.hide();
	}
}
