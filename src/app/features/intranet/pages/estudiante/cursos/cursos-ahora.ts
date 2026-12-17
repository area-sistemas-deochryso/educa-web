/** Perú no tiene horario de verano: el desfase con UTC es fijo. */
const LIMA_UTC_OFFSET_MIN = -5 * 60;

/** Dónde está «ahora» en la semana escolar: día (1 = lunes … 7 = domingo) y minutos desde medianoche. */
export interface AhoraEscolar {
	dia: number;
	minutos: number;
}

/**
 * Convierte el instante que entrega `GET /api/ServerTime` (UTC) a día y hora de Lima.
 * El reloj es el del servidor; el navegador solo lo hace avanzar entre consultas.
 */
export function ahoraEscolar(serverMs: number): AhoraEscolar | null {
	if (!Number.isFinite(serverMs)) return null;
	const lima = new Date(serverMs + LIMA_UTC_OFFSET_MIN * 60_000);
	const diaJs = lima.getUTCDay();
	return { dia: diaJs === 0 ? 7 : diaJs, minutos: lima.getUTCHours() * 60 + lima.getUTCMinutes() };
}
