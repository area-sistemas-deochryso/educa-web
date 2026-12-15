import { DOCUMENT } from '@angular/common';
import {
	ChangeDetectionStrategy,
	Component,
	ElementRef,
	Injector,
	afterNextRender,
	computed,
	effect,
	inject,
	signal,
	viewChild,
	type WritableSignal,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of, startWith, switchMap } from 'rxjs';

import { logger } from '@core/helpers';
import type { PagoCorte, PanelCobranza } from '@data/models';
import { RouterLink } from '@angular/router';
import { EduButton, EduPopover, EduSkeleton } from '@edu-ui';
import { injectIsMobile } from '@shared/components';
import { formatFechaConDia } from '../utils/pagos-format.util';
import { PanelCobranzaFacade } from './panel-cobranza.facade';
import { FotoFechaSelectorComponent } from '../foto-fecha/foto-fecha-selector.component';
import { QuienesDebenComponent } from '../quienes-deben/quienes-deben.component';
import { CobranzaCalculoComponent } from './cobranza-calculo.component';
import { CobranzaIndicadoresComponent } from './cobranza-indicadores.component';
import { CobranzaAntiguedadComponent } from './cobranza-antiguedad.component';
import { CobranzaDesgloseComponent } from './cobranza-desglose.component';
import { CobranzaSituacionComponent } from './cobranza-situacion.component';
import {
	HOY,
	nombreMes,
	ordenarCortes,
	toIsoLocal,
	validarFechaCorte,
} from './panel-cobranza.logic';

type PanelState =
	| { status: 'loading' }
	| { status: 'error'; message: string }
	| { status: 'ok'; panel: PanelCobranza };

const MESES = Array.from({ length: 12 }, (_, i) => i + 1);

/** Mismo corte móvil que el resto de «Pagos» (A1-P07). */
const CORTE_MOVIL = '(max-width: 640px)';

/**
 * Panel de cobranza: foto a «hoy» o a un corte del mes (INV-PG10).
 * Un solo request por cambio de fecha (switchMap); 4xx/429 no se reintentan, el reintento es manual.
 */
