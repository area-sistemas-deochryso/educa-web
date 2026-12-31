// #region Imports
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { logger } from '@core/helpers';
import type { FichaDetalle, PromocionFichaResultado, SedeFicha } from '@data/models';
import { ClassroomsAdminApiService } from '@features/intranet/pages/admin/classrooms/services';
import { FichasApiService } from '../services/fichas-api.service';
import { fichaDesdeDetalle } from './ficha-form.model';
import { faltaParaPromover } from './ficha-form.validation';
import {
	type ErrorHttpPromocion,
	type ErrorPromocion,
	type OpcionSalonPromocion,
	clasificarErrorPromocion,
	efectoPromocion,
	opcionesSalonPromocion,
} from './ficha-promover.logic';
// #endregion

/**
 * Promover una ficha a estudiante (xrepo-125 F5). Se provee a nivel de componente, uno por diálogo.
 * - Antes de escribir se lee la ficha fresca (no la fila de la lista, que puede ser vieja) y las sedes: la confirmación
 *   muestra el efecto con los datos que el servidor va a usar.
 * - Server-confirmed: nada cambia en pantalla hasta que el servidor responde. Repetir es seguro (`yaPromovida`).
 * - 4xx/429 nunca se reintentan; un status 0 deja reintentar a mano, porque el BE es idempotente.
 * - Los documentos no se registran en logs (INV-PG21): solo el status.
 * - El salón es opcional: con salón el estudiante queda cursando y la oferta de P123 ya puede generar sus cargos; su sede
 *   es la del salón. Si los salones no cargan, se puede promover igual sin salón (se avisa).
 */
@Injectable()
export class FichaPromoverFacade {
	private readonly api = inject(FichasApiService);
	private readonly salonesApi = inject(ClassroomsAdminApiService);

	readonly detalle = signal<FichaDetalle | null>(null);
	readonly sedes = signal<SedeFicha[]>([]);
	readonly sedeId = signal<number | null>(null);
	readonly salones = signal<OpcionSalonPromocion[]>([]);
	readonly salonId = signal<number | null>(null);
	readonly errorSalones = signal(false);
	readonly cargando = signal(false);
	readonly errorCarga = signal(false);
	readonly promoviendo = signal(false);
	readonly error = signal<ErrorPromocion | null>(null);
	readonly resultado = signal<PromocionFichaResultado | null>(null);

	readonly efecto = computed(() => {
		const d = this.detalle();
		return d ? efectoPromocion(d) : null;
	});
	/** Lo exigido bloquea el botón; lo recomendado solo se avisa. Misma regla que el resumen del formulario. */
	readonly falta = computed(() => {
		const d = this.detalle();
		return d ? faltaParaPromover(fichaDesdeDetalle(d)) : [];
	});
	readonly faltaExigido = computed(() => this.falta().filter((f) => f.nivel === 'exigido'));
	readonly faltaRecomendado = computed(() => this.falta().filter((f) => f.nivel === 'recomendado'));
	readonly textoRecomendado = computed(() => this.faltaRecomendado().map((f) => f.etiqueta.toLowerCase()).join(', '));
	readonly puedePromover = computed(
		() =>
			this.detalle() !== null &&
			this.faltaExigido().length === 0 &&
			!this.promoviendo() &&
			this.resultado() === null,
	);

	private fichaId = 0;

	async abrir(fichaId: number): Promise<void> {
		this.fichaId = fichaId;
		this.detalle.set(null);
		this.resultado.set(null);
		this.error.set(null);
		this.errorCarga.set(false);
		this.errorSalones.set(false);
		this.salones.set([]);
		this.salonId.set(null);
		this.cargando.set(true);
		try {
			const [detalle, sedes] = await Promise.all([
				firstValueFrom(this.api.detalle(fichaId)),
				firstValueFrom(this.api.sedes()),
			]);
			this.detalle.set(detalle);
			this.sedes.set(sedes);
			// La sede ya no es obligatoria (xrepo-131 F10): sin elegir, el servidor usa la de la ficha o la principal. Con una sola
			// sede no hay nada que elegir; con varias se muestra la de la ficha, si trae una.
			this.sedeId.set(sedes.length === 1 ? sedes[0].id : (sedes.find((s) => s.id === detalle.sedeId)?.id ?? sedes.find((s) => s.esPrincipal)?.id ?? null));
			await this.cargarSalones(detalle);
		} catch (err) {
			logger.error('[FichaPromoverFacade] Error al preparar la promoción', (err as ErrorHttpPromocion).status);
			this.errorCarga.set(true);
		} finally {
			this.cargando.set(false);
		}
	}

	reintentarCarga(): void {
		if (this.fichaId !== 0) void this.abrir(this.fichaId);
	}

	/** Salones del año de la ficha (no los de verano). Si fallan, no bloquea: se promueve sin salón. */
	private async cargarSalones(detalle: FichaDetalle): Promise<void> {
		try {
			const lista = await firstValueFrom(this.salonesApi.getSalonesAdmin(detalle.anio, false));
			this.salones.set(opcionesSalonPromocion(lista, detalle.grado));
		} catch (err) {
			logger.error('[FichaPromoverFacade] Error al cargar los salones', (err as ErrorHttpPromocion).status);
			this.errorSalones.set(true);
		}
	}

	async promover(): Promise<void> {
		const sedeId = this.sedeId();
		if (!this.puedePromover()) return;
		this.promoviendo.set(true);
		this.error.set(null);
		try {
			// Con salón la sede sale del salón (el BE ignora `sedeId`); sin sede ni salón, `0` = la de la ficha o la principal.
			this.resultado.set(await firstValueFrom(this.api.promover(this.fichaId, sedeId ?? 0, this.salonId())));
		} catch (err) {
			logger.error('[FichaPromoverFacade] Error al promover la ficha', (err as ErrorHttpPromocion).status);
			this.error.set(clasificarErrorPromocion(err as ErrorHttpPromocion));
		} finally {
			this.promoviendo.set(false);
		}
	}
}
