// #region Imports
import { DestroyRef, Injectable, inject, signal, computed } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, catchError, of } from 'rxjs';

import { AuthService } from '@core/services';
import { logger } from '@core/helpers';

import {
	FaqDto,
	FaqMotivo,
	FaqProgresoDto,
	FaqVoto,
	GuideProgress,
	GuideSummary,
} from '@features/intranet/pages/cross-role/ayuda/models/faq.models';
import { progressFromDto, summarizeGuideProgress } from '../helpers/faq-guide';
import { faqMatchesWords, splitSearchWords } from '../helpers/faq-search';
import { GuideProgressSync } from './guide-progress-sync';
import { FaqService } from '@features/intranet/pages/cross-role/ayuda/services/faq.service';
// #endregion

export type ModoVista = 'para-ti' | 'todas';

export interface CategoriaChip {
	/** `null` = chip «Todas». */
	value: string | null;
	count: number;
}

interface FaqFilter {
	term: string;
	categoria: string | null;
	modo: ModoVista;
}

const POPULARES_MAX = 3;
const RELACIONADAS_MAX = 3;
const RETOMAR_MAX = 3;

/** Avance guardado de una guía más la fecha de su última actualización. */
interface ProgressEntry extends GuideProgress {
	fecha: string;
}

/** Guía en curso para la sección «Retomar». */
export interface RetomarItem {
	faq: FaqDto;
	summary: GuideSummary;
}

/**
 * Estado + carga de la sección QA. Scoped al componente (no `providedIn: 'root'`)
 * para que el filtro/búsqueda se reinicie cada vez que se entra a la sección.
 *
 * Una sola carga de `GET /api/faq` (el BE ya filtra por capability): búsqueda,
 * categoría y modo «Para ti / Todas» se aplican aquí con un único criterio
 * (`matches`), así los conteos de la cabecera coinciden con lo que se ve en la lista.
 * La búsqueda es del FE: coincide si todas las palabras aparecen en pregunta, respuesta, palabras clave o pasos.
 */
@Injectable()
export class AyudaQaFacade {
	// #region Dependencies
	private readonly faqService = inject(FaqService);
	private readonly destroyRef = inject(DestroyRef);
	private readonly authService = inject(AuthService);
	// #endregion

	// #region State
	private readonly _faqs = signal<FaqDto[]>([]);
	private readonly _categoria = signal<string | null>(null);
	private readonly _searchTerm = signal('');
	private readonly _modoVista = signal<ModoVista>('todas');
	private readonly _selectedId = signal<number | null>(null);
	private readonly _loading = signal(false);
	private readonly _error = signal(false);
	/** Votos vigentes por pregunta (`faqId`). */
	private readonly _votes = signal<Record<number, FaqVoto>>({});
	/** Ids en el orden de «más consultadas» del servidor; `null` mientras no llegó o si falló. */
	private readonly _consultadasIds = signal<number[] | null>(null);
	/** Preguntas cuya apertura ya se contó en esta visita a la sección. */
	private readonly openedIds = new Set<number>();
	/** Avance por pregunta (`faqId`): lo que llegó del servidor más lo que la persona fue marcando. */
	private readonly _progress = signal<Record<number, ProgressEntry>>({});
	/** `true` cuando terminó la carga del avance (con o sin éxito): la guía espera a esto para no arrancar vacía. */
	private readonly _progressReady = signal(false);
	/** Guarda el avance en el servidor con debounce por guía; ver `GuideProgressSync`. */
	private readonly progressSync = new GuideProgressSync(
		(faqId, body) => this.faqService.guardarProgreso(faqId, body),
		(faqId) => ({
			progress: this._progress()[faqId],
			total: this._faqs().find((f) => f.id === faqId)?.wizard?.pasos.length ?? 0,
		}),
	);

	readonly rolUsuario = computed(() => this.authService.currentUser?.rol);

	readonly categoriasPermitidas = computed(() => {
		const rol = this.rolUsuario();
		switch (rol) {
			case 'Estudiante': return ['Estudiante', 'Común'];
			case 'Profesor': return ['Profesor', 'Común'];
			default: return ['Asistente Administrativo', 'Común'];
		}
	});

	private readonly filter = computed<FaqFilter>(() => ({
		term: this._searchTerm().trim().toLowerCase(),
		categoria: this._categoria(),
		modo: this._modoVista(),
	}));

	/** Lista visible: aplica búsqueda, categoría y modo. */
	readonly faqs = computed(() => {
		const filter = this.filter();
		return this._faqs().filter((f) => this.matches(f, filter));
	});

	/** Conteo de cada modo con el mismo criterio de la lista (misma búsqueda y categoría). */
	readonly paraTiCount = computed(() => this.countWith({ modo: 'para-ti' }));
	readonly todasCount = computed(() => this.countWith({ modo: 'todas' }));

