/* eslint-disable max-lines -- Razón: facade único de la ficha (carga, guardado, familia, pasos, teléfonos ligados, resumen y búsqueda de personas); la lógica pura ya vive en ficha-form.{familia,pasos,resumen,telefonos,validation,payload}.ts y partir el facade más fragmentaría el estado compartido (signals) sin ganancia real. */
// #region Imports
import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { disabled, form } from '@angular/forms/signals';
import { firstValueFrom, timeout } from 'rxjs';

import { logger } from '@core/helpers';
import type { AdvertenciaFicha, FichaDetalle, FichaPeriodo, FichaPeriodoVigente, FichaRolFamiliar, HermanoSugerido, PersonaFichaDetalle, SedeFicha } from '@data/models';
import { GradosService } from '@features/intranet/pages/admin/cursos/services';
import { FichasApiService } from '../services/fichas-api.service';
import { type BloqueConsulta, CAMPOS_DNI } from './ficha-dni.logic';
import { FichaDniAutocompletar } from './ficha-dni-autocompletar';
import { diferenciasPersona, rellenarVacios } from './ficha-form.diff';
import { type ErrorGuardado, type ErrorHttpGuardar, clasificarErrorGuardado } from './ficha-form.errores';
import {
	alternarResponsable,
	alternarViveCon,
	bloquesActivos,
	bloquesConDomicilioDelAlumno,
	fijarFamiliar,
	opcionesResponsable,
	opcionesViveCon,
	ajustarFamilia,
	sincronizarDomicilio,
} from './ficha-form.familia';
import { BLOQUES_PERSONA, type BloquePersona, type FichaForm, fichaDesdeDetalle, fichaVacia } from './ficha-form.model';
import { documentoNormalizado, fichaAPayload } from './ficha-form.payload';
import {
	type GrupoPasosInfo,
	PASO_INICIAL,
	type PasoId,
	type PasoInfo,
	type ResumenFicha,
	SUBPASO_INICIAL,
	type SubpasoAlumno,
	type SubpasoInfo,
	agruparPasos,
	pasoValido,
	pasoVecino,
	pasosConEstado,
	resumenDeFicha,
	subpasoValido,
	subpasosVisiblesDe,
} from './ficha-form.pasos';
import type { ItemFalta } from './ficha-form.resumen';
import {
	type CampoLigado,
	type EstadoLigado,
	type VinculoPersona,
	aplicarSugerencias,
	estadoLigadoDeFichaGuardada,
	estadoLigadoInicial,
	vinculosDe,
} from './ficha-form.telefonos';
import { tieneDatosFueraDeVacacional } from './ficha-form.vacacional';
import { errorDeDocumento, faltaParaPromover, validarFicha } from './ficha-form.validation';
// #endregion

/** Cuánto se espera al periodo sugerido: pasado esto la ficha nueva sigue en «Regular» y funciona igual. */
const PERIODO_VIGENTE_TIMEOUT_MS = 3000;

export { ESPERA_CONSULTA_DNI_MS } from './ficha-dni-autocompletar';

export interface OpcionGrado {
	id: number;
	nombre: string;
}

export type ResultadoGuardado = { tipo: 'creada' | 'actualizada'; id: number } | { tipo: 'invalido' | 'error' | 'ocupado' };

/** Aviso del último «Buscar» de una persona: qué pasó y sobre qué bloque. */
export interface MensajePersona {
	bloque: BloquePersona;
	texto: string;
}

