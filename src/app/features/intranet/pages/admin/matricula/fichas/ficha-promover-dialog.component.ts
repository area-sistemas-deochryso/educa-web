// #region Imports
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { EduButton, EduDialog, EduMessage, EduSelect } from '@edu-ui';
import { MatriculaOfertaComponent } from '../../pagos/matricula-oferta';
import { FichaPromoverFacade } from './ficha-promover.facade';
import { enlaceEstudiante, ofreceInscripcion, textoResultadoPromocion, tieneSalon } from './ficha-promover.logic';
// #endregion

/** Cómo se cerró el diálogo: si la ficha quedó promovida, quien lo aloja recarga. */
export interface PromoverCerrado {
	promovida: boolean;
}

/**
 * «Promover a estudiante» (xrepo-125 F5). Dos pasos en el mismo diálogo:
 * 1. Confirmar: muestra el efecto antes de escribir (el estudiante que se crea, los familiares que se vinculan, quién
 *    queda de apoderado y la oferta de matrícula e inscripción del año de la ficha), lo que falta y la sede.
 * 2. Tras promover: dice cuál de los tres casos ocurrió (creado, ya promovida, reincorporado), enlaza al estudiante y,
 *    si quedó en un salón, aloja el ofrecimiento único de matrícula de P123 F8 con el alumno marcado como nuevo. Sin
 *    salón no hay cargo posible: se dice cuándo se generarán. Nunca genera cargos solo.
 * Lo alojan la lista de fichas y el formulario. Visible mientras `fichaId` no sea `null`.
 */
@Component({
	selector: 'app-ficha-promover-dialog',
	standalone: true,
	imports: [EduButton, EduDialog, EduMessage, EduSelect, FormsModule, MatriculaOfertaComponent, RouterLink],
	providers: [FichaPromoverFacade],
	templateUrl: './ficha-promover-dialog.component.html',
	styleUrl: './ficha-promover-dialog.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FichaPromoverDialogComponent {
	protected readonly facade = inject(FichaPromoverFacade);

	readonly fichaId = input<number | null>(null);
	readonly cerrado = output<PromoverCerrado>();

	protected readonly visible = computed(() => this.fichaId() !== null);
	protected readonly encabezado = computed(() => (this.facade.resultado() ? 'Ficha promovida' : 'Promover a estudiante'));
	protected readonly textoResultado = textoResultadoPromocion;
	protected readonly ofreceInscripcion = ofreceInscripcion;
	protected readonly enlaceEstudiante = enlaceEstudiante;
	protected readonly tieneSalon = tieneSalon;

	constructor() {
		effect(() => {
			const id = this.fichaId();
			if (id !== null) untracked(() => void this.facade.abrir(id));
		});
	}

	protected onVisibleChange(visible: boolean): void {
		if (visible || this.facade.promoviendo()) return;
		this.cerrado.emit({ promovida: this.facade.resultado() !== null });
	}

	protected cerrar(): void {
		this.onVisibleChange(false);
	}
}
