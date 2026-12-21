import {
	ChangeDetectionStrategy,
	Component,
	computed,
	effect,
	ElementRef,
	inject,
	input,
	model,
	signal,
	viewChild,
} from '@angular/core';

import type { MedioPago } from '@data/models';
import { EduButton, EduDrawer } from '@edu-ui';
import { FichaRequisitoEstudianteComponent } from './ficha-requisito-estudiante.component';
import { formatSoles } from '../mis-pagos.logic';
import {
	TEXTO_APROBADO,
	TEXTO_ESPERANDO,
	TEXTO_RECHAZADO,
	TEXTO_REVISION,
	TEXTO_SIGUE_PENDIENTE,
} from '../pago-en-linea.logic';
import { opcionesMedio, textoTopeExcedido, TEXTO_SIN_TOPE } from '../seleccion-cuotas.logic';
import { PagoEnLineaFacade } from '../services/pago-en-linea.facade';

/**
 * Panel del pago en línea: una sola superficie para resumen → medios → resultado (decisión 3 del diseño).
 * Se aloja **fuera** de cualquier `@if` de la página para que el drawer no se destruya al recargar la cuenta.
 * Lo que dice el cliente de la pasarela nunca se muestra como «pagado»: solo la fase `aprobado` del BE.
 */
@Component({
	selector: 'app-pago-en-linea-panel',
	standalone: true,
	imports: [EduButton, EduDrawer, FichaRequisitoEstudianteComponent],
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './pago-en-linea-panel.component.html',
	styleUrl: './pago-en-linea-panel.component.scss',
})
export class PagoEnLineaPanelComponent {
	protected readonly facade = inject(PagoEnLineaFacade);

	readonly visible = model(false);
	readonly cargoIds = input.required<number[]>();
	readonly total = input.required<number>();
	/** Tope Yape/Plin del BE para las cuotas elegidas; `null` = no se ofrece. */
	readonly tope = input<number | null>(null);

	protected readonly medio = signal<MedioPago>('TARJETA');
	private readonly tituloEl = viewChild<ElementRef<HTMLElement>>('tituloRef');

	protected readonly soles = formatSoles;
	protected readonly opciones = computed(() => opcionesMedio(this.total(), this.tope()));
	protected readonly textoMedios = computed(() => {
		const tope = this.tope();
		if (tope === null) return TEXTO_SIN_TOPE;
		return this.total() > tope ? textoTopeExcedido(tope, this.total(), formatSoles) : null;
	});
	/** Tras aprobar la selección se limpia: el título cuenta las cuotas del intento, no las de la selección. */
	protected readonly titulo = computed(() => {
		const n = this.facade.intento()?.cargoIds.length ?? this.cargoIds().length;
		return `Pagar ${n} ${n === 1 ? 'cuota' : 'cuotas'}`;
	});
	protected readonly mostrandoSeleccion = computed(() =>
		['seleccion', 'iniciando', 'errorRed'].includes(this.facade.fase()),
	);
	/** Mensaje del estado actual, anunciado a lectores de pantalla. */
	protected readonly estadoTexto = computed(() => {
		switch (this.facade.fase()) {
			case 'iniciando':
				return 'Iniciando tu pago…';
			case 'pendiente':
				return this.facade.detenido() ? TEXTO_SIGUE_PENDIENTE : TEXTO_ESPERANDO;
			case 'aprobado':
				return TEXTO_APROBADO;
			case 'rechazado':
				return TEXTO_RECHAZADO;
			case 'revision':
				return TEXTO_REVISION;
			default:
				return this.facade.aviso() ?? '';
		}
	});

	constructor() {
		// Si el total sube y el medio elegido deja de estar disponible, vuelve a tarjeta.
		effect(() => {
			const actual = this.opciones().find((o) => o.medio === this.medio());
			if (actual && !actual.habilitado) this.medio.set('TARJETA');
		});
		// Foco al título al abrir (a11y).
		effect(() => {
			if (this.visible()) setTimeout(() => this.tituloEl()?.nativeElement.focus(), 0);
		});
	}

	protected elegirMedio(medio: MedioPago): void {
		this.medio.set(medio);
	}

	protected pagar(): void {
		this.facade.iniciar({
			cargoIds: this.cargoIds(),
			medio: this.medio(),
			totalEsperado: this.total(),
		});
	}

	/** Cerrar en un estado final limpia la máquina para la próxima vez; en `pendiente` el pago sigue en el servidor. */
	protected cerrar(): void {
		const fase = this.facade.fase();
		if (fase === 'pendiente' && !this.facade.detenido()) {
			this.visible.set(false);
			return;
		}
		this.facade.cerrar();
		this.visible.set(false);
	}
}
