import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type {
	CuentaCargo,
	EstadoCuenta,
	EstudianteBusqueda,
	MiembroFamilia,
	RepartoAplicacion,
	RepartoPropuesto,
} from '@data/models';
import { PagosApiService } from '../services/pagos-api.service';
import { AllocationProposalService } from './allocation-proposal.service';
import { ALLOCATION_DEBOUNCE_MS } from './allocation.logic';
import { PaymentReceiptService } from './payment-receipt.service';
import { RegistrarPagoFacade } from './registrar-pago.facade';
import { StudentAccountService } from './student-account.service';

const ana: EstudianteBusqueda = { estudianteId: 280, nombreCompleto: 'Pérez, Ana', salon: { nombre: '5TO PRIMARIA B' } };

/** Estado de cuenta con la forma completa del servidor: la facade de cuenta descarta una respuesta de otro alumno. */
function cuentaDe(estudianteId: number, cargos: CuentaCargo[] = []): EstadoCuenta {
	return {
		estudianteId,
		estudiante: 'PÉREZ, ANA',
		fecha: '2026-11-24T00:00:00',
		categoria: 'AlDia',
		tieneDatosSinConfirmar: false,
		cargosSinDato: 0,
		deudaVencida: 0,
		pendienteTotal: 0,
		cargos,
		pagos: [],
		ajustes: [],
		salonId: null,
		salon: null,
	};
}

/** La facade, el estado de cuenta, los pedidos de reparto y el recibo, con alcance de componente como en la página. */
function configurar(api: Record<string, unknown>) {
	TestBed.configureTestingModule({
		providers: [
			RegistrarPagoFacade,
			StudentAccountService,
			AllocationProposalService,
			PaymentReceiptService,
			{ provide: PagosApiService, useValue: api },
		],
	});
	return TestBed.inject(RegistrarPagoFacade);
}

/** Lo que hace la página cuando el cobro rápido llena el monto: pedir el reparto de ese monto (A1-P11). */
const pedirElPrecargado = (facade: RegistrarPagoFacade) =>
	facade.solicitarReparto(facade.precarga()?.monto ?? null, '2026-11-24', 'now');

const pension =(monto: number, estudianteId = 280): RepartoAplicacion => ({
	cargoId: 1,
	estudianteId,
	estudiante: 'Pérez, Ana',
	concepto: 'Pensión',
	cuota: null,
	vencimiento: null,
	montoBase: monto,
	montoRecargo: 0,
});

function crearFacade() {
	const buscarEstudiantes = vi.fn(() => of([ana]));
	const estadoCuenta = vi.fn((id: number) => of(cuentaDe(id)));
	const proponerReparto = vi.fn((monto: number, _fecha: string, _ids: number[]) =>
		of({ aplicaciones: [pension(monto)], sobrante: 0 }),
	);
	const facade = configurar({ buscarEstudiantes, familia: () => of([]), estadoCuenta, proponerReparto });
	return { facade, buscarEstudiantes, estadoCuenta };
}

describe('RegistrarPagoFacade — buscador de alumnos', () => {
	it('no consulta con menos de 2 caracteres y vacía las sugerencias', () => {
		const { facade, buscarEstudiantes } = crearFacade();
		facade.buscarEstudiantes('pe');
		facade.buscarEstudiantes(' a ');

		expect(buscarEstudiantes).toHaveBeenCalledTimes(1);
		expect(facade.sugerencias()).toEqual([]);
	});

	it('consulta con el texto recortado y expone las sugerencias', () => {
		const { facade, buscarEstudiantes } = crearFacade();
		facade.buscarEstudiantes('  pérez ');

		expect(buscarEstudiantes).toHaveBeenCalledWith('pérez');
		expect(facade.sugerencias()).toEqual([ana]);
	});

	it('cambiar de alumno descarta el reparto y el pago registrado anteriores', () => {
		const { facade } = crearFacade();
		facade.iniciar({ id: 280, nombre: 'Pérez, Ana' });
		facade.solicitarReparto(10, '2026-11-27', 'now');
		expect(facade.reparto()).toHaveLength(1);
		facade.pagoRegistrado.set(9);

		facade.iniciar({ id: 77, nombre: 'Otro' });

		expect(facade.reparto()).toEqual([]);
		expect(facade.pagoRegistrado()).toBeNull();
		expect(facade.estudiante()?.id).toBe(77);
	});

	it('elegir al alumno lee su estado de cuenta una sola vez (A1-P01)', () => {
		const { facade, estadoCuenta } = crearFacade();

		facade.iniciar({ id: 280, nombre: 'Pérez, Ana' });

		expect(estadoCuenta).toHaveBeenCalledTimes(1);
		expect(estadoCuenta).toHaveBeenCalledWith(280);
		expect(TestBed.inject(StudentAccountService).account()?.estudianteId).toBe(280);
	});
});

