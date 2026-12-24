import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import type { CuentaAjuste, CuentaCargo, CuentaPago, EstadoCuenta } from '@data/models';
import { PagosApiService } from '../services/pagos-api.service';
import { formatSoles as sol } from '../utils/pagos-format.util';
import { EstadoCuentaComponent } from './estado-cuenta.component';

const downloadBlob = vi.hoisted(() => vi.fn());
vi.mock('@core/helpers', async (importOriginal) => ({
	...(await importOriginal<typeof import('@core/helpers')>()),
	downloadBlob,
}));

function cargo(parcial: Partial<CuentaCargo>): CuentaCargo {
	return {
		cargoId: 1,
		concepto: 'Pensión',
		cuota: 'Marzo',
		anio: 2026,
		vencimiento: '2026-03-31T00:00:00',
		fueraDeFechaDesde: null,
		montoBase: 500,
		ajuste: 0,
		pagadoBase: 0,
		pagadoRecargo: 0,
		recargo: 0,
		recargoCongelado: false,
		recargoOrigen: 'Ninguno',
		saldo: 500,
		estado: 'Pendiente',
		datoConfirmado: true,
		anioSinParametros: false,
		...parcial,
	};
}

function pago(parcial: Partial<CuentaPago>): CuentaPago {
	return {
		pagoId: 11,
		fechaPago: '2026-11-03T00:00:00',
		horaPago: '09:30:00',
		monto: 500,
		montoAplicadoAlumno: 500,
		medio: 'EFECTIVO',
		bancoOrigen: null,
		numeroOperacion: null,
		comprobante: 'S/N',
		observaciones: null,
		vigente: true,
		motivoAnulacion: null,
		usuarioAnulacion: null,
		fechaAnulacion: null,
		usuarioReg: '::TEST',
		fechaReg: '2026-11-03T09:30:00',
		aplicaciones: [],
		...parcial,
	};
}

const cuenta: EstadoCuenta = {
	estudianteId: 280,
	estudiante: 'REVISION, ESTUDIANTE-PRUEBA',
	fecha: '2026-11-09T00:00:00',
	categoria: 'ConDeuda',
	tieneDatosSinConfirmar: true,
	cargosSinDato: 1,
	deudaVencida: 500,
	pendienteTotal: 1000,
	cargos: [
		cargo({ cargoId: 1, cuota: 'Marzo', montoBase: 500, estado: 'Vencida', saldo: 500, recargo: 20 }),
		cargo({ cargoId: 2, cuota: 'Abril', montoBase: 300, estado: 'SinDato', datoConfirmado: false, saldo: 0, recargo: 0 }),
	],
	pagos: [
		pago({ pagoId: 11, monto: 500 }),
		pago({
			pagoId: 12,
			monto: 800,
			montoAplicadoAlumno: 800,
			vigente: false,
			motivoAnulacion: 'Pago duplicado',
			usuarioAnulacion: 'admin',
			fechaAnulacion: '2026-11-08T10:00:00',
		}),
	],
	ajustes: [],
	salonId: null,
	salon: null,
};

const ajusteVigente: CuentaAjuste = {
	ajusteId: 31,
	cargoId: 1,
	tipo: 'DESCUENTO',
	monto: 50,
	motivo: 'Hermano en el colegio',
	vigente: true,
	motivoAnulacion: null,
	usuarioAnulacion: null,
	fechaAnulacion: null,
	usuarioReg: '::TEST',
	fechaReg: '2026-11-04T10:00:00',
};

type ApiAcciones = Partial<Record<'anularPago' | 'registrarAjuste' | 'anularAjuste' | 'constancia', unknown>>;