/**
 * Estado del formulario de la ficha (xrepo-125 F3). Se provee a nivel de componente.
 * - `form()` de Signal Forms enlaza los controles; las reglas entre campos viven en `ficha-form.validation.ts`, que no
 *   necesita Angular y se prueba sola. Los errores se muestran tras el primer intento de guardar.
 * - Datos sensibles (INV-PG21): sin borrador local y sin documentos ni nombres en logs.
 * - Búsqueda de persona por documento: solo por acción explícita y de una en una (rate limit); `null` no es un error.
 * - Familia (xrepo-131): «Cuenta con» (`alternarFamiliar`), «Vive con» (`alternarViveCon`) y responsable económico
 *   (`alternarResponsable`) son de selección múltiple y solo ofrecen familiares activos.
 *   Quienes viven con el alumno comparten su domicilio (INV-PG34): un `effect` lo copia al
 *   cambiar el domicilio del alumno, y `guardar` lo iguala otra vez por si el efecto no corrió.
 * - Autocompletar por DNI (xrepo-130): al completar 8 dígitos se consulta al backend; origen `SISTEMA` rellena solo lo vacío y
 *   una fuente verificada pisa y bloquea nombres y apellidos hasta «Corregir» (`ficha-dni-autocompletar.ts`). Nunca bloquea el guardado.
 * - Modo vacacional: periodo VERANO muestra la ficha reducida hasta `mostrarCompleta()`.
 * - Periodo: una ficha nueva pide el periodo vigente al abrir y lo preselecciona (cae a «Regular» en silencio si falla).
 * - Teléfonos ligados: teléfono del alumno ← el primero de «Vive con» con teléfono; emergencia y «Preguntar por» ←
 *   responsables económicos (el primero con teléfono; «Preguntar por» nombra a todos), hasta
 *   que la persona los edita a mano (`vinculos` dice a quién siguen).
 * - Pasos no lineales en tres grupos (`pasosVisibles`, `gruposPasos`, `pasoActual`, `irAPaso`), subpestañas de «Alumno»
 *   (`subpasoAlumno`, `irASubpaso`) y resumen de lo que falta con lo necesario para matricular aparte (`faltantesNecesarios`).
 */
@Injectable()
export class FichaFormFacade {
	private readonly api = inject(FichasApiService);
	private readonly gradosService = inject(GradosService);
	private readonly destroyRef = inject(DestroyRef);

	readonly model = signal<FichaForm>(fichaVacia(new Date()));
	/** Una ficha promovida o descartada se consulta, no se edita: la regla bloquea todos los campos de una vez. */
	readonly campos = form(this.model, (raiz) => {
		disabled(raiz, () => this.soloLectura());
		// La ficha de un alumno se edita, pero su año, periodo y documento no cambian (FICHA_ALUMNO_DATO_FIJO).
		disabled(raiz.anio, () => this.esDeAlumno());
		disabled(raiz.periodo, () => this.esDeAlumno());
		disabled(raiz.documentoTipo, () => this.esDeAlumno());
		disabled(raiz.documentoNumero, () => this.esDeAlumno());
		// Nombres y apellidos verificados por la consulta de DNI (xrepo-130): no se editan hasta «Corregir». El valor sigue viajando.
		for (const campo of CAMPOS_DNI) {
			disabled(raiz[campo], () => this.dni.bloqueado('postulante', campo));
			for (const bloque of BLOQUES_PERSONA) disabled(raiz[bloque][campo], () => this.dni.bloqueado(bloque, campo));
		}
	});

	readonly detalle = signal<FichaDetalle | null>(null);
	readonly cargando = signal(false);
	readonly errorCarga = signal(false);
	readonly guardando = signal(false);
	readonly intentoGuardar = signal(false);
	readonly errorGuardado = signal<ErrorGuardado | null>(null);
	readonly advertencias = signal<AdvertenciaFicha[]>([]);

	readonly grados = signal<OpcionGrado[]>([]);
	readonly errorGrados = signal(false);
	readonly sedes = signal<SedeFicha[]>([]);
	readonly errorSedes = signal(false);

	/** Persona ya guardada que se encontró por documento, por bloque. Es contra lo que se marcan las diferencias. */
	readonly guardadas = signal<Partial<Record<BloquePersona, PersonaFichaDetalle>>>({});
	readonly buscandoPersona = signal<BloquePersona | null>(null);
	readonly mensajePersona = signal<MensajePersona | null>(null);

	/** El usuario pidió «Mostrar ficha completa» (o la ficha cargada ya trae datos de fuera de la versión reducida). */
	readonly mostrarFichaCompleta = signal(false);

	/** Foto del último estado guardado o cargado; contra ella se sabe si hay cambios sin guardar. */
	private readonly base = signal(JSON.stringify(this.model()));

