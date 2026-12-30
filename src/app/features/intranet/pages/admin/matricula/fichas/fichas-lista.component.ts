// #region Imports
import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, OnInit, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import type { FichaListaItem, FichaSituacion } from '@data/models';
import {
	EduButton,
	EduConfirmDialog,
	EduConfirmationService,
	EduMessage,
	EduPaginator,
	EduSelect,
	EduTag,
} from '@edu-ui';
import type { EduPaginatorPageEvent } from '@edu-ui';
import { TableSkeletonComponent } from '@intranet-shared/components';
import type { SkeletonColumnDef } from '@intranet-shared/components';
import { ErrorStateComponent, RecordCardComponent, RecordCardListComponent, injectIsMobile } from '@shared/components';
import type { RecordCardField } from '@shared/components';
import { MATRICULA_FICHA_NUEVA, MATRICULA_RUTAS, rutaMatriculaFicha } from '@shared/utils';
import { FichaPromoverDialogComponent, type PromoverCerrado } from './ficha-promover-dialog.component';
import { enlaceEstudiante } from './ficha-promover.logic';
import { FichaPdfService } from './ficha-pdf.service';
import { FichasListaFacade } from './fichas-lista.facade';
import {
	OPCIONES_SITUACION,
	SITUACION_ETIQUETA,
	SITUACION_SEVERIDAD,
	documentoVisible,
	esEditable,
	opcionesAnio,
} from './fichas-lista.logic';
// #endregion

/** Mismo corte móvil que el resto de «Pagos»: bajo él cada ficha es una tarjeta. */
const CORTE_TARJETAS = '(max-width: 640px)';

/**
 * Lista de postulantes (xrepo-125 F3): fichas de inscripción con su situación, año y filtros. Desde acá se abre una
 * ficha, se crea una nueva, y se descarta o reabre. Mismo permiso que el resto de pagos (heredado de la ruta padre).
 */
@Component({
	selector: 'app-fichas-lista',
	standalone: true,
	imports: [
		EduButton,
		EduConfirmDialog,
		EduMessage,
		EduPaginator,
		EduSelect,
		EduTag,
		ErrorStateComponent,
		FichaPromoverDialogComponent,
		FormsModule,
		RecordCardComponent,
		RecordCardListComponent,
		RouterLink,
		TableSkeletonComponent,
	],
	providers: [FichasListaFacade, EduConfirmationService, FichaPdfService],
	templateUrl: './fichas-lista.component.html',
	styleUrl: './fichas-lista.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FichasListaComponent implements OnInit {
	protected readonly facade = inject(FichasListaFacade);
	protected readonly rutas = MATRICULA_RUTAS;
	private readonly confirmacion = inject(EduConfirmationService);
	private readonly router = inject(Router);

	private readonly buscador = viewChild<ElementRef<HTMLInputElement>>('buscador');

	protected readonly esMovil = injectIsMobile(CORTE_TARJETAS);
	protected readonly opcionesAnio = opcionesAnio(new Date());
	protected readonly opcionesSituacion = OPCIONES_SITUACION;
	protected readonly etiquetaSituacion = SITUACION_ETIQUETA;
	protected readonly severidadSituacion = SITUACION_SEVERIDAD;
	protected readonly documento = documentoVisible;
	protected readonly esEditable = esEditable;
	protected readonly enlaceEstudiante = enlaceEstudiante;

	/** Ayuda «¿Cómo se llena la ficha?»: plegada por defecto. */
	protected readonly ayudaAbierta = signal(false);

	/** Ficha con el diálogo de promover abierto; `null` = cerrado. */
	protected readonly promoverId = signal<number | null>(null);

	/** Recarga con datos ya en pantalla (la primera carga tiene su esqueleto): se dice y no se actúa sobre filas viejas. */
	protected readonly actualizando = computed(() => this.facade.loading() && !!this.facade.data() && !this.facade.error());

	protected readonly skeletonColumns: SkeletonColumnDef[] = [
		{ width: 'flex', cellType: 'text-subtitle' },
		{ width: '70px', cellType: 'text' },
		{ width: '120px', cellType: 'text' },
		{ width: 'flex', cellType: 'text-subtitle' },
		{ width: '110px', cellType: 'text' },
		{ width: '170px', cellType: 'text' },
	];

	ngOnInit(): void {
		this.facade.reload();
	}

	protected alternarAyuda(): void {
		this.ayudaAbierta.update((abierta) => !abierta);
	}

	protected nuevaFicha(): void {
		void this.router.navigate([MATRICULA_FICHA_NUEVA]);
	}

	protected enlaceFicha(fila: FichaListaItem): string[] {
		return rutaMatriculaFicha(fila.id);
	}

	/** «Abrir» solo para las que se editan; las demás se consultan. */
	protected verbo(fila: FichaListaItem): string {
		return esEditable(fila.situacion) ? 'Abrir' : 'Ver';
	}

	protected campos(fila: FichaListaItem): RecordCardField[] {
		const doc = documentoVisible(fila.documentoTipo, fila.documentoNumero);
		const opcionales: RecordCardField[] = [];
		if (doc) opcionales.push({ label: 'Documento', value: doc });
		if (fila.grado) opcionales.push({ label: 'Grado', value: fila.grado });
		if (fila.padre) opcionales.push({ label: 'Padre', value: fila.padre });
		if (fila.madre) opcionales.push({ label: 'Madre', value: fila.madre });
		return [
			{ label: 'Año', value: String(fila.anio) },
			{ label: 'Situación', value: SITUACION_ETIQUETA[fila.situacion] },
			...opcionales,
		];
	}

	protected descartar(fila: FichaListaItem): void {
		this.confirmacion.confirm({
			header: 'Descartar ficha',
			message: `La ficha de ${fila.nombreCompleto} pasará a «Descartado». Se puede reabrir después.`,
			icon: 'pi pi-exclamation-triangle',
			acceptLabel: 'Descartar',
			rejectLabel: 'Cancelar',
			acceptButtonSeverity: 'danger',
			accept: () => void this.facade.descartar(fila.id),
		});
	}

	protected readonly pdf = inject(FichaPdfService);

	protected verPdf(id: number): void {
		void this.pdf.ver(id);
	}

	protected promover(fila: FichaListaItem): void {
		this.promoverId.set(fila.id);
	}

	/** Tras promover, la fila pasa a «Promovido» con su enlace: se recarga. */
	protected onPromoverCerrado(e: PromoverCerrado): void {
		this.promoverId.set(null);
		if (e.promovida) this.facade.reload();
	}

	protected reabrir(fila: FichaListaItem): void {
		void this.facade.reabrir(fila.id);
	}

	protected cambiarSituacion(situacion: FichaSituacion | null): void {
		this.facade.setSituacion(situacion);
	}

	/** «Quitar filtros» desaparece al cargar: el foco vuelve al buscador. */
	protected quitarFiltros(): void {
		this.facade.limpiarFiltros();
		this.buscador()?.nativeElement.focus();
	}

	protected onPage(event: EduPaginatorPageEvent): void {
		this.facade.setPage(Math.floor(event.first / event.rows) + 1, event.rows);
	}
}
