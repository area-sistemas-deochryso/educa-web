import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
	buildCursoHubLink,
	type CursoHubRol,
	type CursoHubTarget,
} from '../../helpers/curso-hub-link.helpers';
import type { CursoHubSalonSummary } from '../../helpers/curso-hub-salon.helpers';
import { CursoChipComponent } from '../curso-chip';
import { KpiStatsComponent, type KpiStatItem } from '../kpi-stats';

/** Grupo del estudiante en el curso (solo variante `student`); `nombres` ya marca «(tú)». */
export interface CursoHubSalonGrupo {
	nombre: string;
	nombres: readonly string[];
}

/**
 * Resumen del salón de un par (curso, salón) para la pestaña Salón del hub.
 * Presentacional: no carga nada, el contenedor de cada rol le pasa el resumen
 * ya derivado de los horarios que el shell cargó. `esTutor` es opcional porque
 * solo el profesor tiene ese dato (`null` oculta la tarjeta). `salonesTarget`
 * `null` oculta el enlace (el usuario no tiene la página de Salones).
 *
 * `variant="student"` muestra las tarjetas del prototipo (compañeros de salón, mi grupo del
 * curso) en vez de los KPI del profesor; `default` queda igual que antes.
 */
@Component({
	selector: 'app-curso-hub-salon-summary',
	standalone: true,
	imports: [RouterLink, CursoChipComponent, KpiStatsComponent],
	changeDetection: ChangeDetectionStrategy.OnPush,
	styles: `
		.salon-summary {
			display: flex;
			flex-direction: column;
			gap: 1rem;
			padding: 1rem;
		}
		.salon-cards {
			display: flex;
			flex-wrap: wrap;
			gap: 1rem;
		}
		.salon-card {
			flex: 1 1 17rem;
			box-sizing: border-box;
			border: 1px solid var(--surface-300);
			border-radius: 1.25rem;
			padding: 1.5rem;
		}
		.salon-card__eyebrow {
			margin: 0;
			font-size: 0.8125rem;
			font-weight: 700;
			letter-spacing: 0.06em;
			text-transform: uppercase;
			color: var(--text-color-secondary);
		}
		.salon-card__big {
			margin: 0.625rem 0 0;
			font-size: 2.75rem;
			font-weight: 700;
			line-height: 1;
			color: var(--eduui-brand-ink);
			font-variant-numeric: tabular-nums;
		}
		.salon-card__title {
			margin: 0.625rem 0 0;
			font-size: 1.25rem;
			font-weight: 700;
			color: var(--eduui-brand-ink);
		}
		.salon-card__text {
			margin: 0.375rem 0 0;
			font-size: 0.875rem;
			color: var(--text-color-secondary);
		}
		.salon-block {
			border: 1px solid var(--surface-300);
			border-radius: 12px;
			padding: 1rem;
		}
		.salon-block__title {
			margin: 0 0 0.75rem;
			font-size: 0.8125rem;
			font-weight: 600;
			color: var(--text-color-secondary);
		}
		.salon-cursos {
			display: flex;
			flex-wrap: wrap;
			gap: 0.5rem;
			margin: 0;
			padding: 0;
			list-style: none;
		}
		.salon-cursos__item--current {
			cursor: default;
		}
		.salon-cursos__link {
			text-decoration: none;
		}
		.salon-cursos__link:focus-visible {
			outline: 2px solid var(--accent-interactive);
			outline-offset: 2px;
			border-radius: 999px;
		}
		.salon-link {
			display: inline-flex;
			align-items: center;
			gap: 0.5rem;
			align-self: flex-start;
			font-weight: 600;
			font-size: 0.875rem;
			color: var(--accent-interactive);
			text-decoration: none;
		}
		.salon-link:hover {
			color: var(--accent-interactive-hover);
			text-decoration: underline;
		}
	`,
	template: `
		<section class="salon-summary" data-info-anchor="curso-hub-salon-resumen">
			@if (variant() === 'student') {
				<div class="salon-cards">
					<div class="salon-card" data-info-anchor="curso-hub-salon-companeros">
						<p class="salon-card__eyebrow">Compañeros de salón</p>
						<p class="salon-card__big">{{ summary().cantidadEstudiantes }}</p>
						<p class="salon-card__text">matriculados en {{ summary().salonDescripcion }}</p>
					</div>
					@if (grupo(); as g) {
						<div class="salon-card" data-info-anchor="curso-hub-salon-mi-grupo">
							<p class="salon-card__eyebrow">Mi grupo en {{ cursoNombre() }}</p>
							<p class="salon-card__title">{{ g.nombre }} · {{ g.nombres.length }} {{ g.nombres.length === 1 ? 'integrante' : 'integrantes' }}</p>
							<p class="salon-card__text">{{ nombresTexto() }}</p>
						</div>
					}
				</div>
			} @else {
				<app-kpi-stats [items]="stats()" />
			}

			<div class="salon-block">
				<p class="salon-block__title">Tus cursos en {{ summary().salonDescripcion }}</p>
				<ul class="salon-cursos">
					@for (curso of cursos(); track curso.cursoId) {
						<li>
							@if (curso.isCurrent) {
								<span class="salon-cursos__item--current" aria-current="true">
									<app-curso-chip [cursoId]="curso.cursoId" [nombre]="curso.nombre" />
								</span>
							} @else {
								<a
									class="salon-cursos__link"
									[routerLink]="curso.commands"
									[attr.aria-label]="'Ir al curso ' + curso.nombre"
									data-info-anchor="curso-hub-salon-curso-link"
								>
									<app-curso-chip [cursoId]="curso.cursoId" [nombre]="curso.nombre" />
								</a>
							}
						</li>
					}
				</ul>
			</div>

			@if (salonesTarget(); as target) {
				<a
					class="salon-link"
					[routerLink]="target.commands"
					[queryParams]="target.queryParams"
					data-info-anchor="curso-hub-salon-ir-salones"
				>
					Ir a Mis Salones
					<i class="pi pi-arrow-right" aria-hidden="true"></i>
				</a>
			}
		</section>
	`,
})
export class CursoHubSalonSummaryComponent {
	readonly rol = input.required<CursoHubRol>();
	readonly summary = input.required<CursoHubSalonSummary>();
	/** Curso del par que se está viendo: se marca y no es enlace. */
	readonly currentCursoId = input.required<number>();
	/** `null` si el rol no tiene este dato (estudiante). */
	readonly esTutor = input<boolean | null>(null);
	/** Destino de la página de Salones; `null` oculta el enlace. */
	readonly salonesTarget = input<CursoHubTarget | null>(null);
	readonly variant = input<'default' | 'student'>('default');
	/** Grupo del estudiante en el curso; `null` si no tiene o aún no carga (la tarjeta no se muestra). */
	readonly grupo = input<CursoHubSalonGrupo | null>(null);

