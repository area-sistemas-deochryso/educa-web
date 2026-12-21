import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import type { CapabilityAccessLevel } from '@core/services';

import { accessFlags } from './capability-access';

/**
 * Dos checks fijos "Lectura" / "Escritura". La columna que el nivel no otorga muestra "—".
 * En ReadWrite es un solo capabilityId: ambos reflejan `checked` y cualquiera emite `toggled`.
 */
@Component({
	selector: 'app-capability-access-checks',
	standalone: true,
	templateUrl: './capability-access-checks.component.html',
	styleUrl: './capability-access-checks.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CapabilityAccessChecksComponent {
	readonly level = input<CapabilityAccessLevel | null>(null);
	readonly checked = input(false);
	readonly disabled = input(false);
	/** Nombre de la capability, para el aria-label. */
	readonly name = input('');

	readonly toggled = output<void>();

	protected readonly flags = computed(() => accessFlags(this.level()));
	protected readonly hasLevel = computed(() => this.level() !== null && this.level() !== undefined);

	protected onChange(): void {
		this.toggled.emit();
	}
}