	readonly id = computed(() => this.detalle()?.id ?? null);
	readonly esNueva = computed(() => this.id() === null);
	/** La ficha nació de un alumno o ya está enlazada a uno (xrepo-125 F7): se edita, con año, periodo y documento fijos. */
	readonly esDeAlumno = computed(() => (this.detalle()?.estudianteId ?? null) !== null);
	/** Solo se consulta una ficha descartada o una promovida que no quedó enlazada a un estudiante. */
	readonly soloLectura = computed(() => {
		const d = this.detalle();
		if (d === null) return false;
		return d.situacion === 'DESCARTADO' || (d.situacion === 'PROMOVIDO' && !this.esDeAlumno());
	});
	/** Autocompletar por DNI (xrepo-130): vive aparte; la facade solo lo cablea. Debe declararse tras `soloLectura` (las reglas `disabled` de `campos` lo leen de forma perezosa). */
	private readonly dni = new FichaDniAutocompletar(this.model, this.soloLectura, (n) => this.api.consultarDni(n), this.destroyRef);
	readonly mensajesDni = this.dni.mensajes;
	readonly bloqueadosDni = this.dni.bloqueados;

	/** «Corregir»: libera los nombres y apellidos verificados de un bloque. */
	corregirDni(bloque: BloqueConsulta): void {
		this.dni.corregir(bloque);
	}

	readonly hermanosSugeridos = computed<HermanoSugerido[]>(() => this.detalle()?.hermanosSugeridos ?? []);

	readonly errores = computed(() => validarFicha(this.model()));
	/** Errores a la vista: ninguno hasta que se intenta guardar, para no gritar mientras se copia del papel. */
	readonly erroresVisibles = computed(() => (this.intentoGuardar() ? this.errores() : {}));
	readonly falta = computed(() => faltaParaPromover(this.model()));
	readonly haySinGuardar = computed(() => JSON.stringify(this.model()) !== this.base());

	/** Lo que difiere de lo guardado, por bloque. Vacío si la persona no se buscó o no existe. */
	readonly diferencias = computed(() => {
		const m = this.model();
		const g = this.guardadas();
		const por = (b: BloquePersona) => (g[b] ? diferenciasPersona(m[b], g[b]) : {});
		return { padre: por('padre'), madre: por('madre'), apoderado: por('apoderado') };
	});

	// #region Familia y modo vacacional (xrepo-131)
	/** Periodo VERANO (lo elige la persona con el selector de periodo; en una ficha nueva se preselecciona por fecha). */
	readonly esVerano = computed(() => this.model().periodo === 'VERANO');
	/** Ficha reducida del verano: solo lo que se pide en mostrador. `mostrarCompleta()` la expande. */
	readonly modoVacacional = computed(() => this.esVerano() && !this.mostrarFichaCompleta());
	/** «Cuenta con»: qué familiares trae la ficha. Solo esos bloques se muestran. */
	readonly familiaresActivos = computed(() => this.model().familiaresActivos);
	/** Familiares activos, en el orden del papel (`padre`, `madre`, `apoderado`): los bloques a pintar. */
	readonly bloquesFamiliares = computed<BloquePersona[]>(() => bloquesActivos(this.model()));
	/** «Vive con» (selección múltiple): roles que se pueden marcar ahora, los de familiares activos. */
	readonly opcionesViveCon = computed<FichaRolFamiliar[]>(() => opcionesViveCon(this.model()));
	/** Responsable económico (selección múltiple): roles que se pueden marcar ahora, los de familiares activos. */
	readonly opcionesResponsable = computed<FichaRolFamiliar[]>(() => opcionesResponsable(this.model()));
	/** Roles marcados en «Vive con» (en el orden padre, madre, apoderado). */
	readonly viveConRoles = computed<FichaRolFamiliar[]>(() => this.model().viveConRoles);
	/** Roles marcados como responsable económico (en el orden padre, madre, apoderado). */
	readonly responsableRoles = computed<FichaRolFamiliar[]>(() => this.model().responsableRoles);
	/** Bloques cuyo domicilio es el del alumno (no editable ahí): los de «Vive con». */
	readonly bloquesMismoDomicilio = computed<BloquePersona[]>(() => bloquesConDomicilioDelAlumno(this.model()));
	/** `true` si ese familiar vive con el alumno: se muestra «mismo domicilio que el alumno» en vez de sus campos. */
	readonly comparteDomicilio = computed<Readonly<Record<BloquePersona, boolean>>>(() => {
		const bloques = this.bloquesMismoDomicilio();
		return { padre: bloques.includes('padre'), madre: bloques.includes('madre'), apoderado: bloques.includes('apoderado') };
	});
	// #endregion

