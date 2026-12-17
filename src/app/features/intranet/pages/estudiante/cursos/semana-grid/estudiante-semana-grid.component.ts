import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { DAY_START_MINUTES, timeToMinutes } from '@intranet-shared/helpers';
import type { HorarioProfesorDto } from '@features/intranet/pages/estudiante/models';
import type { AhoraEscolar } from '../cursos-ahora';

const PX_POR_HORA = 72;
const HORA_FIN_MIN = 12;
const DIAS = [
	{ valor: 1, etiqueta: 'Lunes', corta: 'Lun' },
	{ valor: 2, etiqueta: 'Martes', corta: 'Mar' },
	{ valor: 3, etiqueta: 'Miércoles', corta: 'Mié' },
	{ valor: 4, etiqueta: 'Jueves', corta: 'Jue' },
	{ valor: 5, etiqueta: 'Viernes', corta: 'Vie' },
];

/**
 * Horario semanal del estudiante. La línea de «ahora» se coloca con la hora del servidor
 * (`ahora`); sin ella no se dibuja: no se sustituye por la del navegador.
 */
@Component({
	selector: 'app-estudiante-semana-grid',
	standalone: true,
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './estudiante-semana-grid.component.html',
	styleUrl: './estudiante-semana-grid.component.scss',
})
export class EstudianteSemanaGridComponent {
	readonly horarios = input.required<readonly HorarioProfesorDto[]>();
	readonly colores = input<ReadonlyMap<number, string>>(new Map());
	readonly ahora = input<AhoraEscolar | null>(null);
	readonly abrir = output<HorarioProfesorDto>();

	protected readonly dias = DIAS;
	protected readonly pxPorHora = PX_POR_HORA;

	protected readonly horas = computed(() => {
		const fin = Math.max(HORA_FIN_MIN, ...this.horarios().map((h) => Math.ceil(timeToMinutes(h.horaFin) / 60)));
		const inicio = DAY_START_MINUTES / 60;
		return Array.from({ length: fin - inicio + 1 }, (_, i) => inicio + i);
	});
	protected readonly alto = computed(() => (this.horas().length - 1) * PX_POR_HORA);

	protected readonly columnas = computed(() =>
		DIAS.map((dia) => ({
			...dia,
			bloques: this.horarios()
				.filter((h) => h.diaSemana === dia.valor)
				.map((h) => ({
					horario: h,
					top: ((timeToMinutes(h.horaInicio) - DAY_START_MINUTES) / 60) * PX_POR_HORA,
					alto: ((timeToMinutes(h.horaFin) - timeToMinutes(h.horaInicio)) / 60) * PX_POR_HORA,
					color: this.colores().get(h.cursoId) ?? 'var(--primary-color)',
				})),
		})),
	);

	/** Posición de la línea de «ahora» dentro de la rejilla, solo si cae en el eje de tiempo. */
	protected readonly lineaAhora = computed(() => {
		const ahora = this.ahora();
		if (!ahora) return null;
		const top = ((ahora.minutos - DAY_START_MINUTES) / 60) * PX_POR_HORA;
		return top >= 0 && top <= this.alto() ? { dia: ahora.dia, top } : null;
	});

	protected etiquetaHora(hora: number): string {
		return `${String(hora).padStart(2, '0')}:00`;
	}
}
