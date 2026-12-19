import { Component, ChangeDetectionStrategy, computed, inject, OnInit } from '@angular/core';
import { PageHeaderComponent } from '@intranet-shared/components';
import { EduAvatar, EduStateBlock } from '@edu-ui';
import { EstudianteRendimientoFacade } from './services/estudiante-rendimiento.facade';
import { casillasDe, hayNotaParcial, lineaDeDiferencias } from './rendimiento.logic';

/**
 * «Mi rendimiento» del estudiante (P127 F12): una tarjeta por curso con una casilla por bimestre.
 * Las notas y las diferencias vienen del servidor; aquí solo se presentan.
 */
@Component({
	selector: 'app-estudiante-rendimiento',
	standalone: true,
	imports: [EduAvatar, EduStateBlock, PageHeaderComponent],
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

	/** Iniciales para el avatar (solo presentación). */
	protected iniciales(nombre: string): string {
		const palabras = nombre.split(/\s+/).filter((p) => p.length > 2 || /^[A-ZÁÉÍÓÚ]/.test(p));
		return palabras.slice(0, 2).map((p) => p.charAt(0).toUpperCase()).join('') || nombre.slice(0, 2).toUpperCase();
	}

	ngOnInit(): void {
		this.facade.loadRendimiento();
	}

	onRetry(): void {
		this.facade.loadRendimiento();
	}
}
