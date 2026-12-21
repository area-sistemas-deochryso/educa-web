import { describe, expect, it } from 'vitest';

import {
	BadgeLevel,
	HubBadgeKey,
	HubBadges,
	initialHubBadges,
	initialHubExtras,
} from './models/monitoreo-hub-badges.models';
import { DOMAINS } from './monitoreo-hub.catalog';
import { buildConclusion, buildIndicators } from './monitoreo-hub.summary';

// #region Helpers
const TILES = DOMAINS.flatMap((d) => d.tiles);

function badges(levels: Partial<Record<HubBadgeKey, [BadgeLevel, number]>>, fallback: BadgeLevel = 'ok'): HubBadges {
	const result = initialHubBadges();
	for (const tile of TILES) {
		const key = tile.badgeKey;
		if (!key) continue;
		const [level, count] = levels[key] ?? [fallback, 0];
		result[key] = { level, count, label: '' };
	}
	return result;
}

const build = (b: HubBadges, extras = initialHubExtras(), showHourlyCount = true) =>
	buildIndicators(TILES, b, extras, { showHourlyCount });
// #endregion

describe('buildIndicators', () => {
	it('ordena por gravedad y deja solo páginas con métrica', () => {
		const result = build(badges({ reportes: ['warn', 1], errores: ['critical', 98], blacklist: ['warn', 20] }));

		expect(result.slice(0, 3).map((i) => i.key)).toEqual(['errores', 'reportes', 'blacklist']);
		expect(result).toHaveLength(TILES.filter((t) => t.badgeKey).length);
		expect(result[0].queryParams).toEqual({ from: 'hub', level: 'critical' });
	});

	it('la cifra de Bandeja es de hoy y el histórico se rotula aparte', () => {
		const extras = { ...initialHubExtras(), outbox: { total: 100, enviados: 90, pendientes: 1, fallidos: 9 } };

		const bandeja = build(badges({ bandeja: ['warn', 6] }), extras).find((i) => i.key === 'bandeja');

		expect(bandeja?.title).toBe('6 · Correos pendientes o fallidos');
		expect(bandeja?.detail).toContain('De hoy.');
		expect(bandeja?.detail).toContain('Histórico completo: 90 enviados');
	});

	it('marca como informativa la cifra bajo el umbral', () => {
		const blacklist = build(badges({ blacklist: ['ok', 4] })).find((i) => i.key === 'blacklist');

		expect(blacklist?.informative).toBe(true);
		expect(blacklist?.title).toBe('4 direcciones bloqueadas');
	});

	it('no repite el contador de la hora cuando el aviso de bloqueo ya lo muestra', () => {
		const extras = {
			...initialHubExtras(),
			deferFail: {
				current: 5,
				threshold: 5,
				percentUsed: 100,
				blacklistActivos: 0,
				last24hTotal: 1,
				last24hSent: 0,
				last24hFailedOther: 1,
			},
		};
		const critical = badges({ dashboard: ['critical', 0] });

		expect(build(critical, extras, true)[0].title).toBe('5 · Envío de correos bloqueado');
		expect(build(critical, extras, false)[0].title).toBe('Envío de correos bloqueado');
	});

	it('un indicador sin dato se declara sin datos', () => {
		const result = build(badges({ errores: ['unknown', 0] }));

		expect(result.find((i) => i.key === 'errores')?.title).toBe('Errores: sin datos');
	});
});

describe('buildConclusion', () => {
	it('cuenta urgentes y por revisar', () => {
		const result = buildConclusion(build(badges({ errores: ['critical', 9], reportes: ['warn', 1] })), false);

		expect(result.tone).toBe('critical');
		expect(result.conclusion).toBe(
			'1 asunto urgente y 1 por revisar. El envío no tiene riesgo de bloqueo en esta hora.',
		);
	});

	it('nunca afirma que está en orden si falta un dato (INV-S07)', () => {
		const result = buildConclusion(build(badges({ errores: ['unknown', 0] })), false);

		expect(result.tone).toBe('unknown');
		expect(result.explanation).toContain('Errores');
	});

	it('mientras carga y sin datos previos es neutral', () => {
		expect(buildConclusion(build(badges({}, 'unknown')), true).tone).toBe('neutral');
		expect(buildConclusion(build(badges({}, 'unknown')), false).tone).toBe('unknown');
	});

	it('todo cargado y sin alertas', () => {
		expect(buildConclusion(build(badges({})), false).tone).toBe('ok');
	});

	it('sin indicadores permitidos no afirma nada', () => {
		expect(buildConclusion([], false).tone).toBe('neutral');
	});
});
