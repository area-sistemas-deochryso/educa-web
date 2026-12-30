// #region Imports
import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { UserProfileService } from '@core/services';
import type { DniCuotaEstado } from '@data/models';
import { FichaCuotaDniFacade } from './ficha-cuota-dni.facade';
// #endregion

/**
 * Cuánta cuota de consulta de DNI queda por proveedor (xrepo-130 F4). Solo lectura y solo para Administrador: para
 * cualquier otro rol no pide nada. Si la función está apagada, la consulta falla o no hay permiso, no se muestra nada
 * (la ficha no depende de esto). El aviso de cuota baja lo calcula el servidor.
 */
@Component({
	selector: 'app-ficha-cuota-dni',
	standalone: true,
	imports: [DatePipe],
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		@if (estado(); as e) {
			<aside class="cuota" [class.cuota--baja]="e.cuotaBaja" aria-label="Cuota de consultas de DNI" data-testid="cuota-dni">
				<p class="cuota__resumen">
					<i [class]="e.cuotaBaja ? 'pi pi-exclamation-triangle' : 'pi pi-info-circle'" aria-hidden="true"></i>
					Consultas de DNI: quedan {{ e.restantesTotal }} de {{ e.topeTotal }}.
					@if (e.cuotaBaja) {
						<strong data-testid="cuota-baja">Cuota baja.</strong>
					}
				</p>
				<ul class="cuota__lista">
					@for (p of e.proveedores; track p.proveedor) {
						<li>
							{{ p.proveedor }}: {{ p.restantes }} de {{ p.tope }}
							@if (p.seRestablece) {
								· se restablece el {{ p.seRestablece | date: 'dd/MM/yyyy' }}
							}
						</li>
					}
				</ul>
			</aside>
		}
	`,
	styleUrl: './ficha-cuota-dni.component.scss',
})
export class FichaCuotaDniComponent {
	private readonly facade = inject(FichaCuotaDniFacade);
	private readonly perfil = inject(UserProfileService);
	private readonly destroyRef = inject(DestroyRef);

	private readonly datos = signal<DniCuotaEstado | null>(null);
	private pedido = false;

	/** Solo con la función encendida; apagada (o sin respuesta) no muestra nada. */
	protected readonly estado = computed(() => {
		const d = this.datos();
		return d?.habilitado ? d : null;
	});

	constructor() {
		// El rol puede resolverse tarde: se pide una sola vez, cuando ya se sabe que es Administrador.
		effect(() => {
			if (this.perfil.userRole() !== 'Administrador') return;
			untracked(() => this.cargar());
		});
	}

	private cargar(): void {
		if (this.pedido) return;
		this.pedido = true;
		this.facade
			.cuota()
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({ next: (d) => this.datos.set(d), error: () => this.datos.set(null) });
	}
}
