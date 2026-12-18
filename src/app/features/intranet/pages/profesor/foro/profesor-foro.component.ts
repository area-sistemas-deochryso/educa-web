import {
	Component,
	ChangeDetectionStrategy,
	computed,
	inject,
	signal,
	OnInit,
	OnDestroy,
} from '@angular/core';
import { FormsModule } from '@angular/forms';

import { PageHeaderComponent, PickerGridComponent } from '@intranet-shared/components';
import { ProfesorFacade } from '../services/profesor.facade';
import { SalonMensajeriaFacade } from '@features/intranet/pages/cross-role/mensajeria/services/mensajeria.facade';
import { SalonForoTabComponent } from '@features/intranet/pages/cross-role/mensajeria/components/foro-tab/foro-tab.component';
import { GruposFacade } from '../classrooms/services/grupos.facade';
import { ProfesorSalonConEstudiantes } from '../models';
import { toSelectOptionsFrom } from '@shared/models';
import { EduStateBlock } from '@edu-ui';
import { estadoForo } from './profesor-foro.logic';

@Component({
	selector: 'app-profesor-foro',
	standalone: true,
	imports: [
		FormsModule,
		EduStateBlock,
		PageHeaderComponent,
		PickerGridComponent,
		SalonForoTabComponent,
	],
	changeDetection: ChangeDetectionStrategy.OnPush,
	styles: `
		:host {
			display: block;
		}
		.page-container {
			display: flex;
			flex-direction: column;
		}
		.filters-row {
			display: flex;
			align-items: center;
			gap: 1rem;
			flex-wrap: wrap;
		}
	`,
	template: `
		<app-page-header icon="pi pi-megaphone" title="Foro" />
		<div class="page-container p-4 pt-0">

			@switch (estado()) {
				@case ('cargando') {
					<edu-state-block kind="loading" title="Cargando tus salones…" />
				}
				@case ('error') {
					<edu-state-block
						kind="error"
						title="No se pudo cargar el foro"
						message="No pudimos traer tus salones. Revisa tu conexión e inténtalo de nuevo."
						(retry)="reintentar()"
					/>
				}
				@case ('vacio') {
					<edu-state-block
						kind="empty"
						icon="pi pi-megaphone"
						title="No tienes salones asignados"
						message="Cuando tengas un salón asignado, aquí verás el foro de cada curso."
					/>
				}
				@default {
				<div class="filters-row mb-3">
					<app-picker-grid
						data-info-anchor="salon-picker-grid"
						[options]="salonOptions()"
						[selected]="selectedSalonId()"
						searchPlaceholder="Buscar salón..."
						emptyMessage="Sin salones"
						ariaLabel="Seleccionar salón"
						(selectionChange)="onSalonChange($event)"
					/>
				</div>

				@if (selectedSalon()) {
					<app-salon-foro-tab
						[cursoOptions]="cursoOptions()"
						[salonDescripcion]="selectedSalon()!.salonDescripcion"
						[estudiantes]="estudiantesOptions()"
						[estudiantesDni]="estudiantesDni()"
						[grupos]="gruposData()"
					/>
				}
				}
			}
		</div>
	`,
})
export class ProfesorForoComponent implements OnInit, OnDestroy {
	// #region Dependencias
	private readonly facade = inject(ProfesorFacade);
	private readonly mensajeriaFacade = inject(SalonMensajeriaFacade);
	private readonly gruposFacade = inject(GruposFacade);
	// #endregion

	// #region Estado local
	selectedSalonId = signal<number | null>(null);
	// #endregion

	// #region Computed
	readonly estado = computed(() => {
		const vm = this.facade.vm();
		return estadoForo({ loading: vm.loading, error: vm.error, salones: vm.salonesConEstudiantes.length });
	});

	readonly salonOptions = computed(() =>
		toSelectOptionsFrom(this.facade.vm().salonesConEstudiantes, 'salonDescripcion', 'salonId'),
	);

	readonly selectedSalon = computed<ProfesorSalonConEstudiantes | null>(() => {
		const id = this.selectedSalonId();
		if (!id) return null;
		return this.facade.vm().salonesConEstudiantes.find((s) => s.salonId === id) ?? null;
	});

	readonly cursoOptions = computed(() => {
		const salon = this.selectedSalon();
		if (!salon) return [];
		return salon.cursos.map((c) => ({ label: c.nombre, value: c.horarioId, cursoId: c.cursoId }));
	});

	readonly estudiantesOptions = computed(() => {
		const salon = this.selectedSalon();
		if (!salon) return [];
		return toSelectOptionsFrom(salon.estudiantes, 'nombreCompleto', 'dni');
	});

	readonly estudiantesDni = computed(() => {
		const salon = this.selectedSalon();
		if (!salon) return [];
		return salon.estudiantes.map((e) => e.dni);
	});

	readonly gruposData = computed(() => this.gruposFacade.vm().grupos);
	// #endregion

	// #region Lifecycle
	ngOnInit(): void {
		if (this.facade.vm().horarios.length === 0) {
			this.facade.loadData();
		}
	}

	ngOnDestroy(): void {
		this.mensajeriaFacade.reset();
		this.gruposFacade.resetGrupos();
	}
	// #endregion

	// #region Handlers
	reintentar(): void {
		this.facade.loadData();
	}

	onSalonChange(salonId: number | null): void {
		if (salonId === null) return;
		this.selectedSalonId.set(salonId);

		const salon = this.facade.vm().salonesConEstudiantes.find((s) => s.salonId === salonId);
		if (salon && salon.cursos.length > 0) {
			this.gruposFacade.loadGruposForHorario(salon.cursos[0].horarioId);
		}
	}
	// #endregion
}
