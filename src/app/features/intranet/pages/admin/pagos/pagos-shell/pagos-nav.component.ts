// #region Imports
import {
	ChangeDetectionStrategy,
	Component,
	ElementRef,
	Injector,
	afterNextRender,
	computed,
	inject,
	input,
	signal,
	viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Location, NgTemplateOutlet } from '@angular/common';
import { ActivatedRoute, NavigationStart, Router, RouterLink, UrlTree } from '@angular/router';
import { filter } from 'rxjs/operators';

import { EduDrawer } from '@edu-ui';

import type { PagosNavBadges } from './pagos-nav-badges.facade';
import { NAV_GROUPS, NavGroup, NavScreen, PagosScreen } from './pagos-nav.config';
// #endregion

/** Tope de espera a que el cajón salga del DOM; su animación de salida dura 240 ms. */
const DRAWER_EXIT_TIMEOUT_MS = 1000;

/**
 * Navegación del módulo Pagos. Desde 1024 px es un menú lateral; por debajo, un botón con la pantalla actual que
 * abre un cajón de dos niveles (grupos y pantallas) ya situado en el grupo actual; el panel, que no tiene título de grupo, va como enlace directo en el primer nivel. Cuál se ve lo decide el CSS.
 */
@Component({
	selector: 'app-pagos-nav',
	standalone: true,
	imports: [RouterLink, EduDrawer, NgTemplateOutlet],
	templateUrl: './pagos-nav.component.html',
	styleUrl: './pagos-nav.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PagosNavComponent {
	private readonly router = inject(Router);
	private readonly route = inject(ActivatedRoute);
	private readonly location = inject(Location);
	private readonly injector = inject(Injector);
	private readonly drawerContent = viewChild<ElementRef<HTMLElement>>('drawerContent');

	/** La pantalla de la ruta vigente: es la única fuente de la marca activa. */
	readonly current = input.required<PagosScreen>();
	/** Trabajo pendiente por pantalla; sin entrada (o en 0) no hay insignia. */
	readonly badges = input<PagosNavBadges>({});

	readonly groups = NAV_GROUPS;
	readonly drawerOpen = signal(false);
	/** `null` = primer nivel (elegir grupo). */
	readonly selectedGroup = signal<NavGroup | null>(null);

	readonly currentGroup = computed(
		() => this.groups.find((g) => g.screens.some((s) => s.value === this.current())) ?? this.groups[0],
	);

	readonly currentScreen = computed(
		() => this.currentGroup().screens.find((s) => s.value === this.current()) ?? this.groups[0].screens[0],
	);

	constructor() {
		// «Atrás» del navegador o del teléfono con el cajón abierto.
		this.router.events
			.pipe(
				filter((e) => e instanceof NavigationStart),
				takeUntilDestroyed(),
			)
			.subscribe(() => this.drawerOpen.set(false));
	}

	// #region Cajón
	openDrawer(): void {
		// El grupo sin título (el panel) no tiene segundo nivel: se abre en el primero.
		const group = this.currentGroup();
		this.selectedGroup.set(group.titled ? group : null);
		this.drawerOpen.set(true);
	}

	onDrawerVisibleChange(visible: boolean): void {
		if (!visible) this.drawerOpen.set(false);
	}

	/** Número de pendientes de una pantalla, o `0` si no hay (no se dibuja). */
	badgeOf(screen: NavScreen): number {
		return this.badges()[screen.value] ?? 0;
	}

	selectGroup(group: NavGroup): void {
		this.selectedGroup.set(group);
		this.focusInDrawer('[data-back]');
	}

	showGroups(): void {
		const previous = this.selectedGroup()?.id;
		this.selectedGroup.set(null);
		this.focusInDrawer(`[data-group="${previous}"]`);
	}

	/** Dirección real de cada enlace del cajón, para que se pueda abrir en otra pestaña. */
	hrefOf(screen: NavScreen): string {
		return this.location.prepareExternalUrl(this.router.serializeUrl(this.urlTreeOf(screen)));
	}

	/**
	 * Primero se cierra el cajón y recién cuando salió del DOM se navega. Con el cajón todavía montado, la view
	 * transition de la navegación dejaba la página colgada; además, al cerrarse devuelve el foco a su botón y se lo
	 * quitaría al aviso de cambios sin guardar. Por eso estos enlaces no usan `routerLink`.
	 */
	async goFromDrawer(event: MouseEvent, screen: NavScreen): Promise<void> {
		// Con Ctrl, Cmd o Shift el navegador abre otra pestaña o ventana: no se intercepta.
		if (event.ctrlKey || event.metaKey || event.shiftKey) return;
		event.preventDefault();
		const target = this.urlTreeOf(screen);
		this.drawerOpen.set(false);
		await this.whenDrawerGone();
		await this.router.navigateByUrl(target);
	}

	private urlTreeOf(screen: NavScreen): UrlTree {
		return this.router.createUrlTree([screen.value], { relativeTo: this.route });
	}

	/** `edu-drawer` no avisa cuando termina de cerrarse: se espera a que su contenido salga del documento. */
	private whenDrawerGone(): Promise<void> {
		const content = this.drawerContent()?.nativeElement;
		const deadline = Date.now() + DRAWER_EXIT_TIMEOUT_MS;
		return new Promise((resolve) => {
			const check = (): void => {
				if (!content?.isConnected || Date.now() >= deadline) resolve();
				else setTimeout(check, 30);
			};
			check();
		});
	}

	/** Al cambiar de nivel desaparece el botón con el foco: hay que llevarlo a mano o se sale del cajón. */
	private focusInDrawer(selector: string): void {
		afterNextRender(() => this.drawerContent()?.nativeElement.querySelector<HTMLElement>(selector)?.focus(), {
			injector: this.injector,
		});
	}
	// #endregion
}
