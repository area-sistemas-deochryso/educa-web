// #region Imports
import { DOCUMENT } from '@angular/common';
import { Injector, type Signal, afterNextRender, effect, inject, signal, untracked } from '@angular/core';

import type { PasoAnio } from './configurar-anio.logic';
import { type ClavePaso, lecturaTerminada, pasoInicial } from './paso-activo.logic';
// #endregion

export interface PasoActivo {
	/** El paso visible; `null` hasta terminar de leer el año (todavía no se sabe cuál sigue). */
	readonly activo: Signal<ClavePaso | null>;
	/** Muestra el paso. No mueve el foco ni la pantalla: lo usa el clic en el stepper. */
	mostrar(clave: ClavePaso): void;
	/** Muestra el paso y le da el foco a su título: es el destino de «Ir a…» de la barra de cambios. */
	irA(clave: ClavePaso): void;
	/** Centrado: arriba lo taparía el encabezado fijo de la intranet. Sin animación si se pidió reducir el movimiento. */
	traerAVista(elemento: HTMLElement | null): void;
}

/**
 * Estado del stepper de «Configurar año». Hay que llamarlo en un contexto de inyección (inicializador de campo).
 * Al entrar, y cada vez que termina de leerse todo (cambio de año, «Volver a cargar todo»), deja visible el paso que
 * sigue. Después no mueve nada solo: cambiar de paso es de la persona, y que se cambie mientras escribe la descolocaría.
 */
export function crearPasoActivo(datos: { pasos: Signal<readonly PasoAnio[]> }): PasoActivo {
	const document = inject(DOCUMENT);
	const injector = inject(Injector);
	const activo = signal<ClavePaso | null>(null);
	let resuelto = false;

	effect(() => {
		const pasos = datos.pasos();
		if (!lecturaTerminada(pasos)) {
			resuelto = false;
			return;
		}
		if (resuelto) return;
		resuelto = true;
		untracked(() => activo.set(pasoInicial(pasos)));
	});

	const traerAVista = (elemento: HTMLElement | null): void => {
		if (!elemento) return;
		const reducirMovimiento = document.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
		elemento.scrollIntoView({ block: 'center', behavior: reducirMovimiento ? 'auto' : 'smooth' });
		elemento.focus({ preventScroll: true });
	};

	return {
		activo: activo.asReadonly(),
		mostrar: (clave) => activo.set(clave),
		// El panel del paso estaba oculto: recién después de pintar se puede enfocar su título.
		irA: (clave) => {
			activo.set(clave);
			afterNextRender(() => traerAVista(document.getElementById(`${clave}-title`)), { injector });
		},
		traerAVista,
	};
}
