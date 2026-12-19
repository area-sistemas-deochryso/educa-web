import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { VideoconferenciaItem } from '@features/intranet/pages/cross-role/videoconferencias/services/videoconferencias.models';
import { EduButton, EduStatusChip, EduToggle } from '@edu-ui';
import { estadoSalaProfesor, horaCorta } from '../../services/estado-sala-profesor';

/** Una sala (un horario) del profesor: estado de la clase, si está abierta a estudiantes y cómo entrar. */
@Component({
	selector: 'app-sala-profesor-card',
	standalone: true,
	imports: [FormsModule, DatePipe, EduButton, EduStatusChip, EduToggle],
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './sala-profesor-card.component.html',
	styleUrl: './sala-profesor-card.component.scss',
})
export class SalaProfesorCardComponent {
	readonly sala = input.required<VideoconferenciaItem>();
	/** Valor del interruptor: el servidor manda, salvo mientras el profesor completa el diálogo de apertura. */
	readonly habilitada = input.required<boolean>();
	readonly guardando = input(false);
	/** Referencia de hora para la pista de entrada (la inyecta la página; el servidor decide al entrar). */
	readonly ahora = input<Date>(new Date());

	readonly unirse = output<VideoconferenciaItem>();
	readonly excepcion = output<VideoconferenciaItem>();
	readonly cambiarHabilitacion = output<{ sala: VideoconferenciaItem; habilitada: boolean }>();

	protected readonly estado = computed(() => estadoSalaProfesor(this.sala(), this.ahora()));
	protected readonly horario = computed(() => {
		const s = this.sala();
		return `${s.diaSemanaDescripcion}, ${horaCorta(s.horaInicio)} – ${horaCorta(s.horaFin)}`;
	});
	protected readonly inscritos = computed(() => {
		const n = this.sala().cantidadEstudiantes;
		return `${n} ${n === 1 ? 'estudiante inscrito' : 'estudiantes inscritos'}`;
	});
	/** Texto de la apertura a estudiantes: el interruptor nunca es lo único que lo dice. */
	protected readonly accesoTexto = computed(() => (this.habilitada() ? 'Abierta para estudiantes' : 'Cerrada para estudiantes'));
}
