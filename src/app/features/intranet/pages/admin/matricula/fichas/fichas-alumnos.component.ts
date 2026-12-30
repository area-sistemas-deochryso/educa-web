// #region Imports
import { ChangeDetectionStrategy, Component, ElementRef, OnInit, computed, inject, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import type { FichaAlumnoEstado, FichaAlumnoItem } from '@data/models';
import { EduButton, EduMessage, EduPaginator, EduSelect, EduTag } from '@edu-ui';
import type { EduPaginatorPageEvent } from '@edu-ui';
import { TableSkeletonComponent } from '@intranet-shared/components';
import type { SkeletonColumnDef } from '@intranet-shared/components';
import { ErrorStateComponent, RecordCardComponent, RecordCardListComponent, injectIsMobile } from '@shared/components';
import type { RecordCardField } from '@shared/components';
import { MATRICULA_RUTAS, rutaMatriculaFicha } from '@shared/utils';
import { FichaPdfService } from './ficha-pdf.service';
import { FichasAlumnosFacade } from './fichas-alumnos.facade';
import { OPCIONES_ESTADO_ALUMNO, OPCIONES_PERIODO, aniosAlumnos, estadoDeFila, verboDeFila } from './fichas-alumnos.logic';
// #endregion

/** Mismo corte móvil que el resto de «Pagos»: bajo él cada alumno es una tarjeta. */
const CORTE_TARJETAS = '(max-width: 640px)';

/**
 * Fichas de los alumnos (xrepo-125 F9): quiénes tienen su ficha del año y periodo, quiénes no la abrieron y quiénes la
 * tienen pendiente de firma. «Abrir ficha» la crea precargada con lo que ya se sabe del alumno. Mismo permiso que el
 * resto de pagos (heredado de la ruta padre).
 */
@Component({
	selector: 'app-fichas-alumnos',
	standalone: true,
	imports: [
		EduButton,
		EduMessage,
		EduPaginator,
		EduSelect,
		EduTag,
		ErrorStateComponent,
		FormsModule,
		RecordCardComponent,
		RecordCardListComponent,
		RouterLink,
		TableSkeletonComponent,
	],
	providers: [FichasAlumnosFacade, FichaPdfService],
	templateUrl: './fichas-alumnos.component.html',
	styleUrl: './fichas-alumnos.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FichasAlumnosComponent implements OnInit {
	protected readonly facade = inject(FichasAlumnosFacade);
	protected readonly pdf = inject(FichaPdfService);
	protected readonly rutas = MATRICULA_RUTAS;
	private readonly router = inject(Router);

	private readonly buscador = viewChild<ElementRef<HTMLInputElement>>('buscador');

	protected readonly esMovil = injectIsMobile(CORTE_TARJETAS);
	protected readonly opcionesAnio = aniosAlumnos(new Date()).map((a) => ({ valor: a, etiqueta: String(a) }));
	protected readonly opcionesPeriodo = OPCIONES_PERIODO;
	protected readonly opcionesEstado = OPCIONES_ESTADO_ALUMNO;
	protected readonly estadoDeFila = estadoDeFila;
	protected readonly verbo = verboDeFila;

	protected readonly opcionesSede = computed(() => [{ id: null, nombre: 'Todas las sedes' }, ...this.facade.sedes()]);
	protected readonly opcionesGrado = computed(() => [{ id: null, nombre: 'Todos los grados' }, ...this.facade.grados()]);

	/** Recarga con datos ya en pantalla (la primera carga tiene su esqueleto): se dice y no se actúa sobre filas viejas. */
	protected readonly actualizando = computed(() => this.facade.loading() && !!this.facade.data() && !this.facade.error());

	protected readonly skeletonColumns: SkeletonColumnDef[] = [
		{ width: 'flex', cellType: 'text-subtitle' },
		{ width: '120px', cellType: 'text' },
		{ width: '120px', cellType: 'text' },
		{ width: '140px', cellType: 'text' },
		{ width: '130px', cellType: 'text' },
	];

	ngOnInit(): void {
		this.facade.cargarOpciones();
		this.facade.reload();
	}

	protected campos(fila: FichaAlumnoItem): RecordCardField[] {
		const campos: RecordCardField[] = [{ label: 'Ficha', value: estadoDeFila(fila).etiqueta }];
		if (fila.grado) campos.push({ label: 'Grado', value: fila.grado });
		if (fila.sede) campos.push({ label: 'Sede', value: fila.sede });
		return campos;
	}

	/** Abre (o crea precargada) la ficha del alumno y va a ella; si falla, el motivo queda en pantalla. */
	protected async abrir(fila: FichaAlumnoItem): Promise<void> {
		const id = await this.facade.abrir(fila.estudianteId);
		if (id !== null) await this.router.navigate(rutaMatriculaFicha(id));
	}

	protected cambiarEstado(estado: FichaAlumnoEstado | null): void {
		this.facade.setEstado(estado);
	}

	/** «Quitar filtros» desaparece al cargar: el foco vuelve al buscador. */
	protected quitarFiltros(): void {
		this.facade.limpiarFiltros();
		this.buscador()?.nativeElement.focus();
	}

	protected onPage(event: EduPaginatorPageEvent): void {
		this.facade.setPage(Math.floor(event.first / event.rows) + 1, event.rows);
	}

	protected verPdf(id: number): void {
		void this.pdf.ver(id);
	}
}
