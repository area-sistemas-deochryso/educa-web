// #region Imports
import { type DestroyRef, type Signal, type WritableSignal, computed, effect, signal, untracked } from '@angular/core';
import { type Observable, firstValueFrom } from 'rxjs';

import { logger } from '@core/helpers';
import type { ConsultaDniDatos, ConsultaDniResultado } from '@data/models';
import {
	BLOQUES_CONSULTA,
	type BloqueConsulta,
	type BloqueoDni,
	CAMPOS_DNI,
	type CampoDni,
	MENSAJE_NO_DISPONIBLE,
	type ValoresDni,
	aplicarConsulta,
	dniConsultable,
	mensajeDeConsulta,
} from './ficha-dni.logic';
import type { ErrorHttpGuardar } from './ficha-form.errores';
import type { FichaForm } from './ficha-form.model';
// #endregion

/** Espera tras completar el DNI antes de consultar: una corrección inmediata del último dígito no gasta cuota. */
export const ESPERA_CONSULTA_DNI_MS = 600;

const SIN_CAMPOS: ReadonlySet<CampoDni> = new Set<CampoDni>();

/** Solo los tres campos que la consulta conoce: no se arrastra nada más de un objeto más grande. */
function soloNombres(v: ValoresDni): ValoresDni {
	return { nombres: v.nombres, apellidoPaterno: v.apellidoPaterno, apellidoMaterno: v.apellidoMaterno };
}

/**
 * Autocompletar por DNI (xrepo-130): observa los documentos del formulario y consulta al backend (que decide sistema,
 * cache o proveedor y lleva la cuota; el cliente no cuenta nada).
 * - Origen `SISTEMA` (persona ya guardada, sin verificar): rellena solo lo vacío; nada se bloquea.
 * - Otro origen (verificado): pisa nombres y apellidos con lo que trajo la fuente y los bloquea; «Corregir» los libera.
 * - Cambiar el DNI de un bloque verificado vacía lo bloqueado, lo libera y vuelve a consultar con el DNI nuevo.
 * El bloqueo dura la sesión (se vacía al cargar o crear una ficha). Cupo agotado y fuente caída dejan un aviso
 * informativo; nada bloquea el guardado ni aconseja reintentar. Nunca se registra el número ni lo devuelto. Debe
 * crearse en contexto de inyección (usa `effect`).
 */
export class FichaDniAutocompletar {
	/** Campos verificados por bloque, con el DNI al que pertenece cada verificación. */
	private readonly bloqueos = signal<Partial<Record<BloqueConsulta, BloqueoDni>>>({});
	/** Aviso informativo de la última consulta por bloque (cupo agotado o fuente caída). Vacío = nada que decir. */
	readonly mensajes = signal<Partial<Record<BloqueConsulta, string>>>({});
	readonly consultando = signal<readonly BloqueConsulta[]>([]);
	/** Último DNI ya consultado (o cargado con la ficha) por bloque: el mismo número no se vuelve a consultar. */
	private readonly consultado = new Map<BloqueConsulta, string>();
	private readonly esperas = new Map<BloqueConsulta, ReturnType<typeof setTimeout>>();
	/** Cada carga o ficha nueva la incrementa: una respuesta de la ficha anterior se descarta. */
	private epoca = 0;

	/** Campos bloqueados por bloque, para que las plantillas muestren «verificado» y «Corregir». */
	readonly bloqueados = computed<Readonly<Record<BloqueConsulta, ReadonlySet<CampoDni>>>>(() => {
		const b = this.bloqueos();
		const de = (bloque: BloqueConsulta): ReadonlySet<CampoDni> => {
			const bloqueo = b[bloque];
			return bloqueo ? new Set(bloqueo.campos) : SIN_CAMPOS;
		};
		return { postulante: de('postulante'), padre: de('padre'), madre: de('madre'), apoderado: de('apoderado') };
	});

	constructor(
		private readonly model: WritableSignal<FichaForm>,
		private readonly soloLectura: Signal<boolean>,
		private readonly consultar: (numero: string) => Observable<ConsultaDniResultado>,
		destroyRef: DestroyRef,
	) {
		// Observa los documentos: la consulta nace de escribirlos, no de un botón.
		effect(() => {
			const m = this.model();
			const lectura = this.soloLectura();
			for (const bloque of BLOQUES_CONSULTA) {
				const origen = bloque === 'postulante' ? m : m[bloque];
				const activo = bloque === 'postulante' || m.familiaresActivos[bloque];
				const numero = activo ? dniConsultable(origen.documentoTipo, origen.documentoNumero) : null;
				untracked(() => {
					this.revisarBloqueo(bloque, activo, numero);
					this.programar(bloque, lectura ? null : numero);
				});
			}
		});
		destroyRef.onDestroy(() => this.cancelarEsperas());
	}

	/** `true` si ese campo está verificado por la consulta (la facade lo usa en las reglas `disabled` del formulario). */
	bloqueado(bloque: BloqueConsulta, campo: CampoDni): boolean {
		return this.bloqueos()[bloque]?.campos.includes(campo) ?? false;
	}

	/** «Corregir»: libera los campos del bloque con sus valores actuales. El mismo DNI no se vuelve a consultar. */
	corregir(bloque: BloqueConsulta): void {
		if (this.soloLectura() || !this.bloqueos()[bloque]) return;
		this.quitarBloqueo(bloque);
	}