	/** Chips de categoría: «Todas» + cada categoría con resultados en el modo y la búsqueda actuales. */
	readonly categoriaChips = computed<CategoriaChip[]>(() => {
		const activa = this._categoria();
		const categorias = Array.from(
			new Set(this._faqs().map((f) => f.categoria).filter((c): c is string => !!c)),
		).sort((a, b) => a.localeCompare(b, 'es'));

		const chips = categorias
			.map((value) => ({ value, count: this.countWith({ categoria: value }) }))
			.filter((chip) => chip.count > 0 || chip.value === activa);

		return [{ value: null, count: this.countWith({ categoria: null }) }, ...chips];
	});

	/** Estado inicial (buscador grande) mientras no se escriba ni se filtre por categoría. */
	readonly isFiltering = computed(
		() => this._searchTerm().trim() !== '' || this._categoria() !== null,
	);

	/** Hay algo distinto del estado inicial: búsqueda, categoría o modo «Para ti». */
	readonly hasActiveFilters = computed(() => this.isFiltering() || this._modoVista() !== 'todas');

	/**
	 * «Más consultadas»: las primeras del rol según el orden del servidor. Si ese orden no llegó
	 * (falló o aún carga), se usan las primeras del rol en el orden de siempre.
	 */
	readonly populares = computed(() => {
		const visibles = this._faqs().filter((f) => this.isForMe(f));
		const ids = this._consultadasIds();
		if (!ids) return visibles.slice(0, POPULARES_MAX);

		const posicion = new Map(ids.map((id, i) => [id, i]));
		return [...visibles]
			.sort((a, b) => (posicion.get(a.id) ?? ids.length) - (posicion.get(b.id) ?? ids.length))
			.slice(0, POPULARES_MAX);
	});

	readonly selectedFaq = computed(() => {
		const id = this._selectedId();
		return id === null ? null : (this._faqs().find((f) => f.id === id) ?? null);
	});

	/** Misma categoría que la pregunta abierta, sin ella, en el orden de la lista (máx. `RELACIONADAS_MAX`). */
	readonly relacionadas = computed(() => {
		const selected = this.selectedFaq();
		if (!selected) return [];
		return this._faqs()
			.filter((f) => f.id !== selected.id && f.categoria === selected.categoria)
			.slice(0, RELACIONADAS_MAX);
	});

	/** Voto vigente de la pregunta abierta, o `null`. */
	readonly selectedVote = computed(() => {
		const id = this._selectedId();
		return id === null ? null : (this._votes()[id] ?? null);
	});

	/** Guías con avance, recortadas a los pasos actuales de cada una. Las nunca vistas no aparecen. */
	readonly progressSummary = computed<Record<number, GuideSummary>>(() => {
		const progress = this._progress();
		const result: Record<number, GuideSummary> = {};
		for (const faq of this._faqs()) {
			const entry = progress[faq.id];
			const total = faq.wizard?.pasos.length ?? 0;
			if (!entry || total === 0) continue;
			const summary = summarizeGuideProgress(entry, total, entry.fecha);
			if (summary) result[faq.id] = summary;
		}
		return result;
	});

	/** «Retomar»: guías en curso, la de avance más reciente primero (máx. `RETOMAR_MAX`). */
	readonly retomar = computed<RetomarItem[]>(() => {
		const summary = this.progressSummary();
		return this._faqs()
			.filter((faq) => summary[faq.id]?.status === 'en-curso')
			.map((faq) => ({ faq, summary: summary[faq.id] }))
			.sort((a, b) => Date.parse(b.summary.fecha) - Date.parse(a.summary.fecha))
			.slice(0, RETOMAR_MAX);
	});

	/** Avance de la pregunta abierta, o `null` si no tiene. */
	readonly selectedProgress = computed<GuideProgress | null>(() => {
		const id = this._selectedId();
		const entry = id === null ? undefined : this._progress()[id];
		return entry ? { done: entry.done, current: entry.current } : null;
	});

	readonly progressReady = this._progressReady.asReadonly();
	readonly categoria = this._categoria.asReadonly();
	readonly searchTerm = this._searchTerm.asReadonly();
	readonly modoVista = this._modoVista.asReadonly();
	readonly selectedId = this._selectedId.asReadonly();
	readonly loading = this._loading.asReadonly();
	readonly error = this._error.asReadonly();
	// #endregion

	constructor() {
		// Al salir de la sección no se pierde lo marcado en los últimos 800 ms.
		this.destroyRef.onDestroy(() => this.progressSync.flushAll());
	}

