import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { VideoconferenciaItem } from '@features/intranet/pages/cross-role/videoconferencias/services/videoconferencias.models';
import { EduButton, EduStatusChip } from '@edu-ui';
import { estadoSalaEstudiante, horaCorta } from '../../services/estado-sala-estudiante';

/** Una sala (un horario) del estudiante con su estado en texto y, si el servidor la abrió, el botón para unirse. */
@Component({
	selector: 'app-sala-card',
	standalone: true,
	imports: [EduButton, EduStatusChip],
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './sala-card.component.html',
	styleUrl: './sala-card.component.scss',
})
export class SalaCardComponent {
	readonly sala = input.required<VideoconferenciaItem>();
	readonly unirse = output<VideoconferenciaItem>();

	protected readonly estado = computed(() => estadoSalaEstudiante(this.sala()));
	protected readonly horario = computed(() => {
		const s = this.sala();
		return `${s.diaSemanaDescripcion}, ${horaCorta(s.horaInicio)} – ${horaCorta(s.horaFin)}`;
	});
	protected readonly inscritos = computed(() => {
		const n = this.sala().cantidadEstudiantes;
		return `${n} ${n === 1 ? 'estudiante inscrito' : 'estudiantes inscritos'}`;
	});
}
