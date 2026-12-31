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
import { FichaCuotaDniComponent } from './ficha-cuota-dni.component';
import { FichaFormFacade } from './ficha-form.facade';
import type { FichaPeriodo } from '@data/models';
import { FichaFamiliaComponent } from './ficha-familia.component';
import { type BloquePersona, OPCIONES_PERIODO_FICHA } from './ficha-form.model';
import { FichaPdfService } from './ficha-pdf.service';
import { FichaPersonaComponent } from './ficha-persona.component';
import { FichaPostulanteComponent } from './ficha-postulante.component';
import { FichaPromoverDialogComponent, type PromoverCerrado } from './ficha-promover-dialog.component';
import { enlaceEstudiante } from './ficha-promover.logic';
import type { EstadoPaso, PasoId, SubpasoAlumno } from './ficha-form.pasos';
import type { ItemFalta } from './ficha-form.resumen';
import { FichaResumenComponent } from './ficha-resumen.component';
import { SITUACION_ETIQUETA, SITUACION_SEVERIDAD } from './fichas-lista.logic';
// #endregion

const NUEVA = 'nueva';

// Ficha legada: un responsable «OTRO» con su bloque «responsable» llega ya convertido por el facade (`fichaDesdeDetalle`): se
// pinta en el bloque Apoderado (parentesco vacío) con «Apoderado» activo, y al guardar viaja como apoderado con
// responsableRol APODERADO. La UI no conoce el rol «OTRO».
const ETIQUETA_BLOQUE: Readonly<Record<BloquePersona, string>> = { padre: 'Padre', madre: 'Madre', apoderado: 'Apoderado' };
const ETIQUETA_LABORAL: Readonly<Record<BloquePersona, string>> = { padre: 'Del padre', madre: 'De la madre', apoderado: 'Del apoderado' };

const TEXTO_ESTADO: Readonly<Record<EstadoPaso, string>> = { vacio: 'Sin datos', incompleto: 'Incompleto', completo: 'Completo' };
const ICONO_ESTADO: Readonly<Record<EstadoPaso, string>> = { vacio: 'pi pi-circle', incompleto: 'pi pi-minus-circle', completo: 'pi pi-check-circle' };

/** Paso y subpestaña de «Alumno» donde se corrige un error de validación, según la clave del error. */
function destinoDeError(clave: string): { paso: PasoId; subpaso: SubpasoAlumno | null } {
	const prefijo = clave.split('.')[0];
	// Los datos laborales y la ocupación se pintan en «Datos adicionales», no en el paso de la persona.
	if (/laboral|ocupacion/i.test(clave)) return { paso: 'adicionales', subpaso: null };
	if (prefijo === 'padre' || prefijo === 'madre' || prefijo === 'apoderado') return { paso: prefijo, subpaso: null };
	if (prefijo === 'inscripcion' || clave === 'postulante.anio') return { paso: 'inscripcion', subpaso: null };
	// El correo y el rol del responsable y el «Vive con» se escogen en la subpestaña «Familia».
	if (prefijo === 'responsable' || prefijo === 'familia') return { paso: 'alumno', subpaso: 'familia' };
	if (/telefono|preguntarPor|domicilio|departamento|provincia|distrito|ubigeo/i.test(clave)) return { paso: 'alumno', subpaso: 'contacto' };
	return { paso: 'alumno', subpaso: 'datos' };
}

