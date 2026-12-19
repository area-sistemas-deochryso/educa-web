import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, untracked, viewChild } from '@angular/core';
import { FormsModule, NgModel } from '@angular/forms';
import { EduSelectButton } from '@edu-ui';
import { ThemeService } from '@core/services/theme';
import { cursoColorFor } from '@intranet-shared/config/curso-colors';
import { SharedElementDirective } from '@intranet-shared/directives';
import type { HorarioProfesorDto } from '@features/intranet/pages/profesor/models';

interface SlotOption {
	label: string;
	value: number;
}

/**
 * Encabezado compacto del hub de curso, de una línea: Curso y Salón (son del par),
 * los chips de resumen que el shell proyecta junto al título y, solo si el par
 * tiene más de una franja, el selector de franja.
 *
 * Con `rich` (estudiante) la cabecera crece al estilo del prototipo: tile con iniciales del curso,
 * profesor y días de clase, y —si el servidor los manda— el avance de la clase en curso y la
 * semana actual. Sin `rich` conserva el aspecto compacto de siempre.
 */
@Component({
	selector: 'app-curso-hub-header',
	standalone: true,
	imports: [FormsModule, EduSelectButton, SharedElementDirective],
	changeDetection: ChangeDetectionStrategy.OnPush,
	styles: `
		.hub-header {
			display: flex;
			align-items: center;
			flex-wrap: wrap;
			gap: 0.5rem 1rem;
			padding: 0.75rem 1rem;
		}
		.hub-header__title {
			display: flex;
			align-items: center;
			gap: 0.625rem;
			min-width: 0;
		}
		.hub-header__title > i {
			font-size: 1.25rem;
			color: var(--intranet-default-text-color);
		}
		.hub-header__heading {
			display: flex;
			align-items: baseline;
			flex-wrap: wrap;
			gap: 0 0.5rem;
			min-width: 0;
		}
		.hub-header__heading h2 {
			margin: 0;
			font-size: 1.25rem;
			font-weight: 600;
			color: var(--intranet-default-text-color);
		}
		.hub-header__subtitle {
			font-size: 0.875rem;
			color: var(--intranet-soft-text-color, var(--text-color-secondary));
		}
		/* Los chips (proyectados) quedan junto al título; la franja, al borde derecho.
		   con display: contents, si no hay chips (curso sin contenido) no dejan un hueco en el gap. */
		.hub-header__chips {
			display: contents;
		}
		.hub-header--rich {
			gap: 0.75rem 1.5rem;
			padding: 1.25rem 1.5rem;
		}
		.hub-header__tile {
			flex: none;
			width: 3.75rem;
			height: 3.75rem;
			border-radius: 1rem;
			display: inline-flex;
			align-items: center;
			justify-content: center;
			font-size: 1.25rem;
			font-weight: 700;
			color: var(--eduui-brand-ink);
			background: color-mix(in srgb, var(--curso-tint, var(--eduui-brand-primary)) 22%, var(--eduui-brand-tint-base));
			border: 1px solid color-mix(in srgb, var(--curso-tint, var(--eduui-brand-primary)) 45%, var(--eduui-brand-tint-base));
		}
		.hub-header--rich .hub-header__heading h2 {
			font-size: 2rem;
			font-weight: 700;
			line-height: 1.15;
			color: var(--eduui-brand-ink);
		}
		/* Chips de resumen al borde derecho del encabezado ampliado. */
		.hub-header--rich .hub-header__chips {
			display: block;
			margin-left: auto;
		}
		.hub-header__meta {
			display: block;
			flex-basis: 100%;
			font-size: 0.9375rem;
			color: var(--text-color-secondary);
		}
		.hub-header__live {
			display: inline-flex;
			align-items: center;
			gap: 0.5rem;
			margin-top: 0.5rem;
			padding: 0.25rem 0.75rem;
			border-radius: 999px;
			font-size: 0.8125rem;
			font-weight: 600;
			background: var(--eduui-brand-success-soft-bg);
			color: var(--eduui-brand-success-soft-fg);
		}
		.hub-header__live-bar {
			width: 5rem;
			height: 0.375rem;
			border-radius: 999px;
			background: color-mix(in srgb, var(--eduui-brand-success-soft-fg) 20%, transparent);
			overflow: hidden;
		}
		.hub-header__live-bar > span {
			display: block;
			height: 100%;
			background: var(--eduui-brand-success);
		}
		.hub-header__week {
			font-size: 0.8125rem;
			color: var(--text-color-secondary);
		}
		.slot-selector {
			display: flex;
			align-items: center;
			gap: 0.5rem;
			flex-wrap: wrap;
			margin-left: auto;
		}
		.slot-selector__label {
			font-size: 0.8125rem;
			color: var(--text-color-secondary);
		}
	`,
	template: `
		<header class="hub-header" [class.hub-header--rich]="rich()" [appSharedElement]="sharedId()">
			<div class="hub-header__title">
				@if (rich()) {
					<span class="hub-header__tile" [style.--curso-tint]="tint()" aria-hidden="true">{{ initials() }}</span>
				} @else {
					<i class="pi pi-book" aria-hidden="true"></i>
				}
				<div class="hub-header__heading">
					<h2>{{ cursoNombre() }}</h2>
					@if (!metaText()) {
						<span class="hub-header__subtitle">{{ subtitle() }}</span>
					}
					@if (rich() && (metaText() || meta()); as text) {
						<span class="hub-header__meta">{{ text }}</span>
					}
					@if (rich() && liveInfo() && progresoClase() !== null) {
						<span class="hub-header__live" role="status">
							Clase en curso: {{ progresoClase() }} %
							<span class="hub-header__live-bar" aria-hidden="true"><span [style.width.%]="progresoClase()"></span></span>
						</span>
					}
					@if (rich() && liveInfo() && semanaTexto(); as week) {
						<span class="hub-header__week">{{ week }}</span>
					}
				</div>
			</div>
			<div class="hub-header__chips">
				<ng-content />
			</div>
			@if (showSelector()) {
				<div class="slot-selector" data-info-anchor="curso-hub-franja-selector">
					<span class="slot-selector__label">Clase:</span>
					<edu-select-button
						[options]="options()"
						optionLabel="label"
						optionValue="value"
						[allowEmpty]="false"
						[ngModel]="selectedSlotId()"
						(ngModelChange)="onSelect($event)"
					/>
				</div>
			}
		</header>
	`,
})
export class CursoHubHeaderComponent {
	readonly cursoNombre = input.required<string>();
	readonly salonDescripcion = input.required<string>();
	readonly slots = input.required<readonly HorarioProfesorDto[]>();
	readonly selectedSlotId = input<number | null>(null);
	/** Id del par compartido con la tarjeta de la lista (transición de elemento compartido). */
	readonly sharedId = input<string | null>(null);
	/** El padre lo incrementa cuando bloquea un cambio de franja: el selector vuelve a mostrar `selectedSlotId`. */
	readonly resetKey = input(0);
	/** Cabecera ampliada (estudiante). `false` reproduce la compacta. */
	readonly rich = input(false);
	/** Para el color del tile; sin él el tile usa el navy de marca. */
	readonly cursoId = input<number | null>(null);
	readonly profesorNombre = input<string | null>(null);
	/** Línea de detalle ya armada (p. ej. «3ro Secundaria A · Año escolar 2026 · 24 estudiantes»); reemplaza al subtítulo y a `meta`. */
	readonly metaText = input<string | null>(null);
	/** Muestra «Clase en curso» y «Semana X de Y» en la cabecera ampliada. */
	readonly liveInfo = input(true);
	/** Avance 0-100 de la clase en curso (el servidor lo manda solo si está en curso). */
	readonly progresoClase = input<number | null>(null);
	readonly semanaActual = input<number | null>(null);
	readonly numeroSemanas = input<number | null>(null);
	private readonly slotModel = viewChild(NgModel);
	private readonly theme = inject(ThemeService);

