// #region Imports
import {
	ChangeDetectionStrategy,
	Component,
	ElementRef,
	Injector,
	type WritableSignal,
	afterNextRender,
	computed,
	effect,
	inject,
	input,
	linkedSignal,
	untracked,
} from '@angular/core';
import { FormsModule } from '@angular/forms';

import { EduButton, EduConfirmationService, EduDatePicker, EduInputText, EduMessage } from '@edu-ui';
import {
	type DatosParametros,
	fechaDesdeIso,
	fechaInicialEnAnio,
	parametrosValidos,
} from '../utils/carga-inicial.logic';
import { ParametrosAnioFacade } from './parametros-anio.facade';
import {
	ERROR_OBLIGATORIO,
	type LecturaImporte,
	leerImporte,
	motivoNoGuardarParametros,
	textoImporte,
} from './parametros-anio.logic';
import { parametrosCambiaron } from './seccion.logic';
// #endregion

/**
 * Paso 1 de «Configurar año»: los parámetros del año (D1). La fecha inicial es opcional: sin ella rige `INV-PG14` tal cual
 * (las cuotas vencidas nacen «sin dato»). Cambiarla no reescribe cargos ya generados.
 * El formulario se deriva de lo último que devolvió el servidor (`linkedSignal`), así que `hayCambios` compara siempre
 * contra esa base: la pantalla lo lee para avisar antes de perder ediciones y para bloquear «Generar».
 */
