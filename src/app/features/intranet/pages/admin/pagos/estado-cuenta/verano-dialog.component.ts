// #region Imports
import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import type { ConceptoVerano, GenerarCargosAlumnoPayload, VistaPreviaGeneracion } from '@data/models';
import { EduButton, EduCheckbox, EduDialog, EduMessage } from '@edu-ui';
import { etiquetaConcepto } from '@shared/utils';
import { formatSoles } from '../utils/pagos-format.util';
import { VeranoFacade } from './verano.facade';
// #endregion

const MESES: readonly ConceptoVerano[] = ['VERANO_ENERO', 'VERANO_FEBRERO'];

const MOTIVOS: Record<string, string> = {
	SIN_PARAMETROS: 'Faltan los parámetros de cobranza de ese año (Configurar año, paso 1).',
	SIN_MONTO: 'Falta el monto de verano para el nivel del alumno (Configurar año, paso 2).',
	ALUMNO_NO_MATRICULADO: 'El alumno no tiene matrícula activa en ese año.',
};

/**
 * INV-PG26: cobrar el verano (enero, febrero o ambos) a un alumno concreto. Vista previa → confirmar; sin
 * vencimiento. Repetirlo no duplica: el mes ya cargado aparece como «ya existe».
 */
@Component({
	selector: 'app-verano-dialog',
	standalone: true,
	imports: [FormsModule, EduDialog, EduButton, EduCheckbox, EduMessage],
	providers: [VeranoFacade],
	styles: `
		.verano { display: flex; flex-direction: column; gap: 0.75rem; }
		.verano p, .verano ul { margin: 0; }
		.verano ul { padding-left: 1.25rem; }
		.verano__anios { display: flex; gap: 1.25rem; margin: 0; padding: 0; border: 0; }
		.verano__anios legend { margin-bottom: 0.25rem; font-weight: 600; }
		.verano__anios label { display: inline-flex; align-items: center; gap: 0.35rem; min-height: 2.75rem; }
		.verano__acciones { display: flex; justify-content: flex-end; gap: 0.5rem; }
	`,
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<edu-dialog
			[visible]="visible()"
			(visibleChange)="onVisibleChange($event)"
			[modal]="true"
			[draggable]="false"
			[resizable]="false"
			[closable]="!guardando()"
			header="Agregar verano"
			[style]="{ width: '440px' }"
			appendTo="body"
		>
			<div class="verano">
				<p class="verano__alumno"><strong>{{ nombre() }}</strong></p>
				<fieldset class="verano__anios" [disabled]="guardando()">
					<legend>Año</legend>
					@for (opcion of anios(); track opcion) {
						<label>
							<input type="radio" name="anio-verano" [value]="opcion" [checked]="anio() === opcion" (change)="cambiarAnio(opcion)" />
							{{ opcion }}
						</label>
					}
				</fieldset>
				@for (mes of meses; track mes) {
					<edu-checkbox
						[label]="etiqueta(mes)"
						[ngModel]="elegidos().includes(mes)"
						(ngModelChange)="marcar(mes, $event)"
						[disabled]="guardando()"
					/>
				}
				@if (calculando()) {
					<p role="status">Calculando…</p>
				}
				@if (vistaPrevia(); as vp) {
					<ul aria-live="polite" data-testid="verano-vista-previa">
						@for (fila of vp.porConcepto; track fila.concepto) {
							<li>{{ etiqueta(fila.concepto) }}: {{ estadoFila(fila) }}</li>
						}
					</ul>
					@for (razon of motivos(); track razon) {
						<edu-message severity="info" [text]="razon" />
					}
				}
				@if (error(); as mensaje) {
					<edu-message severity="danger" [text]="mensaje" />
				}
				<div class="verano__acciones">
					<edu-button label="Cancelar" severity="secondary" [text]="true" [disabled]="guardando()" (click)="onVisibleChange(false)" />
					<edu-button
						label="Generar cargos"
						icon="pi pi-check"
						[loading]="guardando()"
						[disabled]="!puedeGenerar()"
						(click)="generar()"
						data-testid="verano-generar"
					/>
				</div>
			</div>
		</edu-dialog>
	`,
})
export class VeranoDialogComponent {
	private readonly facade = inject(VeranoFacade);

	readonly generado = output<void>();

	protected readonly meses = MESES;
	protected readonly etiqueta = etiquetaConcepto;
	protected readonly visible = signal(false);
	protected readonly nombre = signal('');
	protected readonly anios = signal<number[]>([]);
	protected readonly anio = signal(0);
	protected readonly elegidos = signal<ConceptoVerano[]>([]);
	protected readonly vistaPrevia = this.facade.vistaPrevia;
	protected readonly calculando = this.facade.calculando;
	protected readonly guardando = this.facade.guardando;
	protected readonly error = this.facade.error;

	protected readonly motivos = computed(() => [
		...new Set((this.vistaPrevia()?.omitidos ?? []).map((o) => MOTIVOS[o.motivo] ?? o.motivo)),
	]);
	protected readonly puedeGenerar = computed(
		() => !this.calculando() && !this.guardando() && (this.vistaPrevia()?.aCrear ?? 0) > 0,
	);

	private estudianteId = 0;

	open(estudianteId: number, nombre: string, hoy = new Date()): void {
		this.estudianteId = estudianteId;
		this.nombre.set(nombre);
		// El verano es anterior a marzo: desde marzo lo habitual es preparar el del año siguiente.
		const actual = hoy.getFullYear();
		this.anios.set([actual, actual + 1]);
		this.anio.set(hoy.getMonth() < 2 ? actual : actual + 1);
		this.elegidos.set([]);
		this.visible.set(true);
		this.calcular();
	}

	protected cambiarAnio(anio: number): void {
		this.anio.set(anio);
		this.calcular();
	}

	protected marcar(mes: ConceptoVerano, marcado: boolean): void {
		this.elegidos.update((actuales) => MESES.filter((m) => (m === mes ? marcado : actuales.includes(m))));
		this.calcular();
	}

	protected estadoFila(fila: VistaPreviaGeneracion['porConcepto'][number]): string {
		if (fila.aCrear === 0) return fila.yaExisten > 0 ? 'ya existe' : 'no se puede generar';
		return fila.importeBase == null ? 'se crea' : `se crea por ${formatSoles(fila.importeBase)}`;
	}

	protected onVisibleChange(visible: boolean): void {
		if (visible || this.guardando()) return;
		this.visible.set(false);
	}

	protected generar(): void {
		if (!this.puedeGenerar()) return;
		this.facade.generar(this.payload(), () => {
			this.visible.set(false);
			this.generado.emit();
		});
	}

	private payload(): GenerarCargosAlumnoPayload {
		return { anio: this.anio(), estudianteId: this.estudianteId, esNuevo: false, verano: this.elegidos() };
	}

	private calcular(): void {
		this.facade.calcular(this.payload());
	}
}
