import {
	ChangeDetectionStrategy,
	Component,
	OnInit,
	computed,
	inject,
	signal,
} from '@angular/core';

import { ConnectivityService } from '@core/services/connectivity';
import type { MiCargo } from '@data/models';

import { PageHeaderComponent } from '@intranet-shared/components';
import { EduButton, EduStateBlock, EduStatusChip } from '@edu-ui';
import {
	conceptoVencimiento,
	esEnRevision,
	detalleDePago,
	estaVacio,
	etiquetaEstado,
	etiquetaVigencia,
	formatFecha,
	formatHora,
	formatSoles,
	plazoVencimiento,
	textoEnRevision,
	tituloCargo,
} from './mis-pagos.logic';
import { PagoEnLineaPanelComponent } from './pago-en-linea-panel/pago-en-linea-panel.component';
import {
	alternarCuota,
	cuotasMarcadas,
	esPagable,
	tieneAnteriorSinMarcar,
	topeAplicable,
	totalSeleccion,
} from './seleccion-cuotas.logic';
import { MisPagosFacade } from './services/mis-pagos.facade';
import { PagoEnLineaFacade } from './services/pago-en-linea.facade';

/**
 * «Mis pagos» del estudiante (xrepo-124 F8): vista de solo lectura de su propia cuenta (INV-PG17).
 * La única escritura es pagar cuotas propias en línea (xrepo-126 F5): se eligen las cuotas, se ve el total y el
 * pago lo confirma el servidor, nunca el navegador. Anular, adjuntar o descargar siguen siendo del colegio.
 * Móvil primero: las cuotas van como tarjetas, no como tabla ancha.
 */
@Component({
	selector: 'app-estudiante-mis-pagos',
	standalone: true,
	imports: [
		EduButton,
		EduStateBlock,
		EduStatusChip,
		PageHeaderComponent,
		PagoEnLineaPanelComponent,
	],
	providers: [MisPagosFacade, PagoEnLineaFacade],
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './estudiante-mis-pagos.component.html',
	styleUrl: './estudiante-mis-pagos.component.scss',
})
export class EstudianteMisPagosComponent implements OnInit {
	protected readonly facade = inject(MisPagosFacade);

	protected readonly vacio = computed(() => {
		const cuenta = this.facade.cuenta();
		return cuenta ? estaVacio(cuenta) : false;
	});

	private readonly conectividad = inject(ConnectivityService);
	private readonly pagoFacade = inject(PagoEnLineaFacade);

	protected readonly seleccion = signal<ReadonlySet<number>>(new Set());
	protected readonly panelAbierto = signal(false);
	protected readonly sinConexion = computed(() => !this.conectividad.isOnline());

	private readonly cargos = computed(() => this.facade.cuenta()?.cargos ?? []);
	protected readonly cargoIds = computed(() =>
		cuotasMarcadas(this.cargos(), this.seleccion()).map((c) => c.cargoId),
	);
	protected readonly total = computed(() => totalSeleccion(this.cargos(), this.seleccion()));
	protected readonly tope = computed(() =>
		topeAplicable(
			this.cargos(),
			this.seleccion(),
			this.facade.cuenta()?.pagoEnLinea.topesYapePlin ?? [],
		),
	);
	protected readonly puedePagar = computed(
		() => this.facade.cuenta()?.pagoEnLinea.disponible === true,
	);

	// Funciones puras expuestas al template.
	protected readonly pagable = esPagable;
	protected readonly soles = formatSoles;
	protected readonly fecha = formatFecha;
	protected readonly hora = formatHora;
	protected readonly detallePago = detalleDePago;
	protected readonly titulo = tituloCargo;
	protected readonly estado = etiquetaEstado;
	protected readonly vigencia = etiquetaVigencia;
	protected readonly enRevision = esEnRevision;
	protected readonly textoRevision = textoEnRevision;
	protected readonly conceptoVencimiento = conceptoVencimiento;
	protected readonly plazo = plazoVencimiento;

	ngOnInit(): void {
		// Tras aprobar, o si las cuotas cambiaron, se pide la cuenta de nuevo y se limpia la selección.
		this.pagoFacade.alRefrescarCuenta(() => {
			this.seleccion.set(new Set());
			this.facade.cargar();
		});
		this.facade.cargar();
	}

	/** Casilla deshabilitada con motivo visible: hay una cuota anterior sin marcar. */
	protected bloqueada(cargo: MiCargo): boolean {
		return (
			esPagable(cargo) &&
			!this.seleccion().has(cargo.cargoId) &&
			tieneAnteriorSinMarcar(this.cargos(), this.seleccion(), cargo)
		);
	}

	protected marcada(cargo: MiCargo): boolean {
		return cargo.cargoId != null && this.seleccion().has(cargo.cargoId);
	}

	protected alternar(cargo: MiCargo): void {
		if (cargo.cargoId == null) return;
		this.seleccion.set(alternarCuota(this.cargos(), this.seleccion(), cargo.cargoId));
	}

	protected abrirPanel(): void {
		this.panelAbierto.set(true);
	}

	onRetry(): void {
		this.facade.cargar();
	}
}
