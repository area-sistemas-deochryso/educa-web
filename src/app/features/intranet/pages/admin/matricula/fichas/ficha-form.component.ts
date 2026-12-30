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
import type { EstadoPaso, PasoId } from './ficha-form.pasos';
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

const BLOQUE_DE_RESPONSABLE = { PADRE: 'padre', MADRE: 'madre', APODERADO: 'apoderado' } as const;

/** Campos que el resumen ubica en un paso pero la pantalla pinta en otro (el colegio y la necesidad especial viven en «Alumno»). */
const PASO_DE_CAMPO: Readonly<Record<string, PasoId>> = { colegioProcedencia: 'alumno', necesidadEspecialDetalle: 'alumno' };

/** Paso donde se corrige un error de validación, según el prefijo de su clave. */
function pasoDeError(clave: string, responsable: BloquePersona | null): PasoId {
	const prefijo = clave.split('.')[0];
	// Los datos laborales y la ocupación se pintan en «Más datos», no en el paso de la persona.
	if (/laboral|ocupacion/i.test(clave)) return 'mas';
	if (prefijo === 'padre' || prefijo === 'madre' || prefijo === 'apoderado') return prefijo;
	if (prefijo === 'inscripcion') return 'inscripcion';
	if (clave === 'responsable.correo' && responsable !== null) return responsable;
	return 'alumno';
}

const FOCALIZABLE = 'input, select, textarea, button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Formulario de la ficha de inscripción (xrepo-125 F3, xrepo-131 F4): una ficha por pasos no lineales (Alumno, Padre,
 * Madre, Apoderado, Inscripción, Más datos), un panel «Qué falta» agrupado por paso y una sola barra de guardado. Ruta `fichas/:id`; `nueva` crea. Tras crear, la URL pasa al id sin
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
	protected readonly textoEstado = TEXTO_ESTADO;
	protected readonly iconoEstado = ICONO_ESTADO;

	/** Bloque de persona que muestra el paso actual (`null` en alumno, inscripción y más datos). */
	protected readonly bloquePaso = computed<BloquePersona | null>(() => {
		const paso = this.facade.pasoActual();
		return paso === 'padre' || paso === 'madre' || paso === 'apoderado' ? paso : null;
	});
	/** Bloque del responsable económico: su paso lleva también el correo del responsable. */
	protected readonly bloqueResponsable = computed<BloquePersona | null>(() => {
		const rol = this.facade.model().responsableRol;
		return rol === null || rol === 'OTRO' ? null : BLOQUE_DE_RESPONSABLE[rol];
	});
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
		if (resultado.tipo === 'invalido') this.irAlPrimerError();
	}

	protected irAPaso(paso: PasoId): void {
		this.facade.irAPaso(paso);
	}

	/** Un dato del resumen: va a su paso y enfoca el campo cuando el paso ya se pintó. */
	protected irAItem(item: ItemFalta): void {
		this.facade.irAPaso(PASO_DE_CAMPO[item.campo] ?? item.paso);
		afterNextRender(() => this.enfocarCampo(item.campo), { injector: this.injector });
	}

	/** Pestañas con flechas (Izquierda/Derecha, Inicio y Fin): mueve el foco y cambia de paso, sin orden obligatorio. */
	protected onTeclaPaso(evento: KeyboardEvent, indice: number): void {
		const pasos = this.facade.pasosVisibles();
		const destino =
			evento.key === 'ArrowRight' ? (indice + 1) % pasos.length : evento.key === 'ArrowLeft' ? (indice - 1 + pasos.length) % pasos.length : evento.key === 'Home' ? 0 : evento.key === 'End' ? pasos.length - 1 : -1;
		if (destino < 0) return;
		evento.preventDefault();
		const paso = pasos[destino].id;
		this.facade.irAPaso(paso);
		afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(`#tab-${paso}`)?.focus(), { injector: this.injector });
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

	/** El primer error puede estar en otro paso: se va a ese paso y se enfoca el campo marcado. */
	private irAlPrimerError(): void {
		const primera = Object.keys(this.facade.errores())[0];
		if (primera !== undefined) this.facade.irAPaso(pasoDeError(primera, this.bloqueResponsable()));
		afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), { injector: this.injector });
	}
}