describe('RegistrarPagoFacade — reintento tras un error de idempotencia', () => {
	const datos = {
		monto: 10,
		fechaPago: '2026-11-09',
		horaPago: null,
		medio: 'EFECTIVO' as const,
		bancoOrigen: null,
		numeroOperacion: null,
		comprobante: 'S/N',
		observaciones: null,
	};

	/** Alumno elegido y reparto de S/ 10 ya propuesto para la fecha del pago, como lo deja la página antes de enviar. */
	function crearConRegistro(errores: unknown[]) {
		const respuestas = [...errores];
		const registrarPago = vi.fn(() => {
			const err = respuestas.shift();
			return err ? throwError(() => err) : of({ id: 5 });
		});
		const facade = configurar({
			registrarPago,
			familia: () => of([]),
			estadoCuenta: (id: number) => of(cuentaDe(id)),
			proponerReparto: () => of({ aplicaciones: [pension(10)], sobrante: 0 }),
		});
		facade.iniciar({ id: 280, nombre: 'Ana' });
		facade.solicitarReparto(datos.monto, datos.fechaPago, 'now');
		return { facade, registrarPago };
	}

	const claveDe = (fn: ReturnType<typeof vi.fn>, llamada: number): unknown => (fn.mock.calls[llamada] as unknown[])[1];

	it('409 IDEMPOTENCIA_EN_CURSO conserva la clave y ofrece verificar la cuenta', () => {
		const { facade, registrarPago } = crearConRegistro([{ status: 409, error: { errorCode: 'IDEMPOTENCIA_EN_CURSO' } }]);

		facade.registrar(datos);
		expect(facade.pagoEnCurso()).toBe(true);

		facade.registrar(datos);
		expect(claveDe(registrarPago, 1)).toBe(claveDe(registrarPago, 0));
		expect(facade.pagoEnCurso()).toBe(false);
		expect(facade.pagoRegistrado()).toBe(5);
	});

	it('409 por cargo en competencia descarta la clave', () => {
		const { facade, registrarPago } = crearConRegistro([{ status: 409, error: { errorCode: 'PAGO_CARGO_COMPETENCIA' } }]);

		facade.registrar(datos);
		expect(facade.pagoEnCurso()).toBe(false);

		facade.registrar(datos);
		expect(claveDe(registrarPago, 1)).not.toBe(claveDe(registrarPago, 0));
	});

	it('un 400 de negocio descarta la clave y no ofrece verificar', () => {
		const { facade, registrarPago } = crearConRegistro([{ status: 400, error: { errorCode: 'PAGO_MONTO_INVALIDO' } }]);

		facade.registrar(datos);
		facade.registrar(datos);

		expect(claveDe(registrarPago, 1)).not.toBe(claveDe(registrarPago, 0));
	});

	it('FICHA_FIRMA_REQUERIDA expone qué ficha falta, conserva el reparto y no ofrece verificar la cuenta (INV-PG29)', () => {
		const faltantes = [{ estudianteId: 280, estudiante: 'Pérez, Ana', anio: 2027, periodo: 'REGULAR', fichaId: null }];
		const { facade, registrarPago } = crearConRegistro([
			{ status: 400, error: { errorCode: 'FICHA_FIRMA_REQUERIDA', message: 'TEXTO CRUDO', data: { faltantes } } },
		]);

		facade.registrar(datos);

		expect(facade.faltantesFicha()).toEqual(faltantes);
		expect(facade.errorRegistro()).not.toContain('TEXTO CRUDO');
		expect(facade.pagoRegistrado()).toBeNull();
		expect(facade.pagoEnCurso()).toBe(false);
		expect(facade.guardando()).toBe(false);
		expect(facade.reparto()).toHaveLength(1);
		// Tras firmar, el reenvío es un intento nuevo: una clave nueva, no la del rechazo.
		facade.registrar(datos);
		expect(claveDe(registrarPago, 1)).not.toBe(claveDe(registrarPago, 0));
		expect(facade.faltantesFicha()).toBeNull();
		expect(facade.pagoRegistrado()).toBe(5);
	});

	it('otro rechazo no deja faltantes de ficha en pantalla', () => {
		const { facade } = crearConRegistro([{ status: 400, error: { errorCode: 'PAGO_MONTO_INVALIDO' } }]);

		facade.registrar(datos);

		expect(facade.faltantesFicha()).toBeNull();
	});
});

describe('RegistrarPagoFacade — cobro rápido de matrícula', () => {
	const cargo = (over: Partial<CuentaCargo>): CuentaCargo => ({
		cargoId: 1,
		concepto: 'Matrícula',
		cuota: null,
		anio: 2026,
		vencimiento: null,
		fueraDeFechaDesde: null,
		montoBase: 350,
		ajuste: 0,
		pagadoBase: 0,
		pagadoRecargo: 0,
		recargo: 0,
		recargoCongelado: false,
		recargoOrigen: 'Ninguno',
		saldo: 350,
		datoConfirmado: true,
		estado: 'Pendiente',
		anioSinParametros: false,
		...over,
	});
	const aplicacion = (cargoId: number, base: number) => ({
		cargoId,
		estudianteId: 280,
		estudiante: 'Pérez, Ana',
		concepto: cargoId === 1 ? 'Matrícula' : 'Inscripción',
		cuota: null,
		vencimiento: null,
		montoBase: base,
		montoRecargo: 0,
	});

	function crearConCuenta(cargos: CuentaCargo[], aplicaciones = [aplicacion(1, 350)]) {
		const proponerReparto = vi.fn((_monto: number, _fecha: string, _ids: number[]) => of({ aplicaciones, sobrante: 0 }));
		const registrarPago = vi.fn();
		const estadoCuenta = vi.fn((id: number) => of(cuentaDe(id, cargos)));
		const facade = configurar({
			familia: () => of([{ estudianteId: 280, nombreCompleto: 'Pérez, Ana' }, { estudianteId: 281, nombreCompleto: 'Pérez, Luis' }]),
			estadoCuenta,
			proponerReparto,
			registrarPago,
		});
		return { facade, proponerReparto, registrarPago, estadoCuenta };
	}

	const ana280 = { id: 280, nombre: 'Pérez, Ana' };

	it('precarga el monto de la matrícula sin proponer por su cuenta, y el reparto se pide solo para el alumno (T04)', () => {
		const { facade, proponerReparto } = crearConCuenta([cargo({})]);

		facade.precargar(ana280, ['MATRICULA']);
		expect(facade.precarga()?.monto).toBe(350);
		expect(proponerReparto).not.toHaveBeenCalled();

		pedirElPrecargado(facade);
		expect(proponerReparto).toHaveBeenCalledTimes(1);
		expect(proponerReparto).toHaveBeenCalledWith(350, '2026-11-24', [280]);
		expect(facade.errorReparto()).toBeNull();
	});

	it('avisa si el reparto del servidor no coincide con los cargos precargados', () => {
		const { facade } = crearConCuenta([cargo({})], [aplicacion(7, 350)]);

		facade.precargar(ana280, ['MATRICULA']);
		pedirElPrecargado(facade);

		expect(facade.errorReparto()).toContain('no coincide');
	});

	it('el aviso compara con la propuesta del servidor y con el monto de ese pedido: editar no lo cambia', () => {
		const { facade } = crearConCuenta([cargo({})], [aplicacion(7, 350)]);
		facade.precargar(ana280, ['MATRICULA']);
		pedirElPrecargado(facade);

		facade.editarAplicacion({ index: 0, field: 'montoBase', value: 300 });

		expect(facade.errorReparto()).toContain('no coincide');
		expect(facade.reparto()[0].montoBase).toBe(300);
	});

	it('con la matrícula «sin dato» no propone y nombra el cargo', () => {
		const { facade, proponerReparto } = crearConCuenta([cargo({ datoConfirmado: false, estado: 'SinDato', saldo: 0 })]);

		facade.precargar(ana280, ['MATRICULA']);

		expect(proponerReparto).not.toHaveBeenCalled();
		expect(facade.errorPrecarga()).toContain('«Matrícula»');
	});

	it('sin matrícula pendiente lo dice en vez de dejar el formulario mudo', () => {
		const { facade } = crearConCuenta([cargo({ estado: 'Pagado', saldo: 0 })]);

		facade.precargar(ana280, ['MATRICULA']);

		expect(facade.errorPrecarga()).toContain('no tiene matrícula pendiente');
	});

	it('suma la inscripción al mismo pago y la ofrece después si no se incluyó', () => {
		const { facade, proponerReparto } = crearConCuenta([cargo({}), cargo({ cargoId: 2, concepto: 'Inscripción', saldo: 100 })]);

		facade.precargar(ana280, ['MATRICULA']);
		expect(facade.ofrecerInscripcion()).toBe(true);

		facade.alternarInscripcion();
		expect(facade.precarga()?.monto).toBe(450);
		pedirElPrecargado(facade);
		expect(proponerReparto).toHaveBeenLastCalledWith(450, '2026-11-24', [280]);
		expect(facade.ofrecerInscripcion()).toBe(false);
	});

	it('PAGO_CARGO_NO_APLICABLE nombra el cargo del reparto', () => {
		const { facade, registrarPago } = crearConCuenta([cargo({})]);
		registrarPago.mockReturnValue(throwError(() => ({ status: 400, error: { errorCode: 'PAGO_CARGO_NO_APLICABLE' } })));
		facade.precargar(ana280, ['MATRICULA']);
		pedirElPrecargado(facade);

		facade.registrar({
			monto: 350,
			fechaPago: '2026-11-24',
			horaPago: null,
			medio: 'EFECTIVO',
			bancoOrigen: null,
			numeroOperacion: null,
			comprobante: 'S/N',
			observaciones: null,
		});

		expect(facade.errorRegistro()).toContain('«Matrícula»');
	});

	it('siguienteAlumno vuelve a la búsqueda sin estado del alumno anterior', () => {
		const { facade } = crearConCuenta([cargo({})]);
		facade.precargar(ana280, ['MATRICULA']);

		facade.siguienteAlumno();

		expect(facade.estudiante()).toBeNull();
		expect(facade.precarga()).toBeNull();
		expect(facade.reparto()).toEqual([]);
		expect(TestBed.inject(StudentAccountService).account()).toBeNull();
	});

	it('nuevoPago descarta lo precargado del cobro rápido y su aviso, sin cambiar de alumno (A1-P02)', () => {
		const { facade } = crearConCuenta([cargo({})]);
		facade.precargar(ana280, ['MATRICULA']);
		facade.pagoRegistrado.set(5);
		facade.errorPrecarga.set('Aviso del cobro anterior');

		facade.nuevoPago();

		expect(facade.precarga()).toBeNull();
		expect(facade.errorPrecarga()).toBeNull();
		expect(facade.pagoRegistrado()).toBeNull();
		expect(facade.reparto()).toEqual([]);
		expect(facade.estudiante()?.id).toBe(280);
	});

	it('el cobro rápido usa la misma lectura de la cuenta: un solo GET por alumno (A1-P01)', () => {
		const { facade, estadoCuenta } = crearConCuenta([cargo({})]);

		facade.precargar(ana280, ['MATRICULA']);

		expect(estadoCuenta).toHaveBeenCalledTimes(1);
		expect(facade.precarga()?.monto).toBe(350);
	});

	it('sumar o quitar la inscripción recalcula sobre la cuenta ya leída, sin otro GET', () => {
		const { facade, estadoCuenta, proponerReparto } = crearConCuenta([
			cargo({}),
			cargo({ cargoId: 2, concepto: 'Inscripción', saldo: 100 }),
		]);
		facade.precargar(ana280, ['MATRICULA']);

		facade.alternarInscripcion();
		expect(facade.precarga()?.monto).toBe(450);
		facade.alternarInscripcion();
		expect(facade.precarga()?.monto).toBe(350);
		pedirElPrecargado(facade);

		expect(estadoCuenta).toHaveBeenCalledTimes(1);
		expect(proponerReparto).toHaveBeenLastCalledWith(350, '2026-11-24', [280]);
	});
});

