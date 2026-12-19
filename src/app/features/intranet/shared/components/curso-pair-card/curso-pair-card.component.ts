import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EduTag } from '@edu-ui';
import { SharedElementDirective } from '@intranet-shared/directives';

import { buildCursoHubLink, type CursoHubRol } from '../../helpers/curso-hub-link.helpers';
import type { ContenidoResumenDto } from '@features/intranet/pages/profesor/models';
import type { CursoHubPairGroup } from '../../helpers/curso-hub-pair.helpers';

const PERU_TZ = 'America/Lima';

interface SlotProgress {
	done: number;
	total: number;
	percent: number;
	label: string;
}

/** Ausente → `null` («sin contenido»); presente con `done = 0` sigue siendo «0/N». */
function buildProgress(resumen: ContenidoResumenDto | undefined): SlotProgress | null {
	if (!resumen) return null;
	const { semanasConMaterial: done, numeroSemanas: total } = resumen;
	return {
		done,
		total,
		percent: total > 0 ? Math.min(100, (done / total) * 100) : 0,
		label: `${done} de ${total} semanas con material`,
	};
}

/**
 * Tarjeta de «Mis Cursos» (estudiante y profesor): un par (curso, salón) que entra al hub.
 *
 * - Avatar cuadrado con las iniciales del curso, teñido con el color del curso (`accent`).
 * - Chip «EN CURSO» y borde verde cuando alguna franja de hoy está en curso (`momentoHoy` del servidor).
 * - El título es el enlace principal y se estira sobre toda la tarjeta (`::after`),
 *   así el cuerpo es clicable sin anidar enlaces ni usar `stopPropagation`.
 *   Entra al par sin `horarioId`: el hub resuelve la franja (con contenido → en curso → siguiente).
 * - Cada franja es un chip-enlace elevado (día + hora) que entra al hub con esa franja.
 * - Cada franja muestra `n/N` semanas con material (barra `role="progressbar"`); sin `contenidoResumen` → «Sin contenido».
 * - La etiqueta de salón es un enlace hermano elevado a la lista de Salones.
 * - El contenido proyectado es la línea de datos propia del rol (estudiantes / profesor).
 * - `pendingTasks` (opcional) agrega la fila de tareas por entregar; sin él no se muestra.
 */
@Component({
	selector: 'app-curso-pair-card',
	standalone: true,
	imports: [RouterLink, EduTag, SharedElementDirective],
	changeDetection: ChangeDetectionStrategy.OnPush,
	styleUrl: './curso-pair-card.component.scss',
	template: `
		<article
			class="pair-card"
			[class.pair-card--live]="live()"
			[appSharedElement]="sharedId()"
			[attr.data-info-anchor]="anchorPrefix() + '-card'"
			[style.--card-accent]="accent()"
		>
			<div class="pair-card__head">
				<span class="pair-card__avatar" aria-hidden="true">{{ initials() }}</span>
				<div class="pair-card__heading">
					<h3 class="pair-card__title">
						<a class="pair-card__link" [routerLink]="body().commands">{{
							group().cursoNombre
						}}</a>
					</h3>
					<a
						class="pair-card__salon"
						data-shared-skip
						[routerLink]="salonLink()"
						[attr.data-info-anchor]="anchorPrefix() + '-card-salon-tag'"
						[attr.aria-label]="'Ver salón ' + group().salonDescripcion"
					>
						<edu-tag [value]="group().salonDescripcion" severity="info" />
					</a>
				</div>
				@if (live()) {
					<span class="pair-card__live">EN CURSO</span>
				}
			</div>
			<div class="pair-card__meta">
				<ng-content />
			</div>
			<ul class="pair-card__slots" aria-label="Clases del curso">
				@for (item of slotLinks(); track item.slot.id) {
					<li>
						<a
							class="pair-card__slot"
							[routerLink]="item.target.commands"
							[queryParams]="item.target.queryParams"
							[attr.data-info-anchor]="anchorPrefix() + '-card-franja'"
						>
							<span class="pair-card__day" aria-hidden="true">{{ item.dayChip }}</span>
							<span class="pair-card__when">
								<span class="pair-card__sr">{{ item.slot.diaSemanaDescripcion }} · </span
								>{{ item.slot.horaInicio }} - {{ item.slot.horaFin }}
							</span>
							@if (item.progress; as progress) {
								<span
									class="pair-card__progress"
									role="progressbar"
									aria-valuemin="0"
									[attr.aria-valuemax]="progress.total"
									[attr.aria-valuenow]="progress.done"
									[attr.aria-valuetext]="progress.label"
									[attr.aria-label]="'Semanas con material de ' + item.slot.diaSemanaDescripcion"
									[attr.data-info-anchor]="anchorPrefix() + '-card-progreso'"
								>
									<span class="pair-card__progress-bar" aria-hidden="true">
										<span
											class="pair-card__progress-fill"
											[style.width.%]="progress.percent"
										></span>
									</span>
									<span aria-hidden="true" class="pair-card__progress-text"
										>{{ progress.done }}/{{ progress.total }} semanas con material</span
									>
								</span>
							} @else {
								<span class="pair-card__progress">Sin contenido</span>
							}
						</a>
					</li>
				}
			</ul>
			@if (pendingTasks() !== null) {
				<span
					class="pair-card__tasks"
					[class.pair-card__tasks--none]="pendingTasks() === 0"
					[attr.data-info-anchor]="anchorPrefix() + '-card-tareas'"
					>{{ tasksLabel() }}</span
				>
			}
			<div class="pair-card__affordance" aria-hidden="true">
				<span>Ver curso</span>
				<i class="pi pi-arrow-right"></i>
			</div>
		</article>
	`,
})
export class CursoPairCardComponent {
	readonly group = input.required<CursoHubPairGroup>();
	readonly rol = input.required<CursoHubRol>();
	/** Color del curso (`--card-accent`); sin él la tarjeta usa el acento primario. */
	readonly accent = input<string | undefined>(undefined);
	/** Destino de la etiqueta de salón. */
	readonly salonLink = input.required<string>();
	/** Prefijo de los `data-info-anchor` (ej. `profesor-cursos`). */
	readonly anchorPrefix = input.required<string>();
	/**
	 * Tareas por entregar del par (dato del servidor). `null` (default) no muestra la fila;
	 * `0` muestra «Sin tareas pendientes».
	 */
	readonly pendingTasks = input<number | null>(null);
	/** Fecha límite (ISO) de la tarea pendiente que vence primero; solo se muestra con `pendingTasks > 0`. */
	readonly pendingFirstDue = input<string | null>(null);

