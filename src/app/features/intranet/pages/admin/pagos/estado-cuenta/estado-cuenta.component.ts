// #region Imports
import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { getPersonInitials } from '@core/helpers';
import type { CuentaAjuste, CuentaCargo, CuentaPago, EstudianteBusqueda, RegistrarAjustePayload } from '@data/models';
import { EduAutoComplete, EduAvatar, EduButton, EduMenu, type EduMenuItem, EduMessage, EduTag, EduTemplate } from '@edu-ui';
import { ErrorStateComponent, SkeletonLoaderComponent } from '@shared/components';
import { etiquetaConcepto } from '@shared/utils';
import { formatSoles } from '../utils/pagos-format.util';
import { PagoAdjuntosDialogComponent } from '../pago-adjuntos/pago-adjuntos-dialog.component';
import { ConstanciaPagoFacade } from '../services/constancia-pago.facade';
import { AccionesCuentaFacade, type ResultadoAccion } from './acciones-cuenta.facade';
import { admiteAjuste, avisoAnularPago, topeAjuste } from './acciones-cuenta.logic';
import { AjusteDialogComponent } from './ajuste-dialog.component';
import { AnularDialogComponent } from './anular-dialog.component';
import { EstadoCuentaFacade } from './estado-cuenta.facade';
import {
	ESTADOS_CARGO,
	categoriaDe,
	cuentaVacia,
	coberturaDePago,
	conceptoDe,
	detalleAnulacion,
	detalleDePago,
	esSinDato,
	etiquetaCargo,
	etiquetaVigencia,
	fechaOVacio,
	fechaPagoDe,
	matriculaCobro,
	montoPagoDe,
	recargoDe,
	saldoDe,
	separarSinDato,
	textoSinDato,
} from './estado-cuenta.logic';
import { VeranoDialogComponent } from './verano-dialog.component';
import { type ColumnaTabla, EstadoCuentaTablaComponent } from './estado-cuenta-tabla.component';
// #endregion

const MEDIOS: Record<string, string> = {
	EFECTIVO: 'Efectivo',
	TRANSFERENCIA: 'Transferencia',
	DEPOSITO: 'Depósito',
	YAPE: 'Yape',
	PLIN: 'Plin',
	OTRO: 'Otro',
};

const TIPOS_AJUSTE: Record<string, string> = {
	DESCUENTO: 'Descuento',
	ESPECIE: 'En especie',
	SALDADO_PREVIO: 'Saldado antes del arranque',
};

/**
 * «Estado de cuenta»: el alumno se elige con el buscador o llega por `/estado-cuenta/:estudianteId`
 * (desde «Quiénes deben», «Cargos por confirmar» o el aviso de un pago en curso). Muestra cargos, pagos y ajustes, anulados incluidos.
 */