	readonly slotChange = output<number>();

	readonly subtitle = computed(() => `Salón ${this.salonDescripcion()}`);
	readonly initials = computed(() => {
		const words = this.cursoNombre().trim().split(/\s+/).filter(Boolean);
		if (words.length === 0) return '';
		return (words.length === 1 ? words[0].slice(0, 2) : words[0][0] + words[1][0]).toUpperCase();
	});
	readonly tint = computed(() => {
		const id = this.cursoId();
		return id === null ? null : cursoColorFor(id, this.theme.isDarkMode());
	});
	/** «Prof. X · Lunes, martes y viernes»; omite lo que no hay. */
	readonly meta = computed(() => {
		const parts: string[] = [];
		const prof = this.profesorNombre();
		if (prof) parts.push(`Prof. ${prof}`);
		const days = [...new Map(this.slots().map((s) => [s.diaSemana, s.diaSemanaDescripcion])).entries()]
			.sort((a, b) => a[0] - b[0])
			.map(([, d]) => d.toLowerCase());
		if (days.length > 0) {
			const text = days.length === 1 ? days[0] : `${days.slice(0, -1).join(', ')} y ${days[days.length - 1]}`;
			parts.push(text.charAt(0).toUpperCase() + text.slice(1));
		}
		return parts.join(' · ');
	});
	readonly semanaTexto = computed(() => {
		const week = this.semanaActual();
		const total = this.numeroSemanas();
		return week !== null && total !== null ? `Semana ${week} de ${total}` : null;
	});
	readonly showSelector = computed(() => this.slots().length > 1);
	constructor() {
		// Un `ngModel` con el mismo valor no se re-escribe, así que el control se devuelve a mano a la franja vigente.
		effect(() => {
			this.resetKey();
			untracked(() => this.slotModel()?.control.setValue(this.selectedSlotId(), { emitEvent: false }));
		});
	}

	readonly options = computed<SlotOption[]>(() =>
		this.slots().map((s) => ({
			label: `${s.diaSemanaDescripcion} ${s.horaInicio} - ${s.horaFin}`,
			value: s.id,
		})),
	);

	onSelect(slotId: number | null): void {
		if (slotId !== null && slotId !== this.selectedSlotId()) {
			this.slotChange.emit(slotId);
		}
	}
}
