import type { DebugElement, Signal, WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, type ParamMap, convertToParamMap } from '@angular/router';
import { BehaviorSubject, type Observable, Subject, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CuentaCargo, EstadoCuenta, MiembroFamilia, PagoMedio, RepartoAplicacion, RepartoPropuesto } from '@data/models';
import { EduAutoComplete, EduDatePicker, EduInputNumber } from '@edu-ui';
import { PagoAdjuntosApiService } from '../services/pago-adjuntos-api.service';
import { PagosApiService } from '../services/pagos-api.service';
import { ALLOCATION_DEBOUNCE_MS } from './allocation.logic';
import { RegistrarPagoComponent } from './registrar-pago.component';
import type { RegistrarPagoFacade } from './registrar-pago.facade';

const aplicacion: RepartoAplicacion = {
	cargoId: 10,
	estudianteId: 280,
	estudiante: 'Ana Pérez',
	concepto: 'Pensión',
	cuota: 'Marzo',
	vencimiento: '2026-03-31',
	montoBase: 100,
	montoRecargo: 0,
};

function cargoDeCuenta(parcial: Partial<CuentaCargo>): CuentaCargo {
	return {
		cargoId: 10,
		concepto: 'Matrícula',
		cuota: null,
		anio: 2026,
		vencimiento: null,
		fueraDeFechaDesde: null,
		montoBase: 100,
		ajuste: 0,
		pagadoBase: 0,
		pagadoRecargo: 0,
		recargo: 0,
		recargoCongelado: false,
		recargoOrigen: 'Ninguno',
		saldo: 100,
		estado: 'Pendiente',
		datoConfirmado: true,
		anioSinParametros: false,
		...parcial,
	};
}

/** Forma completa del servidor: la facade de cuenta descarta la respuesta si no es del alumno pedido. */
function cuentaDe(estudianteId: number, parcial: Partial<EstadoCuenta> = {}): EstadoCuenta {
	return {
		estudianteId,
		estudiante: 'PÉREZ, ANA',
		fecha: '2026-11-27T00:00:00',
		categoria: 'AlDia',
		tieneDatosSinConfirmar: false,
		cargosSinDato: 0,
		deudaVencida: 0,
		pendienteTotal: 0,
		cargos: [],
		pagos: [],
		ajustes: [],
		salonId: null,
		salon: null,
		...parcial,
	};
}

const cuentaConMatricula = (estudianteId: number): EstadoCuenta =>
	cuentaDe(estudianteId, { pendienteTotal: 100, cargos: [cargoDeCuenta({})] });

function clic(fixture: { nativeElement: HTMLElement; detectChanges: () => void }, selector: string): void {
	const elemento = fixture.nativeElement.querySelector(selector) as HTMLElement | null;
	expect(elemento, `no existe ${selector}`).toBeTruthy();
	elemento?.click();
	fixture.detectChanges();
}

const REGISTRAR = '[data-testid="registrar-pago"]';
const VOLVER_A_PROPONER = '[data-testid="volver-a-proponer"]';

/** El `<button>` dentro de un `edu-button`: ahí se ve si está deshabilitado. */
const boton = (fixture: { nativeElement: HTMLElement }, selector: string) =>
	fixture.nativeElement.querySelector(`${selector} button`) as HTMLButtonElement | null;

/** Con fake timers: pasa la espera del reparto automático (A1-P11) y deja la vista al día. */
function esperarReparto(fixture: { detectChanges: () => void }): void {
	fixture.detectChanges();
	vi.advanceTimersByTime(ALLOCATION_DEBOUNCE_MS);
	fixture.detectChanges();
}

/** Enter en «Monto»: se terminó de escribir y el reparto se pide sin esperar (A1-P11). */
function terminarMonto(fixture: { nativeElement: HTMLElement; detectChanges: () => void }): void {
	fixture.detectChanges();
	const campo = fixture.nativeElement.querySelector('edu-input-number input') as HTMLInputElement;
	campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
	fixture.detectChanges();
}

interface EstadoFormulario {
	monto: WritableSignal<number | null>;
	comprobante: WritableSignal<string>;
	fecha: WritableSignal<Date | null>;
	medio: WritableSignal<PagoMedio | null>;
	hora: WritableSignal<string | null>;
	banco: WritableSignal<string>;
	operacion: WritableSignal<string>;
	observaciones: WritableSignal<string>;
	hoy: Signal<Date>;
	facade: RegistrarPagoFacade;
	cambiarMedio(medio: PagoMedio): void;
	cambiarMonto(valor: number | null): void;
	cambiarFecha(valor: Date | null): void;
}

/** El servidor reparte el pago en el cargo de `aplicacion` (S/ 100.00), sea cual sea el monto pedido. */
const repartoDeCien = (_monto: number, _fecha: string, _ids: number[]): Observable<RepartoPropuesto> =>
	of({ aplicaciones: [aplicacion], sobrante: 0 });

function crearComponente(
	registrarPago = vi.fn(() => of({ id: 5 })),
	familia = vi.fn((_id: number): Observable<MiembroFamilia[]> => of([])),
	query: Record<string, string> = {},
	constancia = vi.fn((_id: number) => of({ blob: new Blob(['%PDF']), fileName: 'Constancia_Pago_5.pdf' })),
	adjuntosListar = vi.fn((_id: number) => of([])),
	ruta$: Observable<ParamMap> = of(convertToParamMap({ estudianteId: '280', nombre: 'Ana Pérez', ...query })),
	estadoCuenta: (id: number) => Observable<EstadoCuenta> = vi.fn((id: number) => of(cuentaConMatricula(id))),
	proponerReparto = vi.fn(repartoDeCien),
) {
	TestBed.configureTestingModule({
		imports: [RegistrarPagoComponent],
		providers: [
			{ provide: ActivatedRoute, useValue: { queryParamMap: ruta$ } },
			{
				provide: PagosApiService,
				useValue: {
					familia,
					buscarEstudiantes: () => of([]),
					proponerReparto,
					estadoCuenta,
					registrarPago,
					constancia,
				},
			},
			{ provide: PagoAdjuntosApiService, useValue: { listar: adjuntosListar } },
		],
	});
	const fixture = TestBed.createComponent(RegistrarPagoComponent);
	fixture.detectChanges();
	return {
		fixture,
		registrarPago,
		familia,
		constancia,
		adjuntosListar,
		proponerReparto,
		estado: fixture.componentInstance as unknown as EstadoFormulario,
	};
}

// jsdom no implementa `scrollIntoView`: el aviso de un registro rechazado lo llama al aparecer (A1-P07, T19).
const scrollIntoViewOriginal = Element.prototype.scrollIntoView;
beforeEach(() => {
	Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
	Element.prototype.scrollIntoView = scrollIntoViewOriginal;
});

/**
 * Prueba de cableado de la acción principal: el reparto se propone solo al dejar de escribir, se registra desde el
 * botón del DOM y se envía con una clave de intento.
 */
describe('RegistrarPagoComponent — acción principal', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it('propone el reparto solo, registra desde el botón y muestra el id del pago', () => {
		const { fixture, registrarPago, proponerReparto, estado } = crearComponente();

		estado.monto.set(100);
		estado.medio.set('EFECTIVO');
		estado.comprobante.set('B001-123');
		esperarReparto(fixture);
		expect(proponerReparto).toHaveBeenCalledTimes(1);

		clic(fixture, REGISTRAR);

		expect(registrarPago).toHaveBeenCalledTimes(1);
		const [payload, clave] = registrarPago.mock.calls[0] as unknown as [{ monto: number }, string];
		expect(payload.monto).toBe(100);
		expect(clave.length).toBeGreaterThan(0);
		expect(fixture.nativeElement.textContent).toContain('Pago N.º 5 registrado.');
	});
});

describe('RegistrarPagoComponent — alumno precargado desde la ruta', () => {
	it('muestra el nombre del alumno en el buscador, no «[object Object]»', async () => {
		const { fixture } = crearComponente();
		await fixture.whenStable();
		fixture.detectChanges();

		expect(fixture.nativeElement.querySelector('[data-testid="alumno-elegido"]')?.textContent).toContain('Ana Pérez');
		clic(fixture, '[data-testid="cambiar-alumno"] button');
		fixture.detectChanges();
		await fixture.whenStable();
		fixture.detectChanges();
		const entrada = fixture.nativeElement.querySelector('edu-autocomplete input') as HTMLInputElement;
		expect(entrada.value).toBe('Ana Pérez');
	});
});

const motivo = (fixture: { nativeElement: HTMLElement }) =>
	fixture.nativeElement.querySelector('[data-testid="motivo-bloqueo"]')?.textContent?.replace(/[ \t\r\n]+/g, ' ').trim();

describe('RegistrarPagoComponent — por qué no se puede registrar', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it('con los datos completos dice que calcula el reparto y, cuando llega, deja registrar (A1-P11)', () => {
		const { fixture, estado } = crearComponente();
		estado.monto.set(100);
		estado.medio.set('EFECTIVO');
		estado.comprobante.set('B001-123');
		fixture.detectChanges();

		expect(motivo(fixture)).toBe('Calculando el reparto…');
		expect(boton(fixture, REGISTRAR)?.disabled).toBe(true);

		esperarReparto(fixture);
		expect(motivo(fixture)).toBeUndefined();
		expect(boton(fixture, REGISTRAR)?.disabled).toBe(false);
	});

	it('nombra los obligatorios que faltan y no envía nada al hacer clic', () => {
		const { fixture, registrarPago, estado } = crearComponente();
		estado.monto.set(100);
		estado.medio.set('EFECTIVO');
		esperarReparto(fixture);

		expect(motivo(fixture)).toBe('Faltan: comprobante');
		clic(fixture, REGISTRAR);
		expect(registrarPago).not.toHaveBeenCalled();
	});

	it('no se rompe si se borra la fecha: bloquea el registro y lo dice', () => {
		const { fixture, estado } = crearComponente();
		estado.monto.set(100);
		estado.medio.set('EFECTIVO');
		estado.comprobante.set('B001-123');
		estado.fecha.set(null);
		fixture.detectChanges();

		expect(motivo(fixture)).toBe('Faltan: fecha');
	});

	it('no hay medio por defecto: el formulario lo pide y no envía nada hasta elegirlo', () => {
		const { fixture, registrarPago, estado } = crearComponente();
		expect(estado.medio()).toBeNull();
		estado.monto.set(100);
		estado.comprobante.set('B001-123');
		esperarReparto(fixture);

		expect(motivo(fixture)).toBe('Faltan: medio');
		clic(fixture, REGISTRAR);
		expect(registrarPago).not.toHaveBeenCalled();
	});

	it('transferencia sin N.º de operación pide hora y banco; con N.º de operación basta', () => {
		const { fixture, estado } = crearComponente();
		estado.monto.set(100);
		estado.comprobante.set('B001-123');
		estado.cambiarMedio('TRANSFERENCIA');
		fixture.detectChanges();
		expect(motivo(fixture)).toBe('Faltan: hora, banco de origen');

		estado.operacion.set('0012345');
		fixture.detectChanges();
		expect(motivo(fixture)).toBe('Calculando el reparto…');
		esperarReparto(fixture);
		expect(motivo(fixture)).toBeUndefined();
	});
});

describe('RegistrarPagoComponent — etiquetas de obligatoriedad', () => {
	const etiqueta = (fixture: { nativeElement: HTMLElement }, nombre: string): string => {
		const spans = Array.from(fixture.nativeElement.querySelectorAll('label.campo > span:first-child'));
		const span = spans.find((el) => el.textContent?.trim().startsWith(nombre));
		expect(span, `no existe la etiqueta ${nombre}`).toBeTruthy();
		return (span?.textContent ?? '').replace(/\s+/g, ' ').trim();
	};

	it('en efectivo banco y hora son opcionales', () => {
		const { fixture, estado } = crearComponente();
		estado.cambiarMedio('EFECTIVO');
		fixture.detectChanges();

		expect(etiqueta(fixture, 'Hora')).toBe('Hora (opcional)');
		expect(etiqueta(fixture, 'Banco de origen')).toBe('Banco de origen (opcional)');
		expect(etiqueta(fixture, 'N.º de operación')).toBe('N.º de operación (opcional)');
	});

	it('en transferencia sin N.º de operación banco y hora dejan de decir «opcional»', () => {
		const { fixture, estado } = crearComponente();
		estado.cambiarMedio('TRANSFERENCIA');
		fixture.detectChanges();

		expect(etiqueta(fixture, 'Hora')).toBe('Hora *');
		expect(etiqueta(fixture, 'Banco de origen')).toBe('Banco de origen *');
		expect(etiqueta(fixture, 'N.º de operación')).toBe('N.º de operación (opcional si indicas banco y hora)');
	});

	it('al escribir el N.º de operación banco y hora vuelven a ser opcionales', () => {
		const { fixture, estado } = crearComponente();
		estado.cambiarMedio('YAPE');
		estado.operacion.set('0012345');
		fixture.detectChanges();

		expect(etiqueta(fixture, 'Hora')).toBe('Hora (opcional)');
		expect(etiqueta(fixture, 'Banco de origen')).toBe('Banco de origen (opcional)');
	});
});

describe('RegistrarPagoComponent — cobro rápido de matrícula', () => {
	it('sugiere efectivo y «S/N», pero la persona puede elegir otro medio', () => {
		const { fixture, estado } = crearComponente(undefined, undefined, { concepto: 'MATRICULA' });

		expect(estado.medio()).toBe('EFECTIVO');
		expect(estado.comprobante()).toBe('S/N');

		estado.cambiarMedio('YAPE');
		fixture.detectChanges();
		expect(estado.medio()).toBe('YAPE');
		expect(estado.comprobante()).toBe('');
	});
});