// #region I1 — Cambio de alumno y orden de los marcados
const miembro = (estudianteId: number, nombreCompleto: string): MiembroFamilia => ({ estudianteId, nombreCompleto });
const alumnaAna = { id: 280, nombre: 'Pérez, Ana' };
const alumnoPedro = { id: 90, nombre: 'Rojas, Pedro' };

/** Cada `familia(id)` queda pendiente hasta que el test responde: así se ordena la llegada de las respuestas. */
function crearConFamiliasPendientes() {
	const pendientes = new Map<number, Subject<MiembroFamilia[]>>();
	const familia = vi.fn((id: number) => {
		const respuesta = new Subject<MiembroFamilia[]>();
		pendientes.set(id, respuesta);
		return respuesta.asObservable();
	});
	const proponerReparto = vi.fn((monto: number, _fecha: string, _ids: number[]) =>
		of({ aplicaciones: [pension(monto)], sobrante: 0 }),
	);
	const facade = configurar({ familia, estadoCuenta: (id: number) => of(cuentaDe(id)), proponerReparto });
	const responder = (id: number, miembros: MiembroFamilia[]) => {
		pendientes.get(id)?.next(miembros);
		pendientes.get(id)?.complete();
	};
	const fallar = (id: number) => pendientes.get(id)?.error({ status: 500 });
	return { facade, responder, fallar, proponerReparto };
}

describe('RegistrarPagoFacade — cambio de alumno con respuestas en vuelo (T05)', () => {
	it('al pedir otro alumno vacía el grupo del anterior hasta que llega el nuevo', () => {
		const { facade, responder } = crearConFamiliasPendientes();
		facade.iniciar(alumnaAna);
		responder(280, [miembro(280, 'Pérez, Ana'), miembro(281, 'Pérez, Luis')]);
		expect(facade.idsSeleccionados()).toEqual([280, 281]);

		facade.iniciar(alumnoPedro);

		expect(facade.familia()).toEqual([]);
		expect(facade.idsSeleccionados()).toEqual([]);
		expect(facade.loadingFamilia()).toBe(true);

		responder(90, [miembro(90, 'Rojas, Pedro')]);
		expect(facade.idsSeleccionados()).toEqual([90]);
		expect(facade.loadingFamilia()).toBe(false);
	});

	it('el grupo del alumno anterior que llega tarde se descarta, llegue antes o después que el nuevo', () => {
		const { facade, responder } = crearConFamiliasPendientes();
		facade.iniciar(alumnaAna);
		facade.iniciar(alumnoPedro);

		responder(280, [miembro(280, 'Pérez, Ana'), miembro(281, 'Pérez, Luis')]);
		expect(facade.familia()).toEqual([]);
		expect(facade.loadingFamilia()).toBe(true);

		responder(90, [miembro(90, 'Rojas, Pedro'), miembro(91, 'Rojas, Lucía')]);
		expect(facade.familia().map((m) => m.estudianteId)).toEqual([90, 91]);
		expect(facade.idsSeleccionados()).toEqual([90, 91]);
		expect(facade.estudiante()?.id).toBe(90);
	});

	it('un error del grupo anterior que llega tarde tampoco pisa al alumno nuevo', () => {
		const { facade, responder, fallar } = crearConFamiliasPendientes();
		facade.iniciar(alumnaAna);
		facade.iniciar(alumnoPedro);

		fallar(280);
		expect(facade.familia()).toEqual([]);
		expect(facade.loadingFamilia()).toBe(true);
		expect(facade.errorFamilia()).toBe(false);

		responder(90, [miembro(90, 'Rojas, Pedro')]);
		expect(facade.idsSeleccionados()).toEqual([90]);
	});

	it('tras «Siguiente alumno» un grupo que seguía en camino no reaparece', () => {
		const { facade, responder } = crearConFamiliasPendientes();
		facade.iniciar(alumnaAna);

		facade.siguienteAlumno();
		responder(280, [miembro(280, 'Pérez, Ana'), miembro(281, 'Pérez, Luis')]);

		expect(facade.familia()).toEqual([]);
		expect(facade.idsSeleccionados()).toEqual([]);
		expect(facade.loadingFamilia()).toBe(false);
	});
});