@Component({
	selector: 'app-estado-cuenta',
	standalone: true,
	imports: [
		FormsModule,
		RouterLink,
		AjusteDialogComponent,
		VeranoDialogComponent, AnularDialogComponent,
		EduAutoComplete,
		EduAvatar,
		EduButton,
		EduMenu,
		EduMessage,
		EduTag,
		EduTemplate,
		ErrorStateComponent,
		EstadoCuentaTablaComponent,
		SkeletonLoaderComponent,
		PagoAdjuntosDialogComponent,
	],
	providers: [EstadoCuentaFacade, AccionesCuentaFacade, ConstanciaPagoFacade],
	templateUrl: './estado-cuenta.component.html',
	styleUrl: './estado-cuenta.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstadoCuentaComponent {
	protected readonly facade = inject(EstadoCuentaFacade);
	protected readonly acciones = inject(AccionesCuentaFacade);
	protected readonly constancia = inject(ConstanciaPagoFacade);
	private readonly route = inject(ActivatedRoute);
	private readonly router = inject(Router);
	private readonly destroyRef = inject(DestroyRef);

	protected readonly soles = formatSoles;

	protected readonly nombreConcepto = etiquetaConcepto;
	protected readonly seleccionado = signal<EstudianteBusqueda | null>(null);

	private readonly anularDialog = viewChild.required(AnularDialogComponent);
	private readonly ajusteDialog = viewChild.required(AjusteDialogComponent);
	private readonly adjuntosDialog = viewChild.required(PagoAdjuntosDialogComponent);
	private readonly veranoDialog = viewChild.required(VeranoDialogComponent);
	/** Qué se está anulando mientras el diálogo de anulación está abierto. */
	private pendiente: { tipo: 'pago' | 'ajuste'; id: number } | null = null;

	/** «Sin cargos» (gris) para un alumno sin ningún cargo; no «Al día» (A2-P05). */
	protected readonly categoria = computed(() => {
		const c = this.facade.cuenta();
		return c ? categoriaDe(c) : null;
	});

	protected readonly sinCargos = computed(() => (this.facade.cuenta()?.cargos.length ?? 0) === 0);
	protected readonly vacia = computed(() => {
		const c = this.facade.cuenta();
		return c ? cuentaVacia(c) : false;
	});

	/** Cargos confirmados por urgencia; los «por confirmar» aparte, en una fila plegable (A2-P03). */
	protected readonly cargosVista = computed(() => separarSinDato(this.facade.cuenta()?.cargos ?? []));
	protected readonly sinDatoAbierto = signal(false);
	/** El botón llena su contenedor: en el móvil la cabecera lo apila a ancho completo (A2-P01). */
	protected readonly anchoCompleto = { root: { style: 'width: 100%' } };
	/** «Más acciones» anuncia que abre un menú; ocupa el ancho completo como el resto de la cabecera en móvil. */
	protected readonly ptMasAcciones = { root: { style: 'width: 100%', 'aria-haspopup': 'menu' } };
	protected readonly textoSinDato = textoSinDato;
	protected readonly tituloCargo = conceptoDe;
	protected readonly tituloPago = (p: CuentaPago): string => `Pago N.º ${p.pagoId}`;

	protected readonly anioSinParametros = computed(
		() => this.facade.cuenta()?.cargos.some((c) => c.anioSinParametros) ?? false,
	);

	/**
	 * «Ajustes» y «Recargo» solo son columnas si alguna fila los tiene (distinto de 0): en el caso común la tabla queda en
	 * seis columnas y «Estado» se ve sin desplazarse. Un cargo «por confirmar» no cuenta para el recargo (se muestra «—»).
	 */
	protected readonly columnasCargos = computed<ColumnaTabla<CuentaCargo>[]>(() => {
		const cargos = this.facade.cuenta()?.cargos ?? [];
		const conAjustes = cargos.some((c) => c.ajuste !== 0);
		const conRecargo = cargos.some((c) => !esSinDato(c) && c.recargo !== 0);
		const ajustes: ColumnaTabla<CuentaCargo>[] = conAjustes
			? [{ key: 'ajuste', label: 'Ajustes', numeric: true, texto: (c) => formatSoles(c.ajuste), valor: (c) => c.ajuste }]
			: [];
		const recargo: ColumnaTabla<CuentaCargo>[] = conRecargo
			? [{ key: 'recargo', label: 'Recargo', numeric: true, texto: recargoDe, valor: (c) => (esSinDato(c) ? null : c.recargo) }]
			: [];
		return [
			{ key: 'concepto', label: 'Concepto', texto: conceptoDe, soloTabla: true },
			{ key: 'vencimiento', label: 'Vence', sinSalto: true, texto: (c) => fechaOVacio(c.vencimiento), valor: (c) => c.vencimiento },
			{ key: 'montoBase', label: 'Monto', numeric: true, texto: (c) => formatSoles(c.montoBase), valor: (c) => c.montoBase },
			...ajustes,
			{
				key: 'pagado',
				label: 'Pagado',
				numeric: true,
				texto: (c) => formatSoles(c.pagadoBase + c.pagadoRecargo),
				valor: (c) => c.pagadoBase + c.pagadoRecargo,
			},
			...recargo,
			{ key: 'saldo', label: 'Saldo', numeric: true, destacada: true, texto: saldoDe, valor: (c) => (esSinDato(c) ? null : c.saldo) },
			{ key: 'estado', label: 'Estado', texto: (c) => ESTADOS_CARGO[c.estado], etiqueta: etiquetaCargo },
		];
	});

	/** Sin pagos ni ajustes, los dos bloques vacíos se funden en uno solo. */
	protected readonly sinPagosNiAjustes = computed(() => {
		const c = this.facade.cuenta();
		return c !== null && c.pagos.length === 0 && c.ajustes.length === 0;
	});

	/** Acciones ocasionales: «Cobrar matrícula» solo si se puede cobrar; «Agregar verano» siempre. */
	protected readonly itemsMasAcciones = computed<EduMenuItem[]>(() => {
		const c = this.facade.cuenta();
		if (!c) return [];
		const items: EduMenuItem[] = [];
		if (this.matricula() === 'cobrable') {
			items.push({ label: 'Cobrar matrícula', icon: 'pi pi-wallet', command: () => this.cobrarMatricula(c.estudianteId, c.estudiante) });
		}
		items.push({ label: 'Agregar verano', icon: 'pi pi-sun', command: () => this.abrirVerano(c.estudianteId, c.estudiante) });
		return items;
	});

	protected readonly columnasPagos: ColumnaTabla<CuentaPago>[] = [
		{ key: 'pagoId', label: 'N.º', numeric: true, soloTabla: true, texto: (p) => String(p.pagoId), valor: (p) => p.pagoId },
		{ key: 'fecha', label: 'Fecha', sinSalto: true, texto: fechaPagoDe, valor: (p) => `${p.fechaPago.slice(0, 10)} ${p.horaPago ?? ''}` },
		{ key: 'medio', label: 'Medio', texto: (p) => MEDIOS[p.medio] ?? p.medio },
		{
			key: 'comprobante',
			label: 'Comprobante',
			texto: (p) => (p.numeroOperacion ? `${p.comprobante} · op. ${p.numeroOperacion}` : p.comprobante),
		},
		{ key: 'monto', label: 'Monto', numeric: true, destacada: true, texto: montoPagoDe, valor: (p) => p.monto },
		{ key: 'estado', label: 'Estado', texto: (p) => (p.vigente ? 'Vigente' : 'Anulado'), etiqueta: etiquetaVigencia },
	];

	protected readonly columnasAjustes = computed<ColumnaTabla<CuentaAjuste>[]>(() => {
		const cargos = this.facade.cuenta()?.cargos ?? [];
		const cargoDe = (id: number): string => {
			const c = cargos.find((x) => x.cargoId === id);
			return c ? conceptoDe(c) : `Cargo ${id}`;
		};
		return [
			{ key: 'cargo', label: 'Cargo', soloTabla: true, texto: (a) => cargoDe(a.cargoId) },
			{ key: 'tipo', label: 'Tipo', texto: (a) => TIPOS_AJUSTE[a.tipo] ?? a.tipo },
			{ key: 'monto', label: 'Monto', numeric: true, destacada: true, texto: (a) => formatSoles(a.monto), valor: (a) => a.monto },
			{ key: 'motivo', label: 'Motivo', texto: (a) => a.motivo ?? '—' },
			{ key: 'estado', label: 'Estado', texto: (a) => (a.vigente ? 'Vigente' : 'Anulado'), etiqueta: etiquetaVigencia },
		];
	});

	protected readonly tituloAjuste = (a: CuentaAjuste): string => {
		const c = this.facade.cuenta()?.cargos.find((x) => x.cargoId === a.cargoId);
		return c ? conceptoDe(c) : `Cargo ${a.cargoId}`;
	};
	protected readonly pagoAnulado = (p: CuentaPago): boolean => !p.vigente;
	protected readonly ajusteAnulado = (a: CuentaAjuste): boolean => !a.vigente;
	/** Bajo cada pago: qué cargos de este alumno cubrió (y cuánto fue a otro alumno) y, si está anulado, el motivo. */
	protected readonly detallePago = (p: CuentaPago): string => detalleDePago(p, this.facade.cuenta()?.cargos ?? []);
	protected readonly detalleAjuste = (a: CuentaAjuste): string => detalleAnulacion(a);
	protected readonly admiteAjuste = admiteAjuste;

	protected abrirVerano(estudianteId: number, nombre: string): void {
		this.veranoDialog().open(estudianteId, nombre);
	}

	constructor() {
		this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
			const id = Number(params.get('estudianteId'));
			if (Number.isInteger(id) && id > 0) {
				this.sinDatoAbierto.set(false);
				this.facade.cargar(id, this.nombreNavegado(id));
			} else {
				this.seleccionado.set(null);
				this.facade.limpiar();
			}
		});
	}

	/**
	 * Nombre con el que se navegó a este alumno (estado de la navegación, no la URL, que se comparte), para que el error
	 * diga de quién habla. Se lee en cada cambio de ruta —la página se reutiliza al pasar de un alumno a otro— y solo vale
	 * si el estado es de este mismo alumno.
	 */
	private nombreNavegado(id: number): string | null {
		const estado = (this.router.currentNavigation()?.extras.state ?? history.state) as {
			estudianteId?: number;
			nombre?: string;
		} | null;
		return estado?.estudianteId === id && typeof estado.nombre === 'string' ? estado.nombre : null;
	}

	/** El buscador conserva el nombre del alumno cuya cuenta se ve, también al llegar por URL (A2-P09). */
	private readonly sincronizarBuscador = effect(() => {
		const cuenta = this.facade.cuenta();
		if (!cuenta) return;
		untracked(() => {
			if (this.seleccionado()?.estudianteId === cuenta.estudianteId) return;
			this.seleccionado.set({
				estudianteId: cuenta.estudianteId,
				nombreCompleto: cuenta.estudiante,
				salon: cuenta.salon ? { nombre: cuenta.salon } : null,
			});
		});
	});

	// #region Acciones sobre la cuenta
	protected abrirAdjuntos(pago: CuentaPago): void {
		this.adjuntosDialog().open({ pagoId: pago.pagoId, vigente: pago.vigente });
	}

	protected abrirAnularPago(pago: CuentaPago): void {
		this.acciones.limpiarError();
		this.pendiente = { tipo: 'pago', id: pago.pagoId };
		this.anularDialog().open({
			titulo: `Anular pago N.º ${pago.pagoId}`,
			resumen: [
				`${fechaPagoDe(pago)} · ${MEDIOS[pago.medio] ?? pago.medio}`,
				`Monto: ${montoPagoDe(pago)}`,
				`Comprobante: ${pago.comprobante}`,
				...coberturaDePago(pago, this.facade.cuenta()?.cargos ?? []),
			],
			aviso: avisoAnularPago(pago),
		});
	}

	protected abrirAnularAjuste(ajuste: CuentaAjuste): void {
		this.acciones.limpiarError();
		this.pendiente = { tipo: 'ajuste', id: ajuste.ajusteId };
		const cargo = this.facade.cuenta()?.cargos.find((c) => c.cargoId === ajuste.cargoId);
		this.anularDialog().open({
			titulo: 'Anular ajuste',
			resumen: [
				`${TIPOS_AJUSTE[ajuste.tipo] ?? ajuste.tipo} de ${formatSoles(ajuste.monto)}`,
				`Cargo: ${cargo ? conceptoDe(cargo) : `Cargo ${ajuste.cargoId}`}`,
				...(ajuste.motivo ? [`Motivo del ajuste: ${ajuste.motivo}`] : []),
			],
			aviso: null,
		});
	}

	protected abrirAjuste(cargo: CuentaCargo): void {
		this.acciones.limpiarError();
		this.ajusteDialog().open({ cargoId: cargo.cargoId, cargo: conceptoDe(cargo), tope: topeAjuste(cargo) });
	}

	protected confirmarAnulacion(motivo: string): void {
		const objetivo = this.pendiente;
		if (!objetivo) return;
		const alTerminar = (r: ResultadoAccion): void => this.terminar(r, this.anularDialog());
		if (objetivo.tipo === 'pago') this.acciones.anularPago(objetivo.id, motivo, alTerminar);
		else this.acciones.anularAjuste(objetivo.id, motivo, alTerminar);
	}

	protected confirmarAjuste(payload: RegistrarAjustePayload): void {
		this.acciones.registrarAjuste(payload, (r) => this.terminar(r, this.ajusteDialog()));
	}

	/** Éxito: cierra el diálogo. Éxito o cuenta desactualizada: recarga la cuenta completa, no una fila. */
	private terminar(r: ResultadoAccion, dialogo: { close(): void }): void {
		if (r.exito) {
			dialogo.close();
			this.pendiente = null;
		}
		if (r.recargar) this.facade.recargar();
	}

	protected cancelarAccion(): void {
		this.pendiente = null;
		this.acciones.limpiarError();
	}
	// #endregion

	protected buscarEstudiantes(evento: { query: string }): void {
		this.facade.buscarEstudiantes(evento.query);
	}

	/** Lleva al formulario de «Registrar pago» con este alumno ya elegido (mismos query params que «Quiénes deben»). */
	protected registrarPago(estudianteId: number, nombre: string): void {
		void this.router.navigate(['/intranet/admin/pagos/registrar'], { queryParams: { estudianteId, nombre } });
	}

	/** «Cobrar matrícula» solo si se puede cobrar; con la matrícula por confirmar se manda a confirmarla (A2-P04). */
	protected readonly matricula = computed(() => matriculaCobro(this.facade.cuenta()?.cargos ?? []));

	/** Abre «Registrar pago» con la matrícula de este alumno precargada (monto, concepto y medio). */
	protected cobrarMatricula(estudianteId: number, nombre: string): void {
		void this.router.navigate(['/intranet/admin/pagos/registrar'], {
			queryParams: { estudianteId, nombre, concepto: 'MATRICULA' },
		});
	}

	protected readonly iniciales = getPersonInitials;

	protected elegirEstudiante(estudiante: EstudianteBusqueda): void {
		this.seleccionado.set(estudiante);
		void this.router.navigate(['/intranet/admin/pagos/estado-cuenta', estudiante.estudianteId], {
			state: { estudianteId: estudiante.estudianteId, nombre: estudiante.nombreCompleto },
		});
	}
}
