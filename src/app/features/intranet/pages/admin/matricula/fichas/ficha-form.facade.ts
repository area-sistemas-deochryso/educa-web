// #region Imports
import { DestroyRef, Injectable, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { disabled, form } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';

import { logger } from '@core/helpers';
import type { AdvertenciaFicha, FichaDetalle, FichaViveConRol, HermanoSugerido, PersonaFichaDetalle, SedeFicha } from '@data/models';
import { GradosService } from '@features/intranet/pages/admin/cursos/services';
import { FichasApiService } from '../services/fichas-api.service';
import { diferenciasPersona, rellenarVacios } from './ficha-form.diff';
import { type ErrorGuardado, type ErrorHttpGuardar, clasificarErrorGuardado } from './ficha-form.errores';
import {
	type ResponsableRolForm,
	bloquesActivos,
	bloquesConDomicilioDelAlumno,
	fijarFamiliar,
	fijarResponsable,
	fijarViveCon,
	opcionesResponsable,
	opcionesViveCon,
	sincronizarDomicilio,
} from './ficha-form.familia';
import { type BloquePersona, type FichaForm, fichaDesdeDetalle, fichaVacia } from './ficha-form.model';
import { documentoNormalizado, fichaAPayload } from './ficha-form.payload';
import { tieneDatosFueraDeVacacional } from './ficha-form.vacacional';
import { errorDeDocumento, faltaParaPromover, validarFicha } from './ficha-form.validation';
// #endregion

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
 * - Familia (xrepo-131): «Cuenta con» (`alternarFamiliar`), «Vive con» (`elegirViveCon`) y responsable (`elegirResponsable`)
 *   solo ofrecen opciones coherentes. Quien vive con el alumno comparte su domicilio (INV-PG34): un `effect` lo copia al
 *   cambiar el domicilio del alumno, y `guardar` lo iguala otra vez por si el efecto no corrió.
 * - Modo vacacional: periodo VERANO muestra la ficha reducida hasta `mostrarCompleta()`.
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
	/** Periodo VERANO (lo elige la persona con el selector de periodo; la detección por fecha es de una fase posterior). */
	readonly esVerano = computed(() => this.model().periodo === 'VERANO');
	/** Ficha reducida del verano: solo lo que se pide en mostrador. `mostrarCompleta()` la expande. */
	readonly modoVacacional = computed(() => this.esVerano() && !this.mostrarFichaCompleta());
	/** «Cuenta con»: qué familiares trae la ficha. Solo esos bloques se muestran. */
	readonly familiaresActivos = computed(() => this.model().familiaresActivos);
	/** Familiares activos, en el orden del papel (`padre`, `madre`, `apoderado`): los bloques a pintar. */
	readonly bloquesFamiliares = computed<BloquePersona[]>(() => bloquesActivos(this.model()));
	/** «Vive con»: solo las opciones cuyos familiares están activos (`AMBOS` exige padre y madre). */
	readonly opcionesViveCon = computed<FichaViveConRol[]>(() => opcionesViveCon(this.model()));
	/** Responsable económico: solo entre los familiares activos. */
	readonly opcionesResponsable = computed<ResponsableRolForm[]>(() => opcionesResponsable(this.model()));
	/** Bloques cuyo domicilio es el del alumno (no editable ahí): los de «Vive con». */
	readonly bloquesMismoDomicilio = computed<BloquePersona[]>(() => bloquesConDomicilioDelAlumno(this.model()));
	/** `true` si ese familiar vive con el alumno: se muestra «mismo domicilio que el alumno» en vez de sus campos. */
	readonly comparteDomicilio = computed<Readonly<Record<BloquePersona, boolean>>>(() => {
		const bloques = this.bloquesMismoDomicilio();
		return { padre: bloques.includes('padre'), madre: bloques.includes('madre'), apoderado: bloques.includes('apoderado') };
	});
	// #endregion

	constructor() {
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

	/** «Vive con»: elegir de nuevo la opción activa la quita. Una opción sin sus familiares activos se ignora. */
	elegirViveCon(rol: FichaViveConRol | null): void {
		if (this.soloLectura()) return;
		this.model.update((m) => fijarViveCon(m, m.viveConRol === rol ? null : rol));
	}

	/** Responsable económico: elegir de nuevo el activo lo quita. Solo entre los familiares activos. */
	elegirResponsable(rol: ResponsableRolForm | null): void {
		if (this.soloLectura()) return;
		this.model.update((m) => fijarResponsable(m, m.responsableRol === rol ? null : rol));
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

	// #region Carga
	iniciarNueva(): void {
		this.aplicar(null, fichaVacia(new Date()));
		this.cargarGrados();
		this.cargarSedes();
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
		// Se sincroniza el domicilio ANTES de fijar la base: una ficha cargada no debe nacer con «cambios sin guardar».
		const valores = sincronizarDomicilio(cargados);
		this.detalle.set(detalle);
		this.model.set(valores);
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
