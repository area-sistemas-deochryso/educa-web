import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { EmailDiagnosticoPersonaAsociada } from '../../models/correo-individual.models';
import { CampoCorreoLabelPipe } from '../../pipes/campo-correo-label.pipe';
import { TipoPersonaLabelPipe } from '../../pipes/tipo-persona-label.pipe';

/** Dueños actuales del correo: puede figurar a la vez como apoderado, estudiante o profesor. */
@Component({
	selector: 'app-correo-personas-list',
	standalone: true,
	imports: [CampoCorreoLabelPipe, TipoPersonaLabelPipe],
	template: `
		<section class="page-list" aria-label="Personas asociadas al correo">
			<h2>Personas asociadas</h2>
			@for (row of data(); track $index) {
				<div class="page-card">
					<strong>{{ row.nombreCompleto }}</strong>
					<span>
						{{ row.tipoPersona | tipoPersonaLabel }} · DNI {{ row.dniMasked }} · {{ row.campo | campoCorreoLabel }}
					</span>
				</div>
			} @empty {
				<p class="page-card">Sin personas asociadas.</p>
			}
		</section>
	`,
	styles: `
		h2 {
			margin: 0;
			font-size: 0.875rem;
			font-weight: 600;
		}

		.page-card {
			display: flex;
			flex-direction: column;
			gap: 2px;
			overflow-wrap: anywhere;
		}

		span {
			color: var(--text-color-secondary);
			font-size: 0.75rem;
		}
	`,
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CorreoPersonasListComponent {
	readonly data = input.required<EmailDiagnosticoPersonaAsociada[]>();
}
