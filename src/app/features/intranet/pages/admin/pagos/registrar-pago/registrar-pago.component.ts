import { etiquetaConcepto, importeEditable } from '@shared/utils';
// #region Imports
import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';

import type { EstudianteBusqueda, PagoMedio } from '@data/models';
import { EduAutoComplete, EduButton, EduDatePicker, EduInputNumber, EduMessage, EduSelect, EduTemplate } from '@edu-ui';
import { formatFechaConDia, formatSoles } from '../utils/pagos-format.util';
import { PagoAdjuntosComponent } from '../pago-adjuntos/pago-adjuntos.component';
import { ConstanciaPagoFacade } from '../services/constancia-pago.facade';
import { RegistrarPagoFacade } from './registrar-pago.facade';
import {
	camposFaltantes,
	comprobanteSugerido,
	conceptoDeRuta,
	diferenciaCentavos,
	requisitosPago,
	teclaPermitidaEnMonto,
} from './registrar-pago.logic';
// #endregion

const MEDIOS: { label: string; value: PagoMedio }[] = [
	{ label: 'Efectivo', value: 'EFECTIVO' },
	{ label: 'Transferencia', value: 'TRANSFERENCIA' },
	{ label: 'Depósito', value: 'DEPOSITO' },
	{ label: 'Yape', value: 'YAPE' },
	{ label: 'Plin', value: 'PLIN' },
	{ label: 'Otro', value: 'OTRO' },
];

/** Fecha local como `yyyy-MM-dd` (sin pasar por UTC, para no correr el día). */
function isoLocal(fecha: Date): string {
	const y = fecha.getFullYear();
	const m = String(fecha.getMonth() + 1).padStart(2, '0');
	const d = String(fecha.getDate()).padStart(2, '0');
	return `${y}-${m}-${d}`;
}

/**
 * «Registrar pago»: el alumno que paga se elige con el buscador o llega por `?estudianteId=&nombre=` (desde «Quiénes deben»).
 * Muestra el grupo familiar, pide el reparto propuesto, lo deja editar y registra solo si cuadra con el monto.
 */
