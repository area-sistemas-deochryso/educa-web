import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type ChipTone = 'ok' | 'warn' | 'critical' | 'info' | 'neutral';

/** Píldora de estado: el texto dice el estado, el color solo lo acompaña. */
@Component({
	selector: 'app-tone-chip',
	standalone: true,
	template: '{{ label() }}',
	host: { '[attr.data-tone]': 'tone()' },
	styles: `
		:host {
			display: inline-block;
			padding: 3px 10px;
			border-radius: 99px;
			font-size: 0.75rem;
			font-weight: 600;
			white-space: nowrap;
			background: var(--eduui-status-neutral-bg);
			color: var(--eduui-status-neutral-fg);
		}

		:host([data-tone='ok']) {
			background: var(--eduui-status-success-bg);
			color: var(--eduui-status-success-fg);
		}

		:host([data-tone='warn']) {
			background: var(--eduui-status-warn-bg);
			color: var(--eduui-status-warn-fg);
		}

		:host([data-tone='critical']) {
			background: var(--eduui-status-danger-bg);
			color: var(--eduui-status-danger-fg);
		}

		:host([data-tone='info']) {
			background: var(--eduui-status-info-bg);
			color: var(--eduui-status-info-fg);
		}
	`,
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToneChipComponent {
	readonly label = input.required<string>();
	readonly tone = input<ChipTone>('neutral');
}
