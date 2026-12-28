// #region Imports
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { AuthService } from '@core/services/auth';
// #endregion

// #region Implementation
/**
 * Franja bajo el header que avisa que la sesión es de la sede demo (sandbox, ADR-0015):
 * los datos son de ejemplo, se reinician cada noche y no sale ningún correo ni mensaje real.
 * Mismo patrón "banner strip" que `SaludSedeBannerComponent`, en tono informativo (azul),
 * sin botón de cierre: el usuario demo siempre debe saber que está en un entorno de práctica.
 */
@Component({
	selector: 'app-demo-banner',
	standalone: true,
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './demo-banner.component.html',
	styleUrl: './demo-banner.component.scss',
})
export class DemoBannerComponent {
	private readonly authService = inject(AuthService);

	readonly visible = this.authService.esDemo;
}
// #endregion