function crear(estudianteId: string | null = '280', api: ApiAcciones = {}, datos: EstadoCuenta = cuenta) {
	const estadoCuenta = vi.fn(() => of(datos));
	TestBed.configureTestingModule({
		imports: [EstadoCuentaComponent],
		providers: [
			provideRouter([]),
			{ provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap(estudianteId ? { estudianteId } : {})) } },
			{ provide: PagosApiService, useValue: { estadoCuenta, buscarEstudiantes: () => of([]), ...api } },
		],
	});
	const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
	const fixture = TestBed.createComponent(EstadoCuentaComponent);
	fixture.detectChanges();
	return { fixture, navigate, estadoCuenta, texto: () => (fixture.nativeElement as HTMLElement).textContent ?? '' };
}

/** Despliega la fila plegable de los cargos «sin dato». */
function abrirSinDato(fixture: { nativeElement: unknown; detectChanges(): void }): void {
	((fixture.nativeElement as HTMLElement).querySelector('[data-testid="alternar-sin-dato"]') as HTMLElement).click();
	fixture.detectChanges();
}

/** Abre «Más acciones» y devuelve los elementos del menú (el menú se pinta fuera del componente, en el overlay). */
function abrirMasAcciones(fixture: { nativeElement: unknown; detectChanges(): void }): HTMLElement[] {
	((fixture.nativeElement as HTMLElement).querySelector('[data-testid="mas-acciones"] button') as HTMLElement).click();
	fixture.detectChanges();
	return Array.from(document.body.querySelectorAll<HTMLElement>('.edu-menu__item'));
}

/** Cabeceras de la tabla de cargos (la primera de la pantalla). */
const etiquetasDeColumnas = (root: HTMLElement): string[] =>
	Array.from(root.querySelector('table')?.querySelectorAll('thead th') ?? []).map((th) => th.textContent?.trim() ?? '');

function celdasDeConcepto(root: HTMLElement): string[] {
	const tabla = root.querySelector('table[aria-label], table') as HTMLTableElement;
	return Array.from(tabla.querySelectorAll('tbody tr')).map((tr) => tr.querySelector('td')?.textContent?.trim() ?? '');
}

/** Un pago de familia: de S/ 425 pagados, S/ 325 fueron a cargos de este alumno y S/ 100 a otro. */
const cuentaConPagoDeFamilia: EstadoCuenta = {
	...cuenta,
	pagos: [
		pago({
			pagoId: 21,
			monto: 425,
			montoAplicadoAlumno: 325,
			aplicaciones: [{ cargoId: 1, montoBase: 320, montoRecargo: 5 }],
		}),
	],
};