const FOCALIZABLE = 'input, select, textarea, button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Formulario de la ficha de inscripción (xrepo-125 F3, xrepo-131 F4): una ficha por pasos no lineales en tres grupos
 * (Personas: Alumno con subpestañas Datos, Familia y Contacto, más Padre, Madre y Apoderado · Inscripción · Datos
 * adicionales), un panel «Qué falta» con lo necesario para matricular y una sola barra de guardado. Ruta `fichas/:id`;
 * `nueva` crea. Tras crear, la URL pasa al id sin recargar (el facade ya tiene el detalle). Mismo permiso que el resto
 * de pagos (heredado de la ruta padre).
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
		FichaCuotaDniComponent,
		FichaFamiliaComponent,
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
	private readonly confirmacion = inject(EduConfirmationService);
	private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
	private readonly injector = inject(Injector);

	protected readonly esMovil = injectIsMobile('(max-width: 640px)');
	protected readonly etiquetaLaboral = ETIQUETA_LABORAL;
	/** Las dos pestañas de la ficha: Regular y Verano (una ficha del servidor cada una). */
	protected readonly pestanas = OPCIONES_PERIODO_FICHA;
	protected readonly textoEstado = TEXTO_ESTADO;
	protected readonly iconoEstado = ICONO_ESTADO;

	/** Bloque de persona que muestra el paso actual (`null` en alumno, inscripción y datos adicionales). */
	protected readonly bloquePaso = computed<BloquePersona | null>(() => {
		const paso = this.facade.pasoActual();
		return paso === 'padre' || paso === 'madre' || paso === 'apoderado' ? paso : null;
	});
	/** Hay al menos un responsable económico marcado: entonces se pide su correo. */
	protected readonly hayResponsable = computed(() => this.facade.responsableRoles().length > 0);
	/** Quiénes comparten el domicilio del alumno (para la leyenda de «Contacto»), p. ej. «padre, madre». */
	protected readonly domicilioCompartidoCon = computed(() =>
		this.facade
			.bloquesMismoDomicilio()
			.map((b) => ETIQUETA_BLOQUE[b].toLowerCase())
			.join(', '),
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
		if (this.facade.esNueva() && this.facade.hermanaId() === null) return 'Nueva ficha de inscripción';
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
		if (resultado.tipo === 'invalido') this.irAlPrimerError();
	}

	// #region Pestañas Regular / Verano y adjunto (xrepo-131 F10)
	/**
	 * Cambia de pestaña. Con cambios sin guardar pregunta (guardar o descartar; lo descartado no pasa a la otra pestaña) y, si
	 * guarda una ficha nueva, deja la URL en su id. Tras abrir una ficha ya guardada, la URL pasa a su id sin recargar.
	 */
	protected async elegirPestana(periodo: FichaPeriodo): Promise<void> {
		if (periodo === this.facade.pestanaActual() || this.facade.cambiandoPestana()) return;
		const hayFichaGuardada = this.facade.id() !== null || this.facade.hermanaId() !== null;
		if (hayFichaGuardada && this.facade.haySinGuardar() && !this.facade.soloLectura()) {
			const seguir = await this.prompt.confirmProceed({
				message: 'Hay datos de la ficha sin guardar.',
				canSave: Object.keys(this.facade.errores()).length === 0,
				save: async () => {
					const r = await this.facade.guardar();
					if (r.tipo === 'creada') await this.router.navigate(rutaMatriculaFicha(r.id), { replaceUrl: true });
					return r.tipo === 'creada' || r.tipo === 'actualizada';
				},
			});
			if (!seguir) return;
		}
		const abierta = await this.facade.cambiarPestana(periodo);
		const id = this.facade.id();
		if (abierta && id !== null) await this.router.navigate(rutaMatriculaFicha(id), { replaceUrl: true });
	}

	private confirmandoNecesidad = false;

	/**
	 * La casilla de necesidad especial ya cambió cuando llega aquí. Si se DESMARCÓ y hay un documento adjunto, se pide
	 * confirmar: «Se borrará el documento adjunto» (al guardar, el servidor lo borra). Cancelar vuelve a marcarla.
	 */
	protected onNecesidadTocada(): void {
		if (this.facade.model().tieneNecesidadEspecial || this.confirmandoNecesidad || this.facade.adjuntoNombre() === null) return;
		this.confirmandoNecesidad = true;
		const restaurar = (): void => {
			this.confirmandoNecesidad = false;
			this.facade.model.update((m) => ({ ...m, tieneNecesidadEspecial: true }));
		};
		this.confirmacion.confirm({
			header: 'Quitar la necesidad educativa especial',
			message: 'Se borrará el documento adjunto.',
			icon: 'pi pi-exclamation-triangle',
			acceptLabel: 'Desmarcar',
			rejectLabel: 'Cancelar',
			acceptButtonSeverity: 'danger',
			accept: () => {
				this.confirmandoNecesidad = false;
				// Un archivo que aún no se subió se descarta ya; el guardado lo borra el servidor al guardar la ficha.
				if (this.facade.adjuntoPendiente() !== null) void this.facade.quitarAdjunto();
			},
			reject: restaurar,
			dismiss: restaurar,
		});
	}

	/** «Quitar» del adjunto: un archivo en cola se descarta sin preguntar; uno guardado pide confirmación. */
	protected quitarAdjunto(): void {
		if (this.facade.adjuntoPendiente() !== null) {
			void this.facade.quitarAdjunto();
			return;
		}
		this.confirmacion.confirm({
			header: 'Quitar el documento adjunto',
			message: 'Se borrará el documento adjunto.',
			icon: 'pi pi-exclamation-triangle',
			acceptLabel: 'Quitar',
			rejectLabel: 'Cancelar',
			acceptButtonSeverity: 'danger',
			accept: () => void this.facade.quitarAdjunto(),
		});
	}
	// #endregion

	/** Un dato del resumen: va a su paso y subpestaña y enfoca el campo cuando ya se pintó. */
	protected irAItem(item: ItemFalta): void {
		this.facade.irAFalta(item);
		afterNextRender(() => this.enfocarCampo(item.campo), { injector: this.injector });
	}

	/** Pestañas con flechas (Izquierda/Derecha, Inicio y Fin): mueve el foco y cambia de paso, sin orden obligatorio. */
	protected onTeclaPaso(evento: KeyboardEvent, actual: PasoId): void {
		const ids = this.facade.pasosVisibles().map((p) => p.id);
		const destino = this.destinoPorTecla(evento.key, ids.indexOf(actual), ids.length);
		if (destino < 0) return;
		evento.preventDefault();
		const paso = ids[destino];
		this.facade.irAPaso(paso);
		afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(`#tab-${paso}`)?.focus(), { injector: this.injector });
	}

	/** Mismas flechas para las subpestañas de «Alumno» (Datos, Familia, Contacto). */
	protected onTeclaSubpaso(evento: KeyboardEvent, actual: SubpasoAlumno): void {
		const ids = this.facade.subpasosAlumno().map((s) => s.id);
		const destino = this.destinoPorTecla(evento.key, ids.indexOf(actual), ids.length);
		if (destino < 0) return;
		evento.preventDefault();
		const subpaso = ids[destino];
		this.facade.irASubpaso(subpaso);
		afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(`#subtab-${subpaso}`)?.focus(), { injector: this.injector });
	}

	/** Índice al que lleva una tecla de navegación de pestañas; `-1` si la tecla no navega. */
	private destinoPorTecla(tecla: string, indice: number, total: number): number {
		if (total === 0 || indice < 0) return -1;
		if (tecla === 'ArrowRight') return (indice + 1) % total;
		if (tecla === 'ArrowLeft') return (indice - 1 + total) % total;
		if (tecla === 'Home') return 0;
		if (tecla === 'End') return total - 1;
		return -1;
	}

	/** Enfoca el campo por su `data-campo`; abre el «Completar después» que lo contenga. */
	private enfocarCampo(campo: string): void {
		const contenedor = this.host.nativeElement.querySelector<HTMLElement>(`[data-campo="${campo}"]`);
		if (!contenedor) return;
		const plegable = contenedor.closest('details');
		if (plegable && !plegable.open) plegable.open = true;
		const destino = contenedor.matches(FOCALIZABLE) ? contenedor : (contenedor.querySelector<HTMLElement>(FOCALIZABLE) ?? contenedor);
		if (destino === contenedor && !contenedor.hasAttribute('tabindex')) contenedor.setAttribute('tabindex', '-1');
		contenedor.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
		destino.focus({ preventScroll: true });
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

	/** El primer error puede estar en otro paso o subpestaña: se va ahí y se enfoca el campo marcado. */
	private irAlPrimerError(): void {
		const primera = Object.keys(this.facade.errores())[0];
		if (primera !== undefined) {
			const { paso, subpaso } = destinoDeError(primera);
			this.facade.irAPaso(paso);
			if (subpaso !== null) this.facade.irASubpaso(subpaso);
		}
		afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), { injector: this.injector });
	}
}