describe('RegistrarPagoFacade — orden de los alumnos marcados', () => {
	it('va siempre en el orden del grupo familiar: desmarcar y volver a marcar no reordena lo que se envía', () => {
		const proponerReparto = vi.fn(() => of({ aplicaciones: [], sobrante: 0 }));
		const grupo = [miembro(280, 'Pérez, Ana'), miembro(281, 'Pérez, Luis'), miembro(282, 'Pérez, Sara')];
		const facade = configurar({ familia: () => of(grupo), proponerReparto, estadoCuenta: (id: number) => of(cuentaDe(id)) });
		facade.iniciar(alumnaAna);
		expect(facade.idsSeleccionados()).toEqual([280, 281, 282]);

		facade.toggleMiembro(280);
		expect(facade.idsSeleccionados()).toEqual([281, 282]);
		facade.toggleMiembro(280);
		expect(facade.idsSeleccionados()).toEqual([280, 281, 282]);

		facade.solicitarReparto(100, '2026-11-27', 'now');
		expect(proponerReparto).toHaveBeenCalledWith(100, '2026-11-27', [280, 281, 282]);
	});
});
// #endregion

// #region I2 — Cuenta del alumno compartida (A1-P01)
const cargoCuenta = (over: Partial<CuentaCargo>): CuentaCargo => ({
	cargoId: 1,
	concepto: 'Matrícula',
	cuota: null,
	anio: 2026,
	vencimiento: null,
	fueraDeFechaDesde: null,
	montoBase: 350,
	ajuste: 0,
	pagadoBase: 0,
	pagadoRecargo: 0,
	recargo: 0,
	recargoCongelado: false,
	recargoOrigen: 'Ninguno',
	saldo: 350,
	estado: 'Pendiente',
	datoConfirmado: true,
	anioSinParametros: false,
	...over,
});
const matricula = cargoCuenta({});
const inscripcion = cargoCuenta({ cargoId: 2, concepto: 'Inscripción', montoBase: 100, saldo: 100 });
const pagado = (c: CuentaCargo): CuentaCargo => ({ ...c, saldo: 0, estado: 'Pagado' });

/** Cada `estadoCuenta(id)` queda pendiente hasta que el test lo responde, por orden de llamada. */
function crearConCuentasPendientes() {
	const lecturas: Subject<EstadoCuenta>[] = [];
	const estadoCuenta = vi.fn((_id: number) => {
		const respuesta = new Subject<EstadoCuenta>();
		lecturas.push(respuesta);
		return respuesta.asObservable();
	});
	// El servidor reparte la matrícula (350) o la inscripción (100), según el monto pedido.
	const proponerReparto = vi.fn((monto: number, _fecha: string, _ids: number[]) => {
		const cargo = monto === 100 ? inscripcion : matricula;
		const aplicacion = { cargoId: cargo.cargoId, estudianteId: 280, estudiante: 'Pérez, Ana', concepto: cargo.concepto };
		return of({ aplicaciones: [{ ...aplicacion, cuota: null, vencimiento: null, montoBase: monto, montoRecargo: 0 }], sobrante: 0 });
	});
	const registrarPago = vi.fn(() => of({ id: 5 }));
	const facade = configurar({ familia: () => of([miembro(280, 'Pérez, Ana')]), estadoCuenta, proponerReparto, registrarPago });
	const responder = (llamada: number, cuenta: EstadoCuenta) => {
		lecturas[llamada].next(cuenta);
		lecturas[llamada].complete();
	};
	const fallar = (llamada: number) => lecturas[llamada].error({ status: 500 });
	return {
		facade,
		cuenta: TestBed.inject(StudentAccountService),
		estadoCuenta,
		proponerReparto,
		registrarPago,
		responder,
		fallar,
	};
}

const pagoDeMatricula = {
	monto: 350,
	fechaPago: '2026-11-24',
	horaPago: null,
	medio: 'EFECTIVO' as const,
	bancoOrigen: null,
	numeroOperacion: null,
	comprobante: 'S/N',
	observaciones: null,
};

