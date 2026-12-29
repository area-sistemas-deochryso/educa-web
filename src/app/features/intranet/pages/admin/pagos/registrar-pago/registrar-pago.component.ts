/* eslint-disable max-lines -- Razón: orquestador único del formulario «Registrar pago» (alumno, reparto, datos del pago, barra de confirmación). Ya estaba en el límite (300) antes del rediseño de Pagos; los pasos, «Más datos» y los faltantes ya viven aparte en registrar-pago.pasos.ts y partir el resto separaría estado que se valida junto. */
// #region Imports
import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, Injector, afterNextRender, computed, effect, inject, linkedSignal, signal, untracked, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';

import type { EstudianteBusqueda, PagoMedio } from '@data/models';
import { EduAutoComplete, EduButton, EduDatePicker, EduInputNumber, EduMessage, EduSelect, EduTemplate } from '@edu-ui';
import { etiquetaConcepto } from '@shared/utils';
import { FichaRequisitoStaffComponent } from '../../matricula/ficha-requisito/ficha-requisito-staff.component';
import { formatSoles } from '../utils/pagos-format.util';
import { PagoAdjuntosComponent } from '../pago-adjuntos/pago-adjuntos.component';
import { ConstanciaPagoFacade } from '../services/constancia-pago.facade';
import { AccountSummaryComponent } from './account-summary/account-summary.component';
import { AllocationProposalService } from './allocation-proposal.service';
import { AllocationTableComponent } from './allocation-table/allocation-table.component';
import { ALLOCATION_FAILED_MESSAGE, allocationBlockReason, allocationLine } from './allocation.logic';
import { invalidFields } from './payment-fields.logic';
import { PaymentReceiptComponent } from './payment-receipt/payment-receipt.component';
import { PAYMENT_METHODS } from './payment-receipt.logic';
import { PaymentReceiptService } from './payment-receipt.service';
import { RegistrarPagoFacade } from './registrar-pago.facade';
import { StudentAccountService } from './student-account.service';
import { crearPasosRegistro } from './registrar-pago.pasos';
import { SuggestedTextSelection } from './suggested-text-selection';
import {
	COMPROBANTE_EFECTIVO,
	type CampoObligatorio,
	type CampoPago,
	type ConceptoCobroRapido,
	camposFaltantes,
	camposObligatoriosFaltantes,
	comprobanteSugerido,
	conceptoDeRuta,
	isoLocal,
	mismoImporte,
	requisitosPago,
	teclaPermitidaEnMonto,
} from './registrar-pago.logic';
// #endregion

/** T06: tras un envío sin resultado conocido, el reparto no se cambia hasta revisar el estado de cuenta. */
const PAGO_INCIERTO = 'El pago anterior puede haberse registrado. Revisa el estado de cuenta antes de cambiar el reparto.';
const FECHA_INVALIDA = 'Corrige la fecha del pago: no es válida.';

/**
 * «Registrar pago»: el alumno que paga se elige con el buscador o llega por `?estudianteId=&nombre=` (desde «Quiénes deben»).
 * Muestra lo que debe y su grupo familiar, propone el reparto solo, lo deja editar y registra solo si cuadra con el monto.
 */
