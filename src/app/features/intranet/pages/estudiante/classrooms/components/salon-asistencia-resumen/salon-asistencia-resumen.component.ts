import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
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
		.resumen { display: grid; grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr)); gap: 0.75rem; margin: 0 0 1rem; padding: 0; list-style: none; }
		.resumen__curso { display: flex; flex-direction: column; gap: 0.4rem; width: 100%; padding: 0.75rem 0.9rem; text-align: left; font: inherit; color: var(--text-color); background: var(--surface-card, #fff); border: 1px solid var(--surface-border, #e5e7eb); border-radius: 12px; cursor: pointer; }
		.resumen__curso--activo { border-color: var(--text-color); box-shadow: 0 0 0 1px var(--text-color); }
		.resumen__curso:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
		.resumen__nombre { font-weight: 700; font-size: 0.9rem; }
		.resumen__pct { font-size: 1.5rem; font-weight: 700; line-height: 1; }
		.resumen__conteo { display: flex; flex-wrap: wrap; gap: 0.25rem 0.75rem; font-size: 0.78rem; color: var(--text-color-secondary); }
		.resumen__error { font-size: 0.8rem; color: var(--eduui-status-danger-fg); }
	`,
	template: `
		<ul class="resumen" aria-label="Asistencia por curso">
			@for (curso of cursos(); track curso.value) {
				@let estado = resumenes()[curso.value];
				<li>
					@if (estado?.status === 'error') {
						<div class="resumen__curso" role="group" [attr.aria-label]="curso.label">
							<span class="resumen__nombre">{{ curso.label }}</span>
							<span class="resumen__error" role="alert">No pudimos cargar la asistencia.</span>
							<edu-button label="Reintentar" icon="pi pi-refresh" size="small" severity="secondary" [outlined]="true" (click)="reintentar.emit(curso.value)" />
						</div>
					} @else {
						<button type="button" class="resumen__curso" [class.resumen__curso--activo]="seleccionado() === curso.value" [attr.aria-pressed]="seleccionado() === curso.value" (click)="seleccionar.emit(curso.value)">
							<span class="resumen__nombre">{{ curso.label }}</span>
							@if (estado?.data; as d) {
								<span class="resumen__pct">{{ d.porcentaje === undefined ? '—' : d.porcentaje === null ? sinRegistros : d.porcentaje + ' %' }}</span>
								<span class="resumen__conteo">
									<span>{{ d.totalPresente }} presentes</span>
									<span>{{ d.totalTarde }} tardanzas</span>
									<span>{{ d.totalFalto }} faltas</span>
									@if (d.totalJustificadas) {
										<span>{{ d.totalJustificadas }} justificadas</span>
									}
								</span>
							} @else {
								<edu-skeleton height="1.5rem" width="40%" />
								<edu-skeleton height="0.9rem" />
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
	readonly seleccionado = input<number | null>(null);
	readonly seleccionar = output<number>();
	readonly reintentar = output<number>();
	protected readonly sinRegistros = ATTENDANCE_EMPTY_LABEL;
}
