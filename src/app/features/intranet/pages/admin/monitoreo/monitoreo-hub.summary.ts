// #region Imports
import type { ConclusionTone } from '@shared/components';

import { BadgeLevel, HubBadgeKey, HubBadges, HubExtras } from './models/monitoreo-hub-badges.models';
import type { DomainTile } from './monitoreo-hub.catalog';
// #endregion

// #region Tipos
export interface HubIndicator {
	key: HubBadgeKey;
	level: BadgeLevel;
	/** Pendiente: «cifra · nombre». En orden: frase corta. */
	title: string;
	/** Cifra que solo informa (bajo el umbral): no se presenta como «en orden» con check. */
	informative: boolean;
	detail: string | null;
	/** Nombre de la página que se abre. */
	page: string;
	route: string;
	icon: string;
	queryParams: { from: 'hub'; level?: string };
}

export interface HubConclusion {
	tone: ConclusionTone;
	conclusion: string;
	explanation: string | null;
}

interface IndicatorContext {
	extras: HubExtras;
	/** `false` cuando el aviso de riesgo de bloqueo ya muestra el contador de la hora. */
	showHourlyCount: boolean;
}
// #endregion

// #region Orden por gravedad
const LEVEL_ORDER: Record<BadgeLevel, number> = { critical: 0, warn: 1, unknown: 2, ok: 3 };

/** A igual nivel: primero lo que deja correos sin salir, después lo que espera revisión. */
const KEY_ORDER: Record<HubBadgeKey, number> = {
	dashboard: 0,
	bandeja: 1,
	errores: 2,
	diagnostico: 3,
	reportes: 4,
	blacklist: 5,
	rateLimit: 6,
};
// #endregion

// #region Textos
function plural(n: number, one: string, many: string): string {
	return `${n} ${n === 1 ? one : many}`;
}

/** Comparación de lo fechado hoy contra lo fechado en todo el día de ayer. */
function deltaText(delta: number | null | undefined): string | null {
	if (delta === null || delta === undefined || delta === 0) return null;
	return `Los de hoy: ${Math.abs(delta)} ${delta > 0 ? 'más' : 'menos'} que en todo el día de ayer.`;
}

function join(...parts: (string | null)[]): string | null {
	return parts.filter(Boolean).join(' ') || null;
}

function describeIndicator(
	key: HubBadgeKey,
	level: BadgeLevel,
	n: number,
	{ extras, showHourlyCount }: IndicatorContext,
): Pick<HubIndicator, 'title' | 'detail'> {
	const pending = level === 'critical' || level === 'warn';
	switch (key) {
		case 'bandeja': {
			if (!pending) {
				return {
					title:
						n === 0
							? 'Correos de hoy sin pendientes ni fallos'
							: `${plural(n, 'correo de hoy pendiente', 'correos de hoy pendientes')} o con fallo`,
					detail: null,
				};
			}
			const o = extras.outbox;
			const history = o
				? `${o.timeWindowLabel ?? 'Histórico completo'}: ${o.enviados} enviados, ${o.pendientes} pendientes, ${o.fallidos} fallidos.`
				: null;
			return {
				title: `${n} · Correos pendientes o fallidos`,
				detail: join('De hoy.', deltaText(extras.deltas?.bandeja), history),
			};
		}
		case 'dashboard': {
			if (!pending) return { title: 'Envío sin riesgo de bloqueo en esta hora', detail: null };
			const d = showHourlyCount ? extras.deferFail : null;
			const name = level === 'critical' ? 'Envío de correos bloqueado' : 'Envío cerca de ser bloqueado';
			return {
				title: d ? `${d.current} · ${name}` : name,
				detail: d ? `Fallos en la hora actual, de ${d.threshold} permitidos.` : 'En la hora actual.',
			};
		}
		case 'diagnostico':
			if (n === 0) return { title: 'Sin direcciones candidatas a bloqueo', detail: null };
			if (!pending) {
				return { title: plural(n, 'dirección candidata a bloqueo', 'direcciones candidatas a bloqueo'), detail: null };
			}
			return { title: `${n} · Direcciones candidatas a bloqueo`, detail: 'Conviene revisarlas antes de que se bloqueen.' };
		case 'blacklist':
			if (pending) return { title: `${n} · Direcciones bloqueadas`, detail: 'Ya no reciben avisos.' };
			return {
				title: n === 0 ? 'Sin direcciones bloqueadas' : plural(n, 'dirección bloqueada', 'direcciones bloqueadas'),
				detail: null,
			};
		case 'errores':
			if (!pending) return { title: 'Sin errores pendientes de revisión', detail: null };
			return {
				title: `${n} · Errores sin revisar`,
				detail: join('Grupos de errores, total acumulado.', deltaText(extras.deltas?.errores)),
			};
		case 'reportes': {
			const inProgress = extras.reportesEnProgreso;
			const detail = inProgress ? `${inProgress} en progreso.` : null;
			if (!pending) return { title: 'Sin reportes de usuarios por revisar', detail };
			return { title: `${n} · Reportes de usuarios`, detail: join('Sin revisar.', detail) };
		}
		case 'rateLimit':
			if (!pending) return { title: 'Sin peticiones rechazadas por límite en la última hora', detail: null };
			return { title: `${n} · Peticiones rechazadas por límite`, detail: 'En la última hora.' };
	}
}
// #endregion

