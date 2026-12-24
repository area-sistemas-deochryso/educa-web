// #region Imports
import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import type { ConceptoGenerable, GenerarCargosPayload, PagosSalonOpcion } from '@data/models';
import { EduButton, EduCheckbox, EduDialog, EduMessage } from '@edu-ui';
import { etiquetaConcepto } from '@shared/utils';
import { ConsistenciaSalonesFacade } from './consistencia-salones.facade';
// #endregion

type Salon = PagosSalonOpcion & { total?: number };

const CONCEPTOS: readonly ConceptoGenerable[] = ['MATRICULA', 'PENSION'];

const MOTIVOS: Record<string, string> = {
	SIN_PARAMETROS: 'Faltan los parámetros de cobranza del año (Configurar año, paso 1).',
	SIN_MONTO: 'Falta algún monto para el nivel (Configurar año, paso 2).',
	SIN_CRONOGRAMA: 'Sin cronograma no se generan pensiones (Configurar año, paso 3).',
};

/** Matriculados sin cargo agrupados por salón, con «Generar cargos» del salón. La inscripción no se genera aquí. */
@Component({
	selector: 'app-consistencia-salones',
	standalone: true,
	imports: [FormsModule, RouterLink, EduButton, EduCheckbox, EduDialog, EduMessage],
	providers: [ConsistenciaSalonesFacade],
	styles: `
		.grupo { border: 1px solid var(--surface-border, #dee2e6); border-radius: 8px; margin-bottom: 0.5rem; }
		.grupo__cabecera { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem; padding: 0.25rem 0.75rem; }
		.grupo__alternar { display: inline-flex; align-items: center; gap: 0.5rem; min-height: 2.75rem; border: 0; background: none; color: var(--text-color); font: inherit; cursor: pointer; }
		.grupo__total { color: var(--text-color-secondary); font-size: 0.875rem; }
		.grupo ul { list-style: none; margin: 0; padding: 0 0.75rem 0.5rem; }
		.grupo li { display: flex; justify-content: space-between; align-items: center; min-height: 2.5rem; border-top: 1px solid var(--surface-border, #dee2e6); font-size: 0.9rem; }
		.grupo__estado { margin: 0; padding: 0 0.75rem 0.5rem; color: var(--text-color-secondary); }
		.dialogo { display: flex; flex-direction: column; gap: 0.75rem; }
		.dialogo p, .dialogo ul { margin: 0; }
		.dialogo ul { padding-left: 1.25rem; }
		.acciones { display: flex; justify-content: flex-end; gap: 0.5rem; }
	`,
	template: `
		@for (salon of salones(); track salon.salonId) {
			<section class="grupo">
				<div class="grupo__cabecera">
					<button type="button" class="grupo__alternar" [attr.aria-expanded]="abierto() === salon.salonId" data-testid="grupo-salon" (click)="alternar(salon.salonId)">
						<i [class]="abierto() === salon.salonId ? 'pi pi-chevron-down' : 'pi pi-chevron-right'" aria-hidden="true"></i>
						<strong>{{ salon.nombre }}</strong>
						@if (salon.total !== undefined && salon.total !== null) {
							<span class="grupo__total">{{ salon.total }} sin cargo</span>
						}
					</button>
					<edu-button label="Generar cargos del salón" icon="pi pi-plus" size="small" [outlined]="true" data-testid="generar-salon" (click)="abrir(salon)" />
				</div>
				@if (abierto() === salon.salonId) {
					@if (facade.errorAlumnos()) {
						<p class="grupo__estado" role="alert">No se pudo cargar el salón. Ciérralo y ábrelo otra vez.</p>
					} @else if (facade.alumnos(); as alumnos) {
						<ul>
							@for (fila of alumnos; track fila.estudianteId) {
								<li>
									<span>{{ fila.estudiante }}</span>
									<a [routerLink]="['/intranet/admin/pagos/estado-cuenta', fila.estudianteId]" [attr.aria-label]="'Ver el estado de cuenta de ' + fila.estudiante" title="Estado de cuenta">
										<i class="pi pi-eye" aria-hidden="true"></i>
									</a>
								</li>
							}
						</ul>
					} @else {
						<p class="grupo__estado" role="status">Cargando…</p>
					}
				}
			</section>
		}

		<edu-dialog
			[visible]="salonDialogo() !== null"
			(visibleChange)="cerrar($event)"
			[modal]="true"
			[draggable]="false"
			[resizable]="false"
			[closable]="!facade.generando()"
			header="Generar cargos del salón"
			[style]="{ width: '460px' }"
			appendTo="body"
		>
			@if (salonDialogo(); as salon) {
				<div class="dialogo">
					<p><strong>{{ salon.nombre }}</strong> · año {{ anio() }}</p>
					@for (concepto of conceptos; track concepto) {
						<edu-checkbox
							[label]="etiqueta(concepto)"
							[ngModel]="elegidos().includes(concepto)"
							(ngModelChange)="marcar(concepto, $event)"
							[disabled]="facade.generando()"
						/>
					}
					@if (facade.calculando()) {
						<p role="status">Calculando…</p>
					}
					@if (facade.vistaPrevia(); as vp) {
						<p aria-live="polite" data-testid="salon-vista-previa">
							Se crearán <strong>{{ vp.aCrear }}</strong> cargos
							@if (vp.nacenSinDato > 0) {
								({{ vp.nacenSinDato }} quedan por confirmar)
							}
							· ya existen {{ vp.yaExisten }}.
						</p>
						@for (omitido of vp.omitidos; track $index) {
							<edu-message severity="info" [text]="motivo(omitido.motivo)" />
						}
					}
					@if (facade.error(); as mensaje) {
						<edu-message severity="danger" [text]="mensaje" />
					}
					<div class="acciones">
						<edu-button label="Cancelar" severity="secondary" [text]="true" [disabled]="facade.generando()" (click)="cerrar(false)" />
						<edu-button
							label="Confirmar"
							icon="pi pi-check"
							[loading]="facade.generando()"
							[disabled]="facade.calculando() || (facade.vistaPrevia()?.aCrear ?? 0) === 0"
							data-testid="salon-confirmar"
							(click)="generar()"
						/>
					</div>
				</div>
			}
		</edu-dialog>
	`,
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConsistenciaSalonesComponent {
	protected readonly facade = inject(ConsistenciaSalonesFacade);

	readonly salones = input.required<Salon[]>();
	readonly anio = input.required<number | null>();
	readonly generado = output<void>();

	protected readonly conceptos = CONCEPTOS;
	protected readonly etiqueta = etiquetaConcepto;
	protected readonly abierto = signal<number | null>(null);
	protected readonly salonDialogo = signal<Salon | null>(null);
	protected readonly elegidos = signal<ConceptoGenerable[]>([]);

	protected alternar(salonId: number): void {
		const abrir = this.abierto() !== salonId;
		this.abierto.set(abrir ? salonId : null);
		if (abrir) this.facade.cargarAlumnos(salonId);
	}

	protected abrir(salon: Salon): void {
		this.salonDialogo.set(salon);
		this.elegidos.set([...CONCEPTOS]);
		this.previsualizar();
	}

	protected marcar(concepto: ConceptoGenerable, marcado: boolean): void {
		this.elegidos.update((actuales) => CONCEPTOS.filter((c) => (c === concepto ? marcado : actuales.includes(c))));
		this.previsualizar();
	}

	protected motivo(codigo: string): string {
		return MOTIVOS[codigo] ?? codigo;
	}

	protected cerrar(visible: boolean): void {
		if (!visible && !this.facade.generando()) this.salonDialogo.set(null);
	}

	protected generar(): void {
		const payload = this.payload();
		if (!payload) return;
		this.facade.generar(payload, () => {
			this.salonDialogo.set(null);
			this.abierto.set(null);
			this.generado.emit();
		});
	}

	private previsualizar(): void {
		const payload = this.payload();
		if (payload) this.facade.previsualizar(payload);
	}

	private payload(): GenerarCargosPayload | null {
		const salon = this.salonDialogo();
		const anio = this.anio();
		if (!salon || anio === null) return null;
		return { anio, conceptos: this.elegidos(), salonId: salon.salonId, inscripcionEstudianteIds: null };
	}
}
