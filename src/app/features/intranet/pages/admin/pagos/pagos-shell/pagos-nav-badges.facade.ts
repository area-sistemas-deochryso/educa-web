import { Injectable, computed, inject, signal } from '@angular/core';
import { catchError, defer, of } from 'rxjs';

import { logger } from '@core/helpers';
import type { PagosConteos } from '@data/models';
import { PagosApiService } from '../services/pagos-api.service';
import type { PagosScreen } from './pagos-nav.config';

/** Conteo pendiente por pantalla; solo están las pantallas con trabajo pendiente (> 0). */
export type PagosNavBadges = Partial<Record<PagosScreen, number>>;

/** Conteos del panel que alimentan las insignias del menú. */
export function badgesDesdeConteos(conteos: PagosConteos): PagosNavBadges {
	const candidatos: [PagosScreen, number][] = [
		['deben', conteos.conDeuda],
		['sin-dato', conteos.conDatosSinConfirmar],
		['consistencia', conteos.sinCargos],
	];
	return Object.fromEntries(candidatos.filter(([, n]) => n > 0)) as PagosNavBadges;
}

/**
 * Insignias numéricas del menú de Pagos: trabajo pendiente (alumnos con deuda, cargos por confirmar, matriculados sin
 * cargos). Una sola consulta al abrir el módulo, reutilizando el endpoint del panel de cobranza a hoy. Mientras carga o
 * si falla no hay insignias y nunca se muestra un error: el menú funciona igual sin ellas.
 */
@Injectable()
export class PagosNavBadgesFacade {
	private readonly api = inject(PagosApiService);
	private readonly _badges = signal<PagosNavBadges>({});

	readonly badges = computed(() => this._badges());

	constructor() {
		// `defer`: si la llamada fallara al invocarse, también queda dentro del `catchError`.
		defer(() => this.api.panel(null))
			.pipe(
				catchError((err: unknown) => {
					logger.warn('[PagosNavBadges] No se pudieron cargar las insignias del menú', err);
					return of(null);
				}),
			)
			.subscribe((panel) => {
				// Sin parámetros del año no hay deuda calculada: ninguna cifra sería confiable.
				if (panel && !panel.anioSinParametros) this._badges.set(badgesDesdeConteos(panel.conteos));
			});
	}
}
