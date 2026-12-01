// #region Imports
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { EduButton } from '@edu-ui';
import type { SeccionEditable } from './configurar-anio.logic';
// #endregion

export interface CambioPendiente {
	seccion: SeccionEditable;
	nombre: string;
	/** «Revisar cambios», «Ir a guardar»… según lo que la sección permita ahora. */
	etiquetaIr: string;
	/** Por qué todavía no se puede guardar; `null` si se puede. */
	motivo: string | null;
}

/**
 * Barra fija con los cambios sin guardar de «Configurar año» (P-F12 C1-P01). Presentacional: la página decide qué
 * secciones aparecen y qué hace cada acción.
 */
@Component({
	selector: 'app-barra-cambios',
	standalone: true,
	imports: [EduButton],
	template: `
		<section class="barra" aria-label="Cambios sin guardar">
			<strong class="barra__titulo">Cambios sin guardar</strong>
			<ul class="barra__lista">
				@for (cambio of cambios(); track cambio.seccion) {
					<li [attr.data-testid]="'cambio-' + cambio.seccion">
						<span class="barra__nombre">{{ cambio.nombre }}</span>
						<edu-button
							[attr.data-testid]="'barra-ir-' + cambio.seccion"
							[label]="cambio.etiquetaIr"
							severity="secondary"
							size="small"
							[disabled]="ocupado()"
							[pt]="{
								root: { 'aria-label': cambio.etiquetaIr + ': ' + cambio.nombre },
							}"
							(click)="ir.emit(cambio.seccion)"
						/>
						<edu-button
							[attr.data-testid]="'barra-descartar-' + cambio.seccion"
							label="Descartar"
							severity="danger"
							size="small"
							[outlined]="true"
							[disabled]="ocupado()"
							[pt]="{ root: { 'aria-label': 'Descartar cambios: ' + cambio.nombre } }"
							(click)="descartar.emit(cambio.seccion)"
						/>
						@if (cambio.motivo; as motivo) {
							<small class="barra__motivo">{{ motivo }}</small>
						}
					</li>
				}
			</ul>
		</section>
	`,
	styleUrl: './barra-cambios.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BarraCambiosComponent {
	readonly cambios = input.required<readonly CambioPendiente[]>();
	readonly ocupado = input(false);
	readonly ir = output<SeccionEditable>();
	readonly descartar = output<SeccionEditable>();
}