describe('EstadoCuentaComponent', () => {
	it('carga la cuenta del alumno de la ruta y muestra su categoría y sin matrícula', () => {
		const { texto, estadoCuenta } = crear('280');

		expect(estadoCuenta).toHaveBeenCalledWith(280);
		expect(texto()).toContain('REVISION, ESTUDIANTE-PRUEBA');
		expect(texto()).toContain('Con deuda');
		expect(texto()).toContain('Sin matrícula activa');
	});

	it('un cargo sin dato queda plegado en una fila y, al abrirla, no muestra saldo ni recargo', () => {
		const { fixture, texto } = crear();
		const root = fixture.nativeElement as HTMLElement;

		expect(texto()).toContain('1 cargo por confirmar');
		expect(texto()).toContain('no cuentan como deuda ni admiten pagos');
		expect(root.textContent).not.toContain('Abril');

		abrirSinDato(fixture);
		const filas = Array.from(root.querySelectorAll('tbody tr'));
		const sinDato = filas.find((tr) => tr.textContent?.includes('Abril')) as HTMLElement;
		expect(sinDato.textContent).toContain('Por confirmar');
		expect(sinDato.textContent).not.toContain('Sin dato');
		expect(sinDato.textContent).not.toContain('S/ 0.00');
	});

	it('los cargos van por urgencia: lo vencido primero, lo pagado al final, y los «sin dato» fuera de la tabla', () => {
		const orden: EstadoCuenta = {
			...cuenta,
			cargos: [
				cargo({ cargoId: 1, cuota: 'Marzo', estado: 'Pagado', saldo: 0 }),
				cargo({ cargoId: 2, cuota: 'Abril', estado: 'SinDato', datoConfirmado: false }),
				cargo({ cargoId: 3, cuota: 'Mayo', estado: 'EnPlazo' }),
				cargo({ cargoId: 4, cuota: 'Junio', estado: 'Vencida' }),
			],
		};
		const { fixture } = crear('280', {}, orden);

		expect(celdasDeConcepto(fixture.nativeElement as HTMLElement).map((c) => c.split('·')[1].trim())).toEqual([
			'Junio',
			'Mayo',
			'Marzo',
		]);
	});

	it('el aviso de cargos por confirmar lleva a esa pantalla ya filtrada por el nombre del alumno', () => {
		const { fixture } = crear();
		const enlace = (fixture.nativeElement as HTMLElement).querySelector('[data-testid="ir-sin-dato"]') as HTMLAnchorElement | null;

		expect(enlace, 'falta el enlace a «Cargos por confirmar»').toBeTruthy();
		const url = new URL(enlace?.getAttribute('href') ?? '', 'http://localhost');
		expect(url.pathname).toBe('/intranet/admin/pagos/sin-dato');
		expect(url.searchParams.get('buscar')).toBe('REVISION, ESTUDIANTE-PRUEBA');
	});

	it('«Cargos por confirmar» del resumen enlaza a esa pantalla si es mayor que 0 y es solo la cifra si es 0', () => {
		const { fixture } = crear();
		const kpi = (fixture.nativeElement as HTMLElement).querySelector('[data-testid="kpi-por-confirmar"]') as HTMLAnchorElement | null;

		expect(kpi?.textContent?.trim()).toBe('1');
		expect(kpi?.getAttribute('href')).toContain('/intranet/admin/pagos/sin-dato');
		expect((fixture.nativeElement as HTMLElement).textContent).toContain('Cargos por confirmar');
		expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Cargos sin dato');

	});

	it('con 0 cargos por confirmar la cifra no es un enlace', () => {
		const sinAviso: EstadoCuenta = { ...cuenta, cargosSinDato: 0, cargos: cuenta.cargos.filter((c) => c.estado !== 'SinDato') };
		const { fixture } = crear('280', {}, sinAviso);

		expect((fixture.nativeElement as HTMLElement).querySelector('[data-testid="kpi-por-confirmar"]')).toBeNull();
	});

	it('sin cargos «por confirmar» no hay aviso ni enlace', () => {
		const sinAviso: EstadoCuenta = {
			...cuenta,
			tieneDatosSinConfirmar: false,
			cargosSinDato: 0,
			cargos: cuenta.cargos.filter((c) => c.estado !== 'SinDato'),
		};
		const { fixture } = crear('280', {}, sinAviso);

		expect((fixture.nativeElement as HTMLElement).querySelector('[data-testid="ir-sin-dato"]')).toBeNull();
	});

	describe('tabla de cargos: columnas condicionales', () => {
		const sinExtras: EstadoCuenta = {
			...cuenta,
			cargos: [cargo({ cargoId: 1, estado: 'Pendiente' }), cargo({ cargoId: 2, cuota: 'Abril', estado: 'Pendiente', saldo: 300, montoBase: 300 })],
		};

		it('sin ajustes ni recargos son seis columnas y «Estado» es la última', () => {
			const { fixture } = crear('280', {}, sinExtras);
			const columnas = etiquetasDeColumnas(fixture.nativeElement as HTMLElement).filter((c) => c && c !== 'Acciones');

			expect(columnas.map((c) => c.replace(/\s+/g, ' '))).toEqual(['Concepto', 'Vence', 'Monto', 'Pagado', 'Saldo', 'Estado']);
		});

		it('con un recargo en alguna fila aparece «Recargo»', () => {
			const conRecargo: EstadoCuenta = { ...sinExtras, cargos: [cargo({ estado: 'Vencida', recargo: 20 })] };
			const columnas = etiquetasDeColumnas(crear('280', {}, conRecargo).fixture.nativeElement as HTMLElement).join('|');

			expect(columnas).toContain('Recargo');
			expect(columnas).not.toContain('Ajustes');
		});

		it('con un ajuste en alguna fila aparece «Ajustes»', () => {
			const conAjuste: EstadoCuenta = { ...sinExtras, cargos: [cargo({ estado: 'Pendiente', ajuste: 50 })] };
			const columnas = etiquetasDeColumnas(crear('280', {}, conAjuste).fixture.nativeElement as HTMLElement).join('|');

			expect(columnas).toContain('Ajustes');
			expect(columnas).not.toContain('Recargo');
		});
	});

	describe('«Pagos y ajustes»', () => {
		const sinMovimientos: EstadoCuenta = { ...cuenta, pagos: [], ajustes: [] };

		it('con ambos vacíos es un solo bloque con su aviso', () => {
			const { fixture, texto } = crear('280', {}, sinMovimientos);
			const root = fixture.nativeElement as HTMLElement;

			expect(root.querySelectorAll('[data-testid="pagos-y-ajustes-vacio"]')).toHaveLength(1);
			expect(texto()).toContain('Aún no hay pagos ni ajustes registrados.');
			expect(texto()).not.toContain('Sin pagos registrados.');
			expect(texto()).not.toContain('Sin ajustes.');
		});

		it('si hay pagos o ajustes se muestran separados como siempre', () => {
			const { fixture, texto } = crear('280', {}, { ...cuenta, ajustes: [] });

			expect((fixture.nativeElement as HTMLElement).querySelector('[data-testid="pagos-y-ajustes-vacio"]')).toBeNull();
			expect(texto()).toContain('Sin ajustes.');
		});
	});

	describe('«Más acciones»', () => {
		it('«Registrar un pago» sigue como botón principal y «Agregar verano» vive en el menú', () => {
			const { fixture } = crear();
			const root = fixture.nativeElement as HTMLElement;

			expect(root.textContent).toContain('Registrar un pago');
			expect(root.querySelector('[data-testid="agregar-verano"]')).toBeNull();
			const items = abrirMasAcciones(fixture).map((i) => i.textContent?.trim());
			expect(items).toEqual(['Agregar verano']);
		});
	});

	it('cada pago dice qué cargos de este alumno cubrió y cuánto fue a otro alumno', () => {
		const { texto } = crear('280', {}, cuentaConPagoDeFamilia);

		expect(texto()).toContain(`Cubrió: Pensión · Marzo ${sol(320)} + ${sol(5)} de recargo.`);
		expect(texto()).toContain(`El resto (${sol(100)}) cubrió a otro alumno.`);
	});

	it('un pago que no es de familia no habla de «otro alumno»', () => {
		const soloPropio: EstadoCuenta = {
			...cuenta,
			pagos: [pago({ pagoId: 22, monto: 320, montoAplicadoAlumno: 320, aplicaciones: [{ cargoId: 1, montoBase: 320, montoRecargo: 0 }] })],
		};
		const { texto } = crear('280', {}, soloPropio);

		expect(texto()).toContain(`Cubrió: Pensión · Marzo ${sol(320)}.`);
		expect(texto()).not.toContain('otro alumno');
		expect(texto()).not.toContain('de recargo.');
	});

	it('el pago anulado sigue en la lista con quién, cuándo y por qué', () => {
		const { texto } = crear();

		expect(texto()).toContain('Anulado');
		expect(texto()).toContain('por admin');
		expect(texto()).toContain('Pago duplicado');
	});

	it('ordenar por una columna reordena las filas con un clic', () => {
		const dosConfirmados: EstadoCuenta = {
			...cuenta,
			cargos: [
				cargo({ cargoId: 1, cuota: 'Marzo', montoBase: 500, estado: 'Vencida', saldo: 500, recargo: 20 }),
				cargo({ cargoId: 2, cuota: 'Abril', montoBase: 300, estado: 'Pendiente', saldo: 300 }),
			],
		};
		const { fixture } = crear('280', {}, dosConfirmados);
		const root = fixture.nativeElement as HTMLElement;
		const antes = celdasDeConcepto(root);
		expect(antes[0]).toContain('Marzo');

		const botonMonto = Array.from(root.querySelectorAll('thead button')).find((b) => b.textContent?.includes('Monto')) as HTMLElement;
		botonMonto.click();
		fixture.detectChanges();

		expect(celdasDeConcepto(root)[0]).toContain('Abril');
	});

	describe('«Cobrar matrícula» (A2-P04)', () => {
		const conMatricula = (estado: CuentaCargo['estado'], extra: Partial<CuentaCargo> = {}): EstadoCuenta => ({
			...cuenta,
			cargos: [cargo({ cargoId: 9, concepto: 'MATRICULA', cuota: null, estado, ...extra })],
		});
		const raiz = (fixture: { nativeElement: unknown }): HTMLElement => fixture.nativeElement as HTMLElement;

		it('con la matrícula cobrable la ofrece en «Más acciones» y lleva a registrar el cobro', () => {
			const { fixture, navigate } = crear('280', {}, conMatricula('Vencida'));

			const items = abrirMasAcciones(fixture);
			expect(items.map((i) => i.textContent?.trim())).toEqual(['Cobrar matrícula', 'Agregar verano']);
			items[0].click();
			expect(navigate).toHaveBeenCalledWith(['/intranet/admin/pagos/registrar'], {
				queryParams: { estudianteId: 280, nombre: 'REVISION, ESTUDIANTE-PRUEBA', concepto: 'MATRICULA' },
			});
			expect(raiz(fixture).querySelector('[data-testid="matricula-sin-confirmar"]')).toBeNull();
		});

		it('con la matrícula por confirmar no hay opción de cobrarla: dice por qué y lleva a confirmarla', () => {
			const { fixture } = crear('280', {}, conMatricula('SinDato', { datoConfirmado: false, saldo: 0 }));
			const aviso = raiz(fixture).querySelector('[data-testid="matricula-sin-confirmar"]') as HTMLElement;

			expect(abrirMasAcciones(fixture).map((i) => i.textContent?.trim())).toEqual(['Agregar verano']);
			expect(aviso.textContent).toContain('Matrícula por confirmar');
			expect(aviso.textContent).toContain('Cargos por confirmar');
			expect(aviso.querySelector('a')?.getAttribute('href')).toContain('/intranet/admin/pagos/sin-dato');
		});

		it('con la matrícula pagada no ofrece nada', () => {
			const { fixture } = crear('280', {}, conMatricula('Pagado', { saldo: 0 }));

			expect(abrirMasAcciones(fixture).map((i) => i.textContent?.trim())).toEqual(['Agregar verano']);
			expect(raiz(fixture).querySelector('[data-testid="matricula-sin-confirmar"]')).toBeNull();
		});
	});

	describe('alumno sin cargos (A2-P05)', () => {
		const vacia: EstadoCuenta = {
			...cuenta,
			categoria: 'AlDia',
			cargos: [],
			pagos: [],
			ajustes: [],
			tieneDatosSinConfirmar: false,
			cargosSinDato: 0,
			deudaVencida: 0,
			pendienteTotal: 0,
		};

		it('dice «Sin cargos», no «Al día», y muestra una sola caja vacía', () => {
			const { fixture, texto } = crear('280', {}, vacia);
			const root = fixture.nativeElement as HTMLElement;

			expect(texto()).toContain('Sin cargos');
			expect(texto()).not.toContain('Al día');
			expect(root.querySelectorAll('[data-testid="cuenta-vacia"]')).toHaveLength(1);
			expect(texto()).toContain('Este alumno no tiene cargos, pagos ni ajustes registrados.');
			expect(root.querySelector('table')).toBeNull();
		});

		it('un alumno con cargos pagados sigue mostrando «Al día»', () => {
			const { texto } = crear('280', {}, { ...cuenta, categoria: 'AlDia', cargos: [cargo({ estado: 'Pagado', saldo: 0 })] });

			expect(texto()).toContain('Al día');
		});
	});

	describe('error y carga (A2-P06)', () => {
		it('el error se anuncia como alerta, nombra al alumno y deja el foco en «Reintentar»', async () => {
			const api = { estadoCuenta: vi.fn(() => throwError(() => ({ status: 500 }))), buscarEstudiantes: () => of([]) };
			TestBed.configureTestingModule({
				imports: [EstadoCuentaComponent],
				providers: [
					provideRouter([]),
					{ provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ estudianteId: '280' })) } },
					{ provide: PagosApiService, useValue: api },
				],
			});
			const fixture = TestBed.createComponent(EstadoCuentaComponent);
			document.body.appendChild(fixture.nativeElement as HTMLElement);
			fixture.detectChanges();
			await fixture.whenStable();
			const root = fixture.nativeElement as HTMLElement;

			const alerta = root.querySelector('[role="alert"]') as HTMLElement;
			expect(alerta.textContent).toContain('No se pudo cargar la cuenta de este alumno');
			expect(document.activeElement?.textContent).toContain('Reintentar');
			(fixture.nativeElement as HTMLElement).remove();
		});
	});

	it('el error nombra al alumno de la navegación y no arrastra el nombre del anterior al cambiar de alumno', () => {
		const params$ = new BehaviorSubject(convertToParamMap({ estudianteId: '280' }));
		const api = { estadoCuenta: vi.fn(() => throwError(() => ({ status: 500 }))), buscarEstudiantes: () => of([]) };
		TestBed.configureTestingModule({
			imports: [EstadoCuentaComponent],
			providers: [
				provideRouter([]),
				{ provide: ActivatedRoute, useValue: { paramMap: params$ } },
				{ provide: PagosApiService, useValue: api },
			],
		});
		history.replaceState({ estudianteId: 280, nombre: 'UNO, ALUMNO' }, '');
		const fixture = TestBed.createComponent(EstadoCuentaComponent);
		fixture.detectChanges();
		expect(fixture.nativeElement.textContent).toContain('No se pudo cargar la cuenta de UNO, ALUMNO');

		params$.next(convertToParamMap({ estudianteId: '281' }));
		fixture.detectChanges();

		expect(fixture.nativeElement.textContent).toContain('No se pudo cargar la cuenta de este alumno');
		expect(fixture.nativeElement.textContent).not.toContain('UNO, ALUMNO');
		history.replaceState(null, '');
	});

	it('sin alumno en la ruta no consulta nada y pide buscar uno', () => {
		const { fixture, estadoCuenta, texto } = crear(null);

		expect(estadoCuenta).not.toHaveBeenCalled();
		expect(texto()).toContain('Busca al alumno');
		const enlace = (fixture.nativeElement as HTMLElement).querySelector('[data-testid="ir-deben"] a') as HTMLAnchorElement;
		expect(texto()).toContain('¿Buscas a quien debe?');
		expect(enlace.textContent?.trim()).toBe('Ve a Quiénes deben');
		expect(enlace.getAttribute('href')).toBe('/intranet/admin/pagos/deben');
	});

	describe('acciones sobre la cuenta', () => {
		const botones = (root: ParentNode, etiqueta: string): HTMLButtonElement[] =>
			Array.from(root.querySelectorAll('button')).filter((b) => b.textContent?.trim().startsWith(etiqueta));

		const escribirMotivo = (fixture: { detectChanges(): void }, texto: string): void => {
			const area = document.body.querySelector('textarea') as HTMLTextAreaElement;
			area.value = texto;
			area.dispatchEvent(new Event('input'));
			fixture.detectChanges();
		};

		it('un cargo sin dato no ofrece ajuste y uno con saldo sí', () => {
			const { fixture } = crear();
			abrirSinDato(fixture);
			const filas = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr'));
			const marzo = filas.find((tr) => tr.textContent?.includes('Marzo')) as HTMLElement;
			const abril = filas.find((tr) => tr.textContent?.includes('Abril')) as HTMLElement;

			expect(botones(marzo, 'Ajustar')).toHaveLength(1);
			expect(botones(abril, 'Ajustar')).toHaveLength(0);
		});

		it('solo un pago vigente se puede anular', () => {
			const { fixture } = crear();
			const filas = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr'));
			const vigente = filas.find((tr) => tr.textContent?.includes('Vigente')) as HTMLElement;
			const anulado = filas.find((tr) => tr.classList.contains('anulada')) as HTMLElement;

			expect(botones(vigente, 'Anular')).toHaveLength(1);
			expect(botones(anulado, 'Anular')).toHaveLength(0);
		});

		it('el diálogo de anular un pago dice qué cubrió, para no anular a ciegas', () => {
			const { fixture } = crear('280', {}, cuentaConPagoDeFamilia);
			const root = fixture.nativeElement as HTMLElement;

			botones(root, 'Anular')[0].click();
			fixture.detectChanges();

			const dialogo = document.body.querySelector('[role="dialog"]')?.textContent ?? '';
			expect(dialogo).toContain(`Cubrió: Pensión · Marzo ${sol(320)} + ${sol(5)} de recargo.`);
			expect(dialogo).toContain(`El resto (${sol(100)}) cubrió a otro alumno.`);
			expect(dialogo).toContain('Al anularlo se liberan también los cargos de ellos.');
		});

		it('anular un pago: pide motivo, llama al servidor y recarga la cuenta completa', () => {
			const anularPago = vi.fn(() => of({}));
			const { fixture, estadoCuenta } = crear('280', { anularPago });
			const root = fixture.nativeElement as HTMLElement;

			botones(root, 'Anular')[0].click();
			fixture.detectChanges();
			const confirmar = botones(document.body, 'Anular').find((b) => b.className.includes('edu-button') && b.closest('[role="dialog"]')) as HTMLButtonElement;
			expect(confirmar.disabled).toBe(true);

			escribirMotivo(fixture, 'Pago duplicado');
			expect(confirmar.disabled).toBe(false);
			confirmar.click();
			fixture.detectChanges();

			expect(anularPago).toHaveBeenCalledWith(11, 'Pago duplicado');
			expect(estadoCuenta).toHaveBeenCalledTimes(2);
		});

		it('un rechazo del servidor se muestra con su regla y la cuenta se recarga si quedó vieja', () => {
			const anularPago = vi.fn(() => throwError(() => ({ status: 400, error: { errorCode: 'PAGO_YA_ANULADO' } })));
			const { fixture, estadoCuenta } = crear('280', { anularPago });

			botones(fixture.nativeElement as HTMLElement, 'Anular')[0].click();
			fixture.detectChanges();
			escribirMotivo(fixture, 'x');
			(botones(document.body, 'Anular').find((b) => b.closest('[role="dialog"]')) as HTMLButtonElement).click();
			fixture.detectChanges();

			expect(document.body.textContent).toContain('El pago ya estaba anulado');
			expect(estadoCuenta).toHaveBeenCalledTimes(2);
		});

		it('anular un ajuste vigente llama al servidor con su motivo', () => {
			const anularAjuste = vi.fn(() => of({}));
			const { fixture, estadoCuenta } = crear('280', { anularAjuste }, { ...cuenta, ajustes: [ajusteVigente] });
			const tablaAjustes = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr')).find((tr) =>
				tr.textContent?.includes('Hermano en el colegio'),
			) as HTMLElement;

			botones(tablaAjustes, 'Anular')[0].click();
			fixture.detectChanges();
			escribirMotivo(fixture, 'Error de digitación');
			(botones(document.body, 'Anular').find((b) => b.closest('[role="dialog"]')) as HTMLButtonElement).click();
			fixture.detectChanges();

			expect(anularAjuste).toHaveBeenCalledWith(31, 'Error de digitación');
			expect(estadoCuenta).toHaveBeenCalledTimes(2);
		});

		it('registrar un ajuste: un descuento exige motivo y envía el cuerpo del contrato', () => {
			const registrarAjuste = vi.fn(() => of({ id: 40 }));
			const { fixture, estadoCuenta } = crear('280', { registrarAjuste });
			const marzo = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr')).find((tr) =>
				tr.textContent?.includes('Marzo'),
			) as HTMLElement;

			botones(marzo, 'Ajustar')[0].click();
			fixture.detectChanges();
			const monto = document.body.querySelector('edu-input-number input') as HTMLInputElement;
			monto.value = '25.50';
			monto.dispatchEvent(new Event('input'));
			monto.dispatchEvent(new Event('blur'));
			fixture.detectChanges();
			const guardar = botones(document.body, 'Registrar ajuste').find((b) => b.closest('[role="dialog"]')) as HTMLButtonElement;
			expect(guardar.disabled).toBe(true);

			escribirMotivo(fixture, 'Hermano');
			expect(guardar.disabled).toBe(false);
			guardar.click();
			fixture.detectChanges();

			expect(registrarAjuste).toHaveBeenCalledWith({ cargoId: 1, tipo: 'DESCUENTO', monto: 25.5, motivo: 'Hermano' });
			expect(estadoCuenta).toHaveBeenCalledTimes(2);
		});
	});

	describe('constancia de pago (P124 F4)', () => {
		const botonConstancia = (root: ParentNode): HTMLButtonElement[] =>
			Array.from(root.querySelectorAll('button')).filter((b) => b.textContent?.trim().startsWith('Constancia'));

		it('ofrece la constancia en cada pago, también en el anulado', () => {
			const { fixture } = crear();
			const filas = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr'));
			const anulado = filas.find((tr) => tr.classList.contains('anulada')) as HTMLElement;
			const vigente = filas.find((tr) => tr.textContent?.includes('Vigente')) as HTMLElement;

			expect(botonConstancia(vigente)).toHaveLength(1);
			expect(botonConstancia(anulado)).toHaveLength(1);
			expect(botonConstancia(anulado)[0].textContent).toContain('(anulado)');
		});

		it('al pulsarla pide la constancia de ese pago y descarga el PDF', () => {
			downloadBlob.mockReset();
			const constancia = vi.fn(() => of({ blob: new Blob(['%PDF']), fileName: 'Constancia_Pago_11.pdf' }));
			const { fixture } = crear('280', { constancia });
			const filas = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr'));
			const vigente = filas.find((tr) => tr.textContent?.includes('Vigente')) as HTMLElement;

			botonConstancia(vigente)[0].click();
			fixture.detectChanges();

			expect(constancia).toHaveBeenCalledWith(11);
			expect(downloadBlob).toHaveBeenCalledWith(expect.any(Blob), 'Constancia_Pago_11.pdf');
		});

		it('sin conexión muestra el error en línea y no descarga', () => {
			downloadBlob.mockReset();
			const constancia = vi.fn(() => throwError(() => ({ status: 0 })));
			const { fixture } = crear('280', { constancia });
			const filas = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr'));
			const vigente = filas.find((tr) => tr.textContent?.includes('Vigente')) as HTMLElement;

			botonConstancia(vigente)[0].click();
			fixture.detectChanges();

			const error = (fixture.nativeElement as HTMLElement).querySelector('[data-testid="error-constancia"]');
			expect(error?.textContent).toContain('No hay conexión');
			expect(downloadBlob).not.toHaveBeenCalled();
		});
	});
});