	// #region Periodo sugerido, teléfonos ligados, pasos y resumen (xrepo-131 F4)
	/** Última respuesta de `periodo-vigente` (`null` si no se pidió, falló o tardó). Solo informativa. */
	readonly periodoSugerido = signal<FichaPeriodoVigente | null>(null);
	private periodoBase: FichaPeriodo = 'REGULAR';
	/** Cada carga o ficha nueva la incrementa: una respuesta tardía de una ficha anterior se ignora. */
	private generacion = 0;
	private destruido = false;

	private readonly estadoLigado = signal<EstadoLigado>(estadoLigadoInicial());
	/** De quién viene el valor actual de cada campo ligado: `'Madre'`, `'Padre'`, `'Apoderado'` o `null` (escrito a mano o sin vínculo). */
	readonly vinculos = computed<Readonly<Record<CampoLigado, VinculoPersona | null>>>(() => vinculosDe(this.model(), this.estadoLigado()));
	readonly telefonoVinculadoA = computed(() => this.vinculos().telefono);
	readonly telefonoEmergenciaVinculadoA = computed(() => this.vinculos().telefonoEmergencia);
	readonly preguntarPorVinculadoA = computed(() => this.vinculos().preguntarPor);

	private readonly pasoElegido = signal<PasoId>(PASO_INICIAL);
	private readonly subpasoElegido = signal<SubpasoAlumno>(SUBPASO_INICIAL);
	/** Qué falta, por paso, con totales («Faltan 3 datos para matricular») y el siguiente dato necesario. */
	readonly resumen = computed<ResumenFicha>(() => resumenDeFicha(this.model(), { vacacional: this.modoVacacional() }));
	/** Lo inmediatamente necesario para matricular, en orden de prioridad (lista corta; siempre visible). */
	readonly faltantesNecesarios = computed<ItemFalta[]>(() => this.resumen().necesarios);
	/** Todo lo demás que falta, por paso (se muestra tras «Ver más»). */
	readonly faltantesOtros = computed<ItemFalta[]>(() => this.resumen().otros);
	readonly totalFaltantesNecesarios = computed(() => this.resumen().totales.necesarios);
	readonly totalFaltantesOtros = computed(() => this.resumen().totales.otros);
	/** Primer dato necesario que falta; `null` si no falta ninguno. */
	readonly siguienteNecesario = computed<ItemFalta | null>(() => this.resumen().siguienteNecesario);
	/**
	 * Pasos que se muestran, con su grupo (`personas` | `inscripcion` | `adicionales`), su estado (`vacio` / `incompleto` /
	 * `completo`) y, en «alumno», el estado de cada subpestaña (`subpasos`).
	 */
	readonly pasosVisibles = computed<PasoInfo[]>(() => pasosConEstado(this.model(), { vacacional: this.modoVacacional() }));
	/** Los mismos pasos agrupados para las cabeceras de grupo (Personas, Inscripción, Datos adicionales). */
	readonly gruposPasos = computed<GrupoPasosInfo[]>(() => agruparPasos(this.pasosVisibles()));
	/** Subpestañas de «Alumno» con su estado (en la ficha reducida del verano no hay «familia»). */
	readonly subpasosAlumno = computed<SubpasoInfo[]>(() => this.pasosVisibles().find((p) => p.id === 'alumno')?.subpasos ?? []);
	/** Subpestaña abierta de «Alumno»; si ya no existe (ficha reducida) es `datos`. */
	readonly subpasoAlumno = computed<SubpasoAlumno>(() => subpasoValido(this.subpasoElegido(), subpasosVisiblesDe(this.modoVacacional())));
	/** Paso abierto. Si ya no existe (se apagó un familiar) es `alumno`. */
	readonly pasoActual = computed<PasoId>(() =>
		pasoValido(
			this.pasoElegido(),
			this.pasosVisibles().map((p) => p.id),
		),
	);
	readonly haySiguientePaso = computed(() => pasoVecino(this.pasoActual(), this.pasosVisibles().map((p) => p.id), 1) !== null);
	readonly hayPasoAnterior = computed(() => pasoVecino(this.pasoActual(), this.pasosVisibles().map((p) => p.id), -1) !== null);
	// #endregion