@Component({
	selector: 'app-panel-cobranza',
	standalone: true,
	imports: [
		RouterLink,
		EduButton,
		EduPopover,
		FotoFechaSelectorComponent,
		EduSkeleton,
		CobranzaSituacionComponent,
		CobranzaAntiguedadComponent,
		CobranzaDesgloseComponent,
		CobranzaCalculoComponent,
		CobranzaIndicadoresComponent,
		QuienesDebenComponent,
	],
	templateUrl: './panel-cobranza.component.html',
	styleUrl: './panel-cobranza.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PanelCobranzaComponent {
	private readonly api = inject(PanelCobranzaFacade);
	private readonly injector = inject(Injector);
	private readonly document = inject(DOCUMENT);

	protected readonly esMovil = injectIsMobile(CORTE_MOVIL);
	private readonly reintentar = viewChild('reintentar', { read: ElementRef });
	private readonly lista = viewChild('lista', { read: QuienesDebenComponent });
	private readonly listaEl = viewChild('lista', { read: ElementRef });

	protected readonly meses = MESES;
	protected readonly nombreMes = nombreMes;
	protected readonly hoy = toIsoLocal(new Date());
	protected readonly anio = Number(this.hoy.slice(0, 4));

	protected readonly hoyValue = HOY;
	protected readonly seleccion = signal<string>(HOY);
	protected readonly cortes = signal<PagoCorte[]>([]);
	private readonly reload = signal(0);

	/** Fecha de la foto; `null` = hoy. También se la pasamos a «Quiénes deben». */
	readonly fechaFoto = computed<string | null>(() => (this.seleccion() === HOY ? null : this.seleccion()));

	protected readonly fechaLabel = computed(() => formatFechaConDia(this.fechaFoto() ?? this.hoy));

	// Popovers del encabezado: `aria-expanded` sigue al estado real del overlay (se cierra con Escape o clic fuera).
	protected readonly editAbierto = signal(false);
	protected readonly calcAbierto = signal(false);
	private readonly editPop = viewChild<EduPopover>('editPop');

	// Edición de corte
	protected readonly editMes = signal(Number(this.hoy.slice(5, 7)));
	protected readonly editFecha = signal('');
	protected readonly editError = signal<string | null>(null);
	protected readonly guardando = signal(false);

	protected readonly state = toSignal(
		toObservable(computed(() => ({ fecha: this.fechaFoto(), n: this.reload() }))).pipe(
			switchMap(({ fecha }) =>
				this.api.panel(fecha).pipe(
					map((panel): PanelState => ({ status: 'ok', panel })),
					catchError((err: unknown) => {
						logger.error('[PanelCobranza] Error al cargar el panel', err);
						return of<PanelState>({ status: 'error', message: this.mensajeError(fecha) });
					}),
					startWith<PanelState>({ status: 'loading' }),
				),
			),
		),
		{ initialValue: { status: 'loading' } as PanelState },
	);

	/** Solo con el panel cargado: sin él la ayuda muestra únicamente las frases, sin cifras. */
	protected readonly panelOk = computed<PanelCobranza | null>(() => {
		const st = this.state();
		return st.status === 'ok' ? st.panel : null;
	});

	/** El aviso de «año sin parámetros» es único y vive arriba: la lista de deudores se oculta, no se vacía. */
	protected readonly sinParametros = computed(() => this.panelOk()?.anioSinParametros ?? false);

	constructor() {
		this.loadCortes();

		// Al aparecer el error, el foco va a «Reintentar» (A3-P07): quien lo lee con teclado o lector lo tiene a mano.
		effect(() => {
			const boton = this.reintentar();
			if (!boton) return;
			afterNextRender(() => (boton.nativeElement as HTMLElement).querySelector('button')?.focus(), {
				injector: this.injector,
			});
		});
	}

	/** Dice qué pasó, de qué foto y qué hacer. */
	private mensajeError(fecha: string | null): string {
		return `No pudimos cargar el panel de cobranza al ${formatFechaConDia(fecha ?? this.hoy)}. Revisa tu conexión e inténtalo de nuevo.`;
	}

	/** Salto del móvil (A3-P05): lleva la vista y el foco al encabezado de la lista, sin animar si la persona lo pidió. */
	protected irALista(): void {
		const reducir = this.document.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
		this.listaEl()?.nativeElement.scrollIntoView({ behavior: reducir ? 'auto' : 'smooth', block: 'start' });
		this.lista()?.focusTitulo();
	}

	protected onSelect(value: string): void {
		this.seleccion.set(value);
	}

	protected retry(): void {
		this.reload.update((n) => n + 1);
	}

	/** Cerrar un popover (Escape, clic fuera, Cancelar o guardar) devuelve el foco al botón que lo abrió. */
	protected cerrarPopover(abierto: WritableSignal<boolean>, boton: HTMLElement): void {
		abierto.set(false);
		boton.focus();
	}

	/** Al abrir el popover, el campo de fecha parte de la fecha del corte del mes elegido. */
	protected abrirEdicion(): void {
		this.editAbierto.set(true);
		this.onEditMes(this.editMes());
	}

	protected onEditMes(mes: number): void {
		this.editMes.set(mes);
		this.editFecha.set(this.cortes().find((c) => c.mes === mes)?.fecha.slice(0, 10) ?? '');
		this.editError.set(null);
	}

	protected saveCorte(): void {
		const fecha = this.editFecha();
		const error = validarFechaCorte(fecha, this.anio, this.hoy);
		this.editError.set(error);
		if (error) return;

		this.guardando.set(true);
		const previous = this.cortes().find((c) => c.mes === this.editMes())?.fecha.slice(0, 10);
		this.api.guardarCorte({ anio: this.anio, mes: this.editMes(), fecha }).subscribe({
			next: (saved) => {
				this.guardando.set(false);
				this.editPop()?.hide();
				this.cortes.update((list) => ordenarCortes([...list.filter((c) => c.mes !== saved.mes), saved]));
				// Editar un corte cambia a propósito la foto de ese mes: si estaba en pantalla, pasa a la nueva fecha.
				if (previous && this.seleccion() === previous) this.seleccion.set(saved.fecha.slice(0, 10));
			},
			error: (err: unknown) => {
				logger.error('[PanelCobranza] Error al guardar el corte', err);
				this.guardando.set(false);
				this.editError.set('No se pudo guardar el corte. Revisa la fecha e inténtalo de nuevo.');
			},
		});
	}

	protected loadCortes(): void {
		this.api.cortes(this.anio).subscribe({
			next: (list) => this.cortes.set(ordenarCortes(list)),
			error: (err: unknown) => logger.error('[PanelCobranza] Error al cargar cortes', err),
		});
	}
}
