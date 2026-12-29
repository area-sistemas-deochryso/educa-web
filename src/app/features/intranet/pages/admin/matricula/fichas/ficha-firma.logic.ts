// #region Imports
import type { FichaDetalle, FichaFirmaDatos, FichaFirmanteRol } from '@data/models';
import { FICHA_ERROR, FICHA_FIRMA_ERROR } from '@data/models';
// #endregion

export const FIRMANTE_ETIQUETA: Readonly<Record<FichaFirmanteRol, string>> = {
	PADRE: 'Padre',
	MADRE: 'Madre',
	APODERADO: 'Apoderado responsable',
};

/** Forma mínima de un `HttpErrorResponse` del BE. */
export interface ErrorHttpFirma {
	status?: number;
	error?: { errorCode?: string } | null;
}

export interface ResultadoError {
	mensaje: string;
	recargar: boolean;
}

const MENSAJES_POR_CODIGO: Readonly<Record<string, string>> = {
	[FICHA_FIRMA_ERROR.ImagenInvalida]: 'La firma no es una imagen válida. Bórrala, vuelve a firmar y confirma de nuevo.',
	[FICHA_FIRMA_ERROR.FirmanteInvalido]: 'Quien firma ya no está entre los firmantes permitidos. Elige de nuevo quién firma.',
	[FICHA_FIRMA_ERROR.SinSede]: 'La ficha no tiene sede: guárdala con su sede antes de firmar.',
	[FICHA_FIRMA_ERROR.NoEncontrada]: 'Esa firma ya no existe.',
	[FICHA_ERROR.DescartadaReabrirPrimero]: 'La ficha está descartada: reábrela antes de firmarla.',
	[FICHA_ERROR.NoEncontrada]: 'La ficha ya no existe.',
};

const MENSAJE_RED = 'No hubo respuesta del servidor. Revisa tu conexión: la firma sigue en pantalla.';
const MENSAJE_DATOS_CAMBIARON =
	'Los datos de la ficha cambiaron mientras firmabas. Se volvieron a cargar: revísalos y firma de nuevo.';
const MENSAJE_GENERICO = 'No se pudo registrar la firma. Intenta de nuevo.';

/** Nunca el texto crudo del servidor (INV-PG21): mensaje en español por `errorCode`, si no por status. */
export function mensajeDeErrorFirma(err: ErrorHttpFirma | null | undefined): ResultadoError {
	if (!err) return { mensaje: MENSAJE_GENERICO, recargar: false };
	if (err.status === 0) return { mensaje: MENSAJE_RED, recargar: false };
	const codigo = err.error?.errorCode;
	// 409: los datos o el texto cambiaron desde el GET, o hubo un guardado simultáneo: se vuelve a mostrar.
	if (codigo === FICHA_FIRMA_ERROR.DatosCambiaron || err.status === 409) {
		return { mensaje: MENSAJE_DATOS_CAMBIARON, recargar: true };
	}
	if (err.status === 429) return { mensaje: 'Hay muchas operaciones seguidas. Espera un momento e inténtalo de nuevo.', recargar: false };
	if (err.status === 403) return { mensaje: 'No tienes permiso para firmar fichas.', recargar: false };
	return { mensaje: (codigo && MENSAJES_POR_CODIGO[codigo]) || MENSAJE_GENERICO, recargar: false };
}

/** Mensaje al cargar la pantalla o ver una firma congelada (lectura). */
export function mensajeDeErrorLectura(err: ErrorHttpFirma | null | undefined): string {
	if (err?.status === 0) return MENSAJE_RED;
	const codigo = err?.error?.errorCode;
	return (codigo && MENSAJES_POR_CODIGO[codigo]) || 'No se pudo cargar. Revisa tu conexión y pulsa Reintentar; si sigue, avisa a sistemas.';
}

export type MotivoSinFirma = 'sede' | 'sin-firmantes' | 'descartada' | null;

/** Por qué no se puede capturar una firma ahora. `sede` primero: arreglarlo suele habilitar al resto. */
export function motivoSinFirma(firma: FichaFirmaDatos | null, ficha: FichaDetalle | null): MotivoSinFirma {
	if (!firma) return null;
	if (ficha?.situacion === 'DESCARTADO') return 'descartada';
	if (firma.faltaSede) return 'sede';
	if (firma.firmantes.length === 0) return 'sin-firmantes';
	return null;
}

