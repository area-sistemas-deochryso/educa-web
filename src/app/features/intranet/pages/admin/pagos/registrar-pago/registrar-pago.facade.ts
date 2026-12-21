// #region Imports
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, of, switchMap } from 'rxjs';

import { logger } from '@core/helpers';
import type { EstadoCuenta, EstudianteBusqueda, MiembroFamilia, PagoMedio } from '@data/models';
import { type ErrorFichaRequerida, type FaltanteFichaStaff, TEXTO_STAFF_SIN_LISTA, esFichaFirmaRequerida, faltantesStaffDe } from '@shared/utils';
import { PagosApiService } from '../services/pagos-api.service';
import { AllocationProposalService } from './allocation-proposal.service';
import { type AllocationEdit, type AllocationStatus, type AllocationTrigger, allocationInput } from './allocation.logic';
import { receiptSnapshot } from './payment-receipt.logic';
import { PaymentReceiptService } from './payment-receipt.service';
import { StudentAccountService } from './student-account.service';
import {
	type ConceptoCobroRapido,
	type IntentoPago,
	type PrecargaCobro,
	armarPayload,
	claveParaEnvio,
	huellaDe,
	esIdempotenciaEnCurso,
	mensajeCargoNoAplicable,
	mensajeDeError,
	mensajeSinConfirmar,
	precargarCobro,
	repartoCoincideConPrecarga,
	repartoCuadra,
	resultadoDesconocido,
	toSoles,
} from './registrar-pago.logic';
// #endregion

export interface DatosPago {
	monto: number;
	fechaPago: string;
	horaPago: string | null;
	medio: PagoMedio;
	bancoOrigen: string | null;
	numeroOperacion: string | null;
	comprobante: string;
	observaciones: string | null;
}

/**
 * Estado de «Registrar pago». Se provee a nivel de componente, junto a `StudentAccountService`,
 * `AllocationProposalService` y `PaymentReceiptService`.
 * - El alumno que paga se elige con el buscador o llega por la ruta (`?estudianteId=`, desde «Quiénes deben»).
 * - Su estado de cuenta se lee una sola vez al elegirlo: el cobro rápido y «Cobrar inscripción» usan esa lectura.
 * - El reparto se pide solo al cambiar monto, fecha o alumnos (A1-P11) y la persona lo edita. Vale solo para la entrada
 *   con que se calculó, y el cliente debe cuadrar con el monto antes de enviar.
 * - Un intento = una clave de idempotencia. Se reusa solo si el resultado es desconocido (sin respuesta o
 *   `409 IDEMPOTENCIA_EN_CURSO`) y el payload no cambió.
 * - La pantalla de éxito (A1-P03) muestra lo que se envió, tomado al enviar: nunca lee el formulario (T10).
 */
@Injectable()
export class RegistrarPagoFacade {
	private readonly api = inject(PagosApiService);
	private readonly cuenta = inject(StudentAccountService);
	/** Pedidos de reparto: un solo stream, con espera y sin respuestas viejas. */
	private readonly propuesta = inject(AllocationProposalService);
	/** Recibo del pago registrado y las cuentas releídas después. */
	private readonly recibo = inject(PaymentReceiptService);

	readonly estudiante = signal<{ id: number; nombre: string } | null>(null);
	readonly familia = signal<MiembroFamilia[]>([]);
	readonly seleccionados = signal<ReadonlySet<number>>(new Set());
	readonly loadingFamilia = signal(false);
	/** El grupo familiar no se pudo cargar: el pago cubre solo al alumno que paga (T33). */
	readonly errorFamilia = signal(false);

	/** Reparto en pantalla: la propuesta del servidor con lo que la persona haya editado. */
	readonly reparto = this.propuesta.applications;
	readonly sobrante = this.propuesta.surplus;
	/** Un pedido de reparto espera a que se deje de escribir o está en vuelo. */
	readonly loadingReparto = this.propuesta.pending;
	/** Hay una propuesta del servidor en pantalla (aunque no aplique cargos o sea de otra entrada). */
	readonly hayPropuesta = computed(() => this.propuesta.applied() !== null);
	/** Se descartó un reparto editado a mano porque cambiaron los alumnos marcados (T07). */
	readonly repartoRecalculado = this.propuesta.editsDiscarded;

