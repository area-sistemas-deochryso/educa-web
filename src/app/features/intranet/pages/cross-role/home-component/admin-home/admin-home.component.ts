// #region Imports
import { DatePipe, NgComponentOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, Type, computed, effect, inject, input, signal } from '@angular/core';

import { FeatureFlagsFacade } from '@core/services/feature-flags';
import { UserPermissionsService } from '@core/services/permissions';
import { UserProfileService } from '@core/services/user';
import { BlockHeaderComponent } from '@features/intranet/pages/section-hub/widgets/charts';
import { BLOCK_WIDGET_LOADERS } from '@features/intranet/pages/section-hub/hub-widgets.registry';

import { resolveAdminBlocks, type AdminBlockKey } from './admin-home.priorities';
// #endregion

// #region Implementation
/**
 * Inicio de los roles administrativos: saludo + grilla de bloques (cada uno es el widget de su hub) en el orden
 * de prioridad del rol (`ADMIN_HOME_PRIORITIES`), mostrando solo lo que sus capabilities y feature flags permiten.
 * No consulta datos: viven en cada widget, que se carga lazy al aparecer el bloque.
 */
@Component({
	selector: 'app-admin-home',
	standalone: true,
	imports: [BlockHeaderComponent, DatePipe, NgComponentOutlet],
	templateUrl: './admin-home.component.html',
	styleUrl: './admin-home.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminHomeComponent {
	private readonly profile = inject(UserProfileService);
	private readonly permissions = inject(UserPermissionsService);
	private readonly flags = inject(FeatureFlagsFacade);

	readonly title = input.required<string>();

	protected readonly hoy = new Date();

	protected readonly blocks = computed(() =>
		resolveAdminBlocks(this.profile.rol()?.nombre, {
			hasCapability: (capability) => this.permissions.hasCapability(capability),
			isFlagEnabled: (flag) => this.flags.isEnabled(flag),
		}),
	);

	/** Frase corta con lo que el rol mira primero hoy; vacía si no tiene ningún bloque. */
	protected readonly resumen = computed(() => {
		const titles = this.blocks()
			.slice(0, 2)
			.map((block) => block.title);
		return titles.length === 0 ? '' : `Empieza por ${titles.join(' y ')}.`;
	});

	private readonly widgets = signal<Partial<Record<AdminBlockKey, Type<unknown>>>>({});

	constructor() {
		effect(() => {
			for (const { key } of this.blocks()) {
				if (this.widgets()[key]) continue;
				void BLOCK_WIDGET_LOADERS[key]().then((type) => this.widgets.update((current) => ({ ...current, [key]: type })));
			}
		});
	}

	protected widgetOf(key: AdminBlockKey): Type<unknown> | null {
		return this.widgets()[key] ?? null;
	}
}
// #endregion