describe('RegistrarPagoComponent — monto', () => {
	const teclear = (fixture: { nativeElement: HTMLElement }, key: string) => {
		const campo = fixture.nativeElement.querySelector('edu-input-number input') as HTMLInputElement;
		const evento = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
		campo.dispatchEvent(evento);
		return evento.defaultPrevented;
	};

	it('descarta las letras antes de que lleguen al campo y deja pasar los dígitos', () => {
		const { fixture } = crearComponente();

		expect(teclear(fixture, 'a')).toBe(true);
		expect(teclear(fixture, '7')).toBe(false);
	});
});

describe('RegistrarPagoComponent — rechazo del servidor', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	const rechazo = () => throwError(() => ({ status: 400, error: { errorCode: 'PAGO_MINIMO_NO_ALCANZADO' } }));
	const TEXTO_MINIMO = 'Un pago parcial debe superar el mínimo';

	it('muestra la regla violada en español, sin código interno, y la limpia al volver a proponer el reparto', () => {
		const { fixture, estado } = crearComponente(vi.fn(rechazo) as never);
		estado.monto.set(100);
		estado.medio.set('EFECTIVO');
		estado.comprobante.set('B001-123');
		esperarReparto(fixture);

		clic(fixture, REGISTRAR);
		expect(fixture.nativeElement.textContent).toContain(TEXTO_MINIMO);
		expect(fixture.nativeElement.textContent).not.toMatch(/INV-/);

		clic(fixture, VOLVER_A_PROPONER);
		expect(fixture.nativeElement.textContent).not.toContain(TEXTO_MINIMO);
	});

	it('un envío fallido no se descarta a sí mismo: el error sigue visible hasta que algo cambie', () => {
		const { fixture, estado, proponerReparto } = crearComponente(vi.fn(rechazo) as never);
		estado.monto.set(100);
		estado.medio.set('EFECTIVO');
		estado.comprobante.set('B001-123');
		esperarReparto(fixture);
		clic(fixture, REGISTRAR);
		// Ni la vuelta de «guardando» ni la espera del reparto automático vuelven a pedirlo (T02).
		esperarReparto(fixture);

		expect(fixture.nativeElement.textContent).toContain(TEXTO_MINIMO);
		expect(proponerReparto).toHaveBeenCalledTimes(1);
	});

	it('el recuadro rojo se limpia al corregir cualquier campo del pago, no solo el monto', () => {
		const { fixture, estado } = crearComponente(vi.fn(rechazo) as never);
		estado.monto.set(100);
		estado.cambiarMedio('TRANSFERENCIA');
		estado.hora.set('10:30');
		estado.banco.set('BCP');
		estado.comprobante.set('B001-123');
		esperarReparto(fixture);
		clic(fixture, REGISTRAR);
		expect(fixture.nativeElement.textContent).toContain(TEXTO_MINIMO);

		// Corregir el medio a efectivo, como en el hallazgo original: el error anterior ya no aplica.
		estado.cambiarMedio('EFECTIVO');
		fixture.detectChanges();
		expect(fixture.nativeElement.textContent).not.toContain(TEXTO_MINIMO);
	});

	it('ante 409 IDEMPOTENCIA_EN_CURSO ofrece abrir el estado de cuenta del alumno y reenvía con la misma clave', () => {
		const enCurso = { status: 409, error: { errorCode: 'IDEMPOTENCIA_EN_CURSO' } };
		const registrarPago = vi.fn().mockReturnValueOnce(throwError(() => enCurso)).mockReturnValue(of({ id: 5 }));
		const { fixture, estado } = crearComponente(registrarPago as never);
		estado.monto.set(100);
		estado.medio.set('EFECTIVO');
		estado.comprobante.set('B001-123');
		esperarReparto(fixture);

		clic(fixture, REGISTRAR);

		const enlace = fixture.nativeElement.querySelector('[data-testid="verificar-estado-cuenta"]') as HTMLAnchorElement | null;
		expect(enlace, 'falta el enlace al estado de cuenta').toBeTruthy();
		expect(enlace?.getAttribute('href')).toBe('/intranet/admin/pagos/estado-cuenta/280');
		expect(enlace?.getAttribute('target')).toBe('_blank');
		expect(fixture.nativeElement.textContent).not.toContain('mismo cargo');

		clic(fixture, REGISTRAR);
		const claves = registrarPago.mock.calls.map((llamada: unknown[]) => llamada[1]);
		expect(claves).toHaveLength(2);
		expect(claves[1]).toBe(claves[0]);
	});
});

describe('RegistrarPagoComponent — buscador de alumnos', () => {
	it('al elegir un alumno del buscador carga su grupo familiar', () => {
		const { fixture, familia } = crearComponente();
		expect(familia).toHaveBeenCalledWith(280);

		elegirEnBuscador(fixture, luis);

		expect(familia).toHaveBeenLastCalledWith(77);
		expect(fixture.nativeElement.textContent).toContain('Alumno que paga: Díaz, Luis');
	});
});

const downloadBlob = vi.hoisted(() => vi.fn());
vi.mock('@core/helpers', async (importOriginal) => ({
	...(await importOriginal<typeof import('@core/helpers')>()),
	downloadBlob,
}));

/**
 * Llena el pago y lo registra. El reparto se pide con Enter en «Monto», sin la espera del automático: así sirve también
 * en los tests con relojes reales (`whenStable`) o que solo fingen la fecha.
 */
function registrarUnPago(fixture: { nativeElement: HTMLElement; detectChanges: () => void }, estado: EstadoFormulario): void {
	estado.monto.set(100);
	estado.medio.set('EFECTIVO');
	estado.comprobante.set('B001-123');
	terminarMonto(fixture);
	clic(fixture, REGISTRAR);
}

describe('RegistrarPagoComponent — voucher tras registrar (P124 F6)', () => {
	it('antes de registrar no ofrece adjuntar ni lee vouchers', () => {
		const { fixture, adjuntosListar } = crearComponente();
		expect(fixture.nativeElement.querySelector('app-pago-adjuntos')).toBeNull();
		expect(adjuntosListar).not.toHaveBeenCalled();
	});

	it('tras registrar muestra el panel del voucher del pago recién creado, sin alterar el registro', () => {
		const { fixture, estado, registrarPago, adjuntosListar } = crearComponente();
		registrarUnPago(fixture, estado);
		fixture.detectChanges();
		expect(fixture.nativeElement.querySelector('app-pago-adjuntos')).not.toBeNull();
		expect(adjuntosListar).toHaveBeenCalledWith(5);
		expect(registrarPago).toHaveBeenCalledTimes(1);
	});
});

describe('RegistrarPagoComponent — constancia tras registrar (P124 F4)', () => {
	it('antes de registrar no ofrece la constancia', () => {
		const { fixture } = crearComponente();
		expect(fixture.nativeElement.querySelector('[data-testid="constancia-pago"]')).toBeNull();
	});

	it('tras registrar permite descargar la constancia del pago recién creado', () => {
		downloadBlob.mockReset();
		const { fixture, estado, constancia } = crearComponente();
		registrarUnPago(fixture, estado);

		clic(fixture, '[data-testid="constancia-pago"]');

		expect(constancia).toHaveBeenCalledWith(5);
		expect(downloadBlob).toHaveBeenCalledWith(expect.any(Blob), 'Constancia_Pago_5.pdf');
	});

	it('si falla la descarga muestra el error y el pago sigue registrado', () => {
		downloadBlob.mockReset();
		const { fixture, estado } = crearComponente(
			undefined,
			undefined,
			{},
			vi.fn(() => throwError(() => ({ status: 403 }))),
		);
		registrarUnPago(fixture, estado);

		clic(fixture, '[data-testid="constancia-pago"]');

		expect(fixture.nativeElement.querySelector('[data-testid="error-constancia"]')?.textContent).toContain('No tienes permiso');
		expect(fixture.nativeElement.textContent).toContain('Pago N.º 5 registrado.');
		expect(downloadBlob).not.toHaveBeenCalled();
	});
});

describe('RegistrarPagoComponent — cierre del registro', () => {
	it('tras registrar ofrece ir al estado de cuenta del alumno que pagó', () => {
		const { fixture, estado } = crearComponente();
		registrarUnPago(fixture, estado);

		const enlace = fixture.nativeElement.querySelector('[data-testid="ver-estado-cuenta"]') as HTMLAnchorElement | null;
		expect(enlace, 'falta el enlace al estado de cuenta').toBeTruthy();
		expect(enlace?.getAttribute('href')).toBe('/intranet/admin/pagos/estado-cuenta/280');
		// A1-P03: botón de texto «Ver estado de cuenta» que sigue siendo un enlace, en la misma pestaña.
		expect(enlace?.textContent?.trim()).toBe('Ver estado de cuenta');
		expect(enlace?.getAttribute('target')).toBeNull();
	});

	it('antes de registrar no hay enlace de cierre', () => {
		const { fixture } = crearComponente();
		expect(fixture.nativeElement.querySelector('[data-testid="ver-estado-cuenta"]')).toBeNull();
	});
});

describe('RegistrarPagoComponent — reparto', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it('muestra el vencimiento como fecha legible, no como ISO', () => {
		const { fixture, estado } = crearComponente();
		estado.monto.set(100);
		esperarReparto(fixture);

		const texto = fixture.nativeElement.textContent as string;
		expect(texto).toContain('31/03/2026');
		expect(texto).not.toContain('2026-03-31');
	});

	it('junta alumno, concepto y vencimiento en una sola columna «Cargo» (3 columnas en total)', () => {
		const { fixture, estado } = crearComponente();
		estado.monto.set(100);
		esperarReparto(fixture);

		const cabeceras = Array.from(fixture.nativeElement.querySelectorAll('.tabla--reparto thead th')).map((th) =>
			(th as HTMLElement).textContent?.trim(),
		);
		expect(cabeceras).toEqual(['Cargo', 'Base (S/)', 'Recargo (S/)']);

		const celda = fixture.nativeElement.querySelector('.tabla--reparto td.cargo') as HTMLElement;
		expect(celda.textContent).toContain('Ana Pérez');
		expect(celda.textContent).toContain('Pensión · cuota Marzo');
		expect(celda.textContent).toContain('Vence');
	});

	it('cada importe editable tiene un nombre accesible que dice de qué cargo es', () => {
		const { fixture, estado } = crearComponente();
		estado.monto.set(100);
		esperarReparto(fixture);

		const nombres = Array.from(fixture.nativeElement.querySelectorAll('.tabla--reparto input.importe')).map((input) =>
			(input as HTMLElement).getAttribute('aria-label'),
		);
		expect(nombres).toEqual(['Base de Pensión de Ana Pérez', 'Recargo de Pensión de Ana Pérez']);
	});
});

// #region I1 — Base segura (A1-P02, A1-P06 y guardas)
/** Llena todos los datos del pago, incluidos los opcionales, para comprobar qué se limpia y qué se conserva. */
function llenarDatosDelPago(estado: EstadoFormulario, medio: PagoMedio): void {
	estado.monto.set(100);
	estado.cambiarMedio(medio);
	estado.comprobante.set('B001-123');
	estado.hora.set('10:30');
	estado.banco.set('BCP');
	estado.operacion.set('0012345');
	estado.observaciones.set('Pago adelantado');
}

function datosDelPago(estado: EstadoFormulario) {
	return {
		monto: estado.monto(),
		hora: estado.hora(),
		banco: estado.banco(),
		operacion: estado.operacion(),
		observaciones: estado.observaciones(),
		medio: estado.medio(),
		comprobante: estado.comprobante(),
	};
}

const LIMPIO_EN_EFECTIVO = {
	monto: null,
	hora: null,
	banco: '',
	operacion: '',
	observaciones: '',
	medio: 'EFECTIVO',
	comprobante: 'S/N',
};

const luis = { estudianteId: 77, nombreCompleto: 'Díaz, Luis', salon: null };
const anaOtraVez = { estudianteId: 280, nombreCompleto: 'Ana Pérez', salon: null };

/**
 * Con un alumno elegido el buscador queda tras «Cambiar alumno»: se abre primero, como la persona. Mientras se guarda el
 * botón está deshabilitado y el buscador no se ofrece; ahí se invoca la acción igual, para comprobar su guarda.
 */
function elegirEnBuscador(
	fixture: { debugElement: DebugElement; nativeElement: HTMLElement; componentInstance: unknown; detectChanges: () => void },
	alumno: typeof luis,
): void {
	let buscador = fixture.debugElement.query(By.directive(EduAutoComplete));
	if (!buscador) {
		const cambiar = fixture.nativeElement.querySelector('[data-testid="cambiar-alumno"] button') as HTMLButtonElement | null;
		if (cambiar && !cambiar.disabled) {
			cambiar.click();
			fixture.detectChanges();
			buscador = fixture.debugElement.query(By.directive(EduAutoComplete));
		}
	}
	if (buscador) buscador.triggerEventHandler('onSelect', { value: alumno });
	else (fixture.componentInstance as { elegirEstudiante(a: typeof luis): void }).elegirEstudiante(alumno);
	fixture.detectChanges();
}