	readonly guardando = signal(false);
	readonly errorRegistro = signal<string | null>(null);
	/** `errorCode` del rechazo cuyo mensaje está en `errorRegistro`: dice qué campo señalar (A1-P09). Se limpian juntos. */
	readonly codigoErrorRegistro = signal<string | null>(null);
	/**
	 * `FICHA_FIRMA_REQUERIDA` (INV-PG29): las fichas que faltan para cobrar. `null` = el último rechazo fue otro; una lista
	 * vacía = el servidor no dio filas usables y la pantalla dice solo que falta una ficha. Se limpia junto a `errorRegistro`.
	 */
	readonly faltantesFicha = signal<FaltanteFichaStaff[] | null>(null);
	readonly pagoRegistrado = signal<number | null>(null);
	/** El último envío quedó `IDEMPOTENCIA_EN_CURSO`: la pantalla ofrece verificar el estado de cuenta. */
	readonly pagoEnCurso = signal(false);
	/** Reenviar con los mismos datos reusa la clave: el resultado del último envío es desconocido. */
	private readonly reusarClave = signal(false);
	/**
	 * T06: el último envío pudo haberse registrado (sin respuesta o `IDEMPOTENCIA_EN_CURSO`). Mientras dure, el aviso no
	 * se descarta y el reparto no cambia: otro reparto iría con otra clave y podría ser un segundo pago. Termina con un
	 * envío que sale bien, con otro alumno o con `confirmarPagoNoRegistrado()`.
	 */
	readonly resultadoIncierto = computed(() => this.reusarClave() || this.pagoEnCurso());

	/** Cobro rápido: cargos del concepto elegido, leídos del estado de cuenta. `null` fuera de ese flujo. */
	readonly precarga = signal<PrecargaCobro | null>(null);
	readonly errorPrecarga = signal<string | null>(null);

	/**
	 * Cobro rápido: la propuesta del servidor (no lo editado) frente a lo que se iba a cobrar, con el monto de ese mismo
	 * pedido. Se evalúa con cada respuesta mientras hay precarga.
	 */
	readonly errorReparto = computed(() => {
		const precarga = this.precarga();
		const aplicada = this.propuesta.applied();
		if (!precarga || !aplicada) return null;
		const monto = toSoles(aplicada.input.amountCents);
		return repartoCoincideConPrecarga(aplicada.proposal.aplicaciones, precarga.cobrables, monto)
			? null
			: 'El reparto propuesto no coincide con lo que se iba a cobrar: revísalo o edítalo antes de registrar.';
	});

	readonly sugerencias = signal<EstudianteBusqueda[]>([]);
	readonly errorBusqueda = signal<string | null>(null);

	private readonly destroyRef = inject(DestroyRef);
	private readonly consulta$ = new Subject<string>();
	private intento: IntentoPago | null = null;
	/** Número del último pedido del grupo familiar: una respuesta de un pedido anterior ya no aplica. */
	private pedidoFamilia = 0;

	/**
	 * En el orden del grupo familiar, no en el de los clics: el servidor desempata el reparto por este orden, así que
	 * desmarcar y volver a marcar a alguien no debe cambiar la propuesta.
	 */
	readonly idsSeleccionados = computed(() => {
		const marcados = this.seleccionados();
		return this.familia()
			.map((m) => m.estudianteId)
			.filter((id) => marcados.has(id));
	});

	/** La inscripción se puede sumar al pago de matrícula (o cobrarse después) si aún tiene saldo cobrable. */
	readonly inscripcionCobrable = computed(
		() => precargarCobro(this.cuenta.account()?.cargos ?? [], ['INSCRIPCION']).cobrables.length > 0,
	);
	/** «Cobrar inscripción» tras el pago: solo si quedó pendiente y este pago no la cubrió ni era ya por ella. */
	readonly ofrecerInscripcion = computed(
		() => this.inscripcionCobrable() && !(this.precarga()?.conceptos.includes('INSCRIPCION') ?? true),
	);
	readonly incluyeInscripcion = computed(() => this.precarga()?.conceptos.includes('INSCRIPCION') ?? false);

