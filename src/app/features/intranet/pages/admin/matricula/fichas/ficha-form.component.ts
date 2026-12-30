// #region Imports
import { ChangeDetectionStrategy, Component, ElementRef, HostListener, Injector, afterNextRender, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormField } from '@angular/forms/signals';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import type { HasPendingChanges } from '@core/guards';
import { EduButton, EduConfirmDialog, EduConfirmationService, EduInputText, EduMessage, EduTag, EduCheckbox } from '@edu-ui';
import { UnsavedChangesPromptService } from '@intranet-shared/services';
import { ErrorStateComponent, injectIsMobile } from '@shared/components';
import { MATRICULA_RUTAS, rutaMatriculaFicha } from '@shared/utils';
import { textoDeAdvertencia } from './ficha-form.diff';
import { FichaFormFacade } from './ficha-form.facade';
import { FichaFamiliaComponent } from './ficha-familia.component';
import type { BloquePersona } from './ficha-form.model';
import { FichaOpcionesComponent, type OpcionFicha } from './ficha-opciones.component';
import { FichaPdfService } from './ficha-pdf.service';
import { FichaPersonaComponent } from './ficha-persona.component';
import { FichaPostulanteComponent } from './ficha-postulante.component';
import { FichaPromoverDialogComponent, type PromoverCerrado } from './ficha-promover-dialog.component';
import { enlaceEstudiante } from './ficha-promover.logic';
import { FichaResumenComponent, type SeccionFicha } from './ficha-resumen.component';
import { SITUACION_ETIQUETA, SITUACION_SEVERIDAD } from './fichas-lista.logic';
// #endregion

const NUEVA = 'nueva';

// Ficha legada: un responsable «OTRO» con su bloque «responsable» llega ya convertido por el facade (`fichaDesdeDetalle`): se
// pinta en el bloque Apoderado (parentesco vacío) con «Apoderado» activo, y al guardar viaja como apoderado con
// responsableRol APODERADO. La UI no conoce el rol «OTRO».
const ETIQUETA_BLOQUE: Readonly<Record<BloquePersona, string>> = { padre: 'Padre', madre: 'Madre', apoderado: 'Apoderado' };
const ETIQUETA_LABORAL: Readonly<Record<BloquePersona, string>> = { padre: 'Del padre', madre: 'De la madre', apoderado: 'Del apoderado' };

/**
 * Formulario de la ficha de inscripción (xrepo-125 F3): una página con las secciones del papel, resumen de lo que falta
 * para promover y una sola barra de guardado. Ruta `fichas/:id`; `nueva` crea. Tras crear, la URL pasa al id sin
 * recargar (el facade ya tiene el detalle). Mismo permiso que el resto de pagos (heredado de la ruta padre).
 */
