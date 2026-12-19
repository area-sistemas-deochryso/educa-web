import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
	selector: 'edu-card',
	standalone: true,
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<div class="edu-card">
			<ng-content></ng-content>
		</div>
	`,
	styles: `
		.edu-card {
			padding: 1.25rem;
			border-radius: var(--eduui-radius-xl);
			background: var(--eduui-card-background);
			border: 1px solid var(--eduui-card-border-color);
			color: var(--eduui-content-color);
			box-shadow: var(--eduui-card-shadow);
		}
	`,
})
export class EduCard {}