	constructor() {
		// switchMap descarta la respuesta de la búsqueda anterior si ya hay una más nueva.
		this.consulta$
			.pipe(
				switchMap((texto) =>
					this.api.buscarEstudiantes(texto).pipe(
						catchError((err: unknown) => {
							logger.error('[RegistrarPagoFacade] Error al buscar alumnos', err);
							this.errorBusqueda.set('No se pudo buscar alumnos. Inténtalo de nuevo.');
							return of<EstudianteBusqueda[]>([]);
						}),
					),
				),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe((lista) => this.sugerencias.set(lista));
	}

	/** Busca por nombre o DNI. Con menos de 2 caracteres no consulta (el servidor lo rechaza). */
	buscarEstudiantes(texto: string): void {
		const limpio = texto.trim();
		if (limpio.length < 2) {
			this.sugerencias.set([]);
			return;
		}
		this.errorBusqueda.set(null);
		this.consulta$.next(limpio);
	}

	/**
	 * Fija el alumno que paga, lee su estado de cuenta (una sola vez: el resumen, el cobro rápido y «Cobrar
	 * inscripción» comparten esa lectura) y carga su grupo familiar. Todos los del grupo arrancan seleccionados.
	 */
	iniciar(estudiante: { id: number; nombre: string }, soloAlumno = false): void {
		// Volver a elegir al mismo alumno tras un resultado desconocido no descarta ese intento ni su reparto (T06).
		if (this.resultadoIncierto() && this.estudiante()?.id === estudiante.id) return;
		// Cambiar de alumno invalida el reparto (y su pedido en curso), el resultado y el intento en curso.
		this.olvidarIntento();
		this.reiniciarCobro();
		this.estudiante.set(estudiante);
		this.cuenta.load(estudiante.id);
		// Hasta que llegue el grupo del alumno nuevo no hay grupo: nunca se muestra ni se envía el del anterior.
		this.familia.set([]);
		this.seleccionados.set(new Set());
		this.errorFamilia.set(false);
		this.loadingFamilia.set(true);
		const pedido = ++this.pedidoFamilia;
		this.api.familia(estudiante.id).subscribe({
			next: (miembros) => {
				if (pedido !== this.pedidoFamilia) return;
				const lista = miembros.some((m) => m.estudianteId === estudiante.id)
					? miembros
					: [{ estudianteId: estudiante.id, nombreCompleto: estudiante.nombre }, ...miembros];
				this.familia.set(lista);
				this.seleccionados.set(new Set(soloAlumno ? [estudiante.id] : lista.map((m) => m.estudianteId)));
				this.loadingFamilia.set(false);
			},
			error: (err: unknown) => {
				if (pedido !== this.pedidoFamilia) return;
				logger.error('[RegistrarPagoFacade] Error al cargar la familia', err);
				this.familia.set([{ estudianteId: estudiante.id, nombreCompleto: estudiante.nombre }]);
				this.seleccionados.set(new Set([estudiante.id]));
				this.errorFamilia.set(true);
				this.loadingFamilia.set(false);
			},
		});
	}

	/** Cambiar a quién cubre el pago rehace el reparto. Si estaba editado a mano, queda el aviso (T07). */
	toggleMiembro(estudianteId: number): void {
		this.seleccionados.update((set) => {
			const next = new Set(set);
			if (!next.delete(estudianteId)) next.add(estudianteId);
			return next;
		});
		this.limpiarReparto(true);
	}

	/**
	 * Cobro rápido: fija al alumno (solo él, sin hermanos) y precarga el monto de los conceptos pedidos con la misma
	 * lectura de su estado de cuenta. El reparto lo pide la página al llegar ese monto: un solo pedido por cobro (T04).
	 */
	precargar(estudiante: { id: number; nombre: string }, conceptos: readonly ConceptoCobroRapido[]): void {
		if (this.resultadoIncierto() && this.estudiante()?.id === estudiante.id) return;
		this.iniciar(estudiante, true);
		this.cuenta.whenReady((cuenta) => this.aplicarPrecarga(cuenta, conceptos));
	}

	/** Suma o quita la inscripción del pago de matrícula: descarta el reparto y recalcula el monto sobre la cuenta leída. */
	alternarInscripcion(): void {
		const actual = this.precarga();
		if (!actual) return;
		const conceptos: ConceptoCobroRapido[] = actual.conceptos.includes('INSCRIPCION')
			? actual.conceptos.filter((c) => c !== 'INSCRIPCION')
			: [...actual.conceptos, 'INSCRIPCION'];
		this.limpiarReparto();
		this.aplicarPrecarga(this.cuenta.account(), conceptos);
	}

	/**
	 * Tras un pago: abre de nuevo el cobro rápido del mismo alumno, ahora por la inscripción. Espera a la cuenta
	 * releída tras el pago: con la de antes podría ofrecer una inscripción que ese pago ya cubrió.
	 */
	cobrarInscripcion(): void {
		if (!this.estudiante()) return;
		this.olvidarIntento();
		this.reiniciarCobro();
		// Si esa relectura falló, el clic la pide de nuevo: un reintento a mano, nunca automático.
		if (this.cuenta.error()) this.cuenta.refresh();
		this.cuenta.whenReady((cuenta) => this.aplicarPrecarga(cuenta, ['INSCRIPCION']));
	}

	/** Vuelve a la búsqueda para el siguiente alumno de la fila. */
	siguienteAlumno(): void {
		this.olvidarIntento();
		this.reiniciarCobro();
		this.estudiante.set(null);
		this.pedidoFamilia++;
		this.loadingFamilia.set(false);
		this.errorFamilia.set(false);
		this.familia.set([]);
		this.seleccionados.set(new Set());
		this.cuenta.clear();
		this.sugerencias.set([]);
	}

	/** Precarga los conceptos pedidos con la cuenta leída (`null` si la lectura falló). No pide el reparto. */
	private aplicarPrecarga(cuenta: EstadoCuenta | null, conceptos: readonly ConceptoCobroRapido[]): void {
		if (!cuenta) {
			this.errorPrecarga.set('No se pudo leer el estado de cuenta. Escribe el monto a mano o inténtalo de nuevo.');
			return;
		}
		const precarga = precargarCobro(cuenta.cargos, conceptos);
		this.precarga.set(precarga);
		this.errorPrecarga.set(null);
		if (precarga.cobrables.length > 0) return;
		const nombre = conceptos.map((c) => (c === 'MATRICULA' ? 'matrícula' : 'inscripción')).join(' ni ');
		this.errorPrecarga.set(
			precarga.sinConfirmar.length > 0
				? mensajeSinConfirmar(precarga.sinConfirmar)
				: `Este alumno no tiene ${nombre} pendiente de cobro.`,
		);
	}

	/**
	 * Pide el reparto para el monto y la fecha del formulario, con los alumnos marcados (A1-P11). Con datos incompletos no
	 * pide y cancela lo que esperaba para los datos de antes. Nada se pide solo mientras se guarda, tras registrar o con
	 * el grupo cargando ni tras un resultado desconocido, ni siquiera forzado: una propuesta nueva podría cambiar el
	 * reparto y volver otro intento el reenvío (T06). Sobre un reparto editado a mano solo pide «Volver a proponer» (T07).
	 */
	solicitarReparto(monto: number | null, fechaPago: string | null, disparo: AllocationTrigger): void {
		const entrada = allocationInput(monto, fechaPago, this.idsSeleccionados());
		if (!entrada) {
			this.propuesta.cancel();
			return;
		}
		if (this.guardando() || this.pagoRegistrado() !== null || this.loadingFamilia() || this.resultadoIncierto()) return;
		if (disparo !== 'forced' && this.propuesta.edited()) return;
		// El error del intento anterior deja de aplicar solo cuando de verdad arranca otro pedido (T02).
		if (this.propuesta.request(entrada, disparo)) this.limpiarRegistro();
	}

	/** Si el reparto en pantalla vale para este monto y esta fecha, con los alumnos marcados (T01, T07). */
	estadoReparto(monto: number | null, fechaPago: string | null): AllocationStatus {
		return this.propuesta.status(allocationInput(monto, fechaPago, this.idsSeleccionados()), this.seleccionados());
	}

	/** Cambia el monto base o el recargo de una aplicación; cancela la propuesta pendiente para no pisarlo (T07). */
	editarAplicacion(cambio: AllocationEdit): void {
		if (this.resultadoIncierto()) return;
		this.propuesta.edit(cambio);
		this.limpiarRegistro();
	}

	/** El error del intento anterior deja de aplicar cuando cambian los datos del pago. */
	descartarErrorRegistro(): void {
		this.limpiarRegistro();
	}

	/** Reparto vigente para este monto y esta fecha, sin pedido pendiente, y que cuadra con el monto. */
	puedeRegistrar(monto: number, fechaPago: string | null): boolean {
		return (
			!this.guardando() && this.estadoReparto(monto, fechaPago).kind === 'ready' && repartoCuadra(monto, this.reparto())
		);
	}

	/**
	 * Envía el pago con el reparto confirmado. Un intento = una clave de idempotencia. El recibo se toma de lo que se
	 * envía y solo se muestra si este mismo pedido sale bien (T10).
	 */
	registrar(datos: DatosPago): void {
		const pagador = this.estudiante();
		if (!pagador || !this.puedeRegistrar(datos.monto, datos.fechaPago)) return;

		const payload = armarPayload({ ...datos, aplicaciones: this.reparto() });
		const instantanea = receiptSnapshot(payload, this.reparto(), pagador);
		this.intento = claveParaEnvio(this.intento, huellaDe(payload), this.reusarClave());
		this.guardando.set(true);
		this.borrarRegistro();

		this.api.registrarPago(payload, this.intento.clave).subscribe({
			next: ({ id }) => {
				this.olvidarIntento();
				this.pagoRegistrado.set(id);
				this.guardando.set(false);
				// Lo que debía cambió con este pago: hasta releerlo, sus cifras quedan desactualizadas (T14).
				this.cuenta.refresh();
				this.recibo.open(instantanea, id);
			},
			error: (err: ErrorFichaRequerida) => {
				// Solo un resultado desconocido (sin respuesta o `IDEMPOTENCIA_EN_CURSO`) permite reusar la clave.
				this.reusarClave.set(resultadoDesconocido(err));
				if (!this.reusarClave()) this.intento = null;
				this.pagoEnCurso.set(esIdempotenciaEnCurso(err));
				// El rechazo por ficha trae nombres de alumnos: al log va solo el código.
				logger.error('[RegistrarPagoFacade] Error al registrar el pago', esFichaFirmaRequerida(err) ? err.error?.errorCode : err);
				this.codigoErrorRegistro.set(err.error?.errorCode ?? null);
				// Nada se pierde: el formulario y el reparto siguen como estaban; solo se avisa qué ficha falta.
				this.faltantesFicha.set(esFichaFirmaRequerida(err) ? faltantesStaffDe(err) : null);
				this.errorRegistro.set(
					esFichaFirmaRequerida(err)
						? TEXTO_STAFF_SIN_LISTA
						: err.error?.errorCode === 'PAGO_CARGO_NO_APLICABLE'
							? mensajeCargoNoAplicable(this.reparto())
							: mensajeDeError(err),
				);
				this.guardando.set(false);
			},
		});
	}

	/**
	 * Vuelve a un formulario limpio para registrar otro pago del mismo alumno. Lo precargado por un cobro rápido ya se
	 * cobró: si quedara, el monto y el reparto del pago siguiente se compararían con un cobro que ya no existe.
	 */
	nuevoPago(): void {
		this.reiniciarCobro();
	}

	/**
	 * Punto de partida de otro cobro: sin pago registrado ni su recibo (las relecturas de ese recibo se cancelan), sin lo
	 * precargado y sin reparto.
	 */
	private reiniciarCobro(): void {
		this.pagoRegistrado.set(null);
		this.recibo.clear();
		this.precarga.set(null);
		this.errorPrecarga.set(null);
		this.limpiarReparto();
	}

	/** Cancela el pedido de reparto en curso y deja la pantalla sin reparto. */
	private limpiarReparto(avisarSiEditado = false): void {
		this.propuesta.clear(avisarSiEditado);
		this.limpiarRegistro();
	}

	/**
	 * «Ya lo revisé: el pago no está»: la persona vio en el estado de cuenta que el envío anterior no se registró. Se
	 * olvida ese intento (el próximo envío lleva otra clave), se quita el aviso y el reparto vuelve a pedirse solo.
	 */
	confirmarPagoNoRegistrado(): void {
		this.olvidarIntento();
		this.borrarRegistro();
	}

	/** Un intento nuevo: el próximo envío lleva otra clave de idempotencia y ya no hay resultado desconocido. */
	private olvidarIntento(): void {
		this.intento = null;
		this.reusarClave.set(false);
		this.pagoEnCurso.set(false);
	}

	/** Descarta el error del intento anterior, salvo tras un resultado desconocido: ese aviso queda hasta resolverse (T06). */
	private limpiarRegistro(): void {
		if (!this.resultadoIncierto()) this.borrarRegistro();
	}

	private borrarRegistro(): void {
		this.errorRegistro.set(null);
		this.codigoErrorRegistro.set(null);
		this.faltantesFicha.set(null);
		this.pagoEnCurso.set(false);
	}
}
