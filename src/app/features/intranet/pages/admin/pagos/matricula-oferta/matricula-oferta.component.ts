// #region Imports
import {
	ChangeDetectionStrategy,
	Component,
	ElementRef,
	OnDestroy,
	afterNextRender,
	computed,
	effect,
	inject,
	input,
	output,
	untracked,
	viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { ErrorHandlerService } from '@core/services';
import { EduButton, EduCheckbox, EduMessage } from '@edu-ui';
import { etiquetaConcepto } from '../utils/carga-inicial.logic';
import { MatriculaOfertaFacade } from './matricula-oferta.facade';
import {
	TITULO_AVISO_SIN_CARGO,
	avisoSinCargo,
	cargosTexto,
	hayAlgoQueCrear,
	hayImportes,
	importeVisible,
	motivoSinCargos,
	nombreSinComa,
	resultadoOferta,
	resumenOferta,
} from './matricula-oferta.logic';
// #endregion

/** Cómo terminó el ofrecimiento. El aviso de «sin cargo» lo da este componente, igual para las dos puertas. */
export interface MatriculaOfertaResultado {
	generado: boolean;
}

/** El aviso trae un botón: necesita más tiempo en pantalla que uno informativo. */
const VIDA_AVISO_SIN_CARGO_MS = 12000;

/**
 * «Generar matrícula e inscripción» de un alumno (P123 F8): casilla de alumno nuevo → vista previa → confirmar, sin volver
 * a buscarlo en Pagos. Lo alojan las dos puertas de matrícula (alta de usuario y pestaña de estudiantes del salón).
 * Es una oferta, nunca automática ni bloqueante: «Omitir» siempre está disponible y deja un aviso suave si queda sin cargo.
 */
@Component({
	selector: 'app-matricula-oferta',
	standalone: true,
	imports: [FormsModule, EduButton, EduCheckbox, EduMessage],
	templateUrl: './matricula-oferta.component.html',
	styleUrl: './matricula-oferta.component.scss',
	providers: [MatriculaOfertaFacade],
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MatriculaOfertaComponent implements OnDestroy {
	protected readonly facade = inject(MatriculaOfertaFacade);
	private readonly router = inject(Router);
	private readonly errorHandler = inject(ErrorHandlerService);

	readonly estudianteId = input.required<number>();
	readonly anio = input.required<number>();
	readonly nombre = input.required<string>();
	/** Qué acaba de pasar en quien lo aloja («Estudiante creado»). */
	readonly confirmacion = input.required<string>();
	/** Marca inicial de «alumno nuevo»: un alumno que viene de una ficha promovida ya nace nuevo (xrepo-125 F5). */
	readonly esNuevo = input(false);
	/** El ofrecimiento terminó (se generó, o la persona lo omitió o cerró). */
	readonly terminado = output<MatriculaOfertaResultado>();

	protected readonly nombreVisible = computed(() => nombreSinComa(this.nombre()));
	protected readonly etiqueta = etiquetaConcepto;
	protected readonly resumen = resumenOferta;
	protected readonly importe = importeVisible;
	protected readonly conImportes = hayImportes;
	protected readonly motivo = motivoSinCargos;
	protected readonly textoResultado = computed(() => {
		const res = this.facade.resultado();
		return res ? resultadoOferta(res, this.facade.conceptosGenerados()) : '';
	});

	private readonly encabezado = viewChild.required<ElementRef<HTMLElement>>('encabezado');
	private readonly bloqueResultado = viewChild<ElementRef<HTMLElement>>('bloqueResultado');
	/** Ya se decidió el destino del alumno: al destruirse no se vuelve a avisar. */
	private resuelto = false;

	constructor() {
		effect(() => {
			const id = this.estudianteId();
			const anio = this.anio();
			const esNuevo = this.esNuevo();
			untracked(() => this.facade.iniciar(id, anio, esNuevo));
		});
		// La oferta reemplaza a lo que tenía el foco: se lleva aquí para que no caiga en `body` y se anuncie.
		afterNextRender(() => this.encabezado().nativeElement.focus());
		// «Generar» desaparece al terminar: el foco pasa al resultado.
		effect(() => this.bloqueResultado()?.nativeElement.focus());
	}

	/** Cerrar el diálogo que lo aloja (X, Escape) equivale a omitir: también avisa si quedó sin cargo. */
	ngOnDestroy(): void {
		if (this.resuelto || this.facade.generando() || this.facade.resultado() !== null) return;
		void this.avisarSiSinCargo(this.nombreVisible());
	}

	protected puedeGenerar(): boolean {
		return hayAlgoQueCrear(this.facade.vistaPrevia()) && !this.facade.calculando() && !this.facade.generando();
	}

	protected nadaQueCrear(): boolean {
		const vp = this.facade.vistaPrevia();
		return vp !== null && !hayAlgoQueCrear(vp);
	}

	protected botonGenerar(): string {
		const aCrear = this.facade.vistaPrevia()?.aCrear ?? 0;
		return aCrear > 0 ? `Generar ${cargosTexto(aCrear)}` : 'Generar';
	}

	protected reintentar(): void {
		// El botón desaparece al recalcular: el foco vuelve al encabezado.
		this.encabezado().nativeElement.focus();
		this.facade.calcular();
	}

	protected async omitir(): Promise<void> {
		const nombre = this.nombreVisible();
		this.resuelto = true;
		await this.avisarSiSinCargo(nombre);
		this.terminado.emit({ generado: false });
	}

	protected cerrar(): void {
		this.resuelto = true;
		this.terminado.emit({ generado: true });
	}

	protected verEstadoCuenta(): void {
		const id = this.estudianteId();
		// Primero se cierra quien lo aloja: su diálogo no debe reaparecer al volver.
		this.cerrar();
		void this.router.navigate(['/intranet/admin/pagos/estado-cuenta', id]);
	}

	private async avisarSiSinCargo(nombre: string): Promise<void> {
		if (!(await this.facade.quedaSinCargo())) return;
		this.errorHandler.showWarning(TITULO_AVISO_SIN_CARGO, avisoSinCargo(nombre), VIDA_AVISO_SIN_CARGO_MS, {
			label: 'Ir a Matrícula y cargos',
			callback: () => void this.router.navigate(['/intranet/admin/pagos/consistencia']),
		});
	}
}