describe('RegistrarPagoFacade — cuenta del alumno compartida (A1-P01)', () => {
	it('el cobro rápido espera la lectura de la cuenta y precarga con ella, sin pedir otra', () => {
		const { facade, estadoCuenta, proponerReparto, responder } = crearConCuentasPendientes();

		facade.precargar(alumnaAna, ['MATRICULA']);
		expect(facade.precarga()).toBeNull();

		responder(0, cuentaDe(280, [matricula]));
		expect(facade.precarga()?.monto).toBe(350);
		expect(proponerReparto).not.toHaveBeenCalled();
		expect(estadoCuenta).toHaveBeenCalledTimes(1);
	});

	it('la cuenta del alumno anterior que llega tarde no precarga ni propone para el nuevo (T05)', () => {
		const { facade, cuenta, proponerReparto, responder } = crearConCuentasPendientes();
		facade.precargar(alumnaAna, ['MATRICULA']);

		facade.iniciar(alumnoPedro);
		responder(0, cuentaDe(280, [matricula]));

		expect(facade.precarga()).toBeNull();
		expect(proponerReparto).not.toHaveBeenCalled();
		expect(cuenta.account()).toBeNull();

		responder(1, cuentaDe(90));
		expect(cuenta.account()?.estudianteId).toBe(90);
		expect(facade.precarga()).toBeNull();
	});

	it('tras registrar relee la cuenta del pagador; mientras tanto la marca desactualizada (T14)', () => {
		const { facade, cuenta, estadoCuenta, responder } = crearConCuentasPendientes();
		facade.precargar(alumnaAna, ['MATRICULA']);
		responder(0, cuentaDe(280, [matricula, inscripcion]));
		pedirElPrecargado(facade);

		facade.registrar(pagoDeMatricula);

		expect(facade.pagoRegistrado()).toBe(5);
		expect(estadoCuenta).toHaveBeenCalledTimes(2);
		expect(estadoCuenta).toHaveBeenLastCalledWith(280);
		expect(cuenta.stale()).toBe(true);
	});

	it('«Cobrar inscripción» espera la cuenta releída tras el pago y precarga con ella', () => {
		const { facade, proponerReparto, responder } = crearConCuentasPendientes();
		facade.precargar(alumnaAna, ['MATRICULA']);
		responder(0, cuentaDe(280, [matricula, inscripcion]));
		pedirElPrecargado(facade);
		facade.registrar(pagoDeMatricula);
		expect(facade.ofrecerInscripcion()).toBe(true);

		facade.cobrarInscripcion();
		expect(facade.precarga()).toBeNull();
		expect(facade.reparto()).toEqual([]);

		responder(1, cuentaDe(280, [pagado(matricula), inscripcion]));
		expect(facade.precarga()?.monto).toBe(100);
		expect(proponerReparto).toHaveBeenCalledTimes(1);
		pedirElPrecargado(facade);
		expect(proponerReparto).toHaveBeenLastCalledWith(100, '2026-11-24', [280]);
	});

	it('si la cuenta releída ya no tiene la inscripción pendiente, lo dice en vez de cobrarla', () => {
		const { facade, proponerReparto, responder } = crearConCuentasPendientes();
		facade.precargar(alumnaAna, ['MATRICULA']);
		responder(0, cuentaDe(280, [matricula, inscripcion]));
		pedirElPrecargado(facade);
		facade.registrar(pagoDeMatricula);

		facade.cobrarInscripcion();
		responder(1, cuentaDe(280, [pagado(matricula), pagado(inscripcion)]));

		expect(facade.errorPrecarga()).toBe('Este alumno no tiene inscripción pendiente de cobro.');
		expect(proponerReparto).toHaveBeenCalledTimes(1);
	});

	it('si la cuenta no se pudo leer, el cobro rápido lo avisa y no la vuelve a pedir solo', () => {
		const { facade, estadoCuenta, proponerReparto, fallar } = crearConCuentasPendientes();
		facade.precargar(alumnaAna, ['MATRICULA']);

		fallar(0);

		expect(facade.errorPrecarga()).toBe('No se pudo leer el estado de cuenta. Escribe el monto a mano o inténtalo de nuevo.');
		expect(proponerReparto).not.toHaveBeenCalled();
		expect(estadoCuenta).toHaveBeenCalledTimes(1);
	});

	it('si la relectura tras el pago falló, «Cobrar inscripción» la pide una vez más (a mano) y cobra con ella', () => {
		const { facade, estadoCuenta, proponerReparto, responder, fallar } = crearConCuentasPendientes();
		facade.precargar(alumnaAna, ['MATRICULA']);
		responder(0, cuentaDe(280, [matricula, inscripcion]));
		pedirElPrecargado(facade);
		facade.registrar(pagoDeMatricula);
		fallar(1);

		facade.cobrarInscripcion();
		expect(estadoCuenta).toHaveBeenCalledTimes(3);

		responder(2, cuentaDe(280, [pagado(matricula), inscripcion]));
		expect(facade.precarga()?.monto).toBe(100);
		pedirElPrecargado(facade);
		expect(proponerReparto).toHaveBeenLastCalledWith(100, '2026-11-24', [280]);
	});
});
// #endregion

// #region I3 — Reparto automático y grupo (A1-P11, P05, P10)
const FECHA = '2026-11-27';
const pagoDe = (monto: number, fechaPago = FECHA) => ({
	monto,
	fechaPago,
	horaPago: null,
	medio: 'EFECTIVO' as const,
	bancoOrigen: null,
	numeroOperacion: null,
	comprobante: 'S/N',
	observaciones: null,
});

/**
 * Ana y Luis marcados. `proponerReparto` responde en el acto con `respuestas` en orden (el último se repite) y
 * `registrarPago` con `registros` (un error se lanza; `null`, éxito con id 5; sin más, queda en vuelo).
 */
function crearConGrupo(respuestas: RepartoPropuesto[], registros: unknown[] = []) {
	const cola = [...respuestas];
	const proponerReparto = vi.fn((_monto: number, _fecha: string, _ids: number[]) => of(cola.length > 1 ? (cola.shift() as RepartoPropuesto) : cola[0]));
	const pendientes = [...registros];
	const enVuelo = new Subject<{ id: number }>();
	const registrarPago = vi.fn(() => {
		if (pendientes.length === 0) return enVuelo.asObservable();
		const resultado = pendientes.shift();
		return resultado === null ? of({ id: 5 }) : throwError(() => resultado);
	});
	const facade = configurar({
		familia: () => of([miembro(280, 'Pérez, Ana'), miembro(281, 'Pérez, Luis')]),
		estadoCuenta: (id: number) => of(cuentaDe(id)),
		proponerReparto,
		registrarPago,
	});
	facade.iniciar(alumnaAna);
	return { facade, proponerReparto, registrarPago, enVuelo };
}

const propuestaDe = (...aplicaciones: RepartoAplicacion[]): RepartoPropuesto => ({ aplicaciones, sobrante: 0 });
const claveDeLlamada = (fn: ReturnType<typeof vi.fn>, llamada: number): unknown => (fn.mock.calls[llamada] as unknown[])[1];

