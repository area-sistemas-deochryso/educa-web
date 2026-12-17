import { Injectable } from '@angular/core';

export type MedioKind = 'audio' | 'video';
export type MedioFalla = 'denegado' | 'sin-dispositivo' | 'ocupado' | 'no-disponible';

export type ResultadoMedio = { ok: true; stream: MediaStream } | { ok: false; falla: MedioFalla };

/** Traduce el error de `getUserMedia` a una causa que la persona pueda resolver. */
export function clasificarFalla(err: unknown): MedioFalla {
	switch ((err as { name?: string } | null)?.name) {
		case 'NotAllowedError':
		case 'SecurityError':
			return 'denegado';
		case 'NotFoundError':
		case 'OverconstrainedError':
		case 'DevicesNotFoundError':
			return 'sin-dispositivo';
		case 'NotReadableError':
		case 'AbortError':
		case 'TrackStartError':
			return 'ocupado';
		default:
			return 'no-disponible';
	}
}

const ARTEFACTO: Readonly<Record<MedioKind, { nombre: string; el: string; un: string }>> = {
	audio: { nombre: 'micrófono', el: 'el', un: 'un' },
	video: { nombre: 'cámara', el: 'la', un: 'una' },
};

/** Mensaje para la persona; entrar a la sala nunca depende de que el medio funcione. */
export function mensajeFalla(kind: MedioKind, falla: MedioFalla): string {
	const { nombre, el, un } = ARTEFACTO[kind];
	switch (falla) {
		case 'denegado':
			return `El navegador bloqueó ${el} ${nombre}. Permítelo desde el candado de la barra de direcciones o entra sin ${nombre}.`;
		case 'sin-dispositivo':
			return `No encontramos ${un} ${nombre} en este equipo. Puedes entrar sin ${nombre}.`;
		case 'ocupado':
			return `${el[0].toUpperCase()}${el.slice(1)} ${nombre} está en uso por otra aplicación. Ciérrala o entra sin ${nombre}.`;
		case 'no-disponible':
			return `Este navegador no permite probar ${el} ${nombre} aquí. Puedes activarlo dentro de la sala.`;
	}
}

/** Envoltorio de `getUserMedia`, aparte para poder simularlo en pruebas. */
@Injectable({ providedIn: 'root' })
export class PrejoinMediaService {
	async solicitar(kind: MedioKind): Promise<ResultadoMedio> {
		const medios = typeof navigator === 'undefined' ? undefined : navigator.mediaDevices;
		if (!medios?.getUserMedia) return { ok: false, falla: 'no-disponible' };

		try {
			const stream = await medios.getUserMedia(kind === 'audio' ? { audio: true } : { video: true });
			return { ok: true, stream };
		} catch (err) {
			return { ok: false, falla: clasificarFalla(err) };
		}
	}
}

export function detenerPistas(stream: MediaStream | null): void {
	stream?.getTracks().forEach((t) => t.stop());
}
