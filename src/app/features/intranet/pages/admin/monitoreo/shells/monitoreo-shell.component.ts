// #region Imports
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, RouterOutlet } from '@angular/router';

import { DomainId } from '../models/monitoreo-hub-badges.models';
import { MonitoreoNavComponent } from './monitoreo-nav.component';
// #endregion

@Component({
	selector: 'app-monitoreo-shell',
	standalone: true,
	imports: [RouterOutlet, MonitoreoNavComponent],
	templateUrl: './monitoreo-shell.component.html',
	styleUrl: './shells.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MonitoreoShellComponent {
	readonly domainId = inject(ActivatedRoute).snapshot.data['domainId'] as DomainId;
}
