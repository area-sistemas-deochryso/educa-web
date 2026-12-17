import type { EduStatusTone } from '@edu-ui';
import type { VideoconferenciaItem } from '@features/intranet/pages/cross-role/videoconferencias/services/videoconferencias.models';

export type EstadoSalaKey = 'disponible' | 'esperando' | 'hoy' | 'terminada' | 'proxima';

export interface EstadoSalaEstudiante {
	readonly key: EstadoSalaKey;
	/** Texto del chip: el significado del estado (el color solo lo refuerza). */
	readonly label: string;
	/** Motivo en una frase, visible donde no hay botón «Unirme». */
	readonly motivo: string;
	readonly tone: EduStatusTone;
	readonly icon: string;
	readonly puedeUnirse: boolean;
	readonly orden: number;
}

type DatosServidor = Pick<VideoconferenciaItem, 'salaAbierta' | 'momentoHoy'>;

const ESTADOS: Readonly<Record<EstadoSalaKey, Omit<EstadoSalaEstudiante, 'key'>>> = {
	disponible: { label: 'Disponible ahora', motivo: 'La sala está abierta.', tone: 'success', icon: 'pi pi-video', puedeUnirse: true, orden: 0 },
	esperando: {
		label: 'Esperando al profesor',
		motivo: 'La clase ya empezó, pero tu profesor aún no abre la sala.',
		tone: 'warn',
		icon: 'pi pi-hourglass',
		puedeUnirse: false,
		orden: 1,
	},
	hoy: {
		label: 'Hoy',
		motivo: 'La sala se abre cuando empiece la clase y tu profesor la habilite.',
		tone: 'info',
		icon: 'pi pi-clock',
		puedeUnirse: false,
		orden: 2,
	},
	terminada: { label: 'Terminó hoy', motivo: 'La clase de hoy ya terminó.', tone: 'neutral', icon: 'pi pi-check-circle', puedeUnirse: false, orden: 3 },
	proxima: {
		label: 'Próxima clase',
		motivo: 'La sala se abre el día de la clase, cuando tu profesor la habilite.',
		tone: 'neutral',
		icon: 'pi pi-calendar',
		puedeUnirse: false,
		orden: 4,
	},
};

/**
 * Estado de una sala para el estudiante. Sale solo de lo que decidió el servidor (`salaAbierta`, `momentoHoy`):
 * el reloj del navegador no interviene. El acceso real lo valida el servidor al pedir el token.
 */
export function estadoSalaEstudiante(item: DatosServidor): EstadoSalaEstudiante {
	const key = claveEstado(item);
	return { key, ...ESTADOS[key] };
}

function claveEstado(item: DatosServidor): EstadoSalaKey {
	if (item.salaAbierta) return 'disponible';
	switch (item.momentoHoy) {
		case 'en_curso':
			return 'esperando';
		case 'proxima':
			return 'hoy';
		case 'terminada':
			return 'terminada';
		default:
			return 'proxima';
	}
}

/** Disponibles primero, luego esperando, hoy, terminadas y el resto; dentro de cada grupo por día y hora. */
export function ordenarSalas(items: readonly VideoconferenciaItem[]): VideoconferenciaItem[] {
	return [...items].sort(
		(a, b) =>
			estadoSalaEstudiante(a).orden - estadoSalaEstudiante(b).orden ||
			a.diaSemana - b.diaSemana ||
			a.horaInicio.localeCompare(b.horaInicio) ||
			a.cursoNombre.localeCompare(b.cursoNombre, 'es'),
	);
}

/** «08:30:00» → «08:30». */
export function horaCorta(hora: string): string {
	return hora.slice(0, 5);
}