	// #region Commands
	init(): void {
		this._loading.set(true);
		this._error.set(false);

		this.faqService
			.getFaqs()
			.pipe(
				catchError((err) => {
					logger.warn('[AyudaQaFacade] Error cargando FAQ', err?.status);
					this._error.set(true);
					return of([] as FaqDto[]);
				}),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe((faqs) => {
				this._faqs.set(faqs);
				this._loading.set(false);
				this.revealSelected();
				this.trackOpening();
			});

		this.loadSecondary();
	}

	setCategoria(categoria: string | null): void {
		this._categoria.set(categoria);
	}

	setModoVista(modo: ModoVista): void {
		this._modoVista.set(modo);
	}

	setSearchTerm(term: string): void {
		this._searchTerm.set(term);
	}

	clearFilters(): void {
		this._searchTerm.set('');
		this._categoria.set(null);
		this._modoVista.set('todas');
	}

	/** Selecciona una pregunta (o `null` para volver a la lista). Si los filtros la ocultan, los limpia. */
	select(id: number | null): void {
		this.progressSync.flushAll();
		this._selectedId.set(id);
		this.revealSelected();
		this.trackOpening();
	}

	/**
	 * Guarda el voto: la UI lo refleja al instante y el envío es fire-and-forget. Si el servidor
	 * lo rechaza se descarta sin avisar (la lectura nunca depende del voto).
	 */
	vote(faqId: number, util: boolean, motivo: FaqMotivo | null = null): void {
		const voto: FaqVoto = { util, motivo: util ? null : motivo };
		this._votes.update((votes) => ({ ...votes, [faqId]: voto }));

		this.faqService
			.votar(faqId, voto.util, voto.motivo)
			.pipe(
				catchError((err) => {
					logger.warn('[AyudaQaFacade] Voto de FAQ descartado', err?.status);
					return EMPTY;
				}),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe();
	}

	/**
	 * Avance de una guía: la UI lo refleja al instante y el guardado se agrupa (debounce). Un estado sin
	 * pasos hechos es «Reiniciar guía»: borra el registro, y el paso actual solo no se guarda.
	 */
	saveProgress(faqId: number, progress: GuideProgress): void {
		this._progress.update((current) => {
			const next = { ...current };
			if (progress.done.length === 0) delete next[faqId];
			else next[faqId] = { done: progress.done, current: progress.current, fecha: new Date().toISOString() };
			return next;
		});

		this.progressSync.schedule(faqId);
	}
	// #endregion

	// #region Private helpers
	/** Votos propios y orden de «más consultadas»: si fallan, la sección funciona igual sin ellos. */
	private loadSecondary(): void {
		this.faqService
			.misVotos()
			.pipe(
				catchError(() => of([])),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe((votos) => {
				const porPregunta: Record<number, FaqVoto> = {};
				for (const v of votos) porPregunta[v.faqId] = { util: v.util, motivo: v.util ? null : (v.motivo ?? null) };
				// Un voto dado mientras cargaba prevalece sobre el guardado en el servidor.
				this._votes.update((actuales) => ({ ...porPregunta, ...actuales }));
			});

		this.faqService
			.getFaqsMasConsultadas()
			.pipe(
				catchError(() => of(null)),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe((faqs) => this._consultadasIds.set(faqs ? faqs.map((f) => f.id) : null));

		this.faqService
			.getMisProgresos()
			.pipe(
				catchError((err) => {
					logger.warn('[AyudaQaFacade] Error cargando el avance de guías', err?.status);
					return of([] as FaqProgresoDto[]);
				}),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe((items) => {
				const loaded: Record<number, ProgressEntry> = {};
				for (const item of items) {
					loaded[item.faqId] = { ...progressFromDto(item), fecha: item.fecha ?? new Date(0).toISOString() };
					this.progressSync.remember(item.faqId, {
						hechos: item.hechos,
						actual: item.actual ?? undefined,
						totalPasos: item.totalPasos,
					});
				}
				// Lo marcado mientras cargaba prevalece sobre lo guardado en el servidor.
				this._progress.update((actual) => ({ ...loaded, ...actual }));
				this._progressReady.set(true);
			});
	}

	/** Cuenta la apertura de la pregunta elegida, una vez por pregunta y por visita a la sección. */
	private trackOpening(): void {
		const id = this._selectedId();
		if (id === null || this.openedIds.has(id)) return;
		if (!this._faqs().some((f) => f.id === id)) return;

		this.openedIds.add(id);
		this.faqService
			.registrarApertura(id)
			.pipe(
				catchError(() => EMPTY),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe();
	}

	/** Una pregunta elegida por enlace directo debe verse en la lista aunque haya filtros activos. */
	private revealSelected(): void {
		const id = this._selectedId();
		if (id === null) return;
		if (!this._faqs().some((f) => f.id === id)) return;
		if (this.faqs().some((f) => f.id === id)) return;

		this.clearFilters();
	}

	private countWith(override: Partial<FaqFilter>): number {
		const filter = { ...this.filter(), ...override };
		return this._faqs().filter((f) => this.matches(f, filter)).length;
	}

	private matches(faq: FaqDto, filter: FaqFilter): boolean {
		if (filter.categoria && faq.categoria !== filter.categoria) return false;
		if (filter.term && !this.matchesTerm(faq, filter.term)) return false;
		if (filter.modo === 'para-ti' && !this.isForMe(faq)) return false;
		return true;
	}

	/**
	 * «Para ti»: la pregunta exige un permiso de la persona (el servidor ya filtró por permisos) o es
	 * genérica y de la categoría de su rol. Así dos personas del mismo rol con permisos distintos ven guías distintas.
	 */
	private isForMe(faq: FaqDto): boolean {
		return !!faq.capabilityCode || this.categoriasPermitidas().includes(faq.categoria ?? 'Común');
	}

	private matchesTerm(faq: FaqDto, term: string): boolean {
		return faqMatchesWords(faq, splitSearchWords(term));
	}
	// #endregion
}
