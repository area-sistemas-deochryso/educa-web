import { Component, ChangeDetectionStrategy, computed, inject, OnInit } from '@angular/core';
import { CursoChipComponent, PageHeaderComponent } from '@intranet-shared/components';
import { EduStateBlock } from '@edu-ui';
import { EstudianteRendimientoFacade } from './services/estudiante-rendimiento.facade';
import { casillasDe, hayNotaParcial, lineaDeDiferencias } from './rendimiento.logic';

/**
 * «Mi rendimiento» del estudiante (P127 F12): una tarjeta por curso con una casilla por bimestre.
 * Las notas y las diferencias vienen del servidor; aquí solo se presentan.
 */
@Component({
	selector: 'app-estudiante-rendimiento',
	standalone: true,
	imports: [CursoChipComponent, EduStateBlock, PageHeaderComponent],
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './estudiante-rendimiento.component.html',
	styleUrl: './estudiante-rendimiento.component.scss',
})
export class EstudianteRendimientoComponent implements OnInit {
	private readonly facade = inject(EstudianteRendimientoFacade);
	readonly vm = this.facade.vm;
	protected readonly hayParcial = computed(() => hayNotaParcial(this.vm().cursos));

	// Funciones puras expuestas al template.
	protected readonly casillas = casillasDe;
	protected readonly diferencias = lineaDeDiferencias;

	ngOnInit(): void {
		this.facade.loadRendimiento();
	}

	onRetry(): void {
		this.facade.loadRendimiento();
	}
}
