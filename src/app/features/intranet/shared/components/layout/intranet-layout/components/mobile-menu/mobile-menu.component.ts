// #region Imports
import {
	ChangeDetectionStrategy,
	Component,
	DestroyRef,
	ElementRef,
	inject,
	input,
	output,
	signal,
	computed,
	viewChild,
	ViewEncapsulation,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map, startWith } from 'rxjs/operators';

import { ModuloId } from '@shared/constants';
import { QuickAccessLayoutService } from '@intranet-shared/services';
import { UserProfileMenuComponent } from '../user-profile-menu';
import { EduTag } from '@edu-ui';
// #endregion

// #region Types
export interface NavMenuItem {
	route?: string;
	label: string;
	icon: string;
	exact?: boolean;
	queryParams?: Record<string, string>;
	children?: NavMenuItem[];
	/** Nombres alternativos que también encuentran esta página en la búsqueda (ej. «Usuarios» para el Directorio). */
	aliases?: string[];
	/** Conteo de actividad no vista (ej. mensajes de Foro no leídos). 0/undefined = sin badge. */
	badge?: number;
}

export interface ModuloMenu {
	id: ModuloId;
	label: string;
	icon: string;
	items: NavMenuItem[];
	/** Árbol completo para la búsqueda; `items` trae solo los hubs. */
	searchItems?: NavMenuItem[];
}

interface MobileSearchResult {
	label: string;
	route: string;
	icon: string;
	moduloId: ModuloId;
	moduloLabel: string;
	moduloIcon: string;
	groupLabel: string;
	queryParams?: Record<string, string>;
	keywords: string;
	badge?: number;
}

interface MobileTreeGroup {
	moduloId: ModuloId;
	moduloLabel: string;
	moduloIcon: string;
	itemCount: number;
	sections: { label: string; items: MobileSearchResult[] }[];
}
// #endregion

// #region Implementation
@Component({
	selector: 'app-mobile-menu',
	standalone: true,
	changeDetection: ChangeDetectionStrategy.OnPush,
	encapsulation: ViewEncapsulation.None,
	imports: [FormsModule, RouterLink, EduTag, UserProfileMenuComponent],
	templateUrl: './mobile-menu.component.html',
	styleUrl: './mobile-menu.component.scss',
})
export class MobileMenuComponent {
	private router = inject(Router);
	private destroyRef = inject(DestroyRef);
	readonly favorites = inject(QuickAccessLayoutService);

	readonly modulos = input.required<ModuloMenu[]>();
	readonly selectedModuloId = input<ModuloId | null>(null);
	logoutClick = output<void>();

	// #region Estado local
	readonly isOpen = signal(false);
	readonly searchTerm = signal('');
	readonly searchInputRef = viewChild<ElementRef<HTMLInputElement>>('mobileSearchInput');
	/** Módulos expandidos en el acordeón. Por default todos colapsados al abrir. */
	private readonly _expandedModulos = signal<ReadonlySet<ModuloId>>(new Set());

	/** Reactive current URL — used to highlight the page the user is on. */
	private readonly currentUrl = toSignal(
		this.router.events.pipe(
			filter((e): e is NavigationEnd => e instanceof NavigationEnd),
			map((e) => e.urlAfterRedirects),
			startWith(this.router.url),
		),
		{ initialValue: this.router.url },
	);
	// #endregion

	// #region Computed
	private readonly allResults = computed((): MobileSearchResult[] => this.collectResults(true));

	/** Solo hubs: lo que muestra el árbol del menú. */
	private readonly hubResults = computed((): MobileSearchResult[] => this.collectResults(false));

	private collectResults(full: boolean): MobileSearchResult[] {
		const results: MobileSearchResult[] = [];

		const collect = (item: NavMenuItem, modulo: ModuloMenu, groupLabel: string): void => {
			if (item.route) {
				results.push(this.toResult(item, modulo, groupLabel));
			}
			for (const child of item.children ?? []) {
				collect(child, modulo, groupLabel || item.label);
			}
		};

		for (const modulo of this.modulos()) {
			for (const item of full ? (modulo.searchItems ?? modulo.items) : modulo.items) {
				collect(item, modulo, '');
			}
		}

		return results;
	}

	readonly filteredResults = computed((): MobileSearchResult[] => {
		const term = this.searchTerm().toLowerCase().trim();
		if (!term) {
			return [...this.allResults()].sort((a, b) => a.label.localeCompare(b.label, 'es'));
		}

		const words = term.split(/\s+/);
		return this.allResults()
			.map((r) => ({ result: r, score: this.score(r, words) }))
			.filter((r) => r.score > 0)
			.sort((a, b) => b.score - a.score)
			.map((r) => r.result);
	});

