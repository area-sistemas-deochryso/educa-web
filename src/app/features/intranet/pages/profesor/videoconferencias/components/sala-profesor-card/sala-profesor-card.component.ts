import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { VideoconferenciaItem } from '@features/intranet/pages/cross-role/videoconferencias/services/videoconferencias.models';
import { ThemeService } from '@core/services/theme';
import { CURSO_TEXT_COLOR, cursoColorFor } from '@intranet-shared/config/curso-colors';
import { EduButton, EduStatusChip, EduToggle } from '@edu-ui';
import { estadoSalaProfesor, formatoMinutos, horaCorta, inicialesCurso } from '../../services/estado-sala-profesor';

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
	private readonly theme = inject(ThemeService);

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
	protected readonly inicio = computed(() => horaCorta(this.sala().horaInicio));
	protected readonly fin = computed(() => horaCorta(this.sala().horaFin));
	protected readonly siglas = computed(() => inicialesCurso(this.sala().cursoNombre));
	protected readonly textoCurso = CURSO_TEXT_COLOR;
	/** Mismo color por curso en todos los roles; reacciona al tema porque lee la señal dentro del template. */
	protected readonly color = computed(() => cursoColorFor(this.sala().cursoId, this.theme.isDarkMode()));
	protected readonly chipLabel = computed(() => {
		const { key, label } = this.estado();
		const min = this.sala().minutosParaInicio;
		return key === 'proxima-hoy' && min != null ? `${label} · en ${formatoMinutos(min)}` : label;
	});
	protected readonly inscritos = computed(() => {
		const n = this.sala().cantidadEstudiantes;
		return `${n} ${n === 1 ? 'estudiante' : 'estudiantes'}`;
	});
	/** Texto de la apertura a estudiantes: el interruptor nunca es lo único que lo dice. */
	protected readonly accesoTexto = computed(() => (this.habilitada() ? 'Sala abierta para estudiantes' : 'Sala cerrada para estudiantes'));
}
