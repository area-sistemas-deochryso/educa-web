import {
	ChangeDetectionStrategy,
	Component,
	OnInit,
	effect,
	inject,
	input,
	output,
	signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';

import { ErrorGroupsViewMode, StorageService } from '@core/services/storage';
import { EduSelect } from '@edu-ui';

interface ToggleOption {
	label: string;
	value: ErrorGroupsViewMode;
	icon: string;
}

/**
 * Selector compacto de vista (Kanban / Lista / Eventos / Heatmap / Priorización) que persiste la preferencia en
 * `PreferencesStorageService`.
 */
@Component({
	selector: 'app-error-groups-view-toggle',
	standalone: true,
	changeDetection: ChangeDetectionStrategy.OnPush,
	imports: [FormsModule, EduSelect],
	templateUrl: './error-groups-view-toggle.component.html',
	styleUrl: './error-groups-view-toggle.component.scss',
})
export class ErrorGroupsViewToggleComponent implements OnInit {
	private readonly storage = inject(StorageService);

	readonly modeChange = output<ErrorGroupsViewMode>();

	/**
	 * Sync visual desde afuera (drill-down del heatmap, brief 432 P68 F8.2):
	 * refleja un cambio de vista programático sin pasar por `onModeChange`,
	 * así NO se persiste como preferencia default del usuario.
	 */
	readonly activeMode = input<ErrorGroupsViewMode | null>(null);

	readonly viewMode = signal<ErrorGroupsViewMode>('kanban');

	readonly options: ToggleOption[] = [
		{ label: 'Kanban', value: 'kanban', icon: 'pi pi-th-large' },
		{ label: 'Lista', value: 'table', icon: 'pi pi-list' },
		{ label: 'Eventos', value: 'events', icon: 'pi pi-bolt' },
		{ label: 'Heatmap', value: 'heatmap', icon: 'pi pi-calendar' },
		{ label: 'Priorización', value: 'pareto', icon: 'pi pi-chart-bar' },
	];

	constructor() {
		effect(() => {
			const mode = this.activeMode();
			if (mode && mode !== this.viewMode()) {
				this.viewMode.set(mode);
			}
		});
	}

	// La vista inicial la decide la página; aquí solo se refleja (el selector se remonta al cambiar de vista).
	ngOnInit(): void {
		this.viewMode.set(this.activeMode() ?? this.storage.getErrorGroupsViewMode());
	}

	onModeChange(mode: ErrorGroupsViewMode | null): void {
		// El selector puede emitir null; se ignora para no perder la preferencia.
		if (!mode) return;
		this.viewMode.set(mode);
		this.storage.setErrorGroupsViewMode(mode);
		this.modeChange.emit(mode);
	}
}
