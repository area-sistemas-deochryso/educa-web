import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { ThemeService } from '@core/services/theme';
import { CURSO_TEXT_COLOR, cursoColorFor } from '@intranet-shared/config/curso-colors';
import { ATTENDANCE_EMPTY_LABEL } from '@shared/utils';
import { EduButton, EduSkeleton } from '@edu-ui';
import type { AsistenciaResumenEstado } from '@features/intranet/pages/estudiante/models';

interface CursoOpcion {
	label: string;
	value: number;
}

/**
 * Asistencia de todos los cursos del salón: cada curso carga, falla y reintenta por su cuenta.
 * El porcentaje es el del servidor (INV-AC11); si no llegó se muestra «—», nunca un número propio.
 */
@Component({
	selector: 'app-salon-asistencia-resumen',
	standalone: true,
	imports: [EduButton, EduSkeleton],
	changeDetection: ChangeDetectionStrategy.OnPush,
	styles: `
		.resumen { display: grid; grid-template-columns: repeat(auto-fill, minmax(17rem, 1fr)); gap: 0.85rem; margin: 0 0 1.25rem; padding: 0; list-style: none; }
		.resumen__curso { display: grid; grid-template-columns: auto 1fr; align-items: center; gap: 0.35rem 0.85rem; width: 100%; padding: 1rem 1.1rem; text-align: left; font: inherit; color: var(--eduui-text-color); background: var(--eduui-content-background); border: 1px solid var(--eduui-content-border-color); border-radius: 1rem; cursor: pointer; }
		.resumen__curso:hover { border-color: var(--eduui-primary-color); }
		.resumen__curso--activo { border-color: var(--eduui-primary-color); box-shadow: 0 0 0 2px var(--eduui-primary-color); }
		.resumen__curso:focus-visible { outline: 3px solid var(--eduui-focus-ring-color); outline-offset: 2px; }
		.resumen__ini { grid-row: 1 / span 2; display: inline-flex; align-items: center; justify-content: center; width: 2.75rem; height: 2.75rem; border-radius: 0.75rem; font-size: 0.875rem; font-weight: 700; background: var(--eduui-surface-200); color: var(--eduui-text-color); }
		.resumen__cab { display: flex; align-items: baseline; justify-content: space-between; gap: 0.5rem; min-width: 0; }
		.resumen__nombre { font-weight: 600; font-size: 1rem; }
		.resumen__pct { font-size: 1.35rem; font-weight: 700; line-height: 1; color: var(--eduui-primary-strong-color); }
		.resumen__conteo { display: flex; flex-wrap: wrap; gap: 0.15rem 0.75rem; font-size: 0.8rem; color: var(--eduui-text-muted-color); }
		.resumen__skel { grid-column: 2; display: flex; flex-direction: column; gap: 0.4rem; }
		.resumen__error { grid-column: 2; font-size: 0.8rem; color: var(--eduui-status-danger-fg); }
		.resumen__acciones { grid-column: 2; }
	`,
	template: `
		<ul class="resumen" aria-label="Asistencia por curso">
			@for (curso of cursos(); track curso.value) {
				@let estado = resumenes()[curso.value];
				<li>
					@if (estado?.status === 'error') {
						<div class="resumen__curso" role="group" [attr.aria-label]="curso.label">
							<span class="resumen__ini" aria-hidden="true" [style.background-color]="colorDe(curso.value)" [style.color]="colorDe(curso.value) ? textColor : null">{{ iniciales(curso.label) }}</span>
							<span class="resumen__nombre">{{ curso.label }}</span>
							<span class="resumen__error" role="alert">No pudimos cargar la asistencia.</span>
							<span class="resumen__acciones"><edu-button label="Reintentar" icon="pi pi-refresh" size="small" severity="secondary" [outlined]="true" (click)="reintentar.emit(curso.value)" /></span>
						</div>
					} @else {
						<button type="button" class="resumen__curso" [class.resumen__curso--activo]="seleccionado() === curso.value" [attr.aria-pressed]="seleccionado() === curso.value" (click)="seleccionar.emit(curso.value)">
							<span class="resumen__ini" aria-hidden="true" [style.background-color]="colorDe(curso.value)" [style.color]="colorDe(curso.value) ? textColor : null">{{ iniciales(curso.label) }}</span>
							@if (estado?.data; as d) {
								<span class="resumen__cab">
									<span class="resumen__nombre">{{ curso.label }}</span>
									<span class="resumen__pct">{{ d.porcentaje === undefined ? '—' : d.porcentaje === null ? sinRegistros : d.porcentaje + ' %' }}</span>
								</span>
								<span class="resumen__conteo">
									<span>{{ d.totalPresente }} presentes</span>
									<span>{{ d.totalTarde }} tardanzas</span>
									<span>{{ d.totalFalto }} faltas</span>
									@if (d.totalJustificadas) {
										<span>{{ d.totalJustificadas }} justificadas</span>
									}
								</span>
							} @else {
								<span class="resumen__nombre">{{ curso.label }}</span>
								<span class="resumen__skel">
									<edu-skeleton height="1.5rem" width="40%" />
									<edu-skeleton height="0.9rem" />
								</span>
							}
						</button>
					}
				</li>
			}
		</ul>
	`,
})
export class SalonAsistenciaResumenComponent {
	readonly cursos = input<readonly CursoOpcion[]>([]);
	readonly resumenes = input<Readonly<Record<number, AsistenciaResumenEstado>>>({});
	/** horarioId → cursoId: el color del avatar es el mismo del chip del curso. */
	readonly cursoIdPorHorario = input<Readonly<Record<number, number>>>({});
	readonly seleccionado = input<number | null>(null);
	readonly seleccionar = output<number>();
	readonly reintentar = output<number>();
	private readonly theme = inject(ThemeService);
	protected readonly sinRegistros = ATTENDANCE_EMPTY_LABEL;
	protected readonly textColor = CURSO_TEXT_COLOR;

	protected colorDe(horarioId: number): string | null {
		const cursoId = this.cursoIdPorHorario()[horarioId];
		return cursoId == null ? null : cursoColorFor(cursoId, this.theme.isDarkMode());
	}

	protected iniciales(nombre: string): string {
		const palabras = nombre.split(/\s+/).filter((p) => p.length > 2);
		const base = palabras.length > 1 ? palabras[0][0] + palabras[1][0] : nombre.slice(0, 2);
		return base.toUpperCase();
	}
}