@Component({
	selector: 'app-registrar-pago',
	standalone: true,
	imports: [
		FormsModule, RouterLink,
		EduAutoComplete, EduButton,
		EduDatePicker,
		EduInputNumber,
		EduMessage,
		EduSelect,
		EduTemplate,
		FichaRequisitoStaffComponent,
		PagoAdjuntosComponent,
		AccountSummaryComponent,
		AllocationTableComponent,
		PaymentReceiptComponent,
	],
	providers: [
		RegistrarPagoFacade,
		StudentAccountService,
		AllocationProposalService,
		PaymentReceiptService,
		ConstanciaPagoFacade,
	],
	templateUrl: './registrar-pago.component.html',
	styleUrl: './registrar-pago.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegistrarPagoComponent {
	protected readonly facade = inject(RegistrarPagoFacade);
	/** Estado de cuenta del alumno que paga, leído una sola vez al elegirlo (lo comparte con la facade de registro). */
	protected readonly cuenta = inject(StudentAccountService);
	/** Pantalla de éxito: lo que se envió y las cuentas releídas tras el pago (A1-P03). */
	protected readonly recibo = inject(PaymentReceiptService);
	protected readonly constancia = inject(ConstanciaPagoFacade);
	private readonly route = inject(ActivatedRoute);
	private readonly destroyRef = inject(DestroyRef);
	private readonly injector = inject(Injector);
	private readonly document = inject(DOCUMENT);
	private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
	/** Aviso del rechazo del registro: se trae a la vista al aparecer (A1-P07). */
	private readonly avisoRegistro = viewChild<ElementRef<HTMLElement>>('avisoRegistro');

	/** Copia: `edu-select` pide una lista mutable y la de los medios es de solo lectura (la comparte el recibo). */
	protected readonly medios = [...PAYMENT_METHODS];
	protected readonly soles = formatSoles;
	protected readonly nombreConcepto = etiquetaConcepto;
	protected readonly falloReparto = ALLOCATION_FAILED_MESSAGE;
	protected readonly pagoIncierto = PAGO_INCIERTO;
	/**
	 * Tope del calendario. Se recalcula al limpiar el formulario: una pantalla abierta de un día para otro no debe
	 * dejar fuera a hoy.
	 */
	protected readonly hoy = signal(new Date());

	/** Alumno elegido en el buscador (o el precargado por la ruta); el autocomplete lo muestra como texto. */
	protected readonly seleccionado = signal<EstudianteBusqueda | null>(null);
	/** «Cambiar alumno»: con un alumno elegido, vuelve a mostrar el buscador (no borra nada hasta elegir a otro). */
	protected readonly cambiandoAlumno = signal(false);

	protected readonly monto = signal<number | null>(null);
	protected readonly fecha = signal<Date | null>(new Date());
	/**
	 * El calendario tiene escrito un texto que no aplicó (no se entiende o es una fecha no permitida): `fecha` sigue con
	 * la anterior, así que no se registra ni se pide reparto con ella. Vuelve a `false` cuando se va el formulario.
	 */
	protected readonly fechaBorradorInvalido = linkedSignal({
		source: () => this.facade.estudiante() !== null && this.facade.pagoRegistrado() === null,
		computation: () => false,
	});
	protected readonly hora = signal<string | null>(null);
	/** Sin medio por defecto: la persona lo elige siempre (el cobro rápido de matrícula solo sugiere efectivo). */
	protected readonly medio = signal<PagoMedio | null>(null);
	protected readonly banco = signal('');
	protected readonly operacion = signal('');
	protected readonly comprobante = signal('');
	protected readonly observaciones = signal('');
	/** A1-P06: el «S/N» sugerido queda seleccionado al enfocar «Comprobante»; lo que se escribe lo reemplaza. */
	protected readonly seleccionComprobante = new SuggestedTextSelection(
		() => this.comprobante().trim().toUpperCase() === COMPROBANTE_EFECTIVO,
	);
	/** A1-P09: campos que la persona ya visitó. Un obligatorio vacío se señala recién al salir de él. */
	private readonly tocados = signal<ReadonlySet<CampoPago>>(new Set());

	/** La fecha como la recibe el servidor; `null` sin fecha. Otro `Date` del mismo día no cambia el valor. */
	protected readonly fechaPago = computed(() => {
		const fecha = this.fecha();
		return fecha ? isoLocal(fecha) : null;
	});

	/** Si la persona ya eligió un medio, el cobro rápido no se lo pisa con efectivo. */
	private medioElegido = false;

	constructor() {
		this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
			const id = Number(params.get('estudianteId'));
			const nombre = params.get('nombre') ?? '';
			if (Number.isInteger(id) && id > 0) {
				const alumno = { estudianteId: id, nombreCompleto: nombre, salon: null };
				this.fijarAlumno(alumno, conceptoDeRuta(params.get('concepto')));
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

		// A1-P11: con monto, fecha y alumnos el reparto se pide solo, al dejar de escribir. El efecto lee solo esas
		// entradas; si toca pedir (guardando, editado a mano, resultado desconocido…) lo decide la facade sin que el efecto
		// dependa de eso: ni una respuesta ni un cambio de esas condiciones vuelven a disparar el pedido (T02).
		effect(() => {
			const monto = this.monto();
			const fecha = this.fechaPago();
			this.facade.idsSeleccionados();
			this.facade.estudiante();
			if (!this.fechaBorradorInvalido()) untracked(() => this.facade.solicitarReparto(monto, fecha, 'auto'));
		});

		// A1-P07: el aviso del rechazo se trae a la vista cuando ya está en pantalla (en móvil quedaría fuera, o bajo el
		// pie fijo). El foco no se mueve: el aviso ya es `role="alert"`.
		effect(() => {
			if (!this.facade.errorRegistro()) return;
			untracked(() => afterNextRender(() => this.mostrarAvisoRegistro(), { injector: this.injector }));
		});
	}

	/** Centrado: arriba lo taparía el encabezado fijo y abajo el pie. Sin animación si se pidió reducir el movimiento. */
	private mostrarAvisoRegistro(): void {
		const reducir = this.document.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
		this.avisoRegistro()?.nativeElement.scrollIntoView?.({ block: 'center', behavior: reducir ? 'auto' : 'smooth' });
	}

	/** Banco y hora pasan a ser obligatorios según el medio y el N.º de operación (INV-PG03). */
	protected readonly requisitos = computed(() => requisitosPago(this.medio(), this.operacion()));

	private readonly datosParaValidar = computed(() => ({
		monto: this.monto() ?? 0,
		fechaValida: this.fecha() !== null,
		medio: this.medio(),
		hora: this.hora(),
		banco: this.banco(),
		numeroOperacion: this.operacion(),
		comprobante: this.comprobante(),
	}));

	/** Obligatorios del contrato que faltan. Se muestra junto al botón y bloquea el registro. */
	protected readonly faltantes = computed(() => camposFaltantes(this.datosParaValidar()));

	/** A1-P09: campos con `aria-invalid`, los obligatorios vacíos ya visitados y los que señaló el servidor. */
	protected readonly invalidos = computed(() =>
		invalidFields({
			missing: camposObligatoriosFaltantes(this.datosParaValidar()),
			touched: this.tocados(),
			errorCode: this.facade.codigoErrorRegistro(),
		}),
	);

	/** Al salir de un campo: desde ahí, si es obligatorio y está vacío, se señala. */
	protected tocar(campo: CampoPago): void {
		if (!this.tocados().has(campo)) this.tocados.update((tocados) => new Set(tocados).add(campo));
	}

	/** El reparto en pantalla frente al monto, la fecha y los alumnos de ahora (T01, T07). */
	protected readonly estadoReparto = computed(() => this.facade.estadoReparto(this.monto(), this.fechaPago()));
	protected readonly lineaReparto = computed(() => allocationLine(this.estadoReparto()));
	/**
	 * Zona del reparto: con una propuesta en pantalla, tras un fallo, o si nada se pide solo y hace falta «Volver a
	 * proponer». El primer cálculo se anuncia solo en el motivo de bloqueo.
	 */
	protected readonly zonaReparto = computed(() => {
		const estado = this.estadoReparto().kind;
		return this.facade.hayPropuesta() || estado === 'failed' || (estado === 'idle' && this.puedeProponer());
	});

	// #region Pasos y «Más datos»
	/** Hay algo escrito en los opcionales. */
	private readonly hayMasDatos = computed(
		() => this.hora() !== null || this.banco().trim() !== '' || this.operacion().trim() !== '' || this.observaciones().trim() !== '',
	);
	private readonly pasos = crearPasosRegistro({
		alumnoElegido: computed(() => this.facade.estudiante() !== null),
		cargandoFamilia: this.facade.loadingFamilia,
		alumnosMarcados: computed(() => this.facade.idsSeleccionados().length),
		requisitos: this.requisitos,
		invalidos: this.invalidos,
		hayMasDatos: this.hayMasDatos,
		datos: this.datosParaValidar,
		guardando: this.facade.guardando,
		fechaInvalida: this.fechaBorradorInvalido,
	});
	protected readonly alumnoListo = this.pasos.alumnoListo;
	protected readonly cubreListo = this.pasos.cubreListo;
	protected readonly pasoActual = this.pasos.pasoActual;
	protected readonly masDatosAbierto = this.pasos.masDatosAbierto;
	protected readonly alternarMasDatos = this.pasos.alternarMasDatos;
	protected readonly faltantesCampos = this.pasos.faltantesCampos;
	protected readonly mostrarFaltantes = this.pasos.mostrarFaltantes;

	/** Lleva el foco al campo que falta (el desplegable ya está abierto si el campo vive ahí). */
	protected irACampo(campo: CampoObligatorio): void {
		const destino = this.host.nativeElement.querySelector<HTMLElement>(
			`[data-campo="${campo}"] input:not([type="hidden"]), [data-campo="${campo}"] [role="combobox"]`,
		);
		destino?.focus();
	}
	// #endregion

	/** Por qué «Registrar pago» está deshabilitado. `null` = habilitado o guardando. */
	protected readonly motivoBloqueo = computed(() => {
		if (this.facade.guardando()) return null;
		if (this.fechaBorradorInvalido()) return FECHA_INVALIDA;
		const faltan = this.faltantesCampos();
		if (faltan.length > 0) return `Faltan: ${this.faltantesCampos().map((f) => f.nombre).join(', ')}`;
		if (this.facade.loadingFamilia()) return 'Cargando grupo familiar…';
		if (this.facade.idsSeleccionados().length === 0) return 'Marca al menos un alumno.';
		const motivo = allocationBlockReason(this.estadoReparto());
		return motivo && this.facade.resultadoIncierto() ? PAGO_INCIERTO : motivo;
	});

	protected montoValor(): number {
		return this.monto() ?? 0;
	}

	/** «Volver a proponer»: con monto, fecha y alumnos, sin el grupo cargando, otro pedido ni resultado desconocido. */
	protected puedeProponer(): boolean {
		return (
			this.montoValor() > 0 &&
			this.fecha() !== null &&
			this.facade.idsSeleccionados().length > 0 &&
			!this.facade.loadingFamilia() &&
			!this.facade.loadingReparto() &&
			!this.facade.guardando() &&
			!this.facade.resultadoIncierto()
		);
	}

	protected puedeRegistrar(): boolean {
		return (
			!this.fechaBorradorInvalido() &&
			this.faltantes().length === 0 &&
			this.facade.puedeRegistrar(this.montoValor(), this.fechaPago())
		);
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
		this.facade.precargar(estudiante, [concepto]);
	}

	protected cambiarMedio(medio: PagoMedio): void {
		this.medioElegido = true;
		this.medio.set(medio);
		this.comprobante.update((actual) => comprobanteSugerido(medio, actual));
	}

	protected cobrarInscripcion(): void {
		this.limpiarDatosDelPago();
		this.facade.cobrarInscripcion();
	}

	protected siguienteAlumno(): void {
		this.seleccionado.set(null);
		this.cambiandoAlumno.set(false);
		this.limpiarDatosDelPago();
		this.constancia.limpiarError();
		this.facade.siguienteAlumno();
	}

	/** «Registrar otro pago»: mismo alumno y el mismo camino de limpieza que «Siguiente alumno» (A1-P02). */
	protected nuevoPago(): void {
		this.limpiarDatosDelPago();
		this.constancia.limpiarError();
		this.facade.nuevoPago();
	}

	/**
	 * Deja el formulario listo para otro cobro: el medio y la fecha se conservan (la caja suele cobrar varios seguidos
	 * igual) y el comprobante vuelve al sugerido del medio.
	 */
	private limpiarDatosDelPago(): void {
		this.monto.set(null);
		this.hora.set(null);
		this.banco.set('');
		this.operacion.set('');
		this.observaciones.set('');
		const medio = this.medio();
		this.comprobante.set(medio ? comprobanteSugerido(medio, '') : '');
		this.hoy.set(new Date());
		this.tocados.set(new Set());
		this.pasos.reiniciarMasDatos();
	}

	protected elegirEstudiante(estudiante: EstudianteBusqueda): void {
		this.fijarAlumno(estudiante);
	}

	/**
	 * Fija al alumno que paga, desde el buscador o la ruta. Mientras se guarda no cambia: la respuesta del pago caería
	 * sobre otro alumno. Pasar a otro alumno, o seguir tras un pago ya registrado, limpia los datos del pago como
	 * «Siguiente alumno»: un monto escrito nunca salta a otro alumno ni se arrastra al pago siguiente.
	 */
	private fijarAlumno(estudiante: EstudianteBusqueda, concepto: ConceptoCobroRapido | null = null): void {
		const actual = this.facade.estudiante();
		this.cambiandoAlumno.set(false);
		// Tras un resultado desconocido, volver a elegir al mismo alumno no toca el intento ni sus datos (T06).
		if (this.facade.guardando() || (this.facade.resultadoIncierto() && actual?.id === estudiante.estudianteId)) return;
		if (actual && (actual.id !== estudiante.estudianteId || this.facade.pagoRegistrado() !== null)) {
			this.limpiarDatosDelPago();
			this.constancia.limpiarError();
		}
		this.seleccionado.set(estudiante);
		const alumno = { id: estudiante.estudianteId, nombre: estudiante.nombreCompleto };
		if (concepto) this.iniciarCobroRapido(alumno, concepto);
		else this.facade.iniciar(alumno);
	}

	/** El campo reemite su valor al salir aunque no cambie: no es un dato nuevo ni descarta el error del intento. */
	protected cambiarMonto(valor: number | null): void {
		if (mismoImporte(valor, this.monto())) return;
		this.monto.set(valor);
		this.facade.descartarErrorRegistro();
	}

	/** Salir de «Monto» o pulsar Enter: ya se terminó de escribir, el reparto se pide sin esperar. */
	protected proponerAhora(): void {
		if (!this.fechaBorradorInvalido()) this.facade.solicitarReparto(this.monto(), this.fechaPago(), 'now');
	}

	/** «Ya lo revisé: el pago no está»: el próximo envío es un intento nuevo y el reparto vuelve a pedirse solo. */
	protected confirmarPagoNoRegistrado(): void {
		this.facade.confirmarPagoNoRegistrado();
		this.proponerAhora();
	}

	/** «Usar este monto»: llena el monto con la deuda vencida y pide su reparto sin esperar. */
	protected usarMonto(monto: number): void {
		this.cambiarMonto(monto);
		this.proponerAhora();
	}

	/** «Volver a proponer»: pide el reparto aunque ya esté en pantalla y reemplaza lo editado a mano. */
	protected volverAProponer(): void {
		if (this.puedeProponer()) this.facade.solicitarReparto(this.monto(), this.fechaPago(), 'forced');
	}

	/** El calendario vuelve a emitir la fecha al enfocarlo y salir: solo cuenta como cambio si cambia el día. */
	protected cambiarFecha(valor: Date | null): void {
		const actual = this.fecha();
		const mismoDia = valor === null || actual === null ? valor === actual : isoLocal(valor) === isoLocal(actual);
		if (!mismoDia) this.fecha.set(valor);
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
