import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs/operators';

import { logger } from '@core/helpers';
import type { PagoCorte } from '@data/models';
import { FotoFechaSelectorComponent } from '../foto-fecha/foto-fecha-selector.component';
import { PanelCobranzaFacade } from '../panel-cobranza/panel-cobranza.facade';
import { HOY, esFechaFutura, ordenarCortes, toIsoLocal } from '../panel-cobranza/panel-cobranza.logic';
import { QuienesDebenComponent } from '../quienes-deben/quienes-deben.component';

const FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Pantalla «Quiénes deben» (`/pagos/deben`): hospeda la lista de deudores con los mismos chips de fecha del panel.
 * El título y el subtítulo los pone el encabezado del shell, por eso la lista va sin su h2.
 * Acepta `?fecha=YYYY-MM-DD` (el panel lo envía en «Ver los N»); una fecha ausente, mal formada o futura vale «hoy».
 */
@Component({
	selector: 'app-quienes-deben-pantalla',
	standalone: true,
	imports: [FotoFechaSelectorComponent, QuienesDebenComponent],
	template: `
		<div class="pantalla">
			<app-foto-fecha-selector
				variante="chips"
				[seleccion]="seleccion()"
				[cortes]="cortes()"
				[hoy]="hoy"
				(seleccionChange)="seleccion.set($event)"
			/>
			<app-quienes-deben [fecha]="fechaFoto()" [ocultarTitulo]="true" />
		</div>
	`,
	styles: `
		.pantalla {
			display: flex;
			flex-direction: column;
			gap: 1rem;
		}
	`,
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuienesDebenPantallaComponent {
	private readonly api = inject(PanelCobranzaFacade);
	private readonly route = inject(ActivatedRoute);

	protected readonly hoy = toIsoLocal(new Date());
	private readonly fechaParam = toSignal(this.route.queryParamMap.pipe(map((q) => q.get('fecha'))), {
		initialValue: this.route.snapshot.queryParamMap.get('fecha'),
	});

	/** `HOY` o una fecha ISO; vuelve a calcularse si cambia el parámetro de la dirección. */
	protected readonly seleccion = linkedSignal<string>(() => this.desdeParametro(this.fechaParam()));
	protected readonly cortes = signal<PagoCorte[]>([]);

	/** Fecha de la foto; `null` = hoy. */
	protected readonly fechaFoto = computed<string | null>(() => (this.seleccion() === HOY ? null : this.seleccion()));

	constructor() {
		this.api.cortes(Number(this.hoy.slice(0, 4))).subscribe({
			next: (list) => this.cortes.set(ordenarCortes(list)),
			error: (err: unknown) => logger.error('[QuienesDebenPantalla] Error al cargar cortes', err),
		});
	}

	private desdeParametro(fecha: string | null): string {
		if (!fecha || !FECHA_ISO.test(fecha) || fecha === this.hoy || esFechaFutura(fecha, this.hoy)) return HOY;
		return fecha;
	}
}
