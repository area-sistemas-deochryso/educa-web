import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { VideoconferenciaItem } from '@features/intranet/pages/cross-role/videoconferencias/services/videoconferencias.models';
import { EduButton, EduToggle } from '@edu-ui';
import { horaCorta, textoEspera } from '../../services/estado-sala-profesor';

/** Tarjeta principal: la clase de hoy a la que el profesor puede entrar ahora, con su apertura a estudiantes. */
@Component({
	selector: 'app-sala-profesor-hero',
	standalone: true,
	imports: [FormsModule, DatePipe, EduButton, EduToggle],
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './sala-profesor-hero.component.html',
	styleUrl: './sala-profesor-hero.component.scss',
})
export class SalaProfesorHeroComponent {
	readonly sala = input.required<VideoconferenciaItem>();
	readonly habilitada = input.required<boolean>();
	readonly guardando = input(false);

	readonly unirse = output<VideoconferenciaItem>();
	readonly cambiarHabilitacion = output<{ sala: VideoconferenciaItem; habilitada: boolean }>();

	protected readonly horario = computed(() => `${horaCorta(this.sala().horaInicio)} – ${horaCorta(this.sala().horaFin)}`);
	protected readonly espera = computed(() => {
		const texto = textoEspera(this.sala());
		return texto ? texto.charAt(0).toLowerCase() + texto.slice(1) : null;
	});
	protected readonly inscritos = computed(() => {
		const n = this.sala().cantidadEstudiantes;
		return `${n} ${n === 1 ? 'estudiante' : 'estudiantes'}`;
	});
	protected readonly accesoTexto = computed(() => (this.habilitada() ? 'Sala abierta para estudiantes' : 'Sala cerrada para estudiantes'));
}
