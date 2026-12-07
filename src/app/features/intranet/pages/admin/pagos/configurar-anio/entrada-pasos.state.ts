// #region Imports
import { type Signal, computed } from '@angular/core';

import {
	type BloqueoGeneracion,
	type EntradaPasos,
	type EstadoCronogramaGuardado,
	type EstadoMontosGuardados,
	type SeccionEditable,
	bloqueoGeneracion,
} from './configurar-anio.logic';
import type { CronogramaAnioFacade } from './cronograma-anio.facade';
import type { GenerarCargosFacade } from './generar-cargos.facade';
import type { MontosAnioFacade } from './montos-anio.facade';
import type { ParametrosAnioFacade } from './parametros-anio.facade';
// #endregion

export interface EstadoDerivadoPasos {
	/** Lo guardado de montos y cronograma: lo leen la guía y los avisos de «Generar». */
	montosGuardados: Signal<EstadoMontosGuardados>;
	cronogramaGuardado: Signal<EstadoCronogramaGuardado>;
	/** Por qué «Generar cargos» todavía no se puede usar; `null` si se puede. */
	bloqueo: Signal<BloqueoGeneracion | null>;
	/** Todo lo que `armarPasos` necesita para decir el estado de cada paso. */
	entrada: Signal<EntradaPasos>;
}

/**
 * Deriva de los facades de las cuatro secciones lo que la guía de pasos y el bloqueo de «Generar» leen juntos. Un
 * facade no importa a otro: solo la pantalla los combina. Hay que llamarlo en un contexto de inyección.
 */
export function crearEstadoPasos(d: {
	parametros: ParametrosAnioFacade;
	montos: MontosAnioFacade;
	cronograma: CronogramaAnioFacade;
	generar: GenerarCargosFacade;
	sinGuardar: Signal<readonly SeccionEditable[]>;
	conError: Signal<readonly SeccionEditable[]>;
}): EstadoDerivadoPasos {
	const { parametros, montos, cronograma, generar } = d;
	const montosGuardados = computed<EstadoMontosGuardados>(() => ({
		estado: montos.estado(),
		cobertura: montos.cobertura(),
	}));
	const cronogramaGuardado = computed<EstadoCronogramaGuardado>(() => ({
		estado: cronograma.estado(),
		cuotasGuardadas: cronograma.cuotas().length,
	}));
	const bloqueo = computed(() =>
		bloqueoGeneracion({
			cargando:
				parametros.estado() === 'cargando' ||
				montos.estado() === 'cargando' ||
				cronograma.estado() === 'cargando',
			errorParametros: parametros.estado() === 'error',
			errorLectura: d.conError().filter((s) => s !== 'parametros'),
			hayParametros: parametros.parametros() !== null,
			sinGuardar: d.sinGuardar(),
		}),
	);
	const entrada = computed<EntradaPasos>(() => ({
		parametros: { estado: parametros.estado(), guardados: parametros.parametros() !== null },
		montos: montosGuardados(),
		cronograma: cronogramaGuardado(),
		sinGuardar: d.sinGuardar(),
		bloqueo: bloqueo(),
		cargosCreados: generar.resultado()?.creados ?? null,
	}));
	return { montosGuardados, cronogramaGuardado, bloqueo, entrada };
}
