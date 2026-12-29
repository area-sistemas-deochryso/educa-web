// #region Imports
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { PageHeaderComponent } from '@intranet-shared/components';

import { HubSiblingsNavComponent } from '@features/intranet/pages/section-hub';
// #endregion

/**
 * Shell mínimo del módulo Matrícula: píldoras de hubs hermanos, encabezado fijo y la ruta hija. Sin menú lateral
 * (las pantallas se navegan con las pestañas «Postulantes»/«Alumnos» de cada lista). Hereda
 * `permissionPath: 'intranet/admin/pagos'` desde `intranet.routes.ts` (reusa `PAGOS_API_MANAGE`).
 */
@Component({
	selector: 'app-matricula-shell',
	standalone: true,
	imports: [RouterOutlet, PageHeaderComponent, HubSiblingsNavComponent],
	templateUrl: './matricula-shell.component.html',
	styleUrl: './matricula-shell.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MatriculaShellComponent {}
