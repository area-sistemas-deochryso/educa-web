import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { EstudianteMisNotasDto } from '@features/intranet/pages/estudiante/models';
import { formatNotaConConfig, getNotaSeverity } from '@intranet-shared/services/calificacion-config';

type Tono = 'success' | 'warn' | 'danger' | 'neutral';

interface CursoTile {
	index: number;
	nombre: string;
	salon: string;
	/** Texto del promedio del servidor; "—" cuando aún no hay cifra (el detalle lo dice con palabras). */
	nota: string;
	tono: Tono;
	detalle: string;
}

/** Selector de curso en tarjetas: nota del servidor + cobertura del servidor (INV-C12), sin recalcular. */
@Component({
	selector: 'app-notas-curso-selector',
	standalone: true,
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './notas-curso-selector.component.html',
	styleUrl: './notas-curso-selector.component.scss',
})
export class NotasCursoSelectorComponent {
	readonly cursos = input.required<EstudianteMisNotasDto[]>();
	/** Índices (sobre `cursos`) visibles; respeta el filtro por salón. */
	readonly indices = input.required<number[]>();
	readonly selected = input.required<number>();
	readonly selectionChange = output<number>();

	readonly tiles = computed<CursoTile[]>(() =>
		this.indices()
			.map((index) => ({ index, curso: this.cursos()[index] }))
			.filter((x) => !!x.curso)
			.map(({ index, curso }) => this.toTile(index, curso)),
	);

	private toTile(index: number, curso: EstudianteMisNotasDto): CursoTile {
		const { promedioParcial, coberturaEvaluada } = curso.promedios;
		const config = curso.escalaCalificacion ?? null;
		const sinNota = coberturaEvaluada === 0 || promedioParcial === null;
		const total = curso.evaluaciones.length;
		const hechas = curso.evaluaciones.filter((e) => e.nota != null).length;
		const severity = getNotaSeverity(promedioParcial, config);
		return {
			index,
			nombre: curso.cursoNombre,
			salon: curso.salonDescripcion,
			nota: sinNota ? '—' : formatNotaConConfig(promedioParcial, config),
			tono: sinNota || severity === 'secondary' ? 'neutral' : severity,
			detalle: sinNota ? `Sin calificar aún · ${hechas}/${total} notas` : `${coberturaEvaluada} % evaluado · ${hechas}/${total} notas`,
		};
	}
}