describe('RegistrarPagoFacade — cuándo se pide el reparto (A1-P11)', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it('`auto` espera a que se deje de escribir y pide una sola vez con los alumnos marcados', () => {
		const { facade, proponerReparto } = crearConGrupo([propuestaDe(pension(100))]);

		facade.solicitarReparto(100, FECHA, 'auto');
		expect(proponerReparto).not.toHaveBeenCalled();
		expect(facade.loadingReparto()).toBe(true);
		vi.advanceTimersByTime(ALLOCATION_DEBOUNCE_MS);

		expect(proponerReparto).toHaveBeenCalledTimes(1);
		expect(proponerReparto).toHaveBeenCalledWith(100, FECHA, [280, 281]);
		expect(facade.reparto()).toHaveLength(1);
	});

	it('con datos incompletos no pide, y cancela lo que esperaba para los datos de antes', () => {
		const { facade, proponerReparto } = crearConGrupo([propuestaDe(pension(100))]);

		facade.solicitarReparto(null, FECHA, 'auto');
		facade.solicitarReparto(0, FECHA, 'auto');
		facade.solicitarReparto(100, null, 'auto');
		vi.advanceTimersByTime(ALLOCATION_DEBOUNCE_MS);
		expect(proponerReparto).not.toHaveBeenCalled();

		facade.solicitarReparto(100, FECHA, 'auto');
		facade.solicitarReparto(null, FECHA, 'auto');
		vi.advanceTimersByTime(ALLOCATION_DEBOUNCE_MS);
		expect(proponerReparto).not.toHaveBeenCalled();
		expect(facade.loadingReparto()).toBe(false);
	});

	it('sin alumnos marcados no pide', () => {
		const { facade, proponerReparto } = crearConGrupo([propuestaDe(pension(100))]);
		facade.toggleMiembro(280);
		facade.toggleMiembro(281);

		facade.solicitarReparto(100, FECHA, 'now');

		expect(proponerReparto).not.toHaveBeenCalled();
	});

	it('mientras carga el grupo familiar no pide', () => {
		const { facade, proponerReparto } = crearConFamiliasPendientes();
		facade.iniciar(alumnaAna);
		facade.solicitarReparto(100, FECHA, 'now');
		facade.solicitarReparto(100, FECHA, 'forced');

		expect(proponerReparto).not.toHaveBeenCalled();
	});

	it('mientras se guarda y tras registrar no pide, ni siquiera a mano', () => {
		const { facade, proponerReparto, enVuelo } = crearConGrupo([propuestaDe(pension(100))]);
		facade.solicitarReparto(100, FECHA, 'now');
		facade.registrar(pagoDe(100));
		expect(facade.guardando()).toBe(true);

		facade.solicitarReparto(200, FECHA, 'now');
		facade.solicitarReparto(200, FECHA, 'forced');
		enVuelo.next({ id: 5 });
		facade.solicitarReparto(200, FECHA, 'forced');

		expect(facade.pagoRegistrado()).toBe(5);
		expect(proponerReparto).toHaveBeenCalledTimes(1);
	});

	it('un reparto editado a mano no se reemplaza solo; «Volver a proponer» sí lo recalcula', () => {
		const { facade, proponerReparto } = crearConGrupo([propuestaDe(pension(100))]);
		facade.solicitarReparto(100, FECHA, 'now');
		facade.editarAplicacion({ index: 0, field: 'montoBase', value: 120 });

		facade.solicitarReparto(120, FECHA, 'auto');
		facade.solicitarReparto(120, FECHA, 'now');
		vi.advanceTimersByTime(ALLOCATION_DEBOUNCE_MS);
		expect(proponerReparto).toHaveBeenCalledTimes(1);
		expect(facade.reparto()[0].montoBase).toBe(120);
		expect(facade.estadoReparto(120, FECHA).kind).toBe('ready');

		facade.solicitarReparto(120, FECHA, 'forced');
		expect(proponerReparto).toHaveBeenCalledTimes(2);
		expect(facade.reparto()[0].montoBase).toBe(100);
	});

	it('el error de un envío fallido solo se descarta cuando arranca otro pedido (T02)', () => {
		const { facade } = crearConGrupo([propuestaDe(pension(100))], [{ status: 400, error: { errorCode: 'PAGO_MINIMO_NO_ALCANZADO' } }]);
		facade.solicitarReparto(100, FECHA, 'now');
		facade.registrar(pagoDe(100));
		expect(facade.errorRegistro()).toContain('mínimo');

		facade.solicitarReparto(100, FECHA, 'auto');
		vi.advanceTimersByTime(ALLOCATION_DEBOUNCE_MS);
		expect(facade.errorRegistro()).toContain('mínimo');

		facade.solicitarReparto(100, FECHA, 'forced');
		expect(facade.errorRegistro()).toBeNull();
	});
});

describe('RegistrarPagoFacade — resultado desconocido del envío (T06)', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it('tras status 0, volver a correr el pedido automático no cambia el reparto y el reenvío reusa la clave', () => {
		// Si el primer intento llegó al servidor, una propuesta nueva ya no sería la misma (cambiaron los saldos).
		const { facade, proponerReparto, registrarPago } = crearConGrupo(
			[propuestaDe(pension(100)), propuestaDe(pension(100, 281))],
			[{ status: 0 }, null],
		);
		facade.solicitarReparto(100, FECHA, 'now');
		facade.registrar(pagoDe(100));
		expect(facade.errorRegistro()).toContain('No hubo respuesta');

		facade.solicitarReparto(100, FECHA, 'auto');
		facade.solicitarReparto(100, FECHA, 'now');
		vi.advanceTimersByTime(ALLOCATION_DEBOUNCE_MS);
		expect(proponerReparto).toHaveBeenCalledTimes(1);
		expect(facade.reparto()[0].estudianteId).toBe(280);

		facade.registrar(pagoDe(100));
		expect(registrarPago).toHaveBeenCalledTimes(2);
		expect(claveDeLlamada(registrarPago, 1)).toBe(claveDeLlamada(registrarPago, 0));
		expect(facade.pagoRegistrado()).toBe(5);
	});

	it('tras status 0, cambiar el monto no pide otro reparto, ni solo ni forzado, hasta confirmar que el pago no está', () => {
		// Expectativa cambiada (fix post-validate 2): antes «Volver a proponer» (forzado) recalculaba aquí, con otra clave.
		const { facade, proponerReparto } = crearConGrupo([propuestaDe(pension(100)), propuestaDe(pension(150))], [{ status: 0 }]);
		facade.solicitarReparto(100, FECHA, 'now');
		facade.registrar(pagoDe(100));

		facade.solicitarReparto(150, FECHA, 'auto');
		vi.advanceTimersByTime(ALLOCATION_DEBOUNCE_MS);
		expect(proponerReparto).toHaveBeenCalledTimes(1);
		expect(facade.estadoReparto(150, FECHA)).toEqual({ kind: 'mismatch', diffCents: 5000, exceedsDebt: false });

		facade.solicitarReparto(150, FECHA, 'forced');
		expect(proponerReparto).toHaveBeenCalledTimes(1);
		expect(facade.resultadoIncierto()).toBe(true);

		facade.confirmarPagoNoRegistrado();
		facade.solicitarReparto(150, FECHA, 'forced');
		expect(proponerReparto).toHaveBeenCalledTimes(2);
		expect(facade.reparto()[0].montoBase).toBe(150);
	});

	it('tras status 0, ningún pedido de reparto ni cambio de datos descarta el aviso del envío', () => {
		const { facade } = crearConGrupo([propuestaDe(pension(100))], [{ status: 0 }]);
		facade.solicitarReparto(100, FECHA, 'now');
		facade.registrar(pagoDe(100));
		const aviso = facade.errorRegistro();
		expect(aviso).toContain('No hubo respuesta');

		facade.solicitarReparto(100, FECHA, 'forced');
		facade.solicitarReparto(150, FECHA, 'now');
		facade.descartarErrorRegistro();
		facade.editarAplicacion({ index: 0, field: 'montoBase', value: 90 });

		expect(facade.errorRegistro()).toBe(aviso);
		expect(facade.resultadoIncierto()).toBe(true);
		expect(facade.reparto()[0].montoBase).toBe(100);
	});

	it('«Ya lo revisé: el pago no está» quita el aviso y el envío siguiente lleva otra clave', () => {
		const { facade, registrarPago } = crearConGrupo([propuestaDe(pension(100))], [{ status: 0 }, null]);
		facade.solicitarReparto(100, FECHA, 'now');
		facade.registrar(pagoDe(100));

		facade.confirmarPagoNoRegistrado();
		expect(facade.errorRegistro()).toBeNull();
		expect(facade.resultadoIncierto()).toBe(false);

		facade.registrar(pagoDe(100));
		expect(registrarPago).toHaveBeenCalledTimes(2);
		expect(claveDeLlamada(registrarPago, 1)).not.toBe(claveDeLlamada(registrarPago, 0));
	});

	it('con 409 IDEMPOTENCIA_EN_CURSO, «Ya lo revisé» también termina el resultado desconocido', () => {
		const { facade } = crearConGrupo([propuestaDe(pension(100))], [{ status: 409, error: { errorCode: 'IDEMPOTENCIA_EN_CURSO' } }]);
		facade.solicitarReparto(100, FECHA, 'now');
		facade.registrar(pagoDe(100));
		expect(facade.resultadoIncierto()).toBe(true);

		facade.confirmarPagoNoRegistrado();

		expect(facade.pagoEnCurso()).toBe(false);
		expect(facade.resultadoIncierto()).toBe(false);
	});

	it('tras status 0, volver a elegir al mismo alumno conserva el intento, su reparto y su clave', () => {
		const { facade, registrarPago } = crearConGrupo([propuestaDe(pension(100))], [{ status: 0 }, null]);
		facade.solicitarReparto(100, FECHA, 'now');
		facade.registrar(pagoDe(100));

		facade.iniciar(alumnaAna);
		facade.precargar(alumnaAna, ['MATRICULA']);

		expect(facade.resultadoIncierto()).toBe(true);
		expect(facade.errorRegistro()).toContain('No hubo respuesta');
		expect(facade.idsSeleccionados()).toEqual([280, 281]);
		facade.registrar(pagoDe(100));
		expect(claveDeLlamada(registrarPago, 1)).toBe(claveDeLlamada(registrarPago, 0));
	});

	it('tras status 0, elegir a otro alumno o pasar al siguiente sí descarta el intento', () => {
		const { facade } = crearConGrupo([propuestaDe(pension(100))], [{ status: 0 }, { status: 0 }]);
		facade.solicitarReparto(100, FECHA, 'now');
		facade.registrar(pagoDe(100));

		facade.iniciar({ id: 290, nombre: 'Pérez, Luis' });
		expect(facade.resultadoIncierto()).toBe(false);
		expect(facade.errorRegistro()).toBeNull();

		facade.iniciar(alumnaAna);
		vi.advanceTimersByTime(0);
		facade.solicitarReparto(100, FECHA, 'now');
		facade.registrar(pagoDe(100));
		expect(facade.resultadoIncierto()).toBe(true);
		facade.siguienteAlumno();
		expect(facade.resultadoIncierto()).toBe(false);
		expect(facade.errorRegistro()).toBeNull();
	});

	it('con 409 IDEMPOTENCIA_EN_CURSO tampoco se propone solo', () => {
		const { facade, proponerReparto } = crearConGrupo(
			[propuestaDe(pension(100))],
			[{ status: 409, error: { errorCode: 'IDEMPOTENCIA_EN_CURSO' } }],
		);
		facade.solicitarReparto(100, FECHA, 'now');
		facade.registrar(pagoDe(100));
		expect(facade.pagoEnCurso()).toBe(true);

		facade.solicitarReparto(150, FECHA, 'auto');
		vi.advanceTimersByTime(ALLOCATION_DEBOUNCE_MS);

		expect(proponerReparto).toHaveBeenCalledTimes(1);
	});
});