@Component({
	selector: 'app-parametros-anio',
	standalone: true,
	imports: [FormsModule, EduButton, EduDatePicker, EduInputText, EduMessage],
	template: `
		<section class="seccion" aria-labelledby="parametros-title">
			<h3 id="parametros-title" class="seccion__title" tabindex="-1">1. Parámetros del año {{ anio() }}</h3>

			@switch (facade.estado()) {
				@case ('cargando') {
					<p class="seccion__nota" role="status">Cargando parámetros…</p>
				}
				@case ('error') {
					@if (facade.error(); as mensaje) {
						<edu-message severity="danger" [text]="mensaje" />
					}
				}
				@default {
					@if (!facade.parametros() && !facade.error()) {
						<edu-message severity="info" text="Este año todavía no tiene parámetros. Complétalos y guárdalos para poder generar cargos." />
					}
					<div class="campos">
						<div class="campo">
							<label for="pago-minimo">Pago mínimo por partes (S/) <span aria-hidden="true">*</span></label>
							<input
								eduInputText
								type="text"
								inputmode="decimal"
								autocomplete="off"
								placeholder="0.00"
								aria-required="true"
								id="pago-minimo"
								[ngModel]="pagoMinimoTexto()"
								(ngModelChange)="pagoMinimoTexto.set($event)"
								(blur)="normalizar(pagoMinimoTexto)"
								[attr.aria-invalid]="errorPagoMinimo() ? 'true' : null"
								[attr.aria-describedby]="errorPagoMinimo() ? 'pago-minimo-error' : null"
							/>
							@if (errorPagoMinimo(); as e) {
								<small class="campo__error" id="pago-minimo-error">{{ e }}</small>
							}
							<small>Un pago por partes se acepta solo si supera este monto.</small>
						</div>
						<div class="campo">
							<label for="recargo-cuota">Recargo por cuota vencida (S/) <span aria-hidden="true">*</span></label>
							<input
								eduInputText
								type="text"
								inputmode="decimal"
								autocomplete="off"
								placeholder="0.00"
								aria-required="true"
								id="recargo-cuota"
								[ngModel]="recargoTexto()"
								(ngModelChange)="recargoTexto.set($event)"
								(blur)="normalizar(recargoTexto)"
								[attr.aria-invalid]="errorRecargo() ? 'true' : null"
								[attr.aria-describedby]="errorRecargo() ? 'recargo-cuota-error' : null"
							/>
							@if (errorRecargo(); as e) {
								<small class="campo__error" id="recargo-cuota-error">{{ e }}</small>
							}
						</div>
						<label class="campo">
							<span>Fecha inicial del sistema (opcional)</span>
							<edu-datepicker
								[ngModel]="fechaInicial()"
								(ngModelChange)="fechaInicial.set($event)"
								[minDate]="inicioAnio()"
								[maxDate]="finAnio()"
								[showClear]="true"
								ariaLabel="Fecha inicial del sistema"
								dateFormat="dd/mm/yyyy"
								appendTo="body"
							/>
							<small>
								Las cuotas que vencieron antes de esta fecha nacen «sin dato». Sin fecha, nacen «sin dato» todas las ya vencidas. Cambiarla no reescribe cargos
								ya generados.
							</small>
						</label>
					</div>
					@if (!fechaEnAnio()) {
						<edu-message severity="danger" text="La fecha inicial debe caer dentro del año elegido." />
					}
					@if (facade.error(); as mensaje) {
						<edu-message severity="danger" [text]="mensaje" />
					}
					@if (facade.guardado() && !hayCambios()) {
						<edu-message severity="success" text="Parámetros guardados." />
					}
					<div class="acciones">
						<edu-button
							label="Guardar parámetros"
							icon="pi pi-save"
							severity="success"
							[loading]="facade.guardando()"
							[disabled]="!puedeGuardar()"
							(click)="guardar()"
						/>
						@if (hayCambios()) {
							<edu-button
								data-testid="descartar-parametros"
								label="Descartar cambios"
								severity="danger"
								[outlined]="true"
								[disabled]="facade.guardando()"
								(click)="descartar()"
							/>
						}
					</div>
					@if (!facade.guardando() && motivoNoGuardar(); as motivo) {
						<p class="ayuda" data-testid="motivo-parametros">{{ motivo }}</p>
					}
				}
			}
		</section>
	`,
	styleUrl: './configurar-anio.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ParametrosAnioComponent {
	readonly anio = input.required<number>();
	protected readonly facade = inject(ParametrosAnioFacade);
	private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
	private readonly injector = inject(Injector);
	private readonly confirmacion = inject(EduConfirmationService);

	// #region Formulario
	/**
	 * La base del formulario. Lleva el año además de lo leído: un año sin fila seguido de otro sin fila deja `parametros`
	 * en `null` sin cambio, y aun así el formulario tiene que vaciarse.
	 */
	private readonly base = computed(() => ({ anio: this.anio(), parametros: this.facade.parametros() }));

	protected readonly pagoMinimoTexto = linkedSignal({
		source: this.base,
		computation: ({ parametros }) => textoImporte(parametros?.pagoMinimoPartes),
	});
	protected readonly recargoTexto = linkedSignal({
		source: this.base,
		computation: ({ parametros }) => textoImporte(parametros?.montoRecargo),
	});
	protected readonly fechaInicial = linkedSignal({
		source: this.base,
		computation: ({ parametros }) => fechaDesdeIso(parametros?.fechaInicial),
	});

	private readonly pagoMinimo = computed(() => leerImporte(this.pagoMinimoTexto()));
	private readonly recargo = computed(() => leerImporte(this.recargoTexto()));

	private readonly datos = computed<DatosParametros>(() => ({
		anio: this.anio(),
		pagoMinimoPartes: this.pagoMinimo().valor,
		montoRecargo: this.recargo().valor,
		fechaInicial: this.fechaInicial(),
	}));
	// #endregion

	/** Ediciones respecto de lo guardado; lo lee la pantalla para avisar antes de perderlas. */
	readonly hayCambios = computed(
		() =>
			parametrosCambiaron(this.datos(), this.facade.parametros()) ||
			// Algo ilegible también es una edición: en un año sin fila no cambia ningún valor leído.
			this.pagoMinimo().error !== null ||
			this.recargo().error !== null,
	);
	protected readonly errorPagoMinimo = computed(() => this.errorDe(this.pagoMinimo()));
	protected readonly errorRecargo = computed(() => this.errorDe(this.recargo()));
	/** Por qué no se puede guardar; también lo muestra la barra de cambios de la página. */
	readonly motivoNoGuardar = computed(() =>
		motivoNoGuardarParametros({
			camposPorCorregir: [
				...(this.pagoMinimo().valor === null ? ['Pago mínimo por partes'] : []),
				...(this.recargo().valor === null ? ['Recargo por cuota vencida'] : []),
			],
			fechaEnAnio: this.fechaEnAnio(),
			hayCambios: this.hayCambios(),
		}),
	);

	protected readonly inicioAnio = computed(() => new Date(this.anio(), 0, 1));
	protected readonly finAnio = computed(() => new Date(this.anio(), 11, 31));
	protected readonly fechaEnAnio = computed(() => fechaInicialEnAnio(this.fechaInicial(), this.anio()));
	protected readonly puedeGuardar = computed(
		() =>
			this.facade.estado() === 'lista' &&
			!this.facade.guardando() &&
			this.hayCambios() &&
			parametrosValidos(this.datos()),
	);

	constructor() {
		effect(() => {
			const anio = this.anio();
			untracked(() => this.facade.cargar(anio));
		});
	}

	// #region Handlers
	protected guardar(): void {
		if (!this.puedeGuardar()) return;
		this.facade.guardar(this.datos());
	}

	/** Solo reescribe la forma («5,5» → «5.50»); lo que no se puede leer se deja como está. */
	protected normalizar(campo: WritableSignal<string>): void {
		const { valor } = leerImporte(campo());
		if (valor !== null) campo.set(textoImporte(valor));
	}

	descartar(): void {
		this.confirmacion.confirm({
			header: 'Descartar cambios',
			message: 'Se perderán los parámetros que escribiste y no guardaste.',
			icon: 'pi pi-exclamation-triangle',
			acceptLabel: 'Descartar',
			rejectLabel: 'Seguir editando',
			acceptButtonSeverity: 'danger',
			accept: () => {
				const parametros = this.facade.parametros();
				this.pagoMinimoTexto.set(textoImporte(parametros?.pagoMinimoPartes));
				this.recargoTexto.set(textoImporte(parametros?.montoRecargo));
				this.fechaInicial.set(fechaDesdeIso(parametros?.fechaInicial));
				// El botón desaparece al no quedar cambios: el foco vuelve al título.
				afterNextRender(
					() => this.host.nativeElement.querySelector<HTMLElement>('#parametros-title')?.focus(),
					{ injector: this.injector },
				);
			},
		});
	}

	/** Un campo vacío solo se marca cuando ya hay algo escrito o guardado: un año nuevo no arranca en rojo. */
	private errorDe(lectura: LecturaImporte): string | null {
		if (lectura.error) return lectura.error;
		const empezado = this.facade.parametros() !== null || this.hayCambios();
		return lectura.valor === null && empezado ? ERROR_OBLIGATORIO : null;
	}
	// #endregion
}