	/** Par origen↔destino de la transición: la tarjeta se convierte en el encabezado del hub. */
	protected readonly sharedId = computed(() => `curso-${this.group().cursoId}-${this.group().salonId}`);

	/** En vivo si alguna franja trae `momentoHoy === 'en_curso'` (dato del servidor, no se recalcula). */
	protected readonly live = computed(() =>
		this.group().slots.some((s) => s.momentoHoy === 'en_curso'),
	);

	/** Iniciales del curso (hasta 2 palabras significativas) para el avatar. */
	protected readonly initials = computed(() => {
		const all = this.group().cursoNombre.split(/\s+/).filter(Boolean);
		const significant = all.filter((w) => w.length > 2 || /^\d/.test(w));
		return (significant.length > 0 ? significant : all)
			.slice(0, 2)
			.map((w) => w.charAt(0))
			.join('')
			.toUpperCase();
	});

	protected readonly tasksLabel = computed(() => {
		const n = this.pendingTasks() ?? 0;
		if (n === 0) return 'Sin tareas pendientes';
		const base = n === 1 ? '1 tarea por entregar' : `${n} tareas por entregar`;
		const due = this.pendingFirstDue();
		// Sin offset el servidor habla hora Perú (UTC-5, sin DST): se ancla ahí, no en la zona del navegador.
		const date = due ? new Date(/(Z|[+-]\d{2}:?\d{2})$/.test(due) ? due : `${due}-05:00`) : null;
		if (!date || Number.isNaN(date.getTime())) return base;
		// Siempre en hora Perú (la del servidor), no en la zona del navegador.
		const text = date.toLocaleDateString('es-PE', { weekday: 'short', day: 'numeric', month: 'short', timeZone: PERU_TZ });
		return `${base} · la primera vence ${text}`;
	});

	/** Destino del cuerpo: el par sin franja (el hub la resuelve por preselección). */
	protected readonly body = computed(() =>
		buildCursoHubLink(this.rol(), this.group().slots[0], { withSlot: false }),
	);

	/** Un enlace por franja, con `horarioId` y su progreso de contenido (por franja, nunca agregado por par). */
	protected readonly slotLinks = computed(() =>
		this.group().slots.map((slot) => ({
			slot,
			dayChip: slot.diaSemanaDescripcion.slice(0, 3).toUpperCase(),
			target: buildCursoHubLink(this.rol(), slot),
			progress: buildProgress(slot.contenidoResumen),
		})),
	);
}
