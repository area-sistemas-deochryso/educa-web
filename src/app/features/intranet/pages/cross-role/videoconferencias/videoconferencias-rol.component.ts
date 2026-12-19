import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { UserProfileService } from '@core/services/user';
import { EstudianteVideoconferenciasComponent } from '@features/intranet/pages/estudiante/videoconferencias/estudiante-videoconferencias.component';
import { ProfesorVideoconferenciasComponent } from '@features/intranet/pages/profesor/videoconferencias/profesor-videoconferencias.component';
import { VideoconferenciasComponent } from './videoconferencias.component';

/** Una sola ruta para todos los roles: el estudiante y el profesor ven la suya; los roles administrativos, la de siempre sin cambios. */
@Component({
	selector: 'app-videoconferencias-rol',
	standalone: true,
	imports: [EstudianteVideoconferenciasComponent, ProfesorVideoconferenciasComponent, VideoconferenciasComponent],
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		@if (esEstudiante()) {
			<app-estudiante-videoconferencias />
		} @else if (esProfesor()) {
			<app-profesor-videoconferencias />
		} @else {
			<app-videoconferencias />
		}
	`,
})
export class VideoconferenciasRolComponent {
	private readonly perfil = inject(UserProfileService);
	protected readonly esEstudiante = this.perfil.isEstudiante;
	protected readonly esProfesor = this.perfil.isProfesor;
}