describe('RegistrarPagoComponent — «Registrar otro pago» (A1-P02)', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it('limpia monto, hora, banco, N.º de operación y observaciones; conserva el medio y el alumno, y vuelve al «S/N» sugerido', () => {
		const { fixture, estado } = crearComponente();
		llenarDatosDelPago(estado, 'EFECTIVO');
		esperarReparto(fixture);
		clic(fixture, REGISTRAR);
		expect(fixture.nativeElement.textContent).toContain('Pago N.º 5 registrado.');

		clic(fixture, 'edu-button[label="Registrar otro pago"]');

		expect(datosDelPago(estado)).toEqual(LIMPIO_EN_EFECTIVO);
		const texto = fixture.nativeElement.textContent as string;
		expect(texto).toContain('Alumno que paga: Ana Pérez');
		expect(texto).not.toContain('Pago N.º 5 registrado');
		expect(fixture.nativeElement.querySelector(REGISTRAR)).not.toBeNull();
	});

	it('fuera de efectivo el comprobante queda vacío para el siguiente voucher y el medio se conserva', () => {
		const { fixture, estado } = crearComponente();
		llenarDatosDelPago(estado, 'TRANSFERENCIA');
		esperarReparto(fixture);
		clic(fixture, REGISTRAR);

		clic(fixture, 'edu-button[label="Registrar otro pago"]');

		expect(datosDelPago(estado)).toEqual({ ...LIMPIO_EN_EFECTIVO, medio: 'TRANSFERENCIA', comprobante: '' });
	});

	it('tras un cobro rápido no arrastra lo precargado: sin «Se cobrará» ni monto, y el reparto siguiente no se compara con él', () => {
		const { fixture, estado } = crearComponente(undefined, undefined, { concepto: 'MATRICULA' });
		expect(fixture.nativeElement.querySelector('[data-testid="resumen-cobro"]')).not.toBeNull();
		esperarReparto(fixture);
		clic(fixture, REGISTRAR);

		clic(fixture, 'edu-button[label="Registrar otro pago"]');

		expect(fixture.nativeElement.querySelector('[data-testid="resumen-cobro"]')).toBeNull();
		expect(fixture.nativeElement.querySelector('[data-testid="error-precarga"]')).toBeNull();
		expect(estado.monto()).toBeNull();

		estado.monto.set(50);
		esperarReparto(fixture);
		expect(fixture.nativeElement.querySelector('[data-testid="diferencia"]')).not.toBeNull();
		expect(fixture.nativeElement.textContent).not.toContain('no coincide');
	});
});

describe('RegistrarPagoComponent — elegir otro alumno', () => {
	it('pasar a otro alumno en el buscador limpia los datos del pago y conserva el medio', () => {
		const { fixture, estado } = crearComponente();
		llenarDatosDelPago(estado, 'EFECTIVO');
		fixture.detectChanges();

		elegirEnBuscador(fixture, luis);

		expect(datosDelPago(estado)).toEqual(LIMPIO_EN_EFECTIVO);
		expect(fixture.nativeElement.textContent).toContain('Alumno que paga: Díaz, Luis');
	});

	it('un cambio de ?estudianteId= en la ruta también limpia los datos del pago', () => {
		const ruta$ = new BehaviorSubject(convertToParamMap({ estudianteId: '280', nombre: 'Ana Pérez' }));
		const { fixture, estado, familia } = crearComponente(undefined, undefined, {}, undefined, undefined, ruta$);
		llenarDatosDelPago(estado, 'EFECTIVO');
		fixture.detectChanges();

		ruta$.next(convertToParamMap({ estudianteId: '77', nombre: 'Díaz, Luis' }));
		fixture.detectChanges();

		expect(familia).toHaveBeenLastCalledWith(77);
		expect(datosDelPago(estado)).toEqual(LIMPIO_EN_EFECTIVO);
		expect(fixture.nativeElement.textContent).toContain('Alumno que paga: Díaz, Luis');
	});

	it('volver a elegir al mismo alumno antes de registrar no borra lo escrito', () => {
		const { fixture, estado } = crearComponente();
		llenarDatosDelPago(estado, 'EFECTIVO');
		fixture.detectChanges();

		elegirEnBuscador(fixture, anaOtraVez);

		expect(estado.monto()).toBe(100);
		expect(estado.operacion()).toBe('0012345');
		expect(estado.comprobante()).toBe('B001-123');
	});

	it('tras registrar, elegir otra vez al mismo alumno abre un formulario limpio (no arrastra el pago anterior)', () => {
		const { fixture, estado } = crearComponente();
		llenarDatosDelPago(estado, 'EFECTIVO');
		terminarMonto(fixture);
		clic(fixture, REGISTRAR);

		elegirEnBuscador(fixture, anaOtraVez);

		expect(datosDelPago(estado)).toEqual(LIMPIO_EN_EFECTIVO);
		expect(fixture.nativeElement.textContent).not.toContain('Pago N.º 5 registrado');
	});
});

describe('RegistrarPagoComponent — salir de un campo sin cambiarlo no borra el error del intento (T20)', () => {
	const rechazo = () => throwError(() => ({ status: 400, error: { errorCode: 'PAGO_MINIMO_NO_ALCANZADO' } }));
	const TEXTO_MINIMO = 'Un pago parcial debe superar el mínimo';

	async function conErrorDeRegistro() {
		const contexto = crearComponente(vi.fn(rechazo) as never);
		registrarUnPago(contexto.fixture, contexto.estado);
		// El valor llega a los campos de edu-ui por ngModel en una microtarea: sin esperar, el blur emitiría «vacío».
		await contexto.fixture.whenStable();
		contexto.fixture.detectChanges();
		expect(contexto.fixture.nativeElement.textContent).toContain(TEXTO_MINIMO);
		return contexto;
	}

	it('salir de «Monto» sin cambiarlo deja el error a la vista; cambiar el importe sí lo descarta', async () => {
		const { fixture, estado } = await conErrorDeRegistro();
		const campo = fixture.nativeElement.querySelector('edu-input-number input') as HTMLInputElement;

		campo.dispatchEvent(new FocusEvent('blur'));
		fixture.detectChanges();
		expect(fixture.nativeElement.textContent).toContain(TEXTO_MINIMO);

		estado.cambiarMonto(100.004);
		fixture.detectChanges();
		expect(fixture.nativeElement.textContent).toContain(TEXTO_MINIMO);

		estado.cambiarMonto(120);
		fixture.detectChanges();
		expect(estado.monto()).toBe(120);
		expect(fixture.nativeElement.textContent).not.toContain(TEXTO_MINIMO);
	});

	it('enfocar y dejar «Fecha del pago» en el mismo día deja el error a la vista; otro día sí lo descarta', async () => {
		const { fixture, estado } = await conErrorDeRegistro();
		const campo = fixture.nativeElement.querySelector('edu-datepicker input') as HTMLInputElement;
		const antes = estado.fecha();

		campo.dispatchEvent(new FocusEvent('focus'));
		campo.dispatchEvent(new FocusEvent('blur'));
		fixture.detectChanges();
		expect(estado.fecha()).toBe(antes);
		expect(fixture.nativeElement.textContent).toContain(TEXTO_MINIMO);

		const ayer = new Date();
		ayer.setDate(ayer.getDate() - 1);
		estado.cambiarFecha(ayer);
		fixture.detectChanges();
		expect(estado.fecha()).toBe(ayer);
		expect(fixture.nativeElement.textContent).not.toContain(TEXTO_MINIMO);
	});
});

describe('RegistrarPagoComponent — comprobante (A1-P06)', () => {
	const campoComprobante = (fixture: { nativeElement: HTMLElement }) =>
		fixture.nativeElement.querySelector('input[maxlength="50"]') as HTMLInputElement;
	const trasElFoco = () => new Promise<void>((resolver) => setTimeout(resolver));
	const mouseup = () => new MouseEvent('mouseup', { bubbles: true, cancelable: true });

	it('al enfocar el «S/N» sugerido queda seleccionado y lo que se escribe lo reemplaza', async () => {
		const { fixture, estado } = crearComponente();
		estado.cambiarMedio('EFECTIVO');
		fixture.detectChanges();
		const campo = campoComprobante(fixture);
		expect(campo.value).toBe('S/N');

		campo.dispatchEvent(new FocusEvent('focus'));
		await trasElFoco();
		expect([campo.selectionStart, campo.selectionEnd]).toEqual([0, 3]);

		// Teclear con texto seleccionado lo reemplaza: es lo que hace el navegador al escribir.
		campo.setRangeText('B001-9', campo.selectionStart ?? 0, campo.selectionEnd ?? 0, 'end');
		campo.dispatchEvent(new Event('input'));
		expect(estado.comprobante()).toBe('B001-9');
	});

	it('el clic que da el foco no deshace la selección: se anula solo el primer mouseup', () => {
		const { fixture, estado } = crearComponente();
		estado.cambiarMedio('EFECTIVO');
		fixture.detectChanges();
		const campo = campoComprobante(fixture);

		campo.dispatchEvent(new FocusEvent('focus'));
		const primero = mouseup();
		const segundo = mouseup();
		campo.dispatchEvent(primero);
		campo.dispatchEvent(segundo);

		expect(primero.defaultPrevented).toBe(true);
		expect(segundo.defaultPrevented).toBe(false);
	});

	it('salir del campo sin clic olvida la anulación: el próximo clic se comporta normal', () => {
		const { fixture, estado } = crearComponente();
		estado.cambiarMedio('EFECTIVO');
		fixture.detectChanges();
		const campo = campoComprobante(fixture);

		campo.dispatchEvent(new FocusEvent('focus'));
		campo.dispatchEvent(new FocusEvent('blur'));
		const evento = mouseup();
		campo.dispatchEvent(evento);

		expect(evento.defaultPrevented).toBe(false);
	});

	it('un comprobante escrito a mano no se selecciona ni altera el clic', async () => {
		const { fixture, estado } = crearComponente();
		estado.cambiarMedio('EFECTIVO');
		estado.comprobante.set('B001-123');
		fixture.detectChanges();
		const campo = campoComprobante(fixture);

		campo.dispatchEvent(new FocusEvent('focus'));
		await trasElFoco();
		const evento = mouseup();
		campo.dispatchEvent(evento);

		expect(campo.selectionStart).toBe(campo.selectionEnd);
		expect(evento.defaultPrevented).toBe(false);
	});

	it('la ayuda dice «Máximo 50 caracteres.» en efectivo y recuerda el «S/N» en los demás medios', () => {
		const { fixture, estado } = crearComponente();
		const ayuda = () => campoComprobante(fixture).parentElement?.querySelector('small')?.textContent?.trim();

		estado.cambiarMedio('EFECTIVO');
		fixture.detectChanges();
		expect(ayuda()).toBe('Máximo 50 caracteres.');

		estado.cambiarMedio('YAPE');
		fixture.detectChanges();
		expect(ayuda()).toBe('Máximo 50 caracteres. «S/N» solo en efectivo.');
	});
});

describe('RegistrarPagoComponent — mientras se guarda el pago (T09)', () => {
	it('bloquea buscador, alumnos, reparto y datos del pago, y no cambia de alumno hasta tener la respuesta', async () => {
		const respuesta = new Subject<{ id: number }>();
		// Con hermanos: con un solo alumno no hay chips que bloquear (A1-P10).
		const conHermano = vi.fn((_id: number): Observable<MiembroFamilia[]> =>
			of([{ estudianteId: 280, nombreCompleto: 'Ana Pérez' }, { estudianteId: 281, nombreCompleto: 'Luis Pérez' }]),
		);
		const { fixture, estado, familia } = crearComponente(vi.fn(() => respuesta.asObservable()), conHermano);
		registrarUnPago(fixture, estado);
		await fixture.whenStable();
		fixture.detectChanges();

		const raiz = fixture.nativeElement as HTMLElement;
		const deshabilitados = (selector: string) =>
			Array.from(raiz.querySelectorAll<HTMLInputElement>(selector)).map((campo) => campo.disabled);
		expect(deshabilitados('[data-testid="cambiar-alumno"] button')).toEqual([true]);
		expect(deshabilitados('fieldset.miembros input')).toEqual([true, true]);
		expect(boton(fixture, VOLVER_A_PROPONER)?.disabled).toBe(true);
		expect(deshabilitados('.tabla--reparto input.importe')).toEqual([true, true]);
		expect(deshabilitados('edu-input-number input')).toEqual([true]);
		expect(deshabilitados('edu-datepicker input')).toEqual([true]);
		// Comprobante, hora, banco, N.º de operación y observaciones.
		expect(deshabilitados('.grilla > label.campo > input')).toEqual([true, true, true, true, true]);
		expect(raiz.querySelector('edu-select .edu-select--disabled')).not.toBeNull();

		elegirEnBuscador(fixture, luis);
		expect(familia).not.toHaveBeenCalledWith(77);
		expect(raiz.textContent).toContain('Alumno que paga: Ana Pérez');

		respuesta.error({ status: 400, error: { errorCode: 'PAGO_MINIMO_NO_ALCANZADO' } });
		await fixture.whenStable();
		fixture.detectChanges();
		expect(deshabilitados('[data-testid="cambiar-alumno"] button')).toEqual([false]);
		expect(deshabilitados('edu-input-number input')).toEqual([false]);
		expect(deshabilitados('.grilla > label.campo > input')).toEqual([false, false, false, false, false]);
	});
});