/** Confirmar exige trazo, quién firma, que quien firma siga permitido y que no haya otro envío en curso. */
export function puedeConfirmar(p: {
	hayTrazo: boolean;
	firmante: FichaFirmanteRol | null;
	firma: FichaFirmaDatos | null;
	enviando: boolean;
	motivo: MotivoSinFirma;
}): boolean {
	if (p.enviando || !p.hayTrazo || p.motivo !== null || p.firmante === null || p.firma === null) return false;
	return p.firma.firmantes.some((f) => f.rol === p.firmante);
}

/** Con un solo firmante posible se preselecciona; con varios, la persona elige. */
export function firmanteInicial(firma: FichaFirmaDatos): FichaFirmanteRol | null {
	return firma.firmantes.length === 1 ? firma.firmantes[0].rol : null;
}

/**
 * Tras firmar como uno, la pantalla queda lista para el otro: se elige al primer firmante que aún no firmó. Si todos
 * firmaron se conserva a quien estaba elegido (puede «firmar de nuevo»), siempre que siga siendo firmante permitido.
 */
export function siguienteFirmante(firma: FichaFirmaDatos, actual: FichaFirmanteRol | null): FichaFirmanteRol | null {
	const pendiente = firma.firmantes.find((f) => !f.firmada);
	if (pendiente) return pendiente.rol;
	return firma.firmantes.some((f) => f.rol === actual) ? actual : firmanteInicial(firma);
}

/** «Firmó» / «Falta firmar» por firmante (cada uno firma por separado; basta una firma para dejar la ficha firmada). */
export const textoEstadoFirmante = (firmada: boolean): string => (firmada ? 'Firmó' : 'Falta firmar');

/** Resumen corto de la ficha para que quien firma sepa qué está aceptando. Sin documentos (INV-PG21). */
export interface LineaResumen {
	etiqueta: string;
	valor: string;
}

export function resumenDeFicha(f: FichaDetalle): LineaResumen[] {
	const nombre = [f.apellidoPaterno, f.apellidoMaterno].filter(Boolean).join(' ');
	const nombreCompleto = `${nombre}, ${f.nombres}`.trim();
	const persona = (p: FichaDetalle['padre']): string =>
		p ? [p.apellidoPaterno, p.apellidoMaterno].filter(Boolean).join(' ') + `, ${p.nombres}` : 'No registrado';
	const lineas: LineaResumen[] = [
		{ etiqueta: 'Alumno', valor: nombreCompleto },
		{ etiqueta: 'Año', valor: `${f.anio}${f.periodo === 'VERANO' ? ' (verano)' : ''}` },
		{ etiqueta: 'Grado', valor: f.grado ?? 'Sin grado' },
		{ etiqueta: 'Sede', valor: f.sede ?? 'Sin sede' },
		{ etiqueta: 'Padre', valor: persona(f.padre) },
		{ etiqueta: 'Madre', valor: persona(f.madre) },
	];
	return lineas;
}

/** Fecha legible `dd/mm/aaaa hh:mm` en hora local. */
export function fechaCorta(iso: string): string {
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return iso;
	const p = (n: number): string => String(n).padStart(2, '0');
	return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/**
 * Entre intentos de exportar a menor escala, devuelve el primer PNG que cabe en `maxBytes`. `render(escala)` genera el
 * PNG a esa escala (1 = tamaño del lienzo). `null` si ninguno cabe: el servidor rechazaría la imagen.
 */
export const ESCALAS_EXPORTACION: readonly number[] = [1, 0.75, 0.5, 0.35, 0.25];

export async function primerPngQueCabe(
	render: (escala: number) => Promise<Blob | null>,
	maxBytes: number,
	escalas: readonly number[] = ESCALAS_EXPORTACION,
): Promise<Blob | null> {
	for (const escala of escalas) {
		const blob = await render(escala);
		if (blob && blob.size > 0 && blob.size <= maxBytes) return blob;
	}
	return null;
}
