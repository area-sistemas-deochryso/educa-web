import { environment } from '@config';

export interface VideoPromo {
	id: number;
	titulo: string;
	duracionSeg: number;
	archivo: string;
	/** Última fecha (inclusive, YYYY-MM-DD) en que el video se muestra. Sin valor = siempre vigente. */
	vigenteHasta?: string;
}

function video(id: number, titulo: string, duracionSeg: number, vigenteHasta?: string): VideoPromo {
	return { id, titulo, duracionSeg, archivo: `${id}.mp4`, vigenteHasta };
}

const V1 = video(1, 'Tour del colegio', 54);
const V2 = video(2, 'Asistencia biométrica', 38);
const V3 = video(3, 'Desfile', 149);
const V4 = video(4, 'Gincana', 131);
const V5 = video(5, 'Show de talentos', 250);
const V6 = video(6, 'Festidanza', 216);
const V7 = video(7, 'Detengamos el bullying', 19);
const V8 = video(8, 'El celular en el colegio', 63);
const V9 = video(9, 'El uniforme escolar', 36);

// El video 10 (villa navideña) queda apagado a propósito: promete entrada, premios y degustaciones gratis y solo hay
// datos de una edición. Se agrega a una lista cuando la dirección confirme que la oferta se repite.

/** Videos de la pantalla de la ficha de inscripción. */
export const VIDEOS_FICHA: VideoPromo[] = [V1, V2, V3, V4, V5, V6];

/** Videos de la pantalla de firma (orden fijo: celular, uniforme, bullying). */
export const VIDEOS_FIRMA: VideoPromo[] = [V8, V9, V7];

/** URL del archivo, a partir de la base configurable del environment. */
export function videoSrc(v: VideoPromo): string {
	const base = environment.matriculaVideosBaseUrl.replace(/\/+$/, '');
	return `${base}/${v.archivo}`;
}

function aIsoLocal(d: Date): string {
	const mm = String(d.getMonth() + 1).padStart(2, '0');
	const dd = String(d.getDate()).padStart(2, '0');
	return `${d.getFullYear()}-${mm}-${dd}`;
}

/** Quita los videos vencidos (`vigenteHasta` anterior a hoy). Pura: `hoy` se inyecta para poder probarla. */
export function filtrarVigentes(lista: readonly VideoPromo[], hoy: Date = new Date()): VideoPromo[] {
	const hoyIso = aIsoLocal(hoy);
	return lista.filter((v) => !v.vigenteHasta || v.vigenteHasta >= hoyIso);
}

/** Formatea segundos como m:ss. */
export function formatearDuracion(seg: number): string {
	const m = Math.floor(seg / 60);
	const s = Math.round(seg % 60);
	return `${m}:${String(s).padStart(2, '0')}`;
}