describe('RegistrarPagoComponent — fecha del pago siguiente (T29)', () => {
	afterEach(() => vi.useRealTimers());

	it('«Registrar otro pago» conserva la fecha elegida y lleva el tope del calendario al día de hoy', () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 10, 27, 23, 50));
		const { fixture, estado } = crearComponente();
		estado.fecha.set(new Date(2026, 10, 25));
		registrarUnPago(fixture, estado);

		// Pantalla abierta de un día para otro: pasó la medianoche antes del siguiente voucher.
		vi.setSystemTime(new Date(2026, 10, 28, 0, 10));
		clic(fixture, 'edu-button[label="Registrar otro pago"]');

		expect(estado.fecha()?.getDate()).toBe(25);
		expect(estado.hoy().getDate()).toBe(28);
		const calendario = fixture.debugElement.query(By.directive(EduDatePicker)).componentInstance as EduDatePicker;
		expect(calendario.maxDate()?.getDate()).toBe(28);
	});
});
// #endregion

// #region I2 — Lo que debe el alumno (A1-P01)
const vencidaDe = (cargoId: number, cuota: string): CuentaCargo =>
	cargoDeCuenta({ cargoId, concepto: 'Pensión', cuota, vencimiento: '2026-09-30T00:00:00', estado: 'Vencida', saldo: 325, recargo: 5 });

/** Debe Septiembre y Octubre (recargo incluido) y tiene pendiente la matrícula del año siguiente. */
const cuentaConDeuda = (estudianteId: number, deudaVencida = 650): EstadoCuenta =>
	cuentaDe(estudianteId, {
		categoria: 'ConDeuda',
		deudaVencida,
		pendienteTotal: deudaVencida + 100,
		cargos: [vencidaDe(1, 'Septiembre'), vencidaDe(2, 'Octubre'), cargoDeCuenta({ anio: 2027 })],
	});

const USAR_MONTO = 'edu-button[label="Usar este monto"]';
const resumenCuenta = (fixture: { nativeElement: HTMLElement }) =>
	fixture.nativeElement.querySelector('[data-testid="resumen-cuenta"]') as HTMLElement | null;
const textoResumen = (fixture: { nativeElement: HTMLElement }) => resumenCuenta(fixture)?.textContent?.trim();

function crearConCuenta(
	estadoCuenta: (id: number) => Observable<EstadoCuenta>,
	query: Record<string, string> = {},
	registrarPago = vi.fn(() => of({ id: 5 })),
) {
	return crearComponente(registrarPago, undefined, query, undefined, undefined, undefined, estadoCuenta);
}

describe('RegistrarPagoComponent — lo que debe el alumno (A1-P01)', () => {
	it('al llegar por ?estudianteId= sin concepto muestra la deuda vencida y sus cuotas, con «Usar este monto»', () => {
		const { fixture } = crearConCuenta((id) => of(cuentaConDeuda(id)));

		expect(textoResumen(fixture)).toBe('Debe S/ 650.00 · 2 cuotas vencidas (Sept., Oct.)');
		expect(fixture.nativeElement.querySelector(USAR_MONTO)).not.toBeNull();
	});

	it('al elegir otro alumno en el buscador muestra lo que debe ese alumno, con una lectura por alumno', () => {
		const deLuis = cuentaDe(77, { deudaVencida: 325, pendienteTotal: 325, cargos: [vencidaDe(5, 'Octubre')] });
		const estadoCuenta = vi.fn((id: number) => of(id === 77 ? deLuis : cuentaConMatricula(id)));
		const { fixture } = crearConCuenta(estadoCuenta);
		expect(textoResumen(fixture)).toBe('Sin deuda vencida · Pendiente total S/ 100.00');
		expect(fixture.nativeElement.querySelector(USAR_MONTO)).toBeNull();

		elegirEnBuscador(fixture, luis);

		expect(estadoCuenta).toHaveBeenCalledTimes(2);
		expect(estadoCuenta).toHaveBeenLastCalledWith(77);
		expect(textoResumen(fixture)).toBe('Debe S/ 325.00 · 1 cuota vencida (Oct.)');
	});

	it('«Usar este monto» llena el monto del pago con la deuda vencida', () => {
		const { fixture, estado } = crearConCuenta((id) => of(cuentaConDeuda(id)));

		clic(fixture, USAR_MONTO);

		expect(estado.monto()).toBe(650);
	});

	it('en un cobro rápido no ofrece «Usar este monto»: el monto es el del concepto elegido (T12)', () => {
		const { fixture, estado } = crearConCuenta((id) => of(cuentaConDeuda(id)), { concepto: 'MATRICULA' });

		expect(textoResumen(fixture)).toBe('Debe S/ 650.00 · 2 cuotas vencidas (Sept., Oct.)');
		expect(fixture.nativeElement.querySelector(USAR_MONTO)).toBeNull();
		expect(estado.monto()).toBe(100);
	});

	it('avisa de los cargos por confirmar sin mostrar su monto y con un enlace para confirmarlos (INV-PG14)', () => {
		const sinDato = cargoDeCuenta({ cargoId: 9, concepto: 'Pensión', cuota: 'Abril', montoBase: 320, saldo: 0, estado: 'SinDato', datoConfirmado: false });
		const { fixture } = crearConCuenta((id) =>
			of(cuentaDe(id, { cargosSinDato: 1, tieneDatosSinConfirmar: true, cargos: [sinDato] })),
		);

		expect(textoResumen(fixture)).toBe('Sin deuda pendiente.');
		const aviso = fixture.nativeElement.querySelector('[data-testid="cargos-por-confirmar"]') as HTMLElement;
		expect(aviso.textContent?.replace(/\s+/g, ' ').trim()).toBe('1 cargo por confirmar: no se cobran aquí. Confirmarlos');
		expect(aviso.querySelector('a')?.getAttribute('href')).toBe('/intranet/admin/pagos/sin-dato');
		expect(fixture.nativeElement.textContent).not.toContain('320');
		expect(fixture.nativeElement.textContent).not.toContain('sin dato');
	});

	it('mientras lee la cuenta lo dice en una región cortés, sin cifras ni «Usar este monto»', () => {
		const { fixture } = crearConCuenta(() => new Subject<EstadoCuenta>().asObservable());

		expect(textoResumen(fixture)).toBe('Leyendo el estado de cuenta…');
		expect(resumenCuenta(fixture)?.getAttribute('role')).toBe('status');
		expect(fixture.nativeElement.querySelector(USAR_MONTO)).toBeNull();
	});

	it('si no se pudo leer la cuenta lo avisa sin alerta y deja registrar el pago igual', () => {
		const { fixture, estado, registrarPago } = crearConCuenta(() => throwError(() => ({ status: 500 })));

		expect(textoResumen(fixture)).toBe('No se pudo leer lo que debe el alumno. Puedes registrar el pago igual.');
		expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();

		registrarUnPago(fixture, estado);
		expect(registrarPago).toHaveBeenCalledTimes(1);
	});

	it('«Ver estado de cuenta» se ve desde que hay alumno y se abre en otra pestaña, avisándolo (T25)', () => {
		const { fixture } = crearComponente();

		const enlace = fixture.nativeElement.querySelector('[data-testid="ver-estado-cuenta-resumen"]') as HTMLAnchorElement | null;
		expect(enlace, 'falta el enlace al estado de cuenta').toBeTruthy();
		expect(enlace?.getAttribute('href')).toBe('/intranet/admin/pagos/estado-cuenta/280');
		expect(enlace?.getAttribute('target')).toBe('_blank');
		expect(enlace?.getAttribute('rel')).toBe('opener');
		expect(enlace?.textContent).toContain('(se abre en otra pestaña)');
	});

	it('mientras se guarda el pago «Usar este monto» queda deshabilitado y no cambia el monto', () => {
		const respuesta = new Subject<{ id: number }>();
		const { fixture, estado } = crearConCuenta((id) => of(cuentaConDeuda(id)), {}, vi.fn(() => respuesta.asObservable()));
		registrarUnPago(fixture, estado);

		const boton = fixture.nativeElement.querySelector(`${USAR_MONTO} button`) as HTMLButtonElement | null;
		expect(boton?.disabled).toBe(true);
		clic(fixture, USAR_MONTO);
		expect(estado.monto()).toBe(100);
	});
});

describe('RegistrarPagoComponent — lo que debe después de registrar (T14)', () => {
	it('«Registrar otro pago» no muestra las cifras de antes del pago: espera la relectura y luego muestra las nuevas', () => {
		const relectura = new Subject<EstadoCuenta>();
		const estadoCuenta = vi.fn().mockReturnValueOnce(of(cuentaConDeuda(280, 650))).mockReturnValue(relectura.asObservable());
		const { fixture, estado } = crearConCuenta(estadoCuenta);
		registrarUnPago(fixture, estado);
		expect(estadoCuenta).toHaveBeenCalledTimes(2);

		clic(fixture, 'edu-button[label="Registrar otro pago"]');
		expect(textoResumen(fixture)).toBe('Actualizando el estado de cuenta…');
		expect(fixture.nativeElement.querySelector(USAR_MONTO)).toBeNull();

		relectura.next(cuentaConDeuda(280, 550));
		fixture.detectChanges();
		expect(textoResumen(fixture)).toBe('Debe S/ 550.00 · 2 cuotas vencidas (Sept., Oct.)');
		expect(fixture.nativeElement.querySelector(USAR_MONTO)).not.toBeNull();
	});

	it('si la relectura falla no quedan a la vista las cifras de antes del pago', () => {
		const estadoCuenta = vi
			.fn()
			.mockReturnValueOnce(of(cuentaConDeuda(280, 650)))
			.mockReturnValue(throwError(() => ({ status: 500 })));
		const { fixture, estado } = crearConCuenta(estadoCuenta);
		registrarUnPago(fixture, estado);

		clic(fixture, 'edu-button[label="Registrar otro pago"]');

		expect(textoResumen(fixture)).toBe('No se pudo leer lo que debe el alumno. Puedes registrar el pago igual.');
		expect(fixture.nativeElement.textContent).not.toContain('650.00');
	});
});
// #endregion

// #region I3 — Reparto automático y grupo (A1-P11, A1-P05, A1-P10)
const anaDelGrupo: MiembroFamilia = { estudianteId: 280, nombreCompleto: 'Ana Pérez' };
const luisDelGrupo: MiembroFamilia = { estudianteId: 281, nombreCompleto: 'Luis Pérez' };
const conHermano = () => vi.fn((_id: number): Observable<MiembroFamilia[]> => of([anaDelGrupo, luisDelGrupo]));

/** Cada pedido de reparto queda en vuelo hasta que el test lo responde, por orden de llamada. */
function repartosPendientes() {
	const respuestas: Subject<RepartoPropuesto>[] = [];
	const proponerReparto = vi.fn((_monto: number, _fecha: string, _ids: number[]): Observable<RepartoPropuesto> => {
		const respuesta = new Subject<RepartoPropuesto>();
		respuestas.push(respuesta);
		return respuesta.asObservable();
	});
	const responder = (llamada: number, propuesta: RepartoPropuesto) => {
		respuestas[llamada].next(propuesta);
		respuestas[llamada].complete();
	};
	return { proponerReparto, responder };
}

/** El componente con este `proponerReparto` (y opcionalmente este registro); el resto, como en `crearComponente`. */
const crearConPropuestas = (proponerReparto: typeof repartoDeCien, registrarPago = vi.fn(() => of({ id: 5 }))) =>
	crearComponente(registrarPago, undefined, {}, undefined, undefined, undefined, undefined, vi.fn(proponerReparto));

const conBase = (montoBase: number): RepartoAplicacion => ({ ...aplicacion, montoBase });
const importesEnTabla = (fixture: { nativeElement: HTMLElement }) =>
	Array.from(fixture.nativeElement.querySelectorAll<HTMLInputElement>('.tabla--reparto input.importe')).map((i) => i.value);
const lineaDelReparto = (fixture: { nativeElement: HTMLElement }) =>
	fixture.nativeElement.querySelector('[data-testid="diferencia"]')?.textContent?.trim();

function editarBase(fixture: { nativeElement: HTMLElement; detectChanges: () => void }, valor: string): void {
	const base = fixture.nativeElement.querySelector('.tabla--reparto input.importe') as HTMLInputElement;
	base.value = valor;
	base.dispatchEvent(new Event('input'));
	fixture.detectChanges();
}

function llenarDatosCompletos(estado: EstadoFormulario, monto = 100): void {
	estado.monto.set(monto);
	estado.medio.set('EFECTIVO');
	estado.comprobante.set('B001-123');
}

const ayer = () => {
	const fecha = new Date();
	fecha.setDate(fecha.getDate() - 1);
	return fecha;
};

