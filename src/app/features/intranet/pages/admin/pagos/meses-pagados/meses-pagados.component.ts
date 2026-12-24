import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, computed, effect, inject, signal, viewChild } from '@angular/core';

import { EduButton, EduSkeleton } from '@edu-ui';
import { injectIsMobile } from '@shared/components';
import { FotoFechaSelectorComponent } from '../foto-fecha/foto-fecha-selector.component';
import { HOY } from '../panel-cobranza/panel-cobranza.logic';
import { MesesPagadosLeyendaComponent } from './meses-pagados-leyenda.component';
import { MesesPagadosTablaComponent } from './meses-pagados-tabla.component';
import { MesesPagadosTarjetasComponent } from './meses-pagados-tarjetas.component';
import { MesesPagadosFacade } from './meses-pagados.facade';
import { mensajeErrorMatriz, mensajeSinResultados } from './meses-pagados.logic';

/** Mismo corte móvil que el resto de «Pagos» (A1-P07): por debajo, tarjetas y filtros plegados. */
const CORTE_MOVIL = '(max-width: 640px)';

/**
 * «Meses pagados»: qué cuotas pagó cada alumno de un salón, a hoy o a un corte (xrepo-124 F2).
 * La cifra al corte sale de la misma foto que el panel (INV-PG10); matrícula, inscripción y útiles son informativas (INV-PG19).
 * Las celdas son de lectura; desde cada alumno se va a su estado de cuenta y a «Registrar pago» (A4-P03).
 */
@Component({
	selector: 'app-meses-pagados',
	standalone: true,
	imports: [
		EduButton,
		EduSkeleton,
		FotoFechaSelectorComponent,
		MesesPagadosTablaComponent,
		MesesPagadosTarjetasComponent,
		MesesPagadosLeyendaComponent,
	],
	providers: [MesesPagadosFacade],
	templateUrl: './meses-pagados.component.html',
	styleUrl: './meses-pagados.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MesesPagadosComponent {
	protected readonly facade = inject(MesesPagadosFacade);
	private readonly injector = inject(Injector);

	protected readonly esMovil = injectIsMobile(CORTE_MOVIL);
	/** En móvil los filtros ocupan una línea y se abren a pedido (A4-P02). */
	protected readonly filtrosAbiertos = signal(false);

	protected readonly mensajeError = computed(() => mensajeErrorMatriz(this.facade.salonNombre()));
	protected readonly textoVacio = computed(() => mensajeSinResultados(this.facade.buscar()));
	/** Lo que dice la barra plegada: salón, foto y, si hay, lo buscado. */
	protected readonly resumenFiltros = computed(() => {
		const foto = this.facade.seleccion() === HOY ? 'Hoy' : 'Un corte pasado';
		const buscar = this.facade.buscar() ? ` · «${this.facade.buscar()}»` : '';
		return `${this.facade.salonNombre() ?? 'Salón'} · ${foto}${buscar}`;
	});

	private readonly reintentar = viewChild('reintentar', { read: ElementRef });

	constructor() {
		// Al aparecer el error, el foco va a «Reintentar» (A4-P06): quien lo lee con teclado o lector lo tiene a mano.
		effect(() => {
			const boton = this.reintentar();
			if (!boton) return;
			afterNextRender(() => (boton.nativeElement as HTMLElement).querySelector('button')?.focus(), {
				injector: this.injector,
			});
		});
	}

	protected onSalon(event: Event): void {
		const value = (event.target as HTMLSelectElement).value;
		this.facade.setSalon(value === '' ? null : Number(value));
	}

	protected onSearch(event: Event): void {
		this.facade.onSearchInput((event.target as HTMLInputElement).value);
	}
}