	/** Lo que llega ya cargado (nueva o guardada) no se consulta: sus DNI cuentan como ya consultados y nada nace bloqueado. */
	reiniciar(valores: FichaForm): void {
		this.epoca++;
		this.cancelarEsperas();
		this.consultado.clear();
		for (const bloque of BLOQUES_CONSULTA) {
			const origen = bloque === 'postulante' ? valores : valores[bloque];
			const numero = dniConsultable(origen.documentoTipo, origen.documentoNumero);
			if (numero !== null) this.consultado.set(bloque, numero);
		}
		this.bloqueos.set({});
		this.mensajes.set({});
	}

	/** Consulta el DNI y aplica el resultado. «Sin dato» y «deshabilitado» no dicen nada. */
	async consultarDni(bloque: BloqueConsulta, numero: string): Promise<void> {
		this.esperas.delete(bloque);
		this.consultado.set(bloque, numero);
		const epoca = this.epoca;
		this.consultando.update((l) => [...l, bloque]);
		try {
			const r = await firstValueFrom(this.consultar(numero));
			// El número o la ficha cambiaron mientras esperaba: el resultado ya no es de lo que hay en pantalla.
			if (epoca !== this.epoca || this.numeroActual(bloque) !== numero) return;
			const texto = mensajeDeConsulta(r);
			if (texto) this.fijarMensaje(bloque, texto);
			if (r.estado === 'ENCONTRADO' && r.datos) this.aplicar(bloque, numero, r.datos, r.origen);
		} catch (err) {
			logger.error('[FichaFormFacade] Error al consultar el DNI', (err as ErrorHttpGuardar).status);
			if (epoca === this.epoca && this.numeroActual(bloque) === numero) this.fijarMensaje(bloque, MENSAJE_NO_DISPONIBLE);
		} finally {
			this.consultando.update((l) => l.filter((b) => b !== bloque));
		}
	}

	/** Agenda la consulta de un DNI completo; un número ya consultado, incompleto o de otro tipo no consulta nada. */
	private programar(bloque: BloqueConsulta, numero: string | null): void {
		this.cancelarEspera(bloque);
		if (numero === null) {
			this.quitarMensaje(bloque);
			return;
		}
		if (this.consultado.get(bloque) === numero) return;
		this.quitarMensaje(bloque);
		this.esperas.set(bloque, setTimeout(() => void this.consultarDni(bloque, numero), ESPERA_CONSULTA_DNI_MS));
	}

	/**
	 * Un bloque verificado deja de serlo si su DNI cambia: se vacía lo que la consulta había puesto, se libera y se olvida
	 * el DNI consultado para que el nuevo se consulte. Si el bloque se desactivó solo se libera (sus valores no se tocan).
	 */
	private revisarBloqueo(bloque: BloqueConsulta, activo: boolean, numero: string | null): void {
		const bloqueo = this.bloqueos()[bloque];
		if (!bloqueo || bloqueo.dni === numero) return;
		this.quitarBloqueo(bloque);
		this.consultado.delete(bloque);
		if (!activo) return;
		const vaciado = soloNombres(this.valoresDe(bloque));
		for (const campo of bloqueo.campos) vaciado[campo] = '';
		this.escribir(bloque, vaciado);
	}

	private valoresDe(bloque: BloqueConsulta): ValoresDni {
		const m = this.model();
		return bloque === 'postulante' ? m : m[bloque];
	}

	private numeroActual(bloque: BloqueConsulta): string | null {
		const m = this.model();
		const origen = bloque === 'postulante' ? m : m[bloque];
		return dniConsultable(origen.documentoTipo, origen.documentoNumero);
	}

	private aplicar(bloque: BloqueConsulta, numero: string, datos: ConsultaDniDatos, origen: string | null | undefined): void {
		const { valores, bloqueados } = aplicarConsulta(soloNombres(this.valoresDe(bloque)), datos, origen);
		this.escribir(bloque, valores);
		if (bloqueados.length > 0) this.bloqueos.update((b) => ({ ...b, [bloque]: { dni: numero, campos: bloqueados } }));
	}

	/** Escribe nombres y apellidos de un bloque (en el postulante viven en la raíz de la ficha); sin cambios no toca el modelo. */
	private escribir(bloque: BloqueConsulta, valores: ValoresDni): void {
		const actual = this.valoresDe(bloque);
		if (CAMPOS_DNI.every((c) => actual[c] === valores[c])) return;
		this.model.update((f) => (bloque === 'postulante' ? { ...f, ...valores } : { ...f, [bloque]: { ...f[bloque], ...valores } }));
	}

	private quitarBloqueo(bloque: BloqueConsulta): void {
		this.bloqueos.update((b) => {
			const resto = { ...b };
			delete resto[bloque];
			return resto;
		});
	}

	private fijarMensaje(bloque: BloqueConsulta, texto: string): void {
		this.mensajes.update((m) => ({ ...m, [bloque]: texto }));
	}

	private quitarMensaje(bloque: BloqueConsulta): void {
		if (this.mensajes()[bloque] === undefined) return;
		this.mensajes.update((m) => {
			const resto = { ...m };
			delete resto[bloque];
			return resto;
		});
	}

	private cancelarEspera(bloque: BloqueConsulta): void {
		const t = this.esperas.get(bloque);
		if (t !== undefined) clearTimeout(t);
		this.esperas.delete(bloque);
	}

	private cancelarEsperas(): void {
		for (const bloque of BLOQUES_CONSULTA) this.cancelarEspera(bloque);
	}
}