describe('RegistrarPagoComponent — el reparto se propone solo (A1-P11)', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it('teclear el monto no pide un reparto por tecla: un solo pedido al dejar de escribir (T03)', () => {
		const { fixture, estado, proponerReparto } = crearComponente();
		estado.fecha.set(new Date(2026, 10, 27));
		for (const monto of [1, 15, 150]) {
			estado.cambiarMonto(monto);
			fixture.detectChanges();
			vi.advanceTimersByTime(300);
		}
		expect(proponerReparto).not.toHaveBeenCalled();

		vi.advanceTimersByTime(ALLOCATION_DEBOUNCE_MS - 300);
		expect(proponerReparto).toHaveBeenCalledTimes(1);
		expect(proponerReparto).toHaveBeenCalledWith(150, '2026-11-27', [280]);
	});

	it('Enter o salir de «Monto» piden sin esperar, y el efecto que sigue no repite el pedido', () => {
		const { fixture, estado, proponerReparto } = crearComponente();
		estado.monto.set(100);
		terminarMonto(fixture);
		expect(proponerReparto).toHaveBeenCalledTimes(1);
		esperarReparto(fixture);
		expect(proponerReparto).toHaveBeenCalledTimes(1);

		estado.monto.set(120);
		fixture.detectChanges();
		fixture.debugElement.query(By.directive(EduInputNumber)).triggerEventHandler('onBlur', new FocusEvent('blur'));
		expect(proponerReparto).toHaveBeenCalledTimes(2);
		esperarReparto(fixture);
		expect(proponerReparto).toHaveBeenCalledTimes(2);
	});

	it('«Usar este monto» pide el reparto de la deuda en el acto, una sola vez', () => {
		const { fixture, proponerReparto } = crearComponente(
			undefined,
			undefined,
			{},
			undefined,
			undefined,
			undefined,
			(id) => of(cuentaConDeuda(id)),
		);

		clic(fixture, USAR_MONTO);
		expect(proponerReparto).toHaveBeenCalledTimes(1);
		expect(proponerReparto).toHaveBeenCalledWith(650, expect.any(String), [280]);

		esperarReparto(fixture);
		expect(proponerReparto).toHaveBeenCalledTimes(1);
	});

	it('el cobro rápido pide un solo reparto, y sumar la inscripción agrega exactamente uno (T04)', () => {
		const inscripcion = cargoDeCuenta({ cargoId: 11, concepto: 'Inscripción', montoBase: 50, saldo: 50 });
		const cuenta = (id: number) => of(cuentaDe(id, { pendienteTotal: 150, cargos: [cargoDeCuenta({}), inscripcion] }));
		const { fixture, estado, proponerReparto } = crearComponente(
			undefined,
			undefined,
			{ concepto: 'MATRICULA' },
			undefined,
			undefined,
			undefined,
			cuenta,
		);
		esperarReparto(fixture);
		expect(estado.monto()).toBe(100);
		expect(proponerReparto).toHaveBeenCalledTimes(1);
		expect(proponerReparto).toHaveBeenCalledWith(100, expect.any(String), [280]);

		(fixture.nativeElement.querySelector('label.miembro input') as HTMLInputElement).click();
		esperarReparto(fixture);

		expect(estado.monto()).toBe(150);
		expect(proponerReparto).toHaveBeenCalledTimes(2);
		expect(proponerReparto).toHaveBeenLastCalledWith(150, expect.any(String), [280]);
	});

	it('una respuesta vieja nunca pisa a la nueva (T01)', () => {
		const { proponerReparto, responder } = repartosPendientes();
		const { fixture, estado } = crearConPropuestas(proponerReparto);
		estado.monto.set(100);
		esperarReparto(fixture);
		estado.monto.set(200);
		esperarReparto(fixture);
		expect(proponerReparto).toHaveBeenCalledTimes(2);

		responder(1, { aplicaciones: [conBase(200)], sobrante: 0 });
		responder(0, { aplicaciones: [conBase(100)], sobrante: 0 });
		fixture.detectChanges();

		expect(importesEnTabla(fixture)).toEqual(['200.00', '0.00']);
		expect(lineaDelReparto(fixture)).toBe('Reparto cuadrado con el monto.');
	});

	it('cambiar solo la fecha deja «Registrar pago» bloqueado hasta que llega el reparto nuevo (T01)', () => {
		const { proponerReparto, responder } = repartosPendientes();
		const { fixture, estado } = crearConPropuestas(proponerReparto);
		llenarDatosCompletos(estado);
		esperarReparto(fixture);
		responder(0, { aplicaciones: [aplicacion], sobrante: 0 });
		fixture.detectChanges();
		expect(boton(fixture, REGISTRAR)?.disabled).toBe(false);

		estado.cambiarFecha(ayer());
		fixture.detectChanges();
		expect(boton(fixture, REGISTRAR)?.disabled).toBe(true);
		expect(motivo(fixture)).toBe('Calculando el reparto…');
		expect(lineaDelReparto(fixture)).toBe('Calculando el reparto…');

		esperarReparto(fixture);
		expect(proponerReparto).toHaveBeenCalledTimes(2);
		expect(boton(fixture, REGISTRAR)?.disabled).toBe(true);

		responder(1, { aplicaciones: [aplicacion], sobrante: 0 });
		fixture.detectChanges();
		expect(boton(fixture, REGISTRAR)?.disabled).toBe(false);
	});

	it('no pide con datos incompletos, y borrar el monto antes de que se pida lo cancela', () => {
		const { fixture, estado, proponerReparto } = crearComponente();
		esperarReparto(fixture);

		estado.monto.set(100);
		estado.fecha.set(null);
		esperarReparto(fixture);

		estado.fecha.set(new Date(2026, 10, 27));
		fixture.detectChanges();
		vi.advanceTimersByTime(ALLOCATION_DEBOUNCE_MS / 2);
		estado.monto.set(null);
		esperarReparto(fixture);

		estado.monto.set(0);
		esperarReparto(fixture);

		expect(proponerReparto).not.toHaveBeenCalled();
	});

	it('mientras carga el grupo familiar no pide y lo dice', () => {
		const grupo = new Subject<MiembroFamilia[]>();
		const { fixture, estado, proponerReparto } = crearComponente(undefined, vi.fn((_id: number) => grupo.asObservable()));
		llenarDatosCompletos(estado);
		esperarReparto(fixture);

		expect(proponerReparto).not.toHaveBeenCalled();
		expect(motivo(fixture)).toBe('Cargando grupo familiar…');

		grupo.next([anaDelGrupo]);
		esperarReparto(fixture);
		expect(proponerReparto).toHaveBeenCalledTimes(1);
	});

	it('sin alumnos marcados no pide y lo dice', () => {
		const { fixture, estado, proponerReparto } = crearComponente(undefined, conHermano());
		llenarDatosCompletos(estado);
		fixture.detectChanges();

		const chips = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('fieldset.miembros input');
		for (const chip of Array.from(chips)) chip.click();
		esperarReparto(fixture);

		expect(proponerReparto).not.toHaveBeenCalled();
		expect(motivo(fixture)).toBe('Marca al menos un alumno.');
	});

	it('antes del primer reparto no ofrece «Volver a proponer»: solo dice que lo calcula', () => {
		const { fixture, estado } = crearComponente();
		llenarDatosCompletos(estado);
		fixture.detectChanges();

		expect(fixture.nativeElement.querySelector(VOLVER_A_PROPONER)).toBeNull();
		expect(motivo(fixture)).toBe('Calculando el reparto…');
	});

	it('«Volver a proponer» vive junto al reparto; los datos del pago quedan con «Registrar pago» y su motivo', () => {
		const { fixture, estado } = crearComponente();
		estado.monto.set(100);
		esperarReparto(fixture);

		const zona = fixture.nativeElement.querySelector('[data-testid="zona-reparto"]') as HTMLElement;
		expect(zona.querySelector(VOLVER_A_PROPONER)).not.toBeNull();
		expect(zona.querySelector('.tabla--reparto')).not.toBeNull();
		expect(zona.querySelector(REGISTRAR)).toBeNull();
		expect(fixture.nativeElement.querySelectorAll(VOLVER_A_PROPONER)).toHaveLength(1);
		expect(fixture.nativeElement.querySelector('edu-button[label="Proponer reparto"]')).toBeNull();
	});
});

describe('RegistrarPagoComponent — reparto editado a mano (T07)', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it('no se pisa: un monto nuevo se ve en la diferencia y otra fecha pide volver a proponer', () => {
		const { fixture, estado, proponerReparto } = crearComponente();
		llenarDatosCompletos(estado);
		esperarReparto(fixture);

		editarBase(fixture, '120');
		estado.cambiarMonto(150);
		esperarReparto(fixture);
		expect(proponerReparto).toHaveBeenCalledTimes(1);
		expect(lineaDelReparto(fixture)).toBe('Faltan S/ 30.00 para cuadrar con el monto.');
		expect(motivo(fixture)).toBe('El reparto no cuadra con el monto: faltan S/ 30.00.');

		estado.cambiarMonto(120);
		fixture.detectChanges();
		expect(boton(fixture, REGISTRAR)?.disabled).toBe(false);

		estado.cambiarFecha(ayer());
		esperarReparto(fixture);
		const desactualizado = 'El reparto se calculó para otra fecha u otros alumnos: pulsa «Volver a proponer».';
		expect(proponerReparto).toHaveBeenCalledTimes(1);
		expect(lineaDelReparto(fixture)).toBe(desactualizado);
		expect(motivo(fixture)).toBe(desactualizado);
		expect(boton(fixture, REGISTRAR)?.disabled).toBe(true);

		clic(fixture, VOLVER_A_PROPONER);
		expect(proponerReparto).toHaveBeenCalledTimes(2);
		expect(importesEnTabla(fixture)[0]).toBe('100.00');
	});

	it('cambiar los alumnos marcados lo vuelve a calcular y lo avisa', () => {
		const { fixture, estado, proponerReparto } = crearComponente(undefined, conHermano());
		estado.monto.set(100);
		esperarReparto(fixture);
		expect(proponerReparto).toHaveBeenLastCalledWith(100, expect.any(String), [280, 281]);
		editarBase(fixture, '90');

		(fixture.nativeElement.querySelectorAll('fieldset.miembros input')[1] as HTMLInputElement).click();
		esperarReparto(fixture);

		expect(proponerReparto).toHaveBeenCalledTimes(2);
		expect(proponerReparto).toHaveBeenLastCalledWith(100, expect.any(String), [280]);
		expect(fixture.nativeElement.querySelector('[data-testid="aviso-reparto-recalculado"]')?.textContent?.trim()).toBe(
			'Cambiaron los alumnos marcados: el reparto se volvió a calcular.',
		);
	});
});

describe('RegistrarPagoComponent — lo que dice el reparto cuando no deja registrar', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it('si no se pudo calcular lo dice, no lo reintenta solo y «Volver a proponer» lo pide a mano', () => {
		const proponerReparto = vi.fn(
			(_monto: number, _fecha: string, _ids: number[]): Observable<RepartoPropuesto> => throwError(() => ({ status: 429 })),
		);
		const { fixture, estado } = crearComponente(undefined, undefined, {}, undefined, undefined, undefined, undefined, proponerReparto);
		llenarDatosCompletos(estado);
		esperarReparto(fixture);

		const fallo = 'No se pudo calcular el reparto: pulsa «Volver a proponer».';
		expect(motivo(fixture)).toBe(fallo);
		expect(fixture.nativeElement.querySelector('[data-testid="error-reparto"]')?.textContent).toContain(fallo);
		esperarReparto(fixture);
		expect(proponerReparto).toHaveBeenCalledTimes(1);

		proponerReparto.mockReturnValue(of({ aplicaciones: [aplicacion], sobrante: 0 }));
		clic(fixture, VOLVER_A_PROPONER);
		expect(proponerReparto).toHaveBeenCalledTimes(2);
		expect(motivo(fixture)).toBeUndefined();
	});

	it('sin cargos pendientes para los marcados lo dice junto al sobrante (T30)', () => {
		const { fixture, estado } = crearConPropuestas((monto) => of({ aplicaciones: [], sobrante: monto }));
		llenarDatosCompletos(estado);
		esperarReparto(fixture);

		const sinCargos = 'Los alumnos marcados no tienen cargos pendientes.';
		expect(motivo(fixture)).toBe(sinCargos);
		expect(lineaDelReparto(fixture)).toBe(sinCargos);
		expect(fixture.nativeElement.textContent).toContain('Sobrante sin repartir: S/ 100.00');
		expect(fixture.nativeElement.querySelector('.tabla--reparto')).toBeNull();
		expect(fixture.nativeElement.querySelector(VOLVER_A_PROPONER)).not.toBeNull();
	});

	it('si el monto supera lo que deben los marcados no dice «Faltan»', () => {
		const { fixture, estado } = crearConPropuestas(() => of({ aplicaciones: [aplicacion], sobrante: 50 }));
		llenarDatosCompletos(estado, 150);
		esperarReparto(fixture);

		const supera = 'El monto supera en S/ 50.00 lo que deben los alumnos marcados.';
		expect(lineaDelReparto(fixture)).toBe(supera);
		expect(motivo(fixture)).toBe(supera);
		expect(fixture.nativeElement.textContent).not.toContain('Faltan');
	});
});

describe('RegistrarPagoComponent — resultado desconocido del envío (T06)', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it('tras status 0, volver a correr el efecto no cambia el reparto y el reenvío reusa la clave', () => {
		// Si el primer intento llegó, una propuesta nueva ya no sería la misma: los saldos cambiaron.
		const proponerReparto = vi
			.fn((_monto: number, _fecha: string, _ids: number[]): Observable<RepartoPropuesto> =>
				of({ aplicaciones: [{ ...aplicacion, cargoId: 11 }], sobrante: 0 }),
			)
			.mockReturnValueOnce(of({ aplicaciones: [aplicacion], sobrante: 0 }));
		const registrarPago = vi.fn().mockReturnValueOnce(throwError(() => ({ status: 0 }))).mockReturnValue(of({ id: 5 }));
		const { fixture, estado } = crearComponente(
			registrarPago as never,
			undefined,
			{},
			undefined,
			undefined,
			undefined,
			undefined,
			proponerReparto,
		);
		llenarDatosCompletos(estado);
		esperarReparto(fixture);
		clic(fixture, REGISTRAR);
		expect(fixture.nativeElement.textContent).toContain('No hubo respuesta del servidor');

		// Los mismos alumnos en otro objeto: el efecto vuelve a correr con la misma entrada (T02).
		estado.facade.seleccionados.set(new Set(estado.facade.seleccionados()));
		esperarReparto(fixture);
		expect(proponerReparto).toHaveBeenCalledTimes(1);

		clic(fixture, REGISTRAR);
		const llamadas = registrarPago.mock.calls as unknown as [{ aplicaciones: { cargoId: number }[] }, string][];
		expect(llamadas).toHaveLength(2);
		expect(llamadas[1][1]).toBe(llamadas[0][1]);
		expect(llamadas[1][0].aplicaciones.map((a) => a.cargoId)).toEqual([10]);
	});
});

