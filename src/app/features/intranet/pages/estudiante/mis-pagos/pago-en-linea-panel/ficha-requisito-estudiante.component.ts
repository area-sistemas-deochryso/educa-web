// #region Imports
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import {
	type FaltanteFichaEstudiante,
	TEXTO_ESTUDIANTE_AYUDA,
	TEXTO_ESTUDIANTE_TITULO,
	nombreDeFicha,
} from '@shared/utils';
// #endregion

/**
 * Aviso para el estudiante en «Mis pagos» cuando el pago en línea se rechazó por `FICHA_FIRMA_REQUERIDA` (xrepo-125 F12,
 * INV-PG29). Solo dice que falta firmar la ficha en el colegio y de qué año y periodo: ningún dato de la ficha
 * (INV-PG17) y ningún enlace a pantallas del personal (INV-PG21), que el estudiante no puede abrir.
 */
@Component({
	selector: 'app-ficha-requisito-estudiante',
	standalone: true,
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<div class="requisito" role="alert" data-testid="ficha-requisito-estudiante">
			<p class="requisito__titulo">{{ titulo }}</p>
			@if (faltantes().length > 0) {
				<ul class="requisito__lista">
					@for (f of faltantes(); track f.anio + '|' + f.periodo) {
						<li data-testid="ficha-requisito-item">Ficha {{ nombre(f) }}</li>
					}
				</ul>
			}
			<p class="requisito__ayuda">{{ ayuda }}</p>
		</div>
	`,
	styles: `
		.requisito {
			display: flex;
			flex-direction: column;
			gap: 0.5rem;
			padding: 0.75rem;
			border-radius: 0.5rem;
			background: var(--orange-50, #fff7ed);
			color: var(--orange-900, #7c2d12);
		}
		.requisito__titulo {
			margin: 0;
			font-weight: 600;
		}
		.requisito__lista {
			margin: 0;
			padding-left: 1.25rem;
		}
		.requisito__ayuda {
			margin: 0;
			font-size: 0.875rem;
		}
	`,
})
export class FichaRequisitoEstudianteComponent {
	readonly faltantes = input.required<readonly FaltanteFichaEstudiante[]>();

	protected readonly titulo = TEXTO_ESTUDIANTE_TITULO;
	protected readonly ayuda = TEXTO_ESTUDIANTE_AYUDA;
	protected readonly nombre = nombreDeFicha;
}
