import { ChangeDetectionStrategy, Component } from '@angular/core';

import {
	TableSkeletonComponent,
	SkeletonColumnDef,
} from '@intranet-shared/components/table-skeleton';

@Component({
	selector: 'app-auditoria-correos-skeleton',
	standalone: true,
	imports: [TableSkeletonComponent],
	templateUrl: './auditoria-correos-skeleton.component.html',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuditoriaCorreosSkeletonComponent {
	readonly tableColumns: SkeletonColumnDef[] = [
		{ width: 'flex', cellType: 'text-subtitle' },
		{ width: '150px', cellType: 'badge' },
	];
}