// #region Fix post-validate (hallazgos 1-2)
const PAGO_INCIERTO = 'El pago anterior puede haberse registrado. Revisa el estado de cuenta antes de cambiar el reparto.';
const CONFIRMAR_NO_REGISTRADO = '[data-testid="confirmar-pago-no-registrado"]';

/** Escribe en «Fecha del pago» como la persona: enfocar, teclear y salir. */
function escribirFecha(fixture: { nativeElement: HTMLElement; detectChanges: () => void }, texto: string): void {
	const campo = fixture.nativeElement.querySelector('edu-datepicker input') as HTMLInputElement;
	campo.dispatchEvent(new FocusEvent('focus'));
	campo.value = texto;
	campo.dispatchEvent(new Event('input'));
	campo.dispatchEvent(new FocusEvent('blur'));
	fixture.detectChanges();
}

const enFormato = (fecha: Date) =>
	`${String(fecha.getDate()).padStart(2, '0')}/${String(fecha.getMonth() + 1).padStart(2, '0')}/${fecha.getFullYear()}`;

describe('RegistrarPagoComponent — fecha escrita que no se aplicó (hallazgo 1)', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	const fechaInvalida = (fixture: { nativeElement: HTMLElement }) =>
		(fixture.nativeElement.querySelector('edu-datepicker input') as HTMLInputElement).getAttribute('aria-invalid');

	it('con un texto que no se entiende bloquea «Registrar pago», no pide reparto y señala la fecha', () => {
		const { fixture, estado, proponerReparto, registrarPago } = crearComponente();
		llenarDatosCompletos(estado);
		esperarReparto(fixture);
		expect(boton(fixture, REGISTRAR)?.disabled).toBe(false);
		const fechaAntes = estado.fecha();

		escribirFecha(fixture, '15 de octubre');

		expect(estado.fecha()).toBe(fechaAntes);
		expect(boton(fixture, REGISTRAR)?.disabled).toBe(true);
		expect(motivo(fixture)).toBe('Corrige la fecha del pago: no es válida.');
		expect(fechaInvalida(fixture)).toBe('true');

		estado.cambiarMonto(150);
		esperarReparto(fixture);
		terminarMonto(fixture);
		esperarReparto(fixture);
		expect(proponerReparto).toHaveBeenCalledTimes(1);

		clic(fixture, REGISTRAR);
		expect(registrarPago).not.toHaveBeenCalled();
	});

	it('una fecha fuera de lo permitido (futura) también bloquea', () => {
		const { fixture, estado } = crearComponente();
		llenarDatosCompletos(estado);
		esperarReparto(fixture);
		const manana = new Date();
		manana.setDate(manana.getDate() + 1);

		escribirFecha(fixture, enFormato(manana));

		expect(boton(fixture, REGISTRAR)?.disabled).toBe(true);
		expect(motivo(fixture)).toBe('Corrige la fecha del pago: no es válida.');
	});

	it('al corregir la fecha se levanta el bloqueo y el reparto se pide para la fecha nueva', () => {
		const { fixture, estado, proponerReparto } = crearComponente();
		llenarDatosCompletos(estado);
		esperarReparto(fixture);
		escribirFecha(fixture, 'xx');

		escribirFecha(fixture, enFormato(ayer()));
		esperarReparto(fixture);

		expect(fechaInvalida(fixture)).toBeNull();
		expect(motivo(fixture)).toBeUndefined();
		expect(proponerReparto).toHaveBeenCalledTimes(2);
		expect(proponerReparto.mock.calls[1][1]).toBe(estado.fecha() && enIso(estado.fecha() as Date));
		expect(boton(fixture, REGISTRAR)?.disabled).toBe(false);
	});
});

const enIso = (fecha: Date) =>
	`${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`;

describe('RegistrarPagoComponent — resultado desconocido: el reparto no cambia sin revisar (hallazgo 2, T06)', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	function conEnvioSinRespuesta() {
		const registrarPago = vi.fn().mockReturnValueOnce(throwError(() => ({ status: 0 }))).mockReturnValue(of({ id: 5 }));
		const creado = crearComponente(registrarPago as never);
		llenarDatosCompletos(creado.estado);
		esperarReparto(creado.fixture);
		clic(creado.fixture, REGISTRAR);
		return { ...creado, registrarPago };
	}

	const claves = (registrarPago: ReturnType<typeof vi.fn>) => registrarPago.mock.calls.map((llamada: unknown[]) => llamada[1]);

	it('tras status 0, «Volver a proponer» queda deshabilitado y el aviso lo explica, con el enlace al estado de cuenta', () => {
		const { fixture } = conEnvioSinRespuesta();

		expect(boton(fixture, VOLVER_A_PROPONER)?.disabled).toBe(true);
		expect(fixture.nativeElement.querySelector('[data-testid="aviso-pago-incierto"]')?.textContent?.trim()).toBe(PAGO_INCIERTO);
		expect(fixture.nativeElement.querySelector('[data-testid="verificar-estado-cuenta"]')).toBeTruthy();
		expect(fixture.nativeElement.querySelector(CONFIRMAR_NO_REGISTRADO)).toBeTruthy();
	});

	it('cambiar el monto no descarta el aviso: el motivo pide revisar el estado de cuenta', () => {
		const { fixture, estado, proponerReparto } = conEnvioSinRespuesta();

		estado.cambiarMonto(150);
		esperarReparto(fixture);

		expect(proponerReparto).toHaveBeenCalledTimes(1);
		expect(fixture.nativeElement.textContent).toContain('No hubo respuesta del servidor');
		expect(boton(fixture, REGISTRAR)?.disabled).toBe(true);
		expect(motivo(fixture)).toBe(PAGO_INCIERTO);
		clic(fixture, VOLVER_A_PROPONER);
		expect(proponerReparto).toHaveBeenCalledTimes(1);
	});

	it('«Ya lo revisé: el pago no está» quita el aviso, rehabilita «Volver a proponer» y el envío siguiente lleva otra clave', () => {
		const { fixture, registrarPago } = conEnvioSinRespuesta();

		clic(fixture, CONFIRMAR_NO_REGISTRADO);

		expect(fixture.nativeElement.querySelector('[data-testid="aviso-registro"]')).toBeNull();
		expect(boton(fixture, VOLVER_A_PROPONER)?.disabled).toBe(false);
		clic(fixture, REGISTRAR);
		expect(claves(registrarPago)).toHaveLength(2);
		expect(claves(registrarPago)[1]).not.toBe(claves(registrarPago)[0]);
	});

	it('tras confirmar, un monto distinto vuelve a pedir el reparto solo', () => {
		const { fixture, estado, proponerReparto } = conEnvioSinRespuesta();
		estado.cambiarMonto(150);
		esperarReparto(fixture);
		expect(proponerReparto).toHaveBeenCalledTimes(1);

		clic(fixture, CONFIRMAR_NO_REGISTRADO);
		esperarReparto(fixture);

		expect(proponerReparto).toHaveBeenCalledTimes(2);
		expect(proponerReparto.mock.calls[1][0]).toBe(150);
	});

	it('reenviar sin cambios reusa la clave', () => {
		const { fixture, registrarPago } = conEnvioSinRespuesta();

		clic(fixture, REGISTRAR);

		expect(claves(registrarPago)).toHaveLength(2);
		expect(claves(registrarPago)[1]).toBe(claves(registrarPago)[0]);
	});

	it('volver a elegir al mismo alumno en el buscador no reinicia el intento: el reenvío reusa la clave', () => {
		const { fixture, registrarPago, familia } = conEnvioSinRespuesta();
		const lecturasDelGrupo = familia.mock.calls.length;

		elegirEnBuscador(fixture, anaOtraVez);

		expect(familia).toHaveBeenCalledTimes(lecturasDelGrupo);
		expect(fixture.nativeElement.textContent).toContain('No hubo respuesta del servidor');
		clic(fixture, REGISTRAR);
		expect(claves(registrarPago)).toHaveLength(2);
		expect(claves(registrarPago)[1]).toBe(claves(registrarPago)[0]);
	});

	it('elegir a otro alumno sí descarta el intento y el aviso', () => {
		const { fixture } = conEnvioSinRespuesta();

		elegirEnBuscador(fixture, luis);

		expect(fixture.nativeElement.querySelector('[data-testid="aviso-registro"]')).toBeNull();
		expect(fixture.nativeElement.querySelector(CONFIRMAR_NO_REGISTRADO)).toBeNull();
	});
});
// #endregion

describe('RegistrarPagoComponent — grupo familiar (A1-P05, A1-P10, T33)', () => {
	const aviso = (fixture: { nativeElement: HTMLElement }) =>
		fixture.nativeElement.querySelector('[data-testid="aviso-grupo"]')?.textContent?.replace(/[ \t\r\n]+/g, ' ').trim();

	it('con un solo alumno no hay chips ni se repite su nombre (A1-P10)', () => {
		const { fixture } = crearComponente();

		expect(fixture.nativeElement.querySelector('fieldset.miembros')).toBeNull();
		expect(aviso(fixture)).toBeUndefined();
		const texto = fixture.nativeElement.textContent as string;
		expect(texto).toContain('Alumno que paga: Ana Pérez');
		// Una vez en la tarjeta del alumno y otra en la barra «Registrarás S/ … para Ana Pérez»; ninguna más.
		expect(texto.split('Ana Pérez')).toHaveLength(3);
	});

	it('con hermanos explica que se reparte entre los marcados y cómo cobrar a uno solo (A1-P05)', () => {
		const { fixture } = crearComponente(undefined, conHermano());
		expect(fixture.nativeElement.querySelectorAll('fieldset.miembros input')).toHaveLength(2);
		expect(aviso(fixture)).toBe('Se reparte entre los alumnos marcados. Quita la marca para cobrar solo a uno.');

		(fixture.nativeElement.querySelectorAll('fieldset.miembros input')[1] as HTMLInputElement).click();
		fixture.detectChanges();
		expect(aviso(fixture)).toBe('Se reparte entre los alumnos marcados.');
	});

	it('en un cobro rápido, con los hermanos sin marcar, no invita a quitar marcas (T33)', () => {
		const { fixture } = crearComponente(undefined, conHermano(), { concepto: 'MATRICULA' });

		expect(aviso(fixture)).toBe('Se reparte entre los alumnos marcados.');
	});

	it('si el grupo familiar no se pudo cargar lo dice, en vez de parecer que no hay hermanos (T33)', () => {
		const { fixture } = crearComponente(
			undefined,
			vi.fn((_id: number): Observable<MiembroFamilia[]> => throwError(() => ({ status: 500 }))),
		);

		expect(fixture.nativeElement.querySelector('fieldset.miembros')).toBeNull();
		expect(aviso(fixture)).toBe('No se pudo cargar el grupo familiar: el pago cubre solo a Ana Pérez.');
	});
});
// #endregion

// #region I4 — Pantalla de éxito (A1-P03)
/** La pensión de Marzo de Ana (el cargo de `aplicacion`) tal como queda en su cuenta releída tras el pago. */
const marzoDeAna = (estado: CuentaCargo['estado'], saldo: number): CuentaCargo =>
	cargoDeCuenta({ cargoId: 10, concepto: 'Pensión', cuota: 'Marzo', vencimiento: '2026-03-31T00:00:00', estado, saldo });

/** Las líneas del resumen del pago, en orden: monto · medio · comprobante, qué cubrió y lo que queda. */
const lineasDelRecibo = (fixture: { nativeElement: HTMLElement }) =>
	Array.from(fixture.nativeElement.querySelectorAll('[data-testid="resumen-pago"] p')).map((p) => p.textContent?.trim());

const deudaTrasPago = (fixture: { nativeElement: HTMLElement }) =>
	fixture.nativeElement.querySelector('[data-testid="deuda-tras-pago"]') as HTMLElement | null;

