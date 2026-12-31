/* eslint-disable max-lines -- Razón: facade único de la ficha (carga, guardado, familia, pasos, teléfonos ligados, resumen y búsqueda de personas); la lógica pura ya vive en ficha-form.{familia,pasos,resumen,telefonos,validation,payload}.ts y partir el facade más fragmentaría el estado compartido (signals) sin ganancia real. */
// #region Imports
import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { disabled, form } from '@angular/forms/signals';
import { firstValueFrom, timeout } from 'rxjs';

import { logger, showBlobInWindowOrDownload } from '@core/helpers';
import type { AdvertenciaFicha, FichaDetalle, FichaPeriodo, FichaPeriodoVigente, FichaRolFamiliar, HermanoSugerido, PersonaFichaDetalle, SedeFicha } from '@data/models';
import { GradosService } from '@features/intranet/pages/admin/cursos/services';
import { FichasApiService } from '../services/fichas-api.service';
import { errorDeAdjunto } from './ficha-form.adjunto';
import { type BloqueConsulta, CAMPOS_DNI } from './ficha-dni.logic';
import { FichaDniAutocompletar } from './ficha-dni-autocompletar';
import { diferenciasPersona, rellenarVacios } from './ficha-form.diff';
import { type ErrorGuardado, type ErrorHttpGuardar, clasificarErrorGuardado, mensajeDeErrorAdjunto } from './ficha-form.errores';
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
import { BLOQUES_PERSONA, type BloquePersona, type FichaForm, fichaDesdeDetalle, fichaHermana, fichaVacia, gentilicioDePais } from './ficha-form.model';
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
 * - Campo ligado: «Preguntar por» ← responsables económicos (nombra a todos), hasta que la persona lo edita a mano
 *   (`vinculos` dice a quién sigue). El teléfono es UNO, el del apoderado, y no sigue a nadie (xrepo-131 F10).
 * - Una ficha, dos pestañas (xrepo-131 F10): «Regular» y «Verano» son dos fichas del servidor (una fila por periodo) de las
 *   que el facade tiene abierta UNA (`cambiarPestana` abre la otra: la lee fresca —nunca una copia vieja, por el
 *   `rowVersion`— o, si no existe, la arma con los datos compartidos y se crea al guardar). Ninguna bloquea a la otra.
 * - Adjunto de la necesidad educativa especial: se sube al elegirlo si la ficha ya existe y tiene la casilla guardada; si no,
 *   queda en cola y se sube tras el primer guardado exitoso (`adjuntoPendiente`).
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

	// #region Pestañas Regular / Verano y adjunto (xrepo-131 F10)
	/** Pestaña abierta (el periodo de la ficha en pantalla). */
	readonly pestanaActual = computed<FichaPeriodo>(() => this.model().periodo);
	/** Se está abriendo la otra pestaña (lectura o creación en curso). */
	readonly cambiandoPestana = signal(false);
	/**
	 * Id de la ficha de la otra pestaña cuando la de esta aún no existe: la que se usó para precargarla. Sirve para volver a ella
	 * sin buscarla otra vez. `null` en una ficha guardada o en blanco.
	 */
	readonly hermanaId = signal<number | null>(null);
	/** Archivo elegido que espera el primer guardado de la ficha para subirse. */
	readonly adjuntoPendiente = signal<File | null>(null);
	readonly adjuntoOcupado = signal(false);
	readonly errorAdjunto = signal<string | null>(null);
	/** Nombre del adjunto ya guardado en el servidor (`null` = sin adjunto). */
	readonly adjuntoGuardado = computed(() => this.detalle()?.necesidadEspecialAdjuntoNombre ?? null);
	/** Lo que se muestra: el archivo en cola o, si no hay, el guardado. */
	readonly adjuntoNombre = computed(() => this.adjuntoPendiente()?.name ?? this.adjuntoGuardado());
	// #endregion

	readonly hermanosSugeridos = computed<HermanoSugerido[]>(() => this.detalle()?.hermanosSugeridos ?? []);

	readonly errores = computed(() => validarFicha(this.model()));
	/** Errores a la vista: ninguno hasta que se intenta guardar, para no gritar mientras se copia del papel. */
	readonly erroresVisibles = computed(() => (this.intentoGuardar() ? this.errores() : {}));
	readonly falta = computed(() => faltaParaPromover(this.model()));
	readonly haySinGuardar = computed(() => JSON.stringify(this.model()) !== this.base() || this.adjuntoPendiente() !== null);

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
	/** Último país visto: cuando cambia por una elección de la persona, la nacionalidad se rellena con su gentilicio. */
	private paisVisto = this.model().paisNacimiento;

	private readonly estadoLigado = signal<EstadoLigado>(estadoLigadoInicial());
	/** De quién viene el valor actual de cada campo ligado: `'Madre'`, `'Padre'`, `'Apoderado'` o `null` (escrito a mano o sin vínculo). */
	readonly vinculos = computed<Readonly<Record<CampoLigado, VinculoPersona | null>>>(() => vinculosDe(this.model(), this.estadoLigado()));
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
		// País → nacionalidad (xrepo-131 F10): al cambiar el país, la nacionalidad pasa a su gentilicio. Un país fuera de la lista
		// (texto libre antiguo) no la toca. Abrir una ficha no dispara esto: `aplicar` fija `paisVisto` antes.
		effect(() => {
			const pais = this.model().paisNacimiento;
			if (pais === untracked(() => this.paisVisto)) return;
			this.paisVisto = pais;
			if (untracked(this.soloLectura)) return;
			const gentilicio = gentilicioDePais(pais);
			if (gentilicio !== null && untracked(this.model).nacionalidad !== gentilicio) this.model.update((m) => ({ ...m, nacionalidad: gentilicio }));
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

	// #region Pestañas Regular / Verano
	/**
	 * Abre la pestaña del otro periodo. Quien llama ya resolvió los cambios sin guardar (se guardan o se descartan: lo que quede
	 * escrito sin guardar NO pasa a la otra pestaña, que parte de lo guardado).
	 * - Ficha en blanco: la pestaña solo fija el periodo de la ficha que se va a crear.
	 * - Ficha de un alumno: `POST estudiantes/{id}` (idempotente; el servidor la precarga si no existía).
	 * - Postulante: busca la ficha del mismo año y periodo por DNI (o nombre); si existe la lee fresca, si no arma la nueva con
	 *   los datos compartidos y se crea al guardar.
	 * Devuelve `false` si no se pudo abrir (queda en la pestaña actual y `errorGuardado` lo dice).
	 */
	async cambiarPestana(periodo: FichaPeriodo): Promise<boolean> {
		if (periodo === this.model().periodo || this.cambiandoPestana() || this.guardando()) return false;
		const actual = this.detalle();
		const hermanaId = this.hermanaId();
		if (actual === null && hermanaId === null) {
			const limpia = !this.haySinGuardar();
			this.model.update((m) => ({ ...m, periodo }));
			this.periodoBase = periodo;
			if (limpia) this.base.set(JSON.stringify(this.model()));
			return true;
		}
		this.cambiandoPestana.set(true);
		this.errorGuardado.set(null);
		try {
			const encontrada = actual === null ? await firstValueFrom(this.api.detalle(hermanaId as number)) : await this.leerHermana(actual, periodo);
			if (encontrada !== null) this.aplicarDetalle(encontrada);
			else if (actual !== null) this.aplicar(null, fichaHermana(fichaDesdeDetalle(actual), periodo, new Date()), actual.id);
			return true;
		} catch (err) {
			logger.error('[FichaFormFacade] Error al abrir la otra pestaña', (err as ErrorHttpGuardar).status);
			this.errorGuardado.set(clasificarErrorGuardado(err as ErrorHttpGuardar));
			return false;
		} finally {
			this.cambiandoPestana.set(false);
		}
	}

	/** Ficha del otro periodo (siempre leída del servidor); `null` si aún no existe. */
	private async leerHermana(origen: FichaDetalle, periodo: FichaPeriodo): Promise<FichaDetalle | null> {
		if ((origen.estudianteId ?? null) !== null) return firstValueFrom(this.api.abrirDeAlumno(origen.estudianteId as number, origen.anio, periodo));
		const documento = documentoNormalizado(origen.documentoNumero ?? '');
		const nombre = `${origen.apellidoPaterno}${origen.apellidoMaterno ? ` ${origen.apellidoMaterno}` : ''}, ${origen.nombres}`.toLowerCase();
		const lista = await firstValueFrom(this.api.listar({ anio: origen.anio, periodo, buscar: documento !== '' ? documento : nombre, page: 1, pageSize: 100 }));
		const mismo = lista.data.find((i) => (documento !== '' ? documentoNormalizado(i.documentoNumero ?? '') === documento : i.nombreCompleto.toLowerCase() === nombre));
		return mismo ? firstValueFrom(this.api.detalle(mismo.id)) : null;
	}
	// #endregion

	// #region Adjunto de la necesidad educativa especial
	/**
	 * Elige el documento. Se valida tipo y tamaño aquí (el servidor decide igual). Con la ficha guardada y su casilla ya guardada
	 * se sube al instante; si no, queda en cola hasta el primer guardado exitoso.
	 */
	async elegirAdjunto(archivo: File): Promise<void> {
		if (this.soloLectura() || this.adjuntoOcupado()) return;
		const error = errorDeAdjunto(archivo);
		this.errorAdjunto.set(error);
		if (error !== null) return;
		const id = this.id();
		if (id === null || this.detalle()?.tieneNecesidadEspecial !== true) {
			this.adjuntoPendiente.set(archivo);
			return;
		}
		this.adjuntoOcupado.set(true);
		try {
			this.detalle.set(await firstValueFrom(this.api.subirAdjuntoNee(id, archivo)));
			this.adjuntoPendiente.set(null);
		} catch (err) {
			logger.error('[FichaFormFacade] Error al subir el adjunto', (err as ErrorHttpGuardar).status);
			this.errorAdjunto.set(mensajeDeErrorAdjunto(err as ErrorHttpGuardar));
		} finally {
			this.adjuntoOcupado.set(false);
		}
	}

	/** «Quitar»: descarta el archivo en cola o borra el guardado en el servidor (quien llama ya confirmó). */
	async quitarAdjunto(): Promise<void> {
		if (this.soloLectura() || this.adjuntoOcupado()) return;
		this.errorAdjunto.set(null);
		if (this.adjuntoPendiente() !== null) {
			this.adjuntoPendiente.set(null);
			return;
		}
		const id = this.id();
		if (id === null || this.adjuntoGuardado() === null) return;
		this.adjuntoOcupado.set(true);
		try {
			this.detalle.set(await firstValueFrom(this.api.quitarAdjuntoNee(id)));
		} catch (err) {
			logger.error('[FichaFormFacade] Error al quitar el adjunto', (err as ErrorHttpGuardar).status);
			this.errorAdjunto.set(mensajeDeErrorAdjunto(err as ErrorHttpGuardar));
		} finally {
			this.adjuntoOcupado.set(false);
		}
	}

	/** «Descargar»: el archivo guardado, con la sesión (GET autenticado → blob). Mismo patrón que el PDF de la ficha. */
	async descargarAdjunto(): Promise<void> {
		const id = this.id();
		const nombre = this.adjuntoGuardado();
		if (id === null || nombre === null || this.adjuntoOcupado()) return;
		this.adjuntoOcupado.set(true);
		this.errorAdjunto.set(null);
		// La pestaña se abre aquí, todavía dentro del clic: tras la espera de la red el navegador ya la bloquearía.
		const ventana = window.open('', '_blank');
		try {
			showBlobInWindowOrDownload(ventana, await firstValueFrom(this.api.descargarAdjuntoNee(id)), nombre);
		} catch (err) {
			ventana?.close();
			logger.error('[FichaFormFacade] Error al descargar el adjunto', (err as ErrorHttpGuardar).status);
			this.errorAdjunto.set(mensajeDeErrorAdjunto(err as ErrorHttpGuardar));
		} finally {
			this.adjuntoOcupado.set(false);
		}
	}

	/** Sube el archivo en cola tras guardar. Un fallo no deshace el guardado: el archivo sigue en cola y se avisa. */
	private async subirPendiente(id: number, archivo: File): Promise<void> {
		try {
			this.detalle.set(await firstValueFrom(this.api.subirAdjuntoNee(id, archivo)));
		} catch (err) {
			logger.error('[FichaFormFacade] Error al subir el adjunto en cola', (err as ErrorHttpGuardar).status);
			this.errorAdjunto.set(mensajeDeErrorAdjunto(err as ErrorHttpGuardar));
			this.adjuntoPendiente.set(archivo);
		}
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
				next: (lista) => {
					this.sedes.set(lista);
					this.preseleccionarSedePrincipal();
				},
				error: () => this.errorSedes.set(true),
			});
	}

	/** La sede principal que informa el servidor (`esPrincipal`); `null` si no hay una configurada. */
	private sedePrincipalId(): number | null {
		return this.sedes().find((s) => s.esPrincipal)?.id ?? null;
	}

	/**
	 * Las sedes llegan después de abrir la ficha nueva: se preselecciona la principal para que se vea su nombre real. Solo si la
	 * ficha no está guardada y no eligió sede; si no tenía cambios sin guardar, la preselección tampoco los crea.
	 */
	private preseleccionarSedePrincipal(): void {
		const actual = this.model();
		const principal = this.sedePrincipalId();
		if (this.detalle() !== null || actual.sedeId !== null || principal === null) return;
		const sinCambios = JSON.stringify(actual) === this.base();
		const nuevo = { ...actual, sedeId: principal };
		this.model.set(nuevo);
		if (sinCambios) this.base.set(JSON.stringify(nuevo));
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
			// Un archivo en cola solo sigue si la casilla quedó marcada: sin ella no hay a qué adjuntarlo.
			const enCola = payload.tieneNecesidadEspecial ? this.adjuntoPendiente() : null;
			const resultado = await firstValueFrom(
				idPrevio === null ? this.api.crear(payload) : this.api.actualizar(idPrevio, payload),
			);
			this.aplicarDetalle(resultado.ficha);
			this.advertencias.set(resultado.advertencias);
			this.intentoGuardar.set(false);
			if (enCola !== null && resultado.ficha.tieneNecesidadEspecial) await this.subirPendiente(resultado.ficha.id, enCola);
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

	/** `hermanaId`: ficha ya guardada de la otra pestaña de la que parte una ficha nueva (ver `hermanaId`). */
	private aplicar(detalle: FichaDetalle | null, cargados: FichaForm, hermanaId: number | null = null): void {
		// Se sincroniza el domicilio ANTES de fijar la base (una ficha cargada no debe nacer con «cambios sin guardar») y se
		// limpian los roles de familiares no activos (la pantalla no los ofrece, así que no se podrían desmarcar).
		const principal = this.sedePrincipalId();
		const valores = ajustarFamilia(detalle === null && cargados.sedeId === null && principal !== null ? { ...cargados, sedeId: principal } : cargados);
		this.generacion++;
		this.periodoBase = valores.periodo;
		this.paisVisto = valores.paisNacimiento;
		this.hermanaId.set(hermanaId);
		this.adjuntoPendiente.set(null);
		this.errorAdjunto.set(null);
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
		this.mostrarFichaCompleta.set((detalle !== null || hermanaId !== null) && tieneDatosFueraDeVacacional(valores));
		this.guardadas.set({});
		this.mensajePersona.set(null);
		this.errorGuardado.set(null);
		this.advertencias.set([]);
		this.intentoGuardar.set(false);
	}
}