@Component({
	selector: 'app-ficha-form',
	standalone: true,
	imports: [
		EduButton,
		EduCheckbox,
		EduConfirmDialog,
		EduInputText,
		EduMessage,
		EduTag,
		ErrorStateComponent,
		FichaFamiliaComponent,
		FichaOpcionesComponent,
		FichaPersonaComponent,
		FichaPostulanteComponent,
		FichaPromoverDialogComponent,
		FichaResumenComponent,
		FormField,
		RouterLink,
	],
	providers: [FichaFormFacade, EduConfirmationService, UnsavedChangesPromptService, FichaPdfService],
	templateUrl: './ficha-form.component.html',
	styleUrl: './ficha-form.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FichaFormComponent implements HasPendingChanges {
	protected readonly facade = inject(FichaFormFacade);
	protected readonly rutas = MATRICULA_RUTAS;
	protected readonly pdf = inject(FichaPdfService);
	private readonly route = inject(ActivatedRoute);
	private readonly router = inject(Router);
	private readonly prompt = inject(UnsavedChangesPromptService);
	private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
	private readonly injector = inject(Injector);

	protected readonly esMovil = injectIsMobile('(max-width: 640px)');
	protected readonly etiquetaBloque = ETIQUETA_BLOQUE;
	protected readonly etiquetaLaboral = ETIQUETA_LABORAL;
	/** Responsable económico: solo entre los familiares activos (el facade ya filtra). */
	protected readonly opcionesResponsable = computed<OpcionFicha[]>(() =>
		this.facade.opcionesResponsable().map((valor) => ({ valor, etiqueta: ETIQUETA_BLOQUE[valor === 'PADRE' ? 'padre' : valor === 'MADRE' ? 'madre' : 'apoderado'] })),
	);
	protected readonly etiquetaSituacion = SITUACION_ETIQUETA;
	protected readonly severidadSituacion = SITUACION_SEVERIDAD;
	protected readonly textoAdvertencia = textoDeAdvertencia;
	protected readonly enlaceEstudiante = enlaceEstudiante;

	/** Ficha con el diálogo de promover abierto; `null` = cerrado. */
	protected readonly promoverId = signal<number | null>(null);
	/** Se promueve lo guardado: con cambios pendientes, primero se guarda (el BE usa la ficha persistida). */
	protected readonly puedeAbrirPromover = computed(
		() => this.facade.id() !== null && this.facade.detalle()?.situacion === 'EN_PROCESO' && !this.facade.haySinGuardar(),
	);

	/** El año siguiente, el actual y los dos anteriores; si la ficha trae otro, se agrega para no perderlo. */
	protected readonly anios = computed(() => {
		const actual = new Date().getFullYear();
		const base = [actual + 1, actual, actual - 1, actual - 2];
		const propio = this.facade.model().anio;
		return propio !== null && !base.includes(propio) ? [propio, ...base] : base;
	});

	protected readonly titulo = computed(() => {
		if (this.facade.esNueva()) return 'Nueva ficha de inscripción';
		const m = this.facade.model();
		const nombre = `${m.apellidoPaterno} ${m.nombres}`.trim();
		// Una ficha guardada solo con el DNI todavía no tiene nombre: se identifica por su documento.
		if (nombre === '') return m.documentoNumero.trim() !== '' ? `Ficha del documento ${m.documentoNumero.trim()}` : 'Ficha sin nombre';
		return `Ficha de ${nombre}`;
	});

	constructor() {
		this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
			const id = params.get('id');
			if (id === NUEVA || id === null) {
				if (this.facade.id() === null) this.facade.iniciarNueva();
				return;
			}
			const numero = Number(id);
			// Tras crear, la URL pasa al id de la ficha que el facade ya tiene: no se vuelve a pedir.
			if (Number.isInteger(numero) && this.facade.id() !== numero) void this.facade.cargar(numero);
		});
	}

	/** El PDF es de lo guardado: con cambios pendientes igual se abre, y la pantalla avisa. */
	protected verPdf(): void {
		const id = this.facade.id();
		if (id !== null) void this.pdf.ver(id);
	}

	// #region Cambios sin guardar
	hasPendingChanges(): boolean {
		return this.facade.haySinGuardar() && !this.facade.soloLectura();
	}

	confirmLeave(): Promise<boolean> {
		return this.prompt.confirmProceed({
			message: 'Hay datos de la ficha sin guardar.',
			canSave: Object.keys(this.facade.errores()).length === 0,
			save: async () => {
				const r = await this.facade.guardar();
				return r.tipo === 'creada' || r.tipo === 'actualizada';
			},
		});
	}

	@HostListener('window:beforeunload', ['$event'])
	protected onBeforeUnload(event: BeforeUnloadEvent): void {
		if (this.hasPendingChanges()) event.preventDefault();
	}
	// #endregion

	protected async guardar(): Promise<void> {
		const resultado = await this.facade.guardar();
		if (resultado.tipo === 'creada') {
			await this.router.navigate(rutaMatriculaFicha(resultado.id), { replaceUrl: true });
		}
		if (resultado.tipo === 'invalido') this.enfocarPrimerError();
	}

	protected irASeccion(seccion: SeccionFicha): void {
		const ir = (): boolean => {
			const destino = this.host.nativeElement.querySelector<HTMLElement>(`#sec-${seccion}`);
			if (!destino) return false;
			destino.scrollIntoView({ behavior: 'smooth', block: 'start' });
			destino.focus({ preventScroll: true });
			return true;
		};
		// En el modo vacacional las demás secciones están ocultas: se muestra la ficha completa y se va a la sección.
		if (!ir() && this.facade.modoVacacional()) {
			this.facade.mostrarCompleta();
			afterNextRender(() => void ir(), { injector: this.injector });
		}
	}

	protected abrirPromover(): void {
		const id = this.facade.id();
		if (id !== null && this.puedeAbrirPromover()) this.promoverId.set(id);
	}

	/** Tras promover, la ficha queda en solo lectura con su enlace al estudiante: se vuelve a leer. */
	protected onPromoverCerrado(e: PromoverCerrado): void {
		const id = this.promoverId();
		this.promoverId.set(null);
		if (e.promovida && id !== null) void this.facade.cargar(id);
	}

	protected abrirExistente(fichaId: number): void {
		void this.router.navigate(rutaMatriculaFicha(fichaId));
	}

	private enfocarPrimerError(): void {
		const primero = this.host.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]');
		primero?.focus();
	}
}