describe('RegistrarPagoComponent — qué se registró (A1-P03)', () => {
	it('resume monto, medio, comprobante, qué cubrió (parcial según la cuenta releída) y la deuda vencida que queda', () => {
		const releida = cuentaDe(280, { deudaVencida: 550, pendienteTotal: 550, cargos: [marzoDeAna('Vencida', 550)] });
		const estadoCuenta = vi.fn().mockReturnValueOnce(of(cuentaConDeuda(280, 650))).mockReturnValue(of(releida));
		const { fixture, estado } = crearConCuenta(estadoCuenta);

		registrarUnPago(fixture, estado);

		expect(fixture.nativeElement.querySelector('[data-testid="pago-registrado"]')?.textContent?.trim()).toBe(
			'Pago N.º 5 registrado.',
		);
		expect(lineasDelRecibo(fixture)).toEqual([
			'S/ 100.00 · Efectivo · Comprobante B001-123',
			'Cubrió: Pensión Marzo (parcial).',
			'Deuda vencida de Ana: S/ 550.00',
		]);
	});

	it('si el pago dejó el cargo pagado no dice «(parcial)», y sin deuda vencida lo dice', () => {
		const releida = cuentaDe(280, { cargos: [marzoDeAna('Pagado', 0)] });
		const estadoCuenta = vi.fn().mockReturnValueOnce(of(cuentaConDeuda(280, 100))).mockReturnValue(of(releida));
		const { fixture, estado } = crearConCuenta(estadoCuenta);

		registrarUnPago(fixture, estado);

		expect(lineasDelRecibo(fixture)).toEqual([
			'S/ 100.00 · Efectivo · Comprobante B001-123',
			'Cubrió: Pensión Marzo.',
			'Ana no tiene deuda vencida.',
		]);
	});

	it('mientras relee la cuenta lo dice en una región cortés; si la relectura falla, esa línea no está y nunca las cifras de antes (T14)', () => {
		const relectura = new Subject<EstadoCuenta>();
		const estadoCuenta = vi.fn().mockReturnValueOnce(of(cuentaConDeuda(280, 650))).mockReturnValue(relectura.asObservable());
		const { fixture, estado } = crearConCuenta(estadoCuenta);

		registrarUnPago(fixture, estado);
		expect(deudaTrasPago(fixture)?.textContent?.trim()).toBe('Actualizando el estado de cuenta…');
		expect(deudaTrasPago(fixture)?.getAttribute('role')).toBe('status');
		expect(fixture.nativeElement.textContent).not.toContain('650.00');

		relectura.error({ status: 500 });
		fixture.detectChanges();

		expect(deudaTrasPago(fixture)).toBeNull();
		// Sin la línea de deuda nada nombraba al alumno: lo nombra la de lo cubierto (fix post-validate 3).
		expect(lineasDelRecibo(fixture)).toEqual(['S/ 100.00 · Efectivo · Comprobante B001-123', 'Cubrió a Ana: Pensión Marzo.']);
		expect(fixture.nativeElement.textContent).not.toContain('650.00');
	});

	it('con hermanos relee la cuenta de cada alumno cubierto y nombra a cada uno; el fallo de una no toca a la otra', () => {
		const deLuis: RepartoAplicacion = { ...aplicacion, cargoId: 11, estudianteId: 281, estudiante: 'Luis Pérez', cuota: 'Abril', montoBase: 50 };
		const repartoDeHermanos = vi.fn(
			(_monto: number, _fecha: string, _ids: number[]): Observable<RepartoPropuesto> =>
				of({ aplicaciones: [aplicacion, deLuis], sobrante: 0 }),
		);
		const estadoCuenta = vi.fn((id: number) =>
			id === 281 ? throwError(() => ({ status: 500 })) : of(cuentaDe(id, { cargos: [marzoDeAna('Vencida', 20)] })),
		);
		const { fixture, estado } = crearComponente(
			undefined,
			conHermano(),
			{},
			undefined,
			undefined,
			undefined,
			estadoCuenta,
			repartoDeHermanos,
		);
		estado.monto.set(150);
		estado.medio.set('EFECTIVO');
		estado.comprobante.set('B001-123');
		terminarMonto(fixture);

		clic(fixture, REGISTRAR);

		// Ana: la lectura al elegirla y su relectura tras el pago. Luis: una sola, tras el pago.
		expect(estadoCuenta.mock.calls.map(([id]) => id)).toEqual([280, 280, 281]);
		expect(lineasDelRecibo(fixture)).toEqual([
			'S/ 150.00 · Efectivo · Comprobante B001-123',
			'Cubrió: Ana: Pensión Marzo (parcial); Luis: Pensión Abril.',
			'Ana no tiene deuda vencida.',
		]);
	});

	it('lo que cambie en el formulario mientras se guarda no cambia el recibo: muestra lo que se envió (T10)', () => {
		const respuesta = new Subject<{ id: number }>();
		const { fixture, estado } = crearComponente(vi.fn(() => respuesta.asObservable()));
		registrarUnPago(fixture, estado);

		// Por código: en pantalla esos campos están deshabilitados mientras se guarda.
		estado.monto.set(250);
		estado.cambiarMedio('YAPE');
		estado.comprobante.set('X-999');
		fixture.detectChanges();
		respuesta.next({ id: 5 });
		respuesta.complete();
		fixture.detectChanges();

		expect(lineasDelRecibo(fixture)[0]).toBe('S/ 100.00 · Efectivo · Comprobante B001-123');
	});
});

describe('RegistrarPagoComponent — acciones tras registrar (A1-P03, T32)', () => {
	/**
	 * Cada `edu-button` de la pantalla de éxito, incluidos los del voucher: su etiqueta y si se ve como acción principal
	 * (relleno, `severity="success"`).
	 */
	const accionesDelRecibo = (fixture: { nativeElement: HTMLElement }) =>
		Array.from(fixture.nativeElement.querySelectorAll<HTMLElement>('app-payment-receipt edu-button')).map((host) => {
			const interno = host.querySelector('button') as HTMLButtonElement;
			const contorno = interno.classList.contains('edu-button--outlined') || interno.classList.contains('edu-button--text');
			return { label: host.getAttribute('label'), principal: interno.dataset['severity'] === 'success' && !contorno, contorno };
		});

	it('una sola acción principal, «Siguiente alumno», con el icono a la derecha; las demás contorneadas', () => {
		const { fixture, estado } = crearComponente();
		registrarUnPago(fixture, estado);

		const acciones = accionesDelRecibo(fixture);
		expect(acciones.filter((a) => a.principal).map((a) => a.label)).toEqual(['Siguiente alumno']);
		const contorneada = (label: string) => acciones.find((a) => a.label === label)?.contorno;
		expect(contorneada('Descargar constancia')).toBe(true);
		expect(contorneada('Registrar otro pago')).toBe(true);
		const siguiente = boton(fixture, '[data-testid="siguiente-alumno"]');
		expect(siguiente?.firstElementChild?.classList.contains('edu-button__label')).toBe(true);
		expect(siguiente?.lastElementChild?.classList.contains('pi-arrow-right')).toBe(true);
	});

	it('«Ver estado de cuenta» es un botón de texto que sigue siendo enlace; los testids del recibo se conservan', () => {
		const { fixture, estado } = crearComponente();
		registrarUnPago(fixture, estado);

		const recibo = fixture.nativeElement.querySelector('app-payment-receipt') as HTMLElement;
		const enlace = recibo.querySelector('a[data-testid="ver-estado-cuenta"]') as HTMLAnchorElement | null;
		expect(enlace?.classList.contains('edu-button-link--text')).toBe(true);
		expect(enlace?.getAttribute('href')).toBe('/intranet/admin/pagos/estado-cuenta/280');
		expect(recibo.querySelector('[data-testid="constancia-pago"]')).not.toBeNull();
		expect(recibo.querySelector('app-pago-adjuntos[data-testid="adjuntos-registro"]')).not.toBeNull();
	});

	it('«Cobrar inscripción» va contorneada y deshabilitada hasta que llega la cuenta releída (T32)', () => {
		const inscripcion = cargoDeCuenta({ cargoId: 2, concepto: 'Inscripción', montoBase: 50, saldo: 50 });
		const conInscripcion = (matricula: CuentaCargo) =>
			cuentaDe(280, { pendienteTotal: matricula.saldo + 50, cargos: [matricula, inscripcion] });
		const relectura = new Subject<EstadoCuenta>();
		const estadoCuenta = vi
			.fn()
			.mockReturnValueOnce(of(conInscripcion(cargoDeCuenta({}))))
			.mockReturnValue(relectura.asObservable());
		const { fixture } = crearConCuenta(estadoCuenta, { concepto: 'MATRICULA' });
		terminarMonto(fixture);
		clic(fixture, REGISTRAR);

		const cobrar = () => boton(fixture, '[data-testid="cobrar-inscripcion"]');
		expect(cobrar()?.classList.contains('edu-button--outlined')).toBe(true);
		expect(cobrar()?.dataset['severity']).not.toBe('success');
		expect(cobrar()?.disabled).toBe(true);

		relectura.next(conInscripcion(cargoDeCuenta({ estado: 'Pagado', saldo: 0 })));
		fixture.detectChanges();
		expect(cobrar()?.disabled).toBe(false);
	});

	it('«Siguiente alumno» cierra el recibo y vuelve a la búsqueda', () => {
		const { fixture, estado } = crearComponente();
		registrarUnPago(fixture, estado);

		clic(fixture, '[data-testid="siguiente-alumno"] button');

		expect(fixture.nativeElement.querySelector('app-payment-receipt')).toBeNull();
		expect(fixture.nativeElement.textContent).toContain('Busca al alumno que paga');
	});
});
// #endregion

describe('RegistrarPagoComponent — obligatorios e inválidos para el lector de pantalla (A1-P09)', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	const el = (fixture: { nativeElement: HTMLElement }, selector: string) =>
		fixture.nativeElement.querySelector(selector) as HTMLElement;
	const monto = (fixture: { nativeElement: HTMLElement }) => el(fixture, 'edu-input-number input');
	const fecha = (fixture: { nativeElement: HTMLElement }) => el(fixture, 'edu-datepicker input');
	const medio = (fixture: { nativeElement: HTMLElement }) => el(fixture, 'edu-select [role="combobox"]');
	/** Los nativos en el orden del formulario: comprobante (obligatorios), luego hora, banco, N.º de operación, observaciones. */
	const nativo = (fixture: { nativeElement: HTMLElement }, indice: number) =>
		fixture.nativeElement.querySelectorAll('.grilla > label.campo > input')[indice] as HTMLInputElement;
	const comprobante = (f: { nativeElement: HTMLElement }) => nativo(f, 0);
	const hora = (f: { nativeElement: HTMLElement }) => nativo(f, 1);
	const banco = (f: { nativeElement: HTMLElement }) => nativo(f, 2);
	const operacion = (f: { nativeElement: HTMLElement }) => nativo(f, 3);
	const observaciones = (f: { nativeElement: HTMLElement }) => nativo(f, 4);

	function salirDe(fixture: { detectChanges: () => void }, campo: HTMLElement): void {
		campo.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
		fixture.detectChanges();
	}

	it('monto, fecha, medio y comprobante llevan aria-required en el elemento que recibe el foco', () => {
		const { fixture } = crearComponente();
		fixture.detectChanges();

		expect(monto(fixture).getAttribute('aria-required')).toBe('true');
		expect(fecha(fixture).getAttribute('aria-required')).toBe('true');
		expect(medio(fixture).getAttribute('aria-required')).toBe('true');
		expect(comprobante(fixture).getAttribute('aria-required')).toBe('true');
		expect(observaciones(fixture).hasAttribute('aria-required')).toBe(false);
		expect(operacion(fixture).hasAttribute('aria-required')).toBe(false);
	});

	it('«Medio» toma su nombre del rótulo visible', () => {
		const { fixture } = crearComponente();
		fixture.detectChanges();

		const id = medio(fixture).getAttribute('aria-labelledby');
		expect(id).toBe('registrar-pago-medio');
		expect(fixture.nativeElement.querySelector(`#${id}`)?.textContent).toContain('Medio');
	});

	it('banco y hora llevan aria-required solo cuando pasan a ser obligatorios (INV-PG03)', () => {
		const { fixture, estado } = crearComponente();
		estado.cambiarMedio('EFECTIVO');
		fixture.detectChanges();
		expect(hora(fixture).hasAttribute('aria-required')).toBe(false);
		expect(banco(fixture).hasAttribute('aria-required')).toBe(false);

		estado.cambiarMedio('TRANSFERENCIA');
		fixture.detectChanges();
		expect(hora(fixture).getAttribute('aria-required')).toBe('true');
		expect(banco(fixture).getAttribute('aria-required')).toBe('true');

		estado.operacion.set('0012345');
		fixture.detectChanges();
		expect(hora(fixture).hasAttribute('aria-required')).toBe(false);
	});

	it('un obligatorio vacío no se marca hasta salir de él, y deja de marcarse al completarlo', () => {
		const { fixture, estado } = crearComponente();
		fixture.detectChanges();
		expect(comprobante(fixture).hasAttribute('aria-invalid')).toBe(false);
		expect(monto(fixture).hasAttribute('aria-invalid')).toBe(false);

		salirDe(fixture, comprobante(fixture));
		salirDe(fixture, monto(fixture));
		expect(comprobante(fixture).getAttribute('aria-invalid')).toBe('true');
		expect(monto(fixture).getAttribute('aria-invalid')).toBe('true');
		// Solo lo visitado: el medio sigue vacío, pero nadie salió de él.
		expect(medio(fixture).hasAttribute('aria-invalid')).toBe(false);

		estado.comprobante.set('B001-123');
		fixture.detectChanges();
		expect(comprobante(fixture).hasAttribute('aria-invalid')).toBe(false);
	});

	it('el medio y la fecha vacíos se marcan al salir de ellos', () => {
		const { fixture, estado } = crearComponente();
		estado.fecha.set(null);
		fixture.detectChanges();

		salirDe(fixture, medio(fixture));
		salirDe(fixture, fecha(fixture));
		expect(medio(fixture).getAttribute('aria-invalid')).toBe('true');
		expect(fecha(fixture).getAttribute('aria-invalid')).toBe('true');
	});

	it('el rechazo del servidor marca el campo que nombra, y deja de marcarlo al corregir', () => {
		const rechazo = () => throwError(() => ({ status: 400, error: { errorCode: 'PAGO_COMPROBANTE_REQUERIDO' } }));
		const { fixture, estado } = crearComponente(vi.fn(rechazo) as never);
		registrarUnPago(fixture, estado);

		expect(comprobante(fixture).getAttribute('aria-invalid')).toBe('true');
		expect(monto(fixture).hasAttribute('aria-invalid')).toBe(false);

		estado.comprobante.set('B001-124');
		fixture.detectChanges();
		expect(comprobante(fixture).hasAttribute('aria-invalid')).toBe(false);
	});

	it('el rechazo por identificación incompleta marca banco y hora', () => {
		const rechazo = () => throwError(() => ({ status: 400, error: { errorCode: 'PAGO_IDENTIFICACION_INCOMPLETA' } }));
		const { fixture, estado } = crearComponente(vi.fn(rechazo) as never);
		registrarUnPago(fixture, estado);

		expect(hora(fixture).getAttribute('aria-invalid')).toBe('true');
		expect(banco(fixture).getAttribute('aria-invalid')).toBe('true');
		expect(comprobante(fixture).hasAttribute('aria-invalid')).toBe(false);
	});

	it('«Registrar otro pago» no hereda lo visitado: el formulario limpio no aparece marcado', () => {
		const { fixture, estado } = crearComponente();
		fixture.detectChanges();
		salirDe(fixture, monto(fixture));
		salirDe(fixture, comprobante(fixture));
		registrarUnPago(fixture, estado);
		clic(fixture, 'edu-button[label="Registrar otro pago"]');

		expect(estado.monto()).toBeNull();
		expect(monto(fixture).hasAttribute('aria-invalid')).toBe(false);
		expect(comprobante(fixture).hasAttribute('aria-invalid')).toBe(false);
	});
});