	constructor() {
		this.destroyRef.onDestroy(() => (this.destruido = true));
		// Teléfonos ligados: sigue a la familia mientras la persona no los toque. Devuelve los mismos objetos si no hay nada
		// que cambiar, así que no hay bucle. Una ficha de solo lectura no se toca.
		effect(() => {
			const actual = this.model();
			if (this.soloLectura()) return;
			const estado = untracked(this.estadoLigado);
			const r = aplicarSugerencias(actual, estado);
			if (r.estado !== estado) this.estadoLigado.set(r.estado);
			if (r.ficha !== actual) this.model.set(r.ficha);
		});
		// INV-PG34: el domicilio del alumno es la fuente; quien vive con él lo copia. Devuelve el mismo objeto si no hay
		// cambio, así que no hay bucle. Una ficha de solo lectura no se toca.
		effect(() => {
			const actual = this.model();
			if (this.soloLectura()) return;
			const sincronizado = sincronizarDomicilio(actual);
			if (sincronizado !== actual) this.model.set(sincronizado);
		});
	}

	// #region Acciones de familia
	/** «Cuenta con»: enciende o apaga a un familiar. Apagarlo quita su «Vive con» / responsable si apuntaban a él. */
	alternarFamiliar(bloque: BloquePersona): void {
		this.fijarFamiliar(bloque, !this.model().familiaresActivos[bloque]);
	}

	fijarFamiliar(bloque: BloquePersona, activo: boolean): void {
		if (this.soloLectura()) return;
		this.model.update((m) => fijarFamiliar(m, bloque, activo));
	}

	/** «Vive con»: marca o desmarca un rol (selección múltiple). Un rol sin su familiar activo se ignora. */
	alternarViveCon(rol: FichaRolFamiliar): void {
		if (this.soloLectura()) return;
		this.model.update((m) => alternarViveCon(m, rol));
	}

	/** Responsable económico: marca o desmarca un rol (selección múltiple). Un rol sin su familiar activo se ignora. */
	alternarResponsable(rol: FichaRolFamiliar): void {
		if (this.soloLectura()) return;
		this.model.update((m) => alternarResponsable(m, rol));
	}

	/** Botón «Mostrar ficha completa» del modo vacacional. */
	mostrarCompleta(): void {
		this.mostrarFichaCompleta.set(true);
	}

	/** Vuelve a la versión reducida; no borra nada de lo escrito (solo lo oculta). */
	ocultarCompleta(): void {
		this.mostrarFichaCompleta.set(false);
	}
	// #endregion

	// #region Pasos
	/** Ir a cualquier paso visible, sin orden obligatorio. Un paso que no existe se ignora. */
	irAPaso(paso: PasoId): void {
		if (this.pasosVisibles().some((p) => p.id === paso)) this.pasoElegido.set(paso);
	}

	siguientePaso(): void {
		const siguiente = pasoVecino(this.pasoActual(), this.pasosVisibles().map((p) => p.id), 1);
		if (siguiente !== null) this.pasoElegido.set(siguiente);
	}

	pasoAnterior(): void {
		const anterior = pasoVecino(this.pasoActual(), this.pasosVisibles().map((p) => p.id), -1);
		if (anterior !== null) this.pasoElegido.set(anterior);
	}

	/** Abre una subpestaña de «Alumno» (y el paso «alumno»). Una subpestaña que no existe en este modo se ignora. */
	irASubpaso(subpaso: SubpasoAlumno): void {
		if (!this.subpasosAlumno().some((s) => s.id === subpaso)) return;
		this.irAPaso('alumno');
		this.subpasoElegido.set(subpaso);
	}

	/** Lleva al paso (y subpestaña) de un dato que falta y lo devuelve, para que la pantalla enfoque su campo. */
	irAFalta(item: ItemFalta): ItemFalta {
		this.irAPaso(item.paso);
		if (item.subpaso !== null) this.irASubpaso(item.subpaso);
		return item;
	}

	/** Lleva al primer dato necesario que falta y lo devuelve (para enfocar su campo); `null` si no falta ninguno. */
	irAlSiguienteNecesario(): ItemFalta | null {
		const item = this.siguienteNecesario();
		return item === null ? null : this.irAFalta(item);
	}
	// #endregion

	// #region Carga
	iniciarNueva(): void {
		this.aplicar(null, fichaVacia(new Date()));
		this.cargarGrados();
		this.cargarSedes();
		void this.sugerirPeriodo();
	}