@Component({
	selector: 'app-registrar-pago',
	standalone: true,
	imports: [
		FormsModule,
		RouterLink,
		EduAutoComplete,
		EduButton,
		EduDatePicker,
		EduInputNumber,
		EduMessage,
		EduSelect,
		EduTemplate,
		PagoAdjuntosComponent,
	],
	providers: [RegistrarPagoFacade, ConstanciaPagoFacade],
	templateUrl: './registrar-pago.component.html',
	styleUrl: './registrar-pago.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegistrarPagoComponent {
	protected readonly facade = inject(RegistrarPagoFacade);
	protected readonly constancia = inject(ConstanciaPagoFacade);
	private readonly route = inject(ActivatedRoute);
	private readonly destroyRef = inject(DestroyRef);

	protected readonly medios = MEDIOS;
	protected readonly soles = formatSoles;

	protected readonly nombreConcepto = etiquetaConcepto;
	protected readonly fechaConDia = formatFechaConDia;
	protected readonly hoy = new Date();

	/** Alumno elegido en el buscador (o el precargado por la ruta); el autocomplete lo muestra como texto. */
	protected readonly seleccionado = signal<EstudianteBusqueda | null>(null);

	protected readonly monto = signal<number | null>(null);
	protected readonly fecha = signal<Date | null>(new Date());
	protected readonly hora = signal<string | null>(null);
	/** Sin medio por defecto: la persona lo elige siempre (el cobro rápido de matrícula solo sugiere efectivo). */
	protected readonly medio = signal<PagoMedio | null>(null);
	protected readonly banco = signal('');
	protected readonly operacion = signal('');
	protected readonly comprobante = signal('');
	protected readonly observaciones = signal('');

	/** Si la persona ya eligió un medio, el cobro rápido no se lo pisa con efectivo. */
	private medioElegido = false;

	constructor() {
		this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
			const id = Number(params.get('estudianteId'));
			const nombre = params.get('nombre') ?? '';
			if (Number.isInteger(id) && id > 0) {
				this.seleccionado.set({ estudianteId: id, nombreCompleto: nombre, salon: null });
				const concepto = conceptoDeRuta(params.get('concepto'));
				if (concepto) {
					this.iniciarCobroRapido({ id, nombre }, concepto);
				} else {
					this.facade.iniciar({ id, nombre });
				}
			}
		});

		// El monto del formulario sigue a lo que el cobro rápido precargó (matrícula, con o sin inscripción).
		effect(() => {
			const precarga = this.facade.precarga();
			if (precarga && precarga.cobrables.length > 0) this.monto.set(precarga.monto);
		});

		// El error del intento anterior deja de aplicar en cuanto cambia cualquier dato del pago (el monto lo hace aparte).
		effect(() => {
			this.fecha();
			this.medio();
			this.hora();
			this.banco();
			this.operacion();
			this.comprobante();
			this.observaciones();
			untracked(() => this.facade.descartarErrorRegistro());
		});
	}

	/** Banco y hora pasan a ser obligatorios según el medio y el N.º de operación (INV-PG03). */
	protected readonly requisitos = computed(() => requisitosPago(this.medio(), this.operacion()));

	/** Obligatorios del contrato que faltan. Se muestra junto al botón y bloquea el registro. */
	protected readonly faltantes = computed(() =>
		camposFaltantes({
			monto: this.monto() ?? 0,
			fechaValida: this.fecha() !== null,
			medio: this.medio(),
			hora: this.hora(),
			banco: this.banco(),
			numeroOperacion: this.operacion(),
			comprobante: this.comprobante(),
		}),
	);

	/** Por qué «Registrar pago» está deshabilitado. `null` = habilitado o guardando. */
	protected readonly motivoBloqueo = computed(() => {
		const faltan = this.faltantes();
		if (faltan.length > 0) return `Falta completar: ${faltan.join(', ')}.`;
		if (this.facade.reparto().length === 0) return 'Propón el reparto antes de registrar.';
		return null;
	});

	protected montoValor(): number {
		return this.monto() ?? 0;
	}

	protected diferencia(): number {
		return diferenciaCentavos(this.montoValor(), this.facade.reparto());
	}

	protected puedeProponer(): boolean {
		return (
			this.montoValor() > 0 &&
			this.fecha() !== null &&
			this.facade.idsSeleccionados().length > 0 &&
			!this.facade.loadingReparto()
		);
	}

	protected puedeRegistrar(): boolean {
		return this.faltantes().length === 0 && this.facade.puedeRegistrar(this.montoValor());
	}

	/** Solo dígitos, punto y coma en el monto; el resto de teclas se descarta antes de llegar al input. */
	protected filtrarTeclaMonto(evento: KeyboardEvent): void {
		const conAtajo = evento.ctrlKey || evento.metaKey || evento.altKey;
		if (!teclaPermitidaEnMonto(evento.key, conAtajo)) evento.preventDefault();
	}

	protected buscarEstudiantes(evento: { query: string }): void {
		this.facade.buscarEstudiantes(evento.query);
	}

	/** Cobro rápido: efectivo salvo que ya se haya elegido otro medio, con «S/N» sugerido en efectivo. */
	private iniciarCobroRapido(estudiante: { id: number; nombre: string }, concepto: 'MATRICULA' | 'INSCRIPCION'): void {
		if (!this.medioElegido) this.medio.set('EFECTIVO');
		const medio = this.medio();
		if (medio) this.comprobante.update((actual) => comprobanteSugerido(medio, actual));
		this.facade.precargar(estudiante, [concepto], this.fechaIso());
	}

	private fechaIso(): string {
		return isoLocal(this.fecha() ?? new Date());
	}

	protected cambiarMedio(medio: PagoMedio): void {
		this.medioElegido = true;
		this.medio.set(medio);
		this.comprobante.update((actual) => comprobanteSugerido(medio, actual));
	}

	protected alternarInscripcion(): void {
		this.facade.alternarInscripcion(this.fechaIso());
	}

	protected cobrarInscripcion(): void {
		this.limpiarDatosDelPago();
		this.facade.cobrarInscripcion(this.fechaIso());
	}

	protected siguienteAlumno(): void {
		this.seleccionado.set(null);
		this.limpiarDatosDelPago();
		this.constancia.limpiarError();
		this.facade.siguienteAlumno();
	}

	protected nuevoPago(): void {
		this.constancia.limpiarError();
		this.facade.nuevoPago();
	}

	/** Deja el formulario listo para otro cobro; el medio se conserva (la caja suele cobrar varios seguidos igual). */
	private limpiarDatosDelPago(): void {
		this.monto.set(null);
		this.hora.set(null);
		this.banco.set('');
		this.operacion.set('');
		this.observaciones.set('');
		const medio = this.medio();
		this.comprobante.set(medio ? comprobanteSugerido(medio, '') : '');
	}

	protected elegirEstudiante(estudiante: EstudianteBusqueda): void {
		this.seleccionado.set(estudiante);
		this.facade.iniciar({ id: estudiante.estudianteId, nombre: estudiante.nombreCompleto });
	}

	protected cambiarMonto(valor: number | null): void {
		this.monto.set(valor);
		this.facade.descartarErrorRegistro();
	}

	protected proponer(): void {
		const fecha = this.fecha();
		if (fecha) this.facade.proponer(this.montoValor(), isoLocal(fecha));
	}

	/** Campo del reparto que se está tipeando (`<fila><campo>`): ahí se muestra el número crudo para no pisar lo escrito. */
	protected readonly enEdicion = signal<string | null>(null);
	protected readonly importe = importeEditable;

	/** Al salir del campo el importe vuelve a mostrarse con dos decimales («100» → «100.00»); el valor ya está en el facade. */
	protected salirDelImporte(evento: Event): void {
		this.enEdicion.set(null);
		const campo = evento.target as HTMLInputElement;
		const valor = campo.valueAsNumber;
		if (Number.isFinite(valor)) campo.value = importeEditable(valor);
	}

	protected editar(index: number, campo: 'montoBase' | 'montoRecargo', evento: Event): void {
		const valor = Number((evento.target as HTMLInputElement).value);
		this.facade.editarAplicacion(index, campo, Number.isFinite(valor) ? valor : 0);
	}

	protected registrar(): void {
		const fecha = this.fecha();
		const medio = this.medio();
		if (!fecha || !medio || !this.puedeRegistrar()) return;
		this.facade.registrar({
			monto: this.montoValor(),
			fechaPago: isoLocal(fecha),
			horaPago: this.hora(),
			medio,
			bancoOrigen: this.banco().trim() || null,
			numeroOperacion: this.operacion().trim() || null,
			comprobante: this.comprobante(),
			observaciones: this.observaciones(),
		});
	}
}
