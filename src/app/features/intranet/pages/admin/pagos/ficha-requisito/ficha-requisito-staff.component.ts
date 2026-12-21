// #region Imports
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { EduButton } from '@edu-ui';
import { FichaRequisitoStaffFacade } from './ficha-requisito-staff.facade';
import {
	type FaltanteFichaStaff,
	TEXTO_STAFF_AYUDA,
	TEXTO_STAFF_SIN_LISTA,
	TEXTO_STAFF_TITULO,
	nombreDeFicha,
	rutaFirmarFicha,
} from '@shared/utils';
// #endregion

/**
 * Aviso para el personal cuando el cobro se rechazó por `FICHA_FIRMA_REQUERIDA` (xrepo-125 F12, INV-PG29): nombra a cada
 * alumno, año y periodo que falta y lleva a firmar la ficha (ya abierta) o a abrirla (aún no existe). No toca el
 * cobro: quien lo usa conserva lo digitado y vuelve a registrar cuando la ficha esté firmada.
 * Va con `@if` en la pantalla de cobro; no muestra nunca el texto del servidor.
 */
@Component({
	selector: 'app-ficha-requisito-staff',
	standalone: true,
	imports: [EduButton, RouterLink],
	providers: [FichaRequisitoStaffFacade],
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<div class="requisito" role="alert" data-testid="ficha-requisito-staff">
			@if (faltantes().length > 0) {
				<p class="requisito__titulo">{{ titulo }}</p>
				<ul class="requisito__lista">
					@for (f of faltantes(); track f.estudianteId + '|' + f.anio + '|' + f.periodo) {
						<li class="requisito__item" data-testid="ficha-requisito-item">
							<span class="requisito__nombre">
								<strong>{{ f.estudiante }}</strong>
								<span>Ficha {{ nombre(f) }} · {{ f.fichaId !== null ? 'falta firmarla' : 'aún no está abierta' }}</span>
							</span>
							@if (f.fichaId !== null) {
								<a
									class="requisito__enlace"
									[routerLink]="rutaFirmar(f.fichaId)"
									target="_blank"
									rel="opener"
									data-testid="ficha-requisito-firmar"
								>
									Firmar ficha
								</a>
							} @else {
								<edu-button
									label="Abrir ficha"
									icon="pi pi-file-edit"
									[outlined]="true"
									size="large"
									[loading]="abriendo() === f.estudianteId"
									[disabled]="abriendo() !== null"
									data-testid="ficha-requisito-abrir"
									(click)="abrir(f)"
								/>
							}
						</li>
					}
				</ul>
				<p class="requisito__ayuda">{{ ayuda }}</p>
			} @else {
				<p class="requisito__titulo">{{ sinLista }}</p>
			}
			@if (errorAbrir(); as mensaje) {
				<p class="requisito__error" data-testid="ficha-requisito-error">{{ mensaje }}</p>
			}
		</div>
	`,
	styleUrl: './ficha-requisito-staff.component.scss',
})
export class FichaRequisitoStaffComponent {
	private readonly facade = inject(FichaRequisitoStaffFacade);

	readonly faltantes = input.required<readonly FaltanteFichaStaff[]>();

	protected readonly titulo = TEXTO_STAFF_TITULO;
	protected readonly ayuda = TEXTO_STAFF_AYUDA;
	protected readonly sinLista = TEXTO_STAFF_SIN_LISTA;
	protected readonly nombre = nombreDeFicha;
	protected readonly rutaFirmar = rutaFirmarFicha;

	protected readonly abriendo = this.facade.abriendo;
	protected readonly errorAbrir = this.facade.errorAbrir;
	protected readonly hayLista = computed(() => this.faltantes().length > 0);

	protected abrir(f: FaltanteFichaStaff): Promise<void> {
		return this.facade.abrir(f);
	}
}