	/**
	 * Pide el periodo vigente y lo preselecciona en la ficha nueva. Silencioso: si falla, tarda o el BE aún no lo tiene, la
	 * ficha sigue en «Regular». No pisa lo que la persona ya cambió ni una ficha distinta que se abrió mientras tanto.
	 */
	private async sugerirPeriodo(): Promise<void> {
		const generacion = this.generacion;
		let vigente: FichaPeriodoVigente;
		try {
			vigente = await firstValueFrom(this.api.periodoVigente().pipe(timeout(PERIODO_VIGENTE_TIMEOUT_MS)));
		} catch {
			return;
		}
		const valido = vigente?.periodo === 'VERANO' || vigente?.periodo === 'REGULAR';
		if (!valido || this.destruido || generacion !== this.generacion || !this.esNueva()) return;
		this.periodoSugerido.set(vigente);
		if (vigente.periodo === this.model().periodo || this.model().periodo !== this.periodoBase) return;
		// Si la persona ya escribió algo, la pantalla no cambia sola de modo (Regular ↔ Verano oculta pasos): queda la sugerencia.
		if (this.haySinGuardar()) return;
		this.periodoBase = vigente.periodo;
		this.model.update((m) => ({ ...m, periodo: vigente.periodo }));
		// Preseleccionar no es una edición de la persona: una ficha intacta sigue sin «cambios sin guardar».
		this.base.set(JSON.stringify(this.model()));
	}

	async cargar(id: number): Promise<void> {
		this.cargando.set(true);
		this.errorCarga.set(false);
		this.cargarGrados();
		this.cargarSedes();
		try {
			this.aplicarDetalle(await firstValueFrom(this.api.detalle(id)));
		} catch (err) {
			logger.error('[FichaFormFacade] Error al cargar la ficha', (err as ErrorHttpGuardar).status);
			this.errorCarga.set(true);
		} finally {
			this.cargando.set(false);
		}
	}

