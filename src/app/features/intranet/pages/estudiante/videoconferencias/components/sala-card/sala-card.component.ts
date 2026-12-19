import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import type { VideoconferenciaItem } from '@features/intranet/pages/cross-role/videoconferencias/services/videoconferencias.models';
import { ThemeService } from '@core/services/theme';
import { cursoColorFor } from '@intranet-shared/config/curso-colors';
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

	private readonly theme = inject(ThemeService);

	/** Color del curso, el mismo en todos los roles (derivado solo del id). */
	protected readonly color = computed(() => cursoColorFor(this.sala().cursoId, this.theme.isDarkMode()));
	protected readonly iniciales = computed(() => {
		const palabras = this.sala().cursoNombre.split(/\s+/).filter((p) => p.length > 2);
		const base = palabras.length > 1 ? palabras.slice(0, 2).map((p) => p[0]).join('') : (palabras[0] ?? this.sala().cursoNombre).slice(0, 2);
		return base.toUpperCase();
	});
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
