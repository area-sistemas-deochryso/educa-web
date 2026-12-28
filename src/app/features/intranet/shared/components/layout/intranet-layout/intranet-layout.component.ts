/* eslint-disable max-lines -- Razón: shell único de la intranet, ya al límite antes de P107 F1;
   agregar la referencia a app-test-tools-nav-link (import + entrada en `imports:`) cruza el
   límite por 1 línea. Partir este componente es un refactor propio, fuera de alcance de P107 F1. */
// #region Imports
import { ChangeDetectionStrategy, Component, HostListener, inject, OnInit, OnDestroy, AfterViewInit, DestroyRef, signal, effect, computed, viewChild, viewChildren, ElementRef, afterRenderEffect, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink, RouterOutlet, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs';
import { VoiceButtonComponent } from '@intranet-shared/components/voice-button';
import { FloatingNotificationBellComponent } from '@intranet-shared/components/floating-notification-bell';
import { SyncStatusComponent } from '@intranet-shared/components/sync-status';
import { OfflineIndicatorComponent } from '@intranet-shared/components/offline-indicator/offline-indicator.component';
import { FeedbackReportDialogComponent } from '@intranet-shared/components/feedback-report-dialog';
import { IntranetFabMenuComponent } from '@intranet-shared/components/intranet-fab-menu';
import { InformativeModeCalloutComponent } from '@intranet-shared/components/informative-mode-callout';
import { UserPermissionsService, SessionActivityService, KeyboardShortcutsService, FeedbackReportFacade } from '@core/services';
import { AuthService } from '@core/services/auth';
import { ViewAsContextService } from '@core/services/view-as';
import {
	NavItemComponent,
	UserProfileMenuComponent,
	MobileMenuComponent,
	ModuleSelectorComponent,
	NavMenuItem,
} from './components';
import { ModuloMenu, buildModuloMenus, detectModuloFromUrl } from './intranet-menu.config';
import { resolveRouteBreadcrumbLabel } from './route-breadcrumb-label';
import { findMenuItemDefByUrl, resolveMenuItemLabel } from '@intranet-shared/config/intranet-menu.config';
import { parseHubUrl } from '@intranet-shared/config/intranet-menu-hubs';
import { ModuloId, MODULOS } from '@shared/constants';
import { FeatureFlagsFacade } from '@core/services/feature-flags';
import { QuickAccessLayoutService, ForoUnreadService, TareasPendientesService } from '@intranet-shared/services';
import { TestToolsNavLinkComponent } from './components/test-tools-nav-link';
import { AccessDeniedModalComponent } from '@intranet-shared/components/access-denied-modal';
import { WalMigrationBannerComponent } from '@intranet-shared/components/wal-migration-banner';
import { WalDegradedBannerComponent } from '@intranet-shared/components/wal-degraded-banner';
import { DemoBannerComponent } from '@intranet-shared/components/demo-banner';
import { SaludSedeBannerComponent } from '@intranet-shared/components/salud-sede-banner';
import { ConnectionStatusIndicatorComponent } from '@intranet-shared/components/connection-status-indicator/connection-status-indicator.component';
import { ViewAsBannerComponent } from '@intranet-shared/components/view-as-banner';
import { SwUpdateBannerComponent } from '@intranet-shared/components/sw-update-banner';
import { FileViewerComponent } from '@shared/components';

// #endregion

// #region Helpers
/** Nivel de un tramo del breadcrumb — determina qué acción dispara el click. */
export interface BreadcrumbPart {
	label: string;
	kind: 'modulo' | 'grupo' | 'pagina';
	/** Para `kind: 'grupo'` — índice dentro de `_groupNodeChain`, identifica qué nivel de anidamiento es. */
	groupIndex?: number;
}

function normalizeBreadcrumbLabel(label: string): string {
	return label
		.toLowerCase()
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.replace(/s$/, '');
}

/**
 * Un tramo del breadcrumb es redundante si es una abreviatura o el singular/plural de un tramo
 * ya presente (ej. "Admin" ⊂ "Administrador", "Asistencias" ⊂ "Asistencia") — típico de un nivel
 * de `subgroup` que existe solo para anidar el árbol del sidebar, sin aportar contexto nuevo.
 */
function isRedundantBreadcrumbLabel(label: string, existing: string): boolean {
	const a = normalizeBreadcrumbLabel(label);
	const b = normalizeBreadcrumbLabel(existing);
	if (a === b) return true;
	return a.length >= 4 && b.length >= 4 && (a.startsWith(b) || b.startsWith(a));
}

/** Ancho aproximado (px) del pill "Más" reservado durante el cálculo de overflow. */
const MORE_PILL_RESERVE = 90;
const NAV_GAP = 4;
// #endregion

// #region Implementation
@Component({
	selector: 'app-intranet-layout',
	changeDetection: ChangeDetectionStrategy.OnPush,
	imports: [
		RouterOutlet,
		RouterLink,
		VoiceButtonComponent,
		FloatingNotificationBellComponent,
		SyncStatusComponent,
		OfflineIndicatorComponent,
		FeedbackReportDialogComponent,
		IntranetFabMenuComponent,
		InformativeModeCalloutComponent,
		NavItemComponent,
		UserProfileMenuComponent,
		MobileMenuComponent,
		ModuleSelectorComponent,
		AccessDeniedModalComponent,
		WalMigrationBannerComponent,
		WalDegradedBannerComponent,
		DemoBannerComponent,
		SaludSedeBannerComponent,
		ConnectionStatusIndicatorComponent,
		ViewAsBannerComponent,
		SwUpdateBannerComponent,
		TestToolsNavLinkComponent,
		FileViewerComponent,
	],
	templateUrl: './intranet-layout.component.html',
	styleUrl: './intranet-layout.component.scss',
})
export class IntranetLayoutComponent implements OnInit, AfterViewInit, OnDestroy {
	private userPermissionsService = inject(UserPermissionsService);
	private authService = inject(AuthService);
	private viewAsContext = inject(ViewAsContextService);
	private destroyRef = inject(DestroyRef);
	private flags = inject(FeatureFlagsFacade);
	private sessionActivity = inject(SessionActivityService);
	private router = inject(Router);
	private keyboardService = inject(KeyboardShortcutsService);
	private feedbackFacade = inject(FeedbackReportFacade);
	readonly favoritesService = inject(QuickAccessLayoutService);
	private readonly foroUnread = inject(ForoUnreadService);
	private readonly tareasPendientes = inject(TareasPendientesService);
	private readonly moduleSelector = viewChild(ModuleSelectorComponent);
	private readonly mobileMenu = viewChild(MobileMenuComponent);

	// Cowork F-002: ocultar el FAB Reportar mientras el drawer móvil está abierto.
	readonly mobileMenuOpen = computed(() => this.mobileMenu()?.isOpen() ?? false);

	// #region Estado del menú
	private readonly _modulos = signal<ModuloMenu[]>([]);
	readonly modulos = this._modulos.asReadonly();

	private readonly _selectedModuloId = signal<ModuloId>('inicio');
	readonly selectedModuloId = this._selectedModuloId.asReadonly();

	// Brief 428 (P84 F6): breadcrumb de "sección activa" — Módulo › Grupo › Página.
	// Único indicador consistente entre pantallas cuyo grupo de menú difiere (ej. Cursos/Horarios
	// bajo "Administración" en Académico, Usuarios bajo "Gestión" en Sistema).
	private readonly _currentUrl = signal('');

	/** Nombre de miga que declara la pantalla activa (`route.data.breadcrumbLabel`); pisa al del menú. */
	private readonly _routeBreadcrumbLabel = signal<string | undefined>(
		resolveRouteBreadcrumbLabel(this.router.routerState.snapshot.root),
	);

	/**
	 * Cadena de nodos de grupo/subgrupo del item activo (ej. para Gestión/Reportes:
	 * [Asistencia, Admin, Asistencias]) — uno por cada nivel de anidamiento del menú,
	 * en el mismo orden en que aparecen como tramos "grupo" del breadcrumb.
	 */
	private readonly _groupNodeChain = computed((): NavMenuItem[] => {
		const item = findMenuItemDefByUrl(this._currentUrl(), this._selectedModuloId());
		if (!item?.group) return [];
		const group = item.group;
		const chain: NavMenuItem[] = [];
		const topNode = this._searchItems().find((n) => n.label === group.label && n.children);
		if (!topNode) return [];
		chain.push(topNode);
		let siblings = topNode.children ?? [];
		for (const level of item.subgroup ?? []) {
			const node = siblings.find((n) => n.label === level.label && n.children);
			if (!node) break;
			chain.push(node);
			siblings = node.children ?? [];
		}
		return chain;
	});

	/** Ruta del hub (hoja del menú) del grupo de tope de la página activa; `undefined` si no hay grupo. */
	private readonly _activeHubRoute = computed((): string | undefined => {
		const top = this._groupNodeChain()[0];
		return top ? this._allItems().find((n) => n.label === top.label)?.route : undefined;
	});

	readonly breadcrumb = computed((): BreadcrumbPart[] => {
		const modulo = MODULOS[this._selectedModuloId()];
		const parts: BreadcrumbPart[] = [{ label: modulo.label, kind: 'modulo' }];
		// El hub genérico no es un MenuItemDef: su miga es Módulo > Nombre del grupo.
		if (parseHubUrl(this._currentUrl())) {
			const hubLabel = this._allItems().find((n) => this._currentUrl().split(/[?#]/)[0] === n.route)?.label;
			if (hubLabel) parts.push({ label: hubLabel, kind: 'pagina' });
			return parts;
		}
		const item = findMenuItemDefByUrl(this._currentUrl(), this._selectedModuloId());
		// Un nivel de subgroup puede ser un wrapper puramente estructural del árbol del sidebar
		// (ej. "Admin" agrupa Asistencias + Permisos Salud bajo "Asistencia") sin aportar nada
		// nuevo al breadcrumb si ya es prefijo/abreviatura de un tramo anterior (Admin ⊂ Administrador,
		// Asistencias ⊂ Asistencia). Se omite del breadcrumb sin tocar la estructura del menú.
		this._groupNodeChain().forEach((node, groupIndex) => {
			if (parts.some((p) => isRedundantBreadcrumbLabel(node.label, p.label))) return;
			parts.push({ label: node.label, kind: 'grupo', groupIndex });
		});
		// Sin grupo, "página" puede repetir el label del módulo (ej. Inicio > Inicio) — no aporta información.
		if (item && !(!item.group && item.label === modulo.label)) {
			const label = this._routeBreadcrumbLabel() ?? resolveMenuItemLabel(item, this.authService.currentUser?.rol);
			parts.push({ label, kind: 'pagina' });
		}
		return parts;
	});

	// Páginas del nivel de grupo/subgrupo abierto, para el mini-dropdown que se abre al
	// clickear un tramo "grupo" del breadcrumb (brief posterior a 466: ahora hay más de un
	// nivel posible — ej. Asistencia > Admin > Asistencias — cada uno abre su propio dropdown).
	private readonly _groupDropdownOpenIndex = signal<number | null>(null);
	readonly groupDropdownOpenIndex = this._groupDropdownOpenIndex.asReadonly();

	readonly activeGroupItems = computed((): NavMenuItem[] => {
		const idx = this._groupDropdownOpenIndex();
		if (idx === null) return [];
		const node = this._groupNodeChain()[idx];
		// * El mini-dropdown del breadcrumb solo sabe renderizar links con route directo —
		// aplana cualquier nivel de anidamiento por debajo del nodo abierto a hojas.
		return this.flattenToLeaves(node?.children ?? []);
	});

	private flattenToLeaves(items: NavMenuItem[]): NavMenuItem[] {
		return items.flatMap((n) => (n.children && n.children.length > 0 ? this.flattenToLeaves(n.children) : [n]));
	}

	// Todas las items (hubs y hojas) del módulo seleccionado, sin recortar.
	private readonly _allItems = computed((): NavMenuItem[] => {
		const id = this._selectedModuloId();
		if (id === 'inicio') return [];
		return this._modulos().find((m) => m.id === id)?.items ?? [];
	});

	// Árbol completo (grupo > subgrupo > página) del módulo activo: breadcrumb y grupo activo lo necesitan porque `_allItems` solo trae hubs.
	private readonly _searchItems = computed((): NavMenuItem[] => {
		const id = this._selectedModuloId();
		if (id === 'inicio') return [];
		return this._modulos().find((m) => m.id === id)?.searchItems ?? [];
	});

	// #region Overflow del menú de navegación (reemplaza la antigua ventana circular)
	// * Grupo activo según la URL actual — se pinea siempre visible aunque no entre por ancho.
	private readonly _activeGroupIndex = computed(() => {
		const url = this._currentUrl();
		const items = this._allItems();
		const direct = items.findIndex((item) => this.matchesUrl(item, url));
		if (direct >= 0) return direct;
		// Página hija de un hub: el hub activo es el del grupo de esa página.
		const groupLabel = findMenuItemDefByUrl(url, this._selectedModuloId())?.group?.label;
		return groupLabel ? items.findIndex((item) => item.label === groupLabel) : -1;
	});

	/** Recorre `item` y sus hijos (a cualquier profundidad) buscando una route que matchee la URL actual. */
	private matchesUrl(item: NavMenuItem, url: string): boolean {
		if (item.route && url.startsWith(item.route)) return true;
		return item.children?.some((c) => this.matchesUrl(c, url)) ?? false;
	}

	// * Cantidad de grupos que entran en el ancho disponible, medida contra la fila oculta de medición.
	private readonly _visibleCount = signal(2);

	private readonly navLinksEl = viewChild<ElementRef<HTMLElement>>('navLinks');
	// Template ref sobre un <div> nativo: el read por defecto ya es ElementRef.
	private readonly measureItems = viewChildren<ElementRef<HTMLElement>>('measureItem');
	private resizeObserver?: ResizeObserver;
	private readonly headerEl = viewChild<ElementRef<HTMLElement>>('intranetHeader');
	private headerResizeObserver?: ResizeObserver;

	readonly visibleNavItems = computed((): NavMenuItem[] => {
		const items = this._allItems();
		const count = Math.min(this._visibleCount(), items.length);
		const activeIdx = this._activeGroupIndex();
		if (count > 0 && activeIdx >= count) {
			// El grupo activo quedó fuera de la ventana visible: lo pineamos reemplazando el último slot.
			return [...items.slice(0, count - 1), items[activeIdx]];
		}
		return items.slice(0, count);
	});

	readonly overflowNavItems = computed((): NavMenuItem[] => {
		const visible = new Set(this.visibleNavItems());
		return this._allItems().filter((item) => !visible.has(item));
	});

	// * Alias público: la fila de medición del template necesita leerlo (strictTemplates).
	readonly allNavItems = this._allItems;
	// #endregion
	// #endregion

	// #region Feature flags
	readonly showNotifications = computed(() => this.flags.isEnabled('notifications'));
	readonly showVoiceRecognition = computed(() => this.flags.isEnabled('voiceRecognition'));
	readonly showFeedbackReport = computed(() => this.flags.isEnabled('feedbackReport'));
	// #endregion

	/**
	 * Rol que gobierna el nav (brief 510): mientras un Admin usa "Ver como", el menú debe
	 * filtrar `soloParaRol` por el rol impersonado, no por el rol real del Admin — de lo
	 * contrario ítems como Calendario/Videoconferencias/Asistencia diaria (soloParaRol:
	 * ['Estudiante'|'Profesor']) quedan invisibles porque el Admin real nunca matchea esos roles.
	 */
	private readonly effectiveRol = computed(() => this.viewAsContext.activeContext()?.rol ?? this.authService.currentUser?.rol);

	/**
	 * Badges del menú — solo Estudiante por ahora: mensajes no leídos del "Foro" (brief 542,
	 * P98 F4) y tareas nuevas sin abrir en "Mis Cursos" (P110-F14, H11).
	 */
	private buildBadgesByRoute(): Record<string, number> {
		if (this.effectiveRol() !== 'Estudiante') return {};
		const badges: Record<string, number> = {};
		const foro = this.foroUnread.total();
		if (foro > 0) badges['/intranet/estudiante/foro'] = foro;
		const tareasNuevas = this.tareasPendientes.nuevasCount();
		if (tareasNuevas > 0) badges['/intranet/estudiante/cursos'] = tareasNuevas;
		return badges;
	}

	constructor() {
		effect(() => {
			const loaded = this.userPermissionsService.loaded();
			const caps = this.userPermissionsService.userCapabilities();
			if (this.effectiveRol() === 'Estudiante') {
				this.foroUnread.refresh();
				// untracked: el conteo de nuevas se lee más abajo; un refresh por cada cambio de conteo reabriría la carrera con el POST de vista.
				untracked(() => this.tareasPendientes.refresh());
			}
			const badgesByRoute = this.buildBadgesByRoute();
			if (loaded) {
				const modulos = buildModuloMenus(caps, this.effectiveRol(), badgesByRoute, this.userPermissionsService);
				this._modulos.set(modulos);
				const id = detectModuloFromUrl(this.router.url, modulos);
				this.applySelection(id, modulos, this.router.url);
			}
		});

		this.router.events
			.pipe(
				filter((e) => e instanceof NavigationEnd),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe((e) => {
				const url = (e as NavigationEnd).urlAfterRedirects;
				this._routeBreadcrumbLabel.set(resolveRouteBreadcrumbLabel(this.router.routerState.snapshot.root));
				const modulos = this._modulos();
				if (modulos.length > 0) {
					const id = detectModuloFromUrl(url, modulos);
					this.applySelection(id, modulos, url);
				}
				this._groupDropdownOpenIndex.set(null);
			});

		// Recalcula qué grupos entran en el ancho disponible cada vez que cambia
		// el módulo activo (la fila de medición oculta se re-renderiza con sus items).
		afterRenderEffect(() => {
			this._allItems();
			this.recomputeVisibleCount();
		});
	}

	ngAfterViewInit(): void {
		this.observeHeaderHeight();
		const nav = this.navLinksEl()?.nativeElement;
		if (!nav) return;
		this.resizeObserver = new ResizeObserver(() => this.recomputeVisibleCount());
		this.resizeObserver.observe(nav);
	}

	@HostListener('document:click', ['$event'])
	onDocumentClick(event: MouseEvent): void {
		const target = event.target as HTMLElement;
		if (!target.closest?.('.active-section-breadcrumb')) {
			this._groupDropdownOpenIndex.set(null);
		}
	}

	ngOnInit(): void {
		this.sessionActivity.start();
		if (!this.userPermissionsService.loaded()) {
			this.userPermissionsService.loadPermisos();
		} else {
			const modulos = buildModuloMenus(
				this.userPermissionsService.userCapabilities(),
				this.effectiveRol(),
				this.buildBadgesByRoute(),
				this.userPermissionsService,
			);
			this._modulos.set(modulos);
			const id = detectModuloFromUrl(this.router.url, modulos);
			this.applySelection(id, modulos, this.router.url);
		}

		// Atajo global Ctrl+Alt+F → abre/cierra dialog de reporte de usuario.
		if (this.showFeedbackReport()) {
			this.keyboardService.register('open-feedback-report', () => this.feedbackFacade.toggle());
		}

		// Atajo global Ctrl+K → abre command palette.
		this.keyboardService.register('open-command-palette', () => this.moduleSelector()?.toggle());
	}

	ngOnDestroy(): void {
		this.keyboardService.unregister('open-feedback-report');
		this.keyboardService.unregister('open-command-palette');
		this.resizeObserver?.disconnect();
		this.headerResizeObserver?.disconnect();
		document.documentElement.style.removeProperty('--intranet-header-height');
	}

	/**
	 * Publica el alto real del header sticky (varía con el breadcrumb, el viewport y el safe-area)
	 * como `--intranet-header-height`, para que otros elementos sticky de la intranet (p. ej. las
	 * tabs del hub de curso) se peguen debajo y no queden tapados.
	 */
	private observeHeaderHeight(): void {
		const header = this.headerEl()?.nativeElement;
		if (!header) return;
		const root = document.documentElement;
		const publish = () => root.style.setProperty('--intranet-header-height', `${Math.ceil(header.getBoundingClientRect().height)}px`);
		publish();
		this.headerResizeObserver = new ResizeObserver(publish);
		this.headerResizeObserver.observe(header);
	}

	// #region Acciones
	selectModulo(id: ModuloId): void {
		this._selectedModuloId.set(id);
		if (id === 'inicio') {
			this.router.navigate(['/intranet']);
		}
	}

	onStarClick(event: Event, route: string): void {
		event.preventDefault();
		event.stopPropagation();
		this.favoritesService.toggleFavorite(route);
	}

	/** Click en un tramo navegable del breadcrumb (todo salvo el último, "página actual"). */
	onBreadcrumbClick(event: MouseEvent, part: BreadcrumbPart): void {
		if (part.kind === 'modulo') {
			// Evita que el click siga burbujeando a document: el listener de click-outside
			// del module-selector lo cerraría en el mismo tick en que open() lo abre.
			event.stopPropagation();
			this._groupDropdownOpenIndex.set(null);
			this.moduleSelector()?.open();
		} else if (part.kind === 'grupo' && part.groupIndex === 0 && this._activeHubRoute()) {
			// El tramo de grupo de tope ES el hub: navega a él (Hub > Página).
			this._groupDropdownOpenIndex.set(null);
			void this.router.navigateByUrl(this._activeHubRoute() as string);
		} else if (part.kind === 'grupo' && part.groupIndex !== undefined) {
			const idx = part.groupIndex;
			this._groupDropdownOpenIndex.update((open) => (open === idx ? null : idx));
		}
	}

	closeGroupDropdown(): void {
		this._groupDropdownOpenIndex.set(null);
	}

	logout(): void {
		this.sessionActivity.forceLogout('manual');
	}
	// #endregion

	// #region Helpers privados
	private applySelection(id: ModuloId, modulos: ModuloMenu[], url: string): void {
		this._selectedModuloId.set(id);
		this._currentUrl.set(url);
	}

	/**
	 * Mide el ancho natural de cada grupo contra la fila oculta de medición y calcula
	 * cuántos entran en el ancho real disponible de `.nav-links`, reservando espacio
	 * para el pill "Más" cuando sobra al menos un grupo.
	 */
	private recomputeVisibleCount(): void {
		const nav = this.navLinksEl()?.nativeElement;
		const items = this.measureItems();
		if (!nav || items.length === 0) return;

		const available = nav.clientWidth;
		const totalItems = items.length;
		let used = 0;
		let count = 0;

		for (let i = 0; i < totalItems; i++) {
			const width = items[i].nativeElement.offsetWidth;
			const isLast = i === totalItems - 1;
			const reserve = isLast ? 0 : MORE_PILL_RESERVE + NAV_GAP;
			const gap = count > 0 ? NAV_GAP : 0;
			if (used + gap + width + reserve > available) break;
			used += gap + width;
			count++;
		}

		this._visibleCount.set(count);
	}
	// #endregion
}
// #endregion