	private cargarSedes(): void {
		if (this.sedes().length > 0) return;
		this.errorSedes.set(false);
		// La sede es opcional al guardar: si la lista no carga, la ficha se guarda igual.
		this.api
			.sedes()
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (lista) => this.sedes.set(lista),
				error: () => this.errorSedes.set(true),
			});
	}

	private cargarGrados(): void {
		if (this.grados().length > 0) return;
		this.errorGrados.set(false);
		// Un grado es opcional: si la lista no carga (p. ej. sin `GRADOS_VIEW`) la ficha se guarda igual.
		this.gradosService
			.getGrados()
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (lista) => this.grados.set(lista.map((g) => ({ id: g.id, nombre: g.nombre }))),
				error: () => this.errorGrados.set(true),
			});
	}
	// #endregion

	// #region Guardar
	async guardar(): Promise<ResultadoGuardado> {
		if (this.guardando()) return { tipo: 'ocupado' };
		this.intentoGuardar.set(true);
		this.errorGuardado.set(null);
		if (Object.keys(this.errores()).length > 0) {
			// El error puede estar en un bloque oculto por el modo vacacional: se abre la ficha completa para que se vea.
			if (this.modoVacacional()) this.mostrarCompleta();
			return { tipo: 'invalido' };
		}

		this.guardando.set(true);
		const idPrevio = this.id();
		try {
			const payload = fichaAPayload(sincronizarDomicilio(this.model()), this.detalle()?.rowVersion ?? null);
			const resultado = await firstValueFrom(
				idPrevio === null ? this.api.crear(payload) : this.api.actualizar(idPrevio, payload),
			);
			this.aplicarDetalle(resultado.ficha);
			this.advertencias.set(resultado.advertencias);
			this.intentoGuardar.set(false);
			return { tipo: idPrevio === null ? 'creada' : 'actualizada', id: resultado.ficha.id };
		} catch (err) {
			logger.error('[FichaFormFacade] Error al guardar la ficha', (err as ErrorHttpGuardar).status);
			this.errorGuardado.set(clasificarErrorGuardado(err as ErrorHttpGuardar));
			return { tipo: 'error' };
		} finally {
			this.guardando.set(false);
		}
	}

	/** Una ficha descartada vuelve a «en proceso»; el servidor rechaza si su DNI ya es de un estudiante activo. */
	async reabrir(): Promise<void> {
		const id = this.id();
		if (id === null || this.guardando()) return;
		this.guardando.set(true);
		this.errorGuardado.set(null);
		try {
			this.aplicarDetalle(await firstValueFrom(this.api.reabrir(id)));
		} catch (err) {
			logger.error('[FichaFormFacade] Error al reabrir la ficha', (err as ErrorHttpGuardar).status);
			this.errorGuardado.set(clasificarErrorGuardado(err as ErrorHttpGuardar));
		} finally {
			this.guardando.set(false);
		}
	}

	/** Tras un conflicto: vuelve a leer la ficha del servidor y descarta lo escrito (la persona lo decidió). */
	async recargar(): Promise<void> {
		const id = this.id();
		if (id === null) return;
		this.errorGuardado.set(null);
		await this.cargar(id);
	}
	// #endregion

	// #region Persona por documento
	/**
	 * Busca a la persona por tipo + número exactos y rellena lo que ya se conoce. No pisa lo escrito; los datos que
	 * difieren se marcan con `diferencias` y solo se actualizan si se confirma (INV-PG20).
	 */
	async buscarPersona(bloque: BloquePersona): Promise<void> {
		if (this.buscandoPersona() !== null) return;
		const persona = this.model()[bloque];
		const numero = documentoNormalizado(persona.documentoNumero);
		this.mensajePersona.set(null);
		if (numero === '') {
			this.mensajePersona.set({ bloque, texto: 'Escribe el número de documento para buscar.' });
			return;
		}
		if (errorDeDocumento(persona.documentoTipo, numero)) {
			this.mensajePersona.set({ bloque, texto: 'Revisa el documento antes de buscar.' });
			return;
		}
		this.buscandoPersona.set(bloque);
		try {
			const hallada = await firstValueFrom(this.api.personaPorDocumento(persona.documentoTipo, numero));
			if (!hallada) {
				this.quitarGuardada(bloque);
				this.mensajePersona.set({ bloque, texto: 'No hay nadie guardado con ese documento: se registrará como persona nueva.' });
				return;
			}
			this.guardadas.update((g) => ({ ...g, [bloque]: hallada.persona }));
			this.model.update((m) => ({ ...m, [bloque]: rellenarVacios(m[bloque], hallada.persona) }));
			const n = hallada.fichas.length;
			this.mensajePersona.set({
				bloque,
				texto: `Se rellenó lo que ya se conocía. Figura en ${n} ${n === 1 ? 'ficha' : 'fichas'}.`,
			});
		} catch (err) {
			logger.error('[FichaFormFacade] Error al buscar la persona', (err as ErrorHttpGuardar).status);
			this.mensajePersona.set({ bloque, texto: 'No se pudo buscar la persona. Intenta de nuevo.' });
		} finally {
			this.buscandoPersona.set(null);
		}
	}

	private quitarGuardada(bloque: BloquePersona): void {
		this.guardadas.update((g) => {
			const resto = { ...g };
			delete resto[bloque];
			return resto;
		});
	}
	// #endregion

	private aplicarDetalle(d: FichaDetalle): void {
		this.aplicar(d, fichaDesdeDetalle(d));
	}

	private aplicar(detalle: FichaDetalle | null, cargados: FichaForm): void {
		// Se sincroniza el domicilio ANTES de fijar la base (una ficha cargada no debe nacer con «cambios sin guardar») y se
		// limpian los roles de familiares no activos (la pantalla no los ofrece, así que no se podrían desmarcar).
		const valores = ajustarFamilia(cargados);
		this.generacion++;
		this.periodoBase = valores.periodo;
		this.periodoSugerido.set(null);
		this.pasoElegido.set(PASO_INICIAL);
		this.subpasoElegido.set(SUBPASO_INICIAL);
		// Una ficha guardada no se pisa: los teléfonos solo siguen a la familia si ya coinciden con ella.
		this.estadoLigado.set(detalle === null ? estadoLigadoInicial() : estadoLigadoDeFichaGuardada(valores));
		this.detalle.set(detalle);
		this.model.set(valores);
		this.dni.reiniciar(valores);
		this.base.set(JSON.stringify(valores));
		// Una ficha nueva en verano parte reducida; una cargada con datos fuera de esa lista se abre completa.
		this.mostrarFichaCompleta.set(detalle !== null && tieneDatosFueraDeVacacional(valores));
		this.guardadas.set({});
		this.mensajePersona.set(null);
		this.errorGuardado.set(null);
		this.advertencias.set([]);
		this.intentoGuardar.set(false);
	}
}
