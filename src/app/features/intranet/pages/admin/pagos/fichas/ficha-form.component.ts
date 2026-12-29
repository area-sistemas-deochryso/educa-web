// #region Imports
import { ChangeDetectionStrategy, Component, ElementRef, HostListener, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormField } from '@angular/forms/signals';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import type { HasPendingChanges } from '@core/guards';
import { EduButton, EduConfirmDialog, EduConfirmationService, EduInputText, EduMessage, EduSelectButton, EduTag, EduCheckbox } from '@edu-ui';
import { UnsavedChangesPromptService } from '@intranet-shared/services';
import { ErrorStateComponent, injectIsMobile } from '@shared/components';
import { textoDeAdvertencia } from './ficha-form.diff';
import { FichaFormFacade } from './ficha-form.facade';
import { FichaPersonaComponent } from './ficha-persona.component';
import { FichaPostulanteComponent } from './ficha-postulante.component';
import { FichaPromoverDialogComponent, type PromoverCerrado } from './ficha-promover-dialog.component';
import { enlaceEstudiante } from './ficha-promover.logic';
import { FichaResumenComponent, type SeccionFicha } from './ficha-resumen.component';
import { VideoPromoComponent } from './video-promo/video-promo.component';
import { VIDEOS_FICHA } from './video-promo/video-promo.config';
import { SITUACION_ETIQUETA, SITUACION_SEVERIDAD } from './fichas-lista.logic';
// #endregion

const NUEVA = 'nueva';

const ROLES_RESPONSABLE = [
	{ valor: 'PADRE', etiqueta: 'Padre' },
	{ valor: 'MADRE', etiqueta: 'Madre' },
	{ valor: 'OTRO', etiqueta: 'Otra persona' },
];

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
		EduSelectButton,
		EduTag,
		ErrorStateComponent,
		FichaPersonaComponent,
		FichaPostulanteComponent,
		FichaPromoverDialogComponent,
		FichaResumenComponent,
		FormField,
		RouterLink,
		VideoPromoComponent,
	],
	providers: [FichaFormFacade, EduConfirmationService, UnsavedChangesPromptService],
	templateUrl: './ficha-form.component.html',
	styleUrl: './ficha-form.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FichaFormComponent implements HasPendingChanges {
	protected readonly videos = VIDEOS_FICHA;
	protected readonly facade = inject(FichaFormFacade);
	private readonly route = inject(ActivatedRoute);
	private readonly router = inject(Router);
	private readonly prompt = inject(UnsavedChangesPromptService);
	private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

	protected readonly esMovil = injectIsMobile('(max-width: 640px)');
	protected readonly rolesResponsable = ROLES_RESPONSABLE;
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
		return `Ficha de ${m.apellidoPaterno} ${m.nombres}`.trim();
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
			await this.router.navigate(['/intranet/admin/pagos/fichas', resultado.id], { replaceUrl: true });
		}
		if (resultado.tipo === 'invalido') this.enfocarPrimerError();
	}

	protected irASeccion(seccion: SeccionFicha): void {
		const destino = this.host.nativeElement.querySelector<HTMLElement>(`#sec-${seccion}`);
		destino?.scrollIntoView({ behavior: 'smooth', block: 'start' });
		destino?.focus({ preventScroll: true });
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
		void this.router.navigate(['/intranet/admin/pagos/fichas', fichaId]);
	}

	private enfocarPrimerError(): void {
		const primero = this.host.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]');
		primero?.focus();
	}
}
