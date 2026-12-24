import { type Signal, computed, signal } from '@angular/core';

import {
	type CampoObligatorio,
	type CampoPago,
	type DatosParaValidar,
	type RequisitosPago,
	camposObligatoriosFaltantes,
	nombreCortoFaltante,
} from './registrar-pago.logic';

/** Lo que el formulario ya sabe y de lo que dependen los pasos, el desplegable «Más datos» y la lista de faltantes. */
export interface PasosRegistroEntradas {
	alumnoElegido: Signal<boolean>;
	cargandoFamilia: Signal<boolean>;
	alumnosMarcados: Signal<number>;
	requisitos: Signal<RequisitosPago>;
	invalidos: Signal<{ has(campo: CampoPago): boolean }>;
	/** Hay algo escrito en los opcionales (hora, banco, operación, observaciones). */
	hayMasDatos: Signal<boolean>;
	datos: Signal<DatosParaValidar>;
	guardando: Signal<boolean>;
	fechaInvalida: Signal<boolean>;
}

/**
 * Estado derivado del formulario «Registrar pago»: en qué paso va (1 alumno, 2 qué cubre, 3 datos del pago), si el
 * desplegable «Más datos» está abierto y qué obligatorios faltan para la barra «Faltan: …».
 */
export function crearPasosRegistro(entradas: PasosRegistroEntradas) {
	/** `null` = lo decide el contenido; `true`/`false` = la persona lo abrió o lo cerró. */
	const masDatosManual = signal<boolean | null>(null);

	const alumnoListo = computed(() => entradas.alumnoElegido());
	/** «Qué cubre» está resuelto cuando el grupo familiar cargó y hay al menos un alumno marcado. */
	const cubreListo = computed(() => alumnoListo() && !entradas.cargandoFamilia() && entradas.alumnosMarcados() > 0);
	const pasoActual = computed(() => (!alumnoListo() ? 1 : !cubreListo() ? 2 : 3));

	/** El medio exige hora y banco, o el servidor señaló uno de los opcionales: el desplegable no puede quedar cerrado. */
	const masDatosForzado = computed(() => {
		const requisitos = entradas.requisitos();
		const invalidos = entradas.invalidos();
		return requisitos.hora || requisitos.banco || invalidos.has('hora') || invalidos.has('banco') || invalidos.has('operacion');
	});
	const masDatosAbierto = computed(() => masDatosForzado() || (masDatosManual() ?? entradas.hayMasDatos()));

	const alternarMasDatos = (): void => {
		if (masDatosForzado()) return;
		masDatosManual.set(!masDatosAbierto());
	};

	/** Obligatorios que faltan, con el nombre corto de la barra «Faltan: …». */
	const faltantesCampos = computed<{ campo: CampoObligatorio; nombre: string }[]>(() =>
		camposObligatoriosFaltantes(entradas.datos()).map((campo) => ({ campo, nombre: nombreCortoFaltante(campo) })),
	);
	/** La barra lista los faltantes como enlaces salvo que otro motivo (fecha sin entender, guardando) mande. */
	const mostrarFaltantes = computed(() => !entradas.guardando() && !entradas.fechaInvalida() && faltantesCampos().length > 0);

	return {
		alumnoListo,
		cubreListo,
		pasoActual,
		masDatosAbierto,
		alternarMasDatos,
		faltantesCampos,
		mostrarFaltantes,
		reiniciarMasDatos: (): void => masDatosManual.set(null),
	};
}