	readonly treeGroups = computed((): MobileTreeGroup[] => {
		const all = this.hubResults();
		const moduloMap = new Map<ModuloId, { id: ModuloId; label: string; icon: string; sections: Map<string, MobileSearchResult[]> }>();

		for (const r of all) {
			let entry = moduloMap.get(r.moduloId);
			if (!entry) {
				entry = { id: r.moduloId, label: r.moduloLabel, icon: r.moduloIcon, sections: new Map() };
				moduloMap.set(r.moduloId, entry);
			}
			const key = r.groupLabel || '(General)';
			const items = entry.sections.get(key) ?? [];
			items.push(r);
			entry.sections.set(key, items);
		}

		return Array.from(moduloMap.values()).map((e) => {
			const sections = Array.from(e.sections.entries()).map(([label, items]) => ({ label, items }));
			const itemCount = sections.reduce((acc, s) => acc + s.items.length, 0);
			return {
				moduloId: e.id,
				moduloLabel: e.label,
				moduloIcon: e.icon,
				itemCount,
				sections,
			};
		});
	});

	readonly favoriteResults = computed((): MobileSearchResult[] => {
		const routes = this.favorites.favoriteRoutes();
		const all = this.allResults();
		return routes.map((r) => all.find((a) => a.route === r)).filter((r): r is MobileSearchResult => !!r);
	});

	readonly isSearching = computed(() => this.searchTerm().trim().length > 0);
	// #endregion

	constructor() {
		this.destroyRef.onDestroy(() => this.unlockBodyScroll());
	}

	// #region Acciones
	toggle(): void {
		this.isOpen.update((v) => !v);
		if (this.isOpen()) {
			this.lockBodyScroll();
			this.searchTerm.set('');
			this._expandedModulos.set(new Set());
		} else {
			this.unlockBodyScroll();
		}
	}

	toggleModulo(id: ModuloId): void {
		this._expandedModulos.update((set) => {
			const next = new Set(set);
			if (next.has(id)) {
				next.delete(id);
			} else {
				next.add(id);
			}
			return next;
		});
	}

	isModuloExpanded(id: ModuloId): boolean {
		return this._expandedModulos().has(id);
	}

	close(): void {
		this.isOpen.set(false);
		this.searchTerm.set('');
		this.unlockBodyScroll();
	}

	onSearchChange(value: string): void {
		this.searchTerm.set(value);
	}

	selectResult(result: MobileSearchResult): void {
		this.router.navigate([result.route], { queryParams: result.queryParams });
		this.close();
	}

	onStarClick(event: Event, route: string): void {
		event.preventDefault();
		event.stopPropagation();
		this.favorites.toggleFavorite(route);
	}

	onLogout(): void {
		this.close();
		this.logoutClick.emit();
	}

	/**
	 * Check if a result corresponds to the page the user is currently on.
	 * Matches by exact path or as a prefix of the current URL.
	 */
	isCurrentRoute(result: MobileSearchResult): boolean {
		const url = this.currentUrl().split('?')[0];
		const r = result.route;
		return url === r || url.startsWith(r + '/');
	}

	// #endregion

	// #region Helpers privados
	private toResult(
		item: {
			route?: string;
			label: string;
			icon: string;
			queryParams?: Record<string, string>;
			badge?: number;
			aliases?: string[];
		},
		modulo: ModuloMenu,
		groupLabel: string,
	): MobileSearchResult {
		const route = item.route;
		if (!route) {
			throw new Error('toResult called with an item missing route');
		}
		const routeExpanded = route.replace(/\//g, ' ').replace(/-/g, ' ');
		const keywords = [item.label, ...(item.aliases ?? []), modulo.label, groupLabel, route, routeExpanded].join(' ').toLowerCase();

		return {
			label: item.label,
			route,
			icon: item.icon,
			moduloId: modulo.id,
			moduloLabel: modulo.label,
			moduloIcon: modulo.icon,
			groupLabel,
			queryParams: item.queryParams,
			keywords,
			badge: item.badge,
		};
	}

	private score(result: MobileSearchResult, words: string[]): number {
		let total = 0;
		for (const word of words) {
			const labelMatch = result.label.toLowerCase().includes(word);
			const keywordsMatch = result.keywords.includes(word);
			if (!labelMatch && !keywordsMatch) return 0;
			total += labelMatch ? 2 : 1;
		}
		return total;
	}

	private lockBodyScroll(): void {
		document.body.style.overflow = 'hidden';
	}

	private unlockBodyScroll(): void {
		document.body.style.overflow = '';
	}
	// #endregion
}
// #endregion