describe('RegistrarPagoComponent — móvil: pie y aviso del rechazo (A1-P07)', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	const rechazo = () => throwError(() => ({ status: 400, error: { errorCode: 'PAGO_MINIMO_NO_ALCANZADO' } }));

	it('«Registrar pago» y su motivo viven en el pie; «Volver a proponer» queda junto al reparto', () => {
		const { fixture, estado } = crearComponente();
		estado.monto.set(100);
		esperarReparto(fixture);

		const pie = fixture.nativeElement.querySelector('[data-testid="pie-registro"]') as HTMLElement;
		expect(pie.querySelector(REGISTRAR)).toBeTruthy();
		expect(pie.querySelector('[data-testid="motivo-bloqueo"]')).toBeTruthy();
		expect(pie.querySelector(VOLVER_A_PROPONER)).toBeNull();
		expect(fixture.nativeElement.querySelector(`[data-testid="zona-reparto"] ${VOLVER_A_PROPONER}`)).toBeTruthy();
	});

	it('al rechazarse el registro, el aviso queda encima del pie y se centra en pantalla sin mover el foco', () => {
		const { fixture, estado } = crearComponente(vi.fn(rechazo) as never);
		const scroll = vi.mocked(Element.prototype.scrollIntoView);
		registrarUnPago(fixture, estado);
		fixture.detectChanges();

		const aviso = fixture.nativeElement.querySelector('[data-testid="aviso-registro"]') as HTMLElement;
		expect(aviso).toBeTruthy();
		expect(aviso.nextElementSibling?.getAttribute('data-testid')).toBe('pie-registro');
		expect(scroll).toHaveBeenCalledWith({ block: 'center', behavior: 'smooth' });
		expect(scroll.mock.contexts.at(-1)).toBe(aviso);
		expect(aviso.contains(document.activeElement)).toBe(false);
	});

	it('si se pidió reducir el movimiento, el desplazamiento no se anima', () => {
		const original = window.matchMedia;
		window.matchMedia = vi.fn(
			(consulta: string) => ({ matches: consulta.includes('reduce'), media: consulta }) as MediaQueryList,
		);
		try {
			const { fixture, estado } = crearComponente(vi.fn(rechazo) as never);
			registrarUnPago(fixture, estado);
			fixture.detectChanges();

			expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({ block: 'center', behavior: 'auto' });
		} finally {
			window.matchMedia = original;
		}
	});

	it('sin rechazo no se desplaza nada', () => {
		const { fixture, estado } = crearComponente();
		registrarUnPago(fixture, estado);
		fixture.detectChanges();

		expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
	});
});

describe('RegistrarPagoComponent — un solo formulario, de arriba abajo', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	const raiz = (fixture: { nativeElement: HTMLElement }) => fixture.nativeElement;
	const sinAlumno = () => crearComponente(undefined, undefined, {}, undefined, undefined, of(convertToParamMap({})));
	const textoDe = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

	describe('pasos y alumno', () => {
		it('sin alumno el paso 1 es el actual y el buscador lleva a «Quiénes deben»', () => {
			const { fixture } = sinAlumno();
			const pasos = Array.from(raiz(fixture).querySelectorAll('[data-testid="pasos"] li'));

			expect(pasos).toHaveLength(3);
			expect(pasos[0].getAttribute('aria-current')).toBe('step');
			expect(textoDe(pasos[0])).not.toContain('hecho');
			expect(raiz(fixture).querySelector('[data-testid="alumno-elegido"]')).toBeNull();
			const enlace = raiz(fixture).querySelector('[data-testid="ir-deben"]') as HTMLAnchorElement;
			expect(enlace.getAttribute('href')).toBe('/intranet/admin/pagos/deben');
		});

		it('al llegar con ?estudianteId= el paso 1 ya está hecho y se ve la tarjeta del alumno con «Cambiar alumno»', () => {
			const { fixture } = crearComponente();
			const pasos = Array.from(raiz(fixture).querySelectorAll('[data-testid="pasos"] li'));

			expect(textoDe(pasos[0])).toContain('Alumno');
			expect(textoDe(pasos[0])).toContain('hecho');
			expect(textoDe(pasos[2])).toContain('Datos del pago');
			expect(textoDe(raiz(fixture).querySelector('[data-testid="alumno-elegido"]'))).toContain('Ana Pérez');
			expect(raiz(fixture).querySelector('[data-testid="cambiar-alumno"]')).not.toBeNull();
			expect(raiz(fixture).querySelector('edu-autocomplete')).toBeNull();
		});

		it('«Cambiar alumno» abre el buscador sin borrar lo escrito, y «Cancelar» lo cierra', () => {
			const { fixture, estado } = crearComponente();
			estado.monto.set(100);
			fixture.detectChanges();

			clic(fixture, '[data-testid="cambiar-alumno"] button');
			expect(raiz(fixture).querySelector('edu-autocomplete')).not.toBeNull();
			expect(estado.monto()).toBe(100);

			clic(fixture, '[data-testid="cancelar-cambio-alumno"] button');
			expect(raiz(fixture).querySelector('edu-autocomplete')).toBeNull();
			expect(raiz(fixture).querySelector('[data-testid="alumno-elegido"]')).not.toBeNull();
		});
	});

	describe('obligatorios primero y «Más datos»', () => {
		const etiquetas = (fixture: { nativeElement: HTMLElement }, selector: string) =>
			Array.from(raiz(fixture).querySelectorAll(`${selector} > label.campo > span:first-child`)).map((el) => textoDe(el));
		const alternar = (fixture: { nativeElement: HTMLElement }) =>
			raiz(fixture).querySelector('[data-testid="alternar-mas-datos"]') as HTMLButtonElement;
		const cuerpo = (fixture: { nativeElement: HTMLElement }) => raiz(fixture).querySelector('#registrar-mas-datos') as HTMLElement;

		it('la primera fila trae solo Monto, Fecha, Medio y Comprobante', () => {
			const { fixture } = crearComponente();

			expect(etiquetas(fixture, '.grilla--obligatorios')).toEqual(['Monto (S/) *', 'Fecha *', 'Medio *', 'Comprobante *']);
		});

		it('hora, banco, operación y observaciones viven en «Más datos (opcional)», cerrado pero en el DOM', () => {
			const { fixture } = crearComponente();

			expect(textoDe(alternar(fixture))).toBe('Más datos (opcional)');
			expect(alternar(fixture).getAttribute('aria-expanded')).toBe('false');
			expect(alternar(fixture).getAttribute('aria-controls')).toBe('registrar-mas-datos');
			expect(cuerpo(fixture).hidden).toBe(true);
			expect(cuerpo(fixture).querySelectorAll('input')).toHaveLength(4);
		});

		it('se abre y se cierra con el botón', () => {
			const { fixture } = crearComponente();

			clic(fixture, '[data-testid="alternar-mas-datos"]');
			expect(alternar(fixture).getAttribute('aria-expanded')).toBe('true');
			expect(cuerpo(fixture).hidden).toBe(false);

			clic(fixture, '[data-testid="alternar-mas-datos"]');
			expect(alternar(fixture).getAttribute('aria-expanded')).toBe('false');
		});

		it('si ya hay algo escrito en un opcional, se abre solo', () => {
			const { fixture, estado } = crearComponente();
			estado.observaciones.set('Pago adelantado');
			fixture.detectChanges();

			expect(alternar(fixture).getAttribute('aria-expanded')).toBe('true');
		});

		it('si el medio exige hora y banco, se abre solo y no se puede cerrar mientras sean obligatorios', () => {
			const { fixture, estado } = crearComponente();
			estado.cambiarMedio('TRANSFERENCIA');
			fixture.detectChanges();

			expect(alternar(fixture).getAttribute('aria-expanded')).toBe('true');
			expect(textoDe(alternar(fixture))).toContain('obligatorios');
			clic(fixture, '[data-testid="alternar-mas-datos"]');
			expect(alternar(fixture).getAttribute('aria-expanded')).toBe('true');
		});

		it('si el servidor señala un opcional, se abre y el campo queda marcado', () => {
			const rechazo = () => throwError(() => ({ status: 400, error: { errorCode: 'PAGO_OPERACION_DUPLICADA' } }));
			const { fixture, estado } = crearComponente(vi.fn(rechazo) as never);
			registrarUnPago(fixture, estado);

			expect(alternar(fixture).getAttribute('aria-expanded')).toBe('true');
			expect(cuerpo(fixture).querySelector('label[data-campo="operacion"] input')?.getAttribute('aria-invalid')).toBe('true');
		});

		it('lo escrito en «Más datos» se envía igual aunque el desplegable esté cerrado', () => {
			const { fixture, estado, registrarPago } = crearComponente();
			estado.observaciones.set('Pago adelantado');
			estado.monto.set(100);
			estado.medio.set('EFECTIVO');
			estado.comprobante.set('B001-123');
			terminarMonto(fixture);
			clic(fixture, '[data-testid="alternar-mas-datos"]');
			expect(alternar(fixture).getAttribute('aria-expanded')).toBe('false');

			clic(fixture, REGISTRAR);

			const [payload] = registrarPago.mock.calls[0] as unknown as [{ observaciones: string }];
			expect(payload.observaciones).toBe('Pago adelantado');
		});
	});

	describe('barra de confirmación', () => {
		const faltan = (fixture: { nativeElement: HTMLElement }) =>
			Array.from(raiz(fixture).querySelectorAll<HTMLButtonElement>('[data-testid="motivo-bloqueo"] button'));

		it('dice cuánto se registra y para quién', () => {
			const { fixture, estado } = crearComponente();
			expect(textoDe(raiz(fixture).querySelector('[data-testid="resumen-registro"]'))).toBe('Registrarás S/ 0.00 para Ana Pérez');

			estado.monto.set(120);
			fixture.detectChanges();

			expect(textoDe(raiz(fixture).querySelector('[data-testid="resumen-registro"]'))).toBe('Registrarás S/ 120.00 para Ana Pérez');
		});

		it('lo que falta son enlaces que llevan el foco al campo, en el orden del formulario', () => {
			const { fixture } = crearComponente();

			expect(faltan(fixture).map((b) => textoDe(b))).toEqual(['monto', 'medio', 'comprobante']);
			expect(textoDe(raiz(fixture).querySelector('[data-testid="motivo-bloqueo"]'))).toBe('Faltan: monto, medio, comprobante');

			faltan(fixture)[2].click();
			expect(document.activeElement).toBe(raiz(fixture).querySelector('label[data-campo="comprobante"] input'));
			faltan(fixture)[0].click();
			expect(document.activeElement).toBe(raiz(fixture).querySelector('edu-input-number input'));
		});

		it('un faltante dentro de «Más datos» también lleva el foco al campo', () => {
			const { fixture, estado } = crearComponente();
			estado.monto.set(100);
			estado.comprobante.set('B001-123');
			estado.cambiarMedio('TRANSFERENCIA');
			fixture.detectChanges();

			expect(faltan(fixture).map((b) => textoDe(b))).toEqual(['hora', 'banco de origen']);
			faltan(fixture)[1].click();

			expect(document.activeElement).toBe(raiz(fixture).querySelector('label[data-campo="banco"] input'));
		});

		it('con todo completo no hay «Faltan» y el botón se habilita', () => {
			const { fixture, estado } = crearComponente();
			estado.monto.set(100);
			estado.medio.set('EFECTIVO');
			estado.comprobante.set('B001-123');
			esperarReparto(fixture);

			expect(faltan(fixture)).toHaveLength(0);
			expect(boton(fixture, REGISTRAR)?.disabled).toBe(false);
		});
	});
});
