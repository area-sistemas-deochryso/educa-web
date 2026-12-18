import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { buildCursoHubLink } from '@intranet-shared/helpers';
import { EduStatusChip } from '@edu-ui';
import type { HorarioProfesorDto } from '../models';
import { rejillaSemana } from './profesor-cursos.logic';

/** Alto de una hora en la rejilla (px). Con pantalla angosta los bloques pasan a lista y este valor no se usa. */
const PX_POR_HORA = 72;

/**
 * Horario semanal de Mis cursos: un día por columna con sus clases por hora.
 * Presentación pura: el «hoy» y el progreso vienen en los horarios que entrega el servidor.
 * Con pantalla angosta (≤ 767 px) cada día es una sección con sus clases en orden de hora.
 */
@Component({
	selector: 'app-profesor-cursos-horario',
	standalone: true,
	imports: [RouterLink, EduStatusChip],
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './profesor-cursos-horario.component.html',
	styleUrl: './profesor-cursos-horario.component.scss',
})
export class ProfesorCursosHorarioComponent {
	readonly horarios = input.required<readonly HorarioProfesorDto[]>();
	readonly colores = input<ReadonlyMap<number, string>>(new Map());

	protected readonly rejilla = computed(() => rejillaSemana(this.horarios()));
	protected readonly altoRejilla = computed(() => this.rejilla().horas.length * PX_POR_HORA);

	protected px(minutos: number): number {
		return Math.round((minutos / 60) * PX_POR_HORA);
	}

	protected enlace(horario: HorarioProfesorDto) {
		return buildCursoHubLink('profesor', horario);
	}

	protected hora(h: number): string {
		return `${String(h).padStart(2, '0')}:00`;
	}
}
