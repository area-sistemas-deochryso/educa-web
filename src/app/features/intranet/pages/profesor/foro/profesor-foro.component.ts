import {
	Component,
	ChangeDetectionStrategy,
	computed,
	effect,
	inject,
	signal,
	untracked,
	viewChild,
	OnInit,
	OnDestroy,
} from '@angular/core';
import { FormsModule } from '@angular/forms';

import { PageHeaderComponent } from '@intranet-shared/components';
import { ProfesorFacade } from '../services/profesor.facade';
import { SalonMensajeriaFacade } from '@features/intranet/pages/cross-role/mensajeria/services/mensajeria.facade';
import { SalonForoTabComponent } from '@features/intranet/pages/cross-role/mensajeria/components/foro-tab/foro-tab.component';
import { GruposFacade } from '../classrooms/services/grupos.facade';
import { ProfesorSalonConEstudiantes } from '../models';
import { toSelectOptionsFrom } from '@shared/models';
import { EduButton, EduStateBlock } from '@edu-ui';
import { estadoForo, iniciales, resumenSalon } from './profesor-foro.logic';

@Component({
	selector: 'app-profesor-foro',
	standalone: true,
	imports: [FormsModule, EduButton, EduStateBlock, PageHeaderComponent, SalonForoTabComponent],
	changeDetection: ChangeDetectionStrategy.OnPush,
	styleUrl: './profesor-foro.component.scss',
	template: `
		<app-page-header icon="pi pi-megaphone" title="Foro" />
		<div class="foro-intro">
			<p class="foro-subtitle">Escribe a los estudiantes de cada curso y revisa lo que se ha conversado.</p>
		</div>
		<div class="p-4 pt-0">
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
					<div class="foro-shell">
						<aside class="foro-side" data-info-anchor="salon-picker-grid">
							<p class="foro-eyebrow">Salón</p>
							<label class="foro-search">
								<i class="pi pi-search" aria-hidden="true"></i>
								<input
									type="text"
									[ngModel]="busqueda()"
									(ngModelChange)="busqueda.set($event)"
									placeholder="Buscar salón..."
									aria-label="Buscar salón"
								/>
							</label>
							<ul class="foro-list foro-list--salones" data-testid="foro-salones" aria-label="Seleccionar salón">
								@for (salon of salonesFiltrados(); track salon.salonId) {
									<li>
										<button
											type="button"
											class="foro-item"
											[class.is-active]="salon.salonId === selectedSalon()?.salonId"
											[attr.aria-pressed]="salon.salonId === selectedSalon()?.salonId"
											(click)="onSalonChange(salon.salonId)"
										>
											<span class="foro-badge foro-badge--salon">{{ siglas(salon.salonDescripcion) }}</span>
											<span class="foro-item-label">{{ salon.salonDescripcion }}</span>
										</button>
									</li>
								} @empty {
									<li class="foro-list-empty">Sin salones</li>
								}
							</ul>
							<p class="foro-eyebrow">Curso</p>
							<ul class="foro-list" data-testid="foro-cursos" aria-label="Seleccionar curso">
								@for (curso of selectedSalon()?.cursos ?? []; track curso.horarioId) {
									<li>
										<button
											type="button"
											class="foro-item"
											[class.is-active]="curso.horarioId === selectedCurso()?.horarioId"
											[attr.aria-pressed]="curso.horarioId === selectedCurso()?.horarioId"
											(click)="onCursoChange(curso.horarioId)"
										>
											<span class="foro-badge">{{ siglas(curso.nombre) }}</span>
											<span class="foro-item-label">{{ curso.nombre }}</span>
										</button>
									</li>
								}
							</ul>
						</aside>

						<section class="foro-main">
							@if (selectedSalon(); as salon) {
								<header class="foro-main-head">
									<div class="foro-main-title">
										<span class="foro-badge foro-badge--lg">{{ siglas(selectedCurso()?.nombre ?? salon.salonDescripcion) }}</span>
										<div>
											<h2 class="foro-course">{{ selectedCurso()?.nombre ?? salon.salonDescripcion }}</h2>
											@if (salonResumen(); as resumen) {
												<p class="foro-salon-resumen" data-testid="foro-salon-resumen">{{ resumen }}</p>
											}
										</div>
									</div>
									<edu-button
										label="Actualizar mensajes"
										icon="pi pi-refresh"
										severity="secondary"
										[outlined]="true"
										size="small"
										(click)="foroTab()?.onRefresh()"
									/>
								</header>
								<div class="foro-body">
									<app-salon-foro-tab
										[cursoOptions]="cursoOptions()"
										[salonDescripcion]="salon.salonDescripcion"
										[estudiantes]="estudiantesOptions()"
										[estudiantesDni]="estudiantesDni()"
										[grupos]="gruposData()"
									/>
								</div>
							}
						</section>
					</div>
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
	selectedHorarioId = signal<number | null>(null);
	readonly busqueda = signal('');
	readonly foroTab = viewChild(SalonForoTabComponent);
	readonly siglas = iniciales;
	// #endregion

	// #region Computed
	readonly estado = computed(() => {
		const vm = this.facade.vm();
		return estadoForo({ loading: vm.loading, error: vm.error, salones: vm.salonesConEstudiantes.length });
	});

	readonly salonesFiltrados = computed(() => {
		const q = this.busqueda().trim().toLowerCase();
		const salones = this.facade.vm().salonesConEstudiantes;
		return q ? salones.filter((s) => s.salonDescripcion.toLowerCase().includes(q)) : salones;
	});

	/** El salón elegido; mientras no se elija ninguno, el primero (como el prototipo). */
	readonly selectedSalon = computed<ProfesorSalonConEstudiantes | null>(() => {
		const salones = this.facade.vm().salonesConEstudiantes;
		const id = this.selectedSalonId();
		return salones.find((s) => s.salonId === id) ?? salones[0] ?? null;
	});

	/** El curso elegido dentro del salón; por defecto el primero. */
	readonly selectedCurso = computed(() => {
		const cursos = this.selectedSalon()?.cursos ?? [];
		return cursos.find((c) => c.horarioId === this.selectedHorarioId()) ?? cursos[0] ?? null;
	});

	/** «Salón · año · N estudiantes», solo con cifras del servidor; null si no hay salón elegido. */
	readonly salonResumen = computed(() => {
		const salon = this.selectedSalon();
		return salon ? resumenSalon(salon) : null;
	});

	/** Un solo curso: el foro lo toma como curso único y carga sus mensajes. */
	readonly cursoOptions = computed(() => {
		const c = this.selectedCurso();
		return c ? [{ label: c.nombre, value: c.horarioId, cursoId: c.cursoId }] : [];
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

	constructor() {
		effect(() => {
			const curso = this.selectedCurso();
			if (curso) untracked(() => this.gruposFacade.loadGruposForHorario(curso.horarioId));
		});
	}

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

	onSalonChange(salonId: number): void {
		this.selectedSalonId.set(salonId);
		this.selectedHorarioId.set(null);
	}

	onCursoChange(horarioId: number): void {
		this.selectedHorarioId.set(horarioId);
	}
	// #endregion
}
