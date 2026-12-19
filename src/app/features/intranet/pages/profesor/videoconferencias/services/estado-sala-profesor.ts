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
	'en-curso': { label: 'Disponible ahora', tone: 'success', icon: 'pi pi-video', orden: 0 },
	'proxima-hoy': { label: 'Próxima', tone: 'info', icon: 'pi pi-clock', orden: 1 },
	terminada: { label: 'Terminada', tone: 'neutral', icon: 'pi pi-check-circle', orden: 2 },
	'otro-dia': { label: 'Fuera de horario', tone: 'warn', icon: 'pi pi-calendar', orden: 3 },
};

/**
 * Estado de una sala para el profesor. El momento de la clase («hoy», «en curso») lo da el servidor (`momentoHoy`).
 * La entrada del moderador tiene una gracia (±{@link MODERATOR_GRACE_MINUTES} min) que el DTO no trae: solo ese
 * borde usa el reloj del navegador, como pista visual. El acceso real lo valida el servidor al pedir el token.
 */
export function estadoSalaProfesor(item: DatosServidor, now: Date = new Date()): EstadoSalaProfesor {
	const enCurso = item.momentoHoy === 'en_curso';
	const puedeEntrar = enCurso || (item.momentoHoy != null && estaDentroDeVentana(item, MODERATOR_GRACE_MINUTES, now));
	// «Disponible ahora» cubre toda la ventana de entrada (gracia incluida): chip y botón no se contradicen.
	const key = puedeEntrar ? 'en-curso' : claveEstado(item);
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

/** Etiquetas cortas de los días de la semana (1 = lunes, como `diaSemana` del servidor). */
export const DIAS_CORTOS: Readonly<Record<number, string>> = { 1: 'Lun', 2: 'Mar', 3: 'Mié', 4: 'Jue', 5: 'Vie', 6: 'Sáb', 7: 'Dom' };

/** Día de hoy según el servidor (`diaActual`); sin él, el de cualquier sala con `momentoHoy`; `null` si no hay dato. */
export function diaDeHoy(items: readonly VideoconferenciaItem[]): number | null {
	return items.find((i) => i.diaActual != null)?.diaActual ?? items.find((i) => i.momentoHoy != null)?.diaSemana ?? null;
}

/** «80» → «1 h 20 min»; «45» → «45 min». Solo da formato a los minutos que calcula el servidor. */
export function formatoMinutos(minutos: number): string {
	const total = Math.max(0, Math.round(minutos));
	const h = Math.floor(total / 60);
	const m = total % 60;
	if (h === 0) return `${m} min`;
	return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** Texto de espera de la clase de hoy («en 1 h 20 min», «termina en 15 min»); `null` si el servidor no trae los minutos. */
export function textoEspera(item: Pick<VideoconferenciaItem, 'momentoHoy' | 'minutosParaInicio' | 'minutosParaFin'>): string | null {
	if (item.momentoHoy === 'proxima' && item.minutosParaInicio != null) return `Comienza en ${formatoMinutos(item.minutosParaInicio)}`;
	if (item.momentoHoy === 'en_curso' && item.minutosParaFin != null) return `Termina en ${formatoMinutos(item.minutosParaFin)}`;
	return null;
}

/** Subtítulo de la sala: grado/sección y año del servidor; sin ellos, la descripción del salón. */
export function subtituloSala(item: Pick<VideoconferenciaItem, 'salonDescripcion' | 'gradoSeccionDescripcion' | 'anio'>): string {
	const grado = item.gradoSeccionDescripcion || item.salonDescripcion;
	return item.anio != null ? `${grado} · ${item.anio}` : grado;
}

/** Salas de un día, por hora de inicio. */
export function salasDelDia(items: readonly VideoconferenciaItem[], dia: number): VideoconferenciaItem[] {
	return items
		.filter((i) => i.diaSemana === dia)
		.sort((a, b) => a.horaInicio.localeCompare(b.horaInicio) || a.cursoNombre.localeCompare(b.cursoNombre, 'es'));
}
const TITULOS = /^(prof(esor|esora|\.)?|profa\.?|dr\.?|dra\.?|lic\.?|sr\.?|sra\.?)$/i;
const PARTICULAS = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e', 'en']);

/** Dos letras para el avatar del curso: «Matemática» → MA, «Ciencia y Tecnología» → CT. */
export function inicialesCurso(texto: string | null | undefined): string {
	const palabras = (texto ?? '').split(/\s+/).filter((p) => p.length > 0 && !TITULOS.test(p) && !PARTICULAS.has(p.toLowerCase()));
	if (palabras.length === 0) return '·';
	if (palabras.length === 1) return palabras[0].slice(0, 2).toUpperCase();
	return (palabras[0][0] + palabras[1][0]).toUpperCase();
}