	protected readonly cursoNombre = computed(
		() => this.summary().cursos.find((c) => c.cursoId === this.currentCursoId())?.nombre ?? 'el curso',
	);

	protected readonly nombresTexto = computed(() => {
		const nombres = this.grupo()?.nombres ?? [];
		return nombres.length < 2 ? (nombres[0] ?? '') : `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}`;
	});

	protected readonly stats = computed<KpiStatItem[]>(() => {
		const items: KpiStatItem[] = [
			{
				icon: 'pi pi-users',
				label: 'Estudiantes',
				value: this.summary().cantidadEstudiantes,
				sublabel: 'matriculados en el salón',
			},
		];
		const tutor = this.esTutor();
		if (tutor !== null) {
			items.push({
				icon: 'pi pi-id-card',
				label: 'Tutoría',
				value: tutor ? 'Sí' : 'No',
				sublabel: tutor ? 'Eres tutor de este salón' : 'No eres tutor de este salón',
			});
		}
		return items;
	});

	protected readonly cursos = computed(() => {
		const { salonId, cursos } = this.summary();
		return cursos.map((curso) => ({
			...curso,
			isCurrent: curso.cursoId === this.currentCursoId(),
			// Sin franja: el hub de ese curso resuelve la suya (`withSlot: false`), así que el `id` no se usa.
			commands: buildCursoHubLink(this.rol(), { id: 0, cursoId: curso.cursoId, salonId }, { withSlot: false }).commands,
		}));
	});
}
