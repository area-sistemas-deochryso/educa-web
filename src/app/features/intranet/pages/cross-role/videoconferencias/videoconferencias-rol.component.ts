import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { UserProfileService } from '@core/services/user';
import { EstudianteVideoconferenciasComponent } from '@features/intranet/pages/estudiante/videoconferencias/estudiante-videoconferencias.component';
import { VideoconferenciasComponent } from './videoconferencias.component';

/** Una sola ruta para todos los roles: el estudiante ve su pantalla; los demás, la de siempre sin cambios. */
@Component({
	selector: 'app-videoconferencias-rol',
	standalone: true,
	imports: [EstudianteVideoconferenciasComponent, VideoconferenciasComponent],
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		@if (esEstudiante()) {
			<app-estudiante-videoconferencias />
		} @else {
			<app-videoconferencias />
		}
	`,
})
export class VideoconferenciasRolComponent {
	protected readonly esEstudiante = inject(UserProfileService).isEstudiante;
}