describe('RegistrarPagoFacade — reparto vigente para registrar (T01, T07)', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it('no registra con el reparto de otra fecha: los saldos y el recargo se miden a la fecha del pago', () => {
		const { facade, registrarPago } = crearConGrupo([propuestaDe(pension(100))], [null]);
		facade.solicitarReparto(100, '2026-11-26', 'now');

		expect(facade.puedeRegistrar(100, FECHA)).toBe(false);
		facade.registrar(pagoDe(100, FECHA));
		expect(registrarPago).not.toHaveBeenCalled();

		expect(facade.puedeRegistrar(100, '2026-11-26')).toBe(true);
	});

	it('no registra mientras hay un pedido pendiente, aunque el reparto anterior cuadre', () => {
		const { facade } = crearConGrupo([propuestaDe(pension(100))]);
		facade.solicitarReparto(100, FECHA, 'now');
		facade.solicitarReparto(100, '2026-11-26', 'auto');

		expect(facade.puedeRegistrar(100, FECHA)).toBe(false);
		expect(facade.estadoReparto(100, FECHA).kind).toBe('pending');
	});

	it('no registra si el servidor repartió a un alumno que no está marcado', () => {
		const { facade } = crearConGrupo([propuestaDe(pension(100, 281))]);
		facade.toggleMiembro(281);
		facade.solicitarReparto(100, FECHA, 'now');

		expect(facade.estadoReparto(100, FECHA).kind).toBe('outdated');
		expect(facade.puedeRegistrar(100, FECHA)).toBe(false);
	});

	it('cambiar los alumnos marcados cancela el pedido en vuelo: su respuesta no rellena el reparto', () => {
		const respuesta = new Subject<RepartoPropuesto>();
		const proponerReparto = vi.fn(() => respuesta.asObservable());
		const facade = configurar({
			familia: () => of([miembro(280, 'Pérez, Ana'), miembro(281, 'Pérez, Luis')]),
			estadoCuenta: (id: number) => of(cuentaDe(id)),
			proponerReparto,
		});
		facade.iniciar(alumnaAna);
		facade.solicitarReparto(100, FECHA, 'now');

		facade.toggleMiembro(281);
		respuesta.next(propuestaDe(pension(50), pension(50, 281)));

		expect(facade.reparto()).toEqual([]);
		expect(facade.loadingReparto()).toBe(false);
	});

	it('cambiar los alumnos de un reparto editado lo descarta y lo avisa; sin edición no avisa', () => {
		const { facade } = crearConGrupo([propuestaDe(pension(100))]);
		facade.solicitarReparto(100, FECHA, 'now');
		facade.toggleMiembro(281);
		expect(facade.repartoRecalculado()).toBe(false);

		facade.solicitarReparto(100, FECHA, 'now');
		facade.editarAplicacion({ index: 0, field: 'montoBase', value: 90 });
		facade.toggleMiembro(281);

		expect(facade.reparto()).toEqual([]);
		expect(facade.repartoRecalculado()).toBe(true);
	});
});

describe('RegistrarPagoFacade — grupo familiar que no se pudo cargar (T33)', () => {
	it('lo marca, deja solo al alumno que paga y se limpia al elegir a otro alumno', () => {
		const { facade, fallar, responder } = crearConFamiliasPendientes();
		facade.iniciar(alumnaAna);

		fallar(280);
		expect(facade.errorFamilia()).toBe(true);
		expect(facade.idsSeleccionados()).toEqual([280]);

		facade.iniciar(alumnoPedro);
		expect(facade.errorFamilia()).toBe(false);
		responder(90, [miembro(90, 'Rojas, Pedro')]);
		expect(facade.errorFamilia()).toBe(false);
	});
});
// #endregion

