import type { EduStatusTone } from '@edu-ui';
import type { VideoconferenciaItem } from '@features/intranet/pages/cross-role/videoconferencias/services/videoconferencias.models';
import { MODERATOR_GRACE_MINUTES, estaDentroDeVentana } from '@features/intranet/pages/cross-role/videoconferencias/services/videoconferencias.window.utils';

export type EstadoSalaProfesorKey = 'en-curso' | 'proxima-hoy' | 'terminada' | 'otro-dia';

export interface EstadoSalaProfesor {
	readonly key: EstadoSalaProfesorKey;
	/** Texto del chip: el significado del estado (el color solo lo refuerza). */
	readonly label: string;
	readonly tone: EduStatusTone;
	readonly icon: string;
	/** Pista para ofrecer «Unirme»: el servidor decide de verdad al pedir el token. */
	readonly puedeEntrar: boolean;
	/** La clase no está en curso según el servidor: abrir la sala a estudiantes exige motivo. */
	readonly fueraDeClase: boolean;
	readonly orden: number;
}

type DatosServidor = Pick<VideoconferenciaItem, 'momentoHoy' | 'diaSemana' | 'horaInicio' | 'horaFin'>;

const ESTADOS: Readonly<Record<EstadoSalaProfesorKey, Pick<EstadoSalaProfesor, 'label' | 'tone' | 'icon' | 'orden'>>> = {
	'en-curso': { label: 'Clase en curso', tone: 'success', icon: 'pi pi-video', orden: 0 },
	'proxima-hoy': { label: 'Hoy más tarde', tone: 'info', icon: 'pi pi-clock', orden: 1 },
	terminada: { label: 'Terminó hoy', tone: 'neutral', icon: 'pi pi-check-circle', orden: 2 },
	'otro-dia': { label: 'Otro día', tone: 'neutral', icon: 'pi pi-calendar', orden: 3 },
};

/**
 * Estado de una sala para el profesor. El momento de la clase («hoy», «en curso») lo da el servidor (`momentoHoy`).
 * La entrada del moderador tiene una gracia (±{@link MODERATOR_GRACE_MINUTES} min) que el DTO no trae: solo ese
 * borde usa el reloj del navegador, como pista visual. El acceso real lo valida el servidor al pedir el token.
 */
export function estadoSalaProfesor(item: DatosServidor, now: Date = new Date()): EstadoSalaProfesor {
	const key = claveEstado(item);
	const enCurso = item.momentoHoy === 'en_curso';
	const puedeEntrar = enCurso || (item.momentoHoy != null && estaDentroDeVentana(item, MODERATOR_GRACE_MINUTES, now));
	return { key, ...ESTADOS[key], puedeEntrar, fueraDeClase: !enCurso };
}

function claveEstado(item: Pick<VideoconferenciaItem, 'momentoHoy'>): EstadoSalaProfesorKey {
	switch (item.momentoHoy) {
		case 'en_curso':
			return 'en-curso';
		case 'proxima':
			return 'proxima-hoy';
		case 'terminada':
			return 'terminada';
		default:
			return 'otro-dia';
	}
}

/** Clase en curso primero, luego lo que falta hoy, lo terminado y el resto; dentro de cada grupo por día y hora. */
export function ordenarSalasProfesor(items: readonly VideoconferenciaItem[]): VideoconferenciaItem[] {
	return [...items].sort(
		(a, b) =>
			estadoSalaProfesor(a).orden - estadoSalaProfesor(b).orden ||
			a.diaSemana - b.diaSemana ||
			a.horaInicio.localeCompare(b.horaInicio) ||
			a.cursoNombre.localeCompare(b.cursoNombre, 'es'),
	);
}

/** Salas con clase hoy (en curso, próxima o terminada), según el servidor. */
export function salasDeHoy(items: readonly VideoconferenciaItem[]): VideoconferenciaItem[] {
	return items.filter((i) => i.momentoHoy != null);
}

/** «08:30:00» → «08:30». */
export function horaCorta(hora: string): string {
	return hora.slice(0, 5);
}
