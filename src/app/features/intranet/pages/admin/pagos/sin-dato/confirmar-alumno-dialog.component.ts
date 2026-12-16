// #region Imports
import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import type { DesenlaceSinDato, FiltroSinDato, SinDatoCargo, SinDatoFila } from '@data/models';
import { EduButton, EduCheckbox, EduDialog, EduMessage, EduSelect } from '@edu-ui';
import { DESENLACES, armarPayloadConfirmacion, etiquetaConcepto } from '../utils/carga-inicial.logic';
import { formatSoles } from '../utils/pagos-format.util';
import { ConfirmarLoteFacade } from './confirmar-lote.facade';
// #endregion

/**
 * Confirmar los «sin dato» de un alumno desde su fila (INV-PG14): se marcan los cargos (todos al abrir) y se elige el
 * desenlace, sin valor por defecto. Reutiliza la vista previa → confirmar de la confirmación en bloque.
 */
@Component({
	selector: 'app-confirmar-alumno-dialog',
	standalone: true,
	imports: [FormsModule, EduButton, EduCheckbox, EduDialog, EduMessage, EduSelect],
	providers: [ConfirmarLoteFacade],
	styles: `
		.alumno-dialogo { display: flex; flex-direction: column; gap: 0.75rem; }
		.alumno-dialogo p { margin: 0; }
		.alumno-dialogo label.desenlace { display: flex; flex-direction: column; gap: 0.25rem; }
		.acciones { display: flex; justify-content: flex-end; gap: 0.5rem; }
	`,
	template: `
		<edu-dialog
			[visible]="visible()"
			(visibleChange)="onVisibleChange($event)"
			[modal]="true"
			[draggable]="false"
			[resizable]="false"
			[closable]="!facade.confirmando()"
			header="Confirmar «sin dato»"
			[style]="{ width: '480px' }"
			appendTo="body"
		>
			@if (fila(); as alumno) {
				<div class="alumno-dialogo">
					<p><strong>{{ alumno.estudiante }}</strong> · {{ alumno.salon }}</p>
					@if (!facade.resultado()) {
						@for (cargo of alumno.detalle; track cargo.cargoId) {
							<edu-checkbox
								[label]="linea(cargo)"
								[ngModel]="elegidos().includes(cargo.cargoId)"
								(ngModelChange)="marcar(cargo.cargoId, $event)"
								[disabled]="facade.confirmando()"
							/>
						}
						<label class="desenlace">
							<span>¿Qué pasa con estos cargos?</span>
							<edu-select
								[options]="desenlaces"
								[ngModel]="desenlace()"
								(ngModelChange)="desenlace.set($event)"
								optionLabel="label"
								optionValue="value"
								placeholder="Elige un desenlace"
								appendTo="body"
							/>
						</label>
					}
					@if (facade.error(); as mensaje) {
						<edu-message severity="danger" [text]="mensaje" />
					}
					@if (facade.resultado(); as res) {
						<edu-message severity="success" [text]="'Cargos confirmados: ' + res.confirmados" />
					}
					<div class="acciones">
						<edu-button
							[label]="facade.resultado() ? 'Cerrar' : 'Cancelar'"
							severity="secondary"
							[text]="true"
							[disabled]="facade.confirmando()"
							(click)="onVisibleChange(false)"
						/>
						@if (!facade.resultado()) {
							<edu-button
								label="Confirmar"
								icon="pi pi-check"
								[loading]="facade.confirmando()"
								[disabled]="!puedeConfirmar()"
								data-testid="confirmar-alumno-aceptar"
								(click)="confirmar()"
							/>
						}
					</div>
				</div>
			}
		</edu-dialog>
	`,
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmarAlumnoDialogComponent {
	readonly cerrado = output<{ huboCambios: boolean }>();

	protected readonly facade = inject(ConfirmarLoteFacade);
	protected readonly desenlaces = DESENLACES;

	protected readonly visible = signal(false);
	protected readonly fila = signal<SinDatoFila | null>(null);
	protected readonly elegidos = signal<number[]>([]);
	protected readonly desenlace = signal<DesenlaceSinDato | null>(null);
	private anio = 0;

	/** La vista previa debe corresponder a lo marcado: sin ella no se confirma. */
	protected readonly puedeConfirmar = computed(
		() =>
			this.desenlace() !== null &&
			this.elegidos().length > 0 &&
			!this.facade.calculando() &&
			!this.facade.confirmando() &&
			(this.facade.vistaPrevia()?.cargos ?? 0) > 0,
	);

	open(fila: SinDatoFila, anio: number): void {
		this.anio = anio;
		this.fila.set(fila);
		this.elegidos.set(fila.detalle.map((c) => c.cargoId));
		this.desenlace.set(null);
		this.visible.set(true);
		this.recalcular();
	}

	protected linea(cargo: SinDatoCargo): string {
		const cuota = cargo.cuota ? ` · ${cargo.cuota}` : '';
		return `${etiquetaConcepto(cargo.concepto)}${cuota} · ${formatSoles(cargo.montoBase)}`;
	}

	protected marcar(cargoId: number, marcado: boolean): void {
		this.elegidos.update((ids) => (marcado ? [...ids, cargoId] : ids.filter((id) => id !== cargoId)));
		this.recalcular();
	}

	protected confirmar(): void {
		const desenlace = this.desenlace();
		const vp = this.facade.vistaPrevia();
		if (!desenlace || !vp || !this.puedeConfirmar()) return;
		this.facade.confirmar(armarPayloadConfirmacion(this.filtro(), desenlace, '', vp.cargos));
	}

	protected onVisibleChange(visible: boolean): void {
		if (visible || this.facade.confirmando()) return;
		this.visible.set(false);
		this.cerrado.emit({ huboCambios: this.facade.resultado() !== null });
	}

	private filtro(): FiltroSinDato {
		return {
			anio: this.anio,
			salonId: null,
			estudianteId: this.fila()?.estudianteId ?? null,
			concepto: null,
			cuotaDesde: null,
			cuotaHasta: null,
			cargoIds: this.elegidos(),
		};
	}

	private recalcular(): void {
		this.facade.reiniciar();
		// Sin cargos marcados no se consulta: el filtro por alumno a secas tomaría todos.
		if (this.elegidos().length > 0) this.facade.calcular(this.filtro());
	}
}