// #region I4 — Pantalla de éxito (A1-P03)
const FECHA_RECIBO = '2026-11-09';
const deposito = {
	monto: 10,
	fechaPago: FECHA_RECIBO,
	horaPago: null,
	medio: 'DEPOSITO' as const,
	bancoOrigen: null,
	numeroOperacion: '0012345',
	comprobante: 'V-77',
	observaciones: null,
};
/** S/ 10 entre Ana (6, la que paga) y su hermano Luis (4), cada uno en su propio cargo. */
const repartoDeHermanos = propuestaDe(pension(6), { ...pension(4, 281), cargoId: 2, estudiante: 'Pérez, Luis' });

/**
 * Ana paga por ella y por Luis. Cada lectura del estado de cuenta queda en vuelo hasta que el test la responde (la de
 * Ana al elegirla ya está respondida) y `registrarPago` responde con `registros` en orden (un error se lanza; sin más,
 * éxito con id 7).
 */
function crearConRecibo(registros: unknown[] = []) {
	const lecturas: { id: number; respuesta: Subject<EstadoCuenta> }[] = [];
	const estadoCuenta = vi.fn((id: number) => {
		const respuesta = new Subject<EstadoCuenta>();
		lecturas.push({ id, respuesta });
		return respuesta.asObservable();
	});
	const pendientes = [...registros];
	const registrarPago = vi.fn(() => {
		const err = pendientes.shift();
		return err ? throwError(() => err) : of({ id: 7 });
	});
	const facade = configurar({
		registrarPago,
		familia: () => of([miembro(280, 'Pérez, Ana'), miembro(281, 'Pérez, Luis')]),
		estadoCuenta,
		proponerReparto: () => of(repartoDeHermanos),
	});
	facade.iniciar(alumnaAna);
	lecturas[0].respuesta.next(cuentaDe(280));
	lecturas[0].respuesta.complete();
	facade.solicitarReparto(deposito.monto, FECHA_RECIBO, 'now');
	/** Alumnos cuya lectura sigue en vuelo, sin contar la de Ana al elegirla. */
	const enVuelo = () => lecturas.slice(1).filter((l) => l.respuesta.observed).map((l) => l.id);
	return { facade, recibo: TestBed.inject(PaymentReceiptService), estadoCuenta, registrarPago, enVuelo };
}

describe('RegistrarPagoFacade — recibo del pago (A1-P03)', () => {
	it('al registrar guarda como recibo lo que se envió, con el pagador y el id del pago (T10)', () => {
		const { facade, recibo, registrarPago } = crearConRecibo();

		facade.registrar(deposito);

		const abierto = recibo.receipt();
		expect(abierto?.paymentId).toBe(7);
		expect(abierto?.payload).toEqual((registrarPago.mock.calls[0] as unknown[])[0]);
		expect(abierto?.methodLabel).toBe('Depósito');
		expect(abierto?.payer).toEqual(alumnaAna);
		expect(abierto?.charges.map((c) => [c.cargoId, c.studentId])).toEqual([
			[1, 280],
			[2, 281],
		]);
	});

	it('un envío rechazado no deja recibo; el reenvío que sale bien, sí', () => {
		const { facade, recibo } = crearConRecibo([{ status: 400, error: { errorCode: 'PAGO_MINIMO_NO_ALCANZADO' } }]);

		facade.registrar(deposito);
		expect(recibo.receipt()).toBeNull();

		facade.registrar(deposito);
		expect(recibo.receipt()?.paymentId).toBe(7);
	});

	it('tras el pago relee la cuenta de Ana (la del pagador) y, aparte, una vez la de Luis', () => {
		const { facade, estadoCuenta, enVuelo } = crearConRecibo();

		facade.registrar(deposito);

		expect(estadoCuenta.mock.calls.map(([id]) => id)).toEqual([280, 280, 281]);
		expect(enVuelo()).toEqual([280, 281]);
	});

	it('«Siguiente alumno» cancela las relecturas en vuelo, la del pagador y la del hermano (T14)', () => {
		const { facade, recibo, enVuelo } = crearConRecibo();
		facade.registrar(deposito);

		facade.siguienteAlumno();

		expect(enVuelo()).toEqual([]);
		expect(recibo.receipt()).toBeNull();
	});

	it('elegir a otro alumno también las cancela: solo queda la lectura del alumno nuevo (T14)', () => {
		const { facade, recibo, enVuelo } = crearConRecibo();
		facade.registrar(deposito);

		facade.iniciar(alumnoPedro);

		expect(enVuelo()).toEqual([90]);
		expect(recibo.receipt()).toBeNull();
	});

	it.each([
		['«Registrar otro pago»', (facade: RegistrarPagoFacade) => facade.nuevoPago()],
		['«Cobrar inscripción»', (facade: RegistrarPagoFacade) => facade.cobrarInscripcion()],
	])('%s cierra el recibo y deja de esperar la cuenta del hermano', (_accion, cerrar) => {
		const { facade, recibo, enVuelo } = crearConRecibo();
		facade.registrar(deposito);

		cerrar(facade);

		expect(recibo.receipt()).toBeNull();
		expect(enVuelo()).not.toContain(281);
	});
});
// #endregion

describe('RegistrarPagoFacade — campo que señala el rechazo (A1-P09)', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it('guarda el errorCode junto al mensaje y lo limpia a la vez', () => {
		const { facade } = crearConGrupo(
			[propuestaDe(pension(100))],
			[{ status: 400, error: { errorCode: 'PAGO_COMPROBANTE_REQUERIDO' } }],
		);
		facade.solicitarReparto(100, FECHA, 'now');
		facade.registrar(pagoDe(100));
		expect(facade.errorRegistro()).not.toBeNull();
		expect(facade.codigoErrorRegistro()).toBe('PAGO_COMPROBANTE_REQUERIDO');

		facade.descartarErrorRegistro();
		expect(facade.errorRegistro()).toBeNull();
		expect(facade.codigoErrorRegistro()).toBeNull();
	});

	it('un rechazo sin errorCode no deja el código del anterior', () => {
		const { facade } = crearConGrupo(
			[propuestaDe(pension(100))],
			[{ status: 400, error: { errorCode: 'PAGO_FECHA_FUTURA' } }, { status: 0 }],
		);
		facade.solicitarReparto(100, FECHA, 'now');
		facade.registrar(pagoDe(100));
		expect(facade.codigoErrorRegistro()).toBe('PAGO_FECHA_FUTURA');

		facade.registrar(pagoDe(100));
		expect(facade.errorRegistro()).toContain('No hubo respuesta');
		expect(facade.codigoErrorRegistro()).toBeNull();
	});
});
