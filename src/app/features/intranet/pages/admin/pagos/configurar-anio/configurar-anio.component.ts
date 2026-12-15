// #region Imports
import { DOCUMENT } from '@angular/common';
import {
	ChangeDetectionStrategy,
	Component,
	HostListener,
	computed,
	effect,
	inject,
	signal,
	untracked,
	viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';

import type { HasPendingChanges } from '@core/guards';
import {
	type EduPassThrough,
	EduButton,
	EduConfirmDialog,
	EduConfirmationService,
	EduMessage,
	EduSelect,
	EduTag,
} from '@edu-ui';
import { UnsavedChangesPromptService } from '@intranet-shared/services';
import { opcionesAnio } from '../utils/carga-inicial.logic';
import { BarraCambiosComponent, type CambioPendiente } from './barra-cambios.component';
import {
	type SeccionEditable,
	anioSinConfigurar,
	armarPasos,
	avisosGeneracion,
	mensajeCambiosSinGuardar,
	seccionesSinGuardar,
	textoAnioSinConfigurar,
} from './configurar-anio.logic';
import { CronogramaAnioComponent } from './cronograma-anio.component';
import { CronogramaAnioFacade } from './cronograma-anio.facade';
import { GenerarCargosComponent } from './generar-cargos.component';
import { GenerarCargosFacade } from './generar-cargos.facade';
import { MontosAnioComponent } from './montos-anio.component';
import { MontosAnioFacade } from './montos-anio.facade';
import { ParametrosAnioComponent } from './parametros-anio.component';
import { ParametrosAnioFacade } from './parametros-anio.facade';
import { crearEstadoPasos } from './entrada-pasos.state';
import { resumenesPasos } from './resumen-pasos.logic';
import { crearPasoActivo } from './paso-activo.state';
import { textoProgreso } from './paso-activo.logic';
import { listaLegible } from './seccion.logic';
// #endregion

const TITULO_SECCION: Readonly<Record<SeccionEditable, string>> = {
	parametros: 'Parámetros',
	montos: 'Montos',
	cronograma: 'Cronograma',
};

/**
 * «Configurar año»: el arranque de un año de cobranza en cuatro pasos que comparten el selector de año
 * (P119 F6b + P123 F3): parámetros → montos por concepto y nivel → cronograma de 10 cuotas → generar cargos.
 * A la izquierda, el stepper dice en qué estado está cada paso, cuál sigue y por qué «Generar» todavía no se puede usar;
 * a la derecha se ve un solo paso. Los cuatro siguen montados (el que no se ve queda `hidden`): así sus facades y su
 * formulario no pierden lo escrito al cambiar de paso.
 * - Combina las secciones: cada una tiene su facade, y solo esta pantalla los lee juntos (un facade no importa otro).
 * - Es dueña del aviso por cambios sin guardar (`HasPendingChanges`): lo usan el selector de año, el guard de la ruta
 *   (`pendingChangesGuard`) y `beforeunload`. No ofrece «Guardar y salir»: guardar desde afuera se saltaría la revisión
 *   de cada sección (INV-S05: lo que viaja es lo que la persona confirmó).
 */
@Component({
	selector: 'app-configurar-anio',
	standalone: true,
	imports: [
		FormsModule,
		EduSelect,
		EduTag,
		EduButton,
		EduMessage,
		EduConfirmDialog,
		BarraCambiosComponent,
		ParametrosAnioComponent,
		MontosAnioComponent,
		CronogramaAnioComponent,
		GenerarCargosComponent,
	],
	providers: [
		ParametrosAnioFacade,
		MontosAnioFacade,
		CronogramaAnioFacade,
		GenerarCargosFacade,
		EduConfirmationService,
		UnsavedChangesPromptService,
	],
	templateUrl: './configurar-anio.component.html',
	styleUrls: ['./configurar-anio.component.scss', './configurar-anio-pasos.component.scss'],
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfigurarAnioComponent implements HasPendingChanges {
	// #region Dependencias
	private readonly parametros = inject(ParametrosAnioFacade);
	private readonly montos = inject(MontosAnioFacade);
	private readonly cronograma = inject(CronogramaAnioFacade);
	private readonly generar = inject(GenerarCargosFacade);
	private readonly aviso = inject(UnsavedChangesPromptService);
	private readonly document = inject(DOCUMENT);
	/** Sin `.required`: la guía lo lee antes de que exista la vista hija. */
	private readonly seccionParametros = viewChild(ParametrosAnioComponent);
	private readonly seccionMontos = viewChild(MontosAnioComponent);
	private readonly seccionCronograma = viewChild(CronogramaAnioComponent);
	// #endregion

	// #region Año
	protected readonly anios = opcionesAnio(new Date());
	protected readonly anio = signal(new Date().getFullYear());
	/** Lo que muestra el selector: se adelanta al año vigente mientras se pregunta y vuelve si la persona se queda. */
	protected readonly anioSelector = signal(this.anio());
	protected readonly ptAnio: EduPassThrough = { root: { 'aria-label': 'Año a configurar' } };
	// #endregion

	// #region Estado de las secciones
	/**
	 * Solo con la sección leída: antes no hay formulario que editar, y en la primera pasada la guía (que va antes en la
	 * plantilla) llegaría a la sección hija sin su año todavía asignado (NG0950).
	 */
	private readonly parametrosEditados = computed(
		() =>
			this.parametros.estado() === 'lista' &&
			(this.seccionParametros()?.hayCambios() ?? false),
	);
	protected readonly sinGuardar = computed(() =>
		seccionesSinGuardar({
			parametros: this.parametrosEditados(),
			montos: this.montos.hayCambios(),
			cronograma: this.cronograma.hayCambios(),
		}),
	);
	protected readonly ocupado = computed(
		() =>
			this.parametros.guardando() ||
			this.montos.ocupado() ||
			this.cronograma.ocupado() ||
			this.generar.calculando() ||
			this.generar.generando(),
	);
	private readonly conError = computed(() =>
		seccionesSinGuardar({
			parametros: this.parametros.estado() === 'error',
			montos: this.montos.estado() === 'error',
			cronograma: this.cronograma.estado() === 'error',
		}),
	);
	private readonly estadoPasos = crearEstadoPasos({
		parametros: this.parametros,
		montos: this.montos,
		cronograma: this.cronograma,
		generar: this.generar,
		sinGuardar: this.sinGuardar,
		conError: this.conError,
	});
	// #endregion

	// #region Vista
	protected readonly textoBloqueo = computed(() => this.estadoPasos.bloqueo()?.texto ?? null);
	protected readonly avisos = computed(() =>
		avisosGeneracion(this.estadoPasos.montosGuardados(), this.estadoPasos.cronogramaGuardado()),
	);
	protected readonly pasos = computed(() => armarPasos(this.estadoPasos.entrada()));
	/** Lo guardado de cada paso: el stepper lo muestra en los pasos que ya están listos. */
	protected readonly resumenes = computed(() =>
		resumenesPasos({
			parametros: this.parametros.parametros(),
			conceptos: this.montos.conceptos(),
			cuotas: this.cronograma.cuotas(),
		}),
	);
	/** Cada paso con la línea que lo explica: lo guardado si ya está listo y, si no, lo que falta o por qué espera. */
	protected readonly pasosVista = computed(() => {
		const guardado = this.resumenes();
		return this.pasos().map((paso) => ({
			...paso,
			texto: (paso.estado === 'listo' && paso.clave !== 'generar' ? guardado[paso.clave] : null) ?? paso.detalle,
			terminado: paso.estado === 'listo' || paso.estado === 'hecho',
		}));
	});
	protected readonly pasoActivo = crearPasoActivo({ pasos: this.pasos });
	protected readonly progreso = computed(() => textoProgreso(this.pasos()));
	protected readonly sinConfigurar = computed(() => anioSinConfigurar(this.estadoPasos.entrada()));
	protected readonly textoSinConfigurar = computed(() => textoAnioSinConfigurar(this.anio()));
	protected readonly etiquetaGuia = computed(() => `Pasos para configurar el año ${this.anio()}`);
	protected readonly textoErrorCarga = computed(() => {
		const nombres = this.conError().map((s) => TITULO_SECCION[s].toLowerCase());
		return nombres.length > 0 ? `No se pudo cargar: ${listaLegible(nombres)}.` : null;
	});
	protected readonly cambiosPendientes = computed<CambioPendiente[]>(() =>
		this.sinGuardar().map((seccion) => ({
			seccion,
			nombre: TITULO_SECCION[seccion],
			...this.accionDe(seccion),
		})),
	);
	// #endregion

	constructor() {
		// Un parámetro, monto o fecha recién guardado deja sin efecto una vista previa ya calculada.
		effect(() => {
			this.parametros.parametros();
			this.montos.conceptos();
			this.cronograma.cuotas();
			untracked(() => this.generar.invalidar());
		});
	}

	// #region Cambios sin guardar
	hasPendingChanges(): boolean {
		return this.sinGuardar().length > 0;
	}

	/** `true` si se puede seguir: sin ediciones, o la persona eligió «Salir sin guardar». */
	confirmLeave(): Promise<boolean> {
		if (!this.hasPendingChanges()) return Promise.resolve(true);
		return this.aviso.confirmProceed({
			message: mensajeCambiosSinGuardar(this.sinGuardar(), this.anio()),
			canSave: false,
			save: () => Promise.resolve(false),
		});
	}

	/** Recargar o cerrar la pestaña no pasa por el router: solo el navegador puede preguntar, con su propio texto. */
	@HostListener('window:beforeunload', ['$event'])
	protected onBeforeUnload(event: BeforeUnloadEvent): void {
		if (this.hasPendingChanges()) event.preventDefault();
	}
	// #endregion

	// #region Handlers
	/** Solo lo que falló: recargar una sección sana borraría lo que se esté escribiendo en ella. */
	protected recargarTodo(): void {
		const fallidas = this.conError();
		if (fallidas.includes('parametros')) this.parametros.recargar();
		if (fallidas.includes('montos')) this.montos.recargar();
		if (fallidas.includes('cronograma')) this.cronograma.recargar();
		// El botón desaparece al usarlo: el foco pasa a la guía, que dice cómo quedó cada paso.
		this.document.getElementById('guia-pasos')?.focus();
	}

	/**
	 * Muestra el paso con cambios. Montos y cronograma llevan el foco a su revisión (o a su título si no se puede
	 * revisar); los parámetros, a su título. El panel estaba oculto: ese foco se da tras pintar.
	 */
	protected irACambios(seccion: SeccionEditable): void {
		if (seccion === 'parametros') {
			this.pasoActivo.irA('parametros');
			return;
		}
		this.pasoActivo.mostrar(seccion);
		if (seccion === 'montos') this.seccionMontos()?.revisar();
		else this.seccionCronograma()?.revisar();
	}

	protected descartarCambios(seccion: SeccionEditable): void {
		if (seccion === 'montos') this.seccionMontos()?.descartar();
		else if (seccion === 'cronograma') this.seccionCronograma()?.descartar();
		else this.seccionParametros()?.descartar();
	}

	/** Otro año recarga las cuatro secciones y descarta lo escrito: con cambios sin guardar, primero se pregunta. */
	protected cambiarAnio(nuevo: number): void {
		const actual = this.anio();
		// Primero se iguala a lo que ya muestra el selector: si no, devolverlo al año vigente no cambiaría nada.
		this.anioSelector.set(nuevo);
		if (nuevo === actual) return;
		if (!this.hasPendingChanges()) {
			this.anio.set(nuevo);
			return;
		}
		void this.confirmLeave().then((seguir) => {
			if (seguir) {
				this.anio.set(nuevo);
				return;
			}
			this.anioSelector.set(actual);
		});
	}

	private accionDe(seccion: SeccionEditable): Pick<CambioPendiente, 'etiquetaIr' | 'motivo'> {
		if (seccion === 'parametros') {
			return {
				etiquetaIr: 'Ir a guardar',
				motivo: this.seccionParametros()?.motivoNoGuardar() ?? null,
			};
		}
		const facade = seccion === 'montos' ? this.montos : this.cronograma;
		return {
			etiquetaIr: facade.revision() ? 'Ir a la revisión' : 'Revisar cambios',
			motivo: facade.motivoNoRevisar(),
		};
	}
	// #endregion
}