// #region Builders puros
/** Un indicador por cada página (ya filtrada por permisos) que tiene métrica, ordenados por gravedad. */
export function buildIndicators(
	tiles: DomainTile[],
	badges: HubBadges,
	extras: HubExtras,
	options: { showHourlyCount: boolean },
): HubIndicator[] {
	return tiles
		.flatMap((tile): HubIndicator[] => {
			const key = tile.badgeKey;
			if (!key) return [];
			const { level, count } = badges[key];
			const texts =
				level === 'unknown'
					? { title: `${tile.label}: sin datos`, detail: 'No se pudo cargar este indicador.' }
					: describeIndicator(key, level, count ?? 0, { extras, ...options });
			const queryParams: HubIndicator['queryParams'] = { from: 'hub' };
			if (level === 'critical' || level === 'warn') queryParams.level = level;
			const informative = level === 'ok' && (count ?? 0) > 0;
			return [{ key, level, informative, ...texts, page: tile.label, route: tile.route, icon: tile.icon, queryParams }];
		})
		.sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] || KEY_ORDER[a.key] - KEY_ORDER[b.key]);
}

export function buildConclusion(indicators: HubIndicator[], loading: boolean): HubConclusion {
	const count = (level: BadgeLevel) => indicators.filter((i) => i.level === level).length;
	const critical = count('critical');
	const warn = count('warn');
	const unknown = indicators.filter((i) => i.level === 'unknown');
	const nothingLoaded = unknown.length === indicators.length;

	if (indicators.length === 0) {
		return {
			tone: 'neutral',
			conclusion: 'No hay indicadores automáticos para tus accesos',
			explanation: 'Entra a cada página para revisar su estado.',
		};
	}
	if (loading && nothingLoaded) {
		return { tone: 'neutral', conclusion: 'Cargando el estado del sistema…', explanation: null };
	}

	const missing = unknown.length > 0 ? `Sin datos de: ${unknown.map((i) => i.page).join(', ')}.` : null;

	if (critical + warn > 0) {
		const parts: string[] = [];
		if (critical > 0) parts.push(plural(critical, 'asunto urgente', 'asuntos urgentes'));
		if (warn > 0) {
			parts.push(critical > 0 ? `${warn} por revisar` : plural(warn, 'asunto por revisar', 'asuntos por revisar'));
		}
		// Solo se afirma algo del envío cuando su indicador cargó y está en orden.
		const sendingOk = indicators.some((i) => i.key === 'dashboard' && i.level === 'ok');
		return {
			tone: critical > 0 ? 'critical' : 'warn',
			conclusion: `${parts.join(' y ')}.${sendingOk ? ' El envío no tiene riesgo de bloqueo en esta hora.' : ''}`,
			explanation: missing,
		};
	}
	if (nothingLoaded) {
		return { tone: 'unknown', conclusion: 'Sin datos del estado del sistema', explanation: 'Vuelve a actualizar en un momento.' };
	}
	if (missing) {
		return { tone: 'unknown', conclusion: 'Sin alertas en lo que cargó, pero faltan datos', explanation: missing };
	}
	return {
		tone: 'ok',
		conclusion: 'Nada urgente en los indicadores revisados',
		explanation: 'Las páginas sin indicador no entran en este resumen.',
	};
}
// #endregion
