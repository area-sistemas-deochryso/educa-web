// #region Imports
import { DOCUMENT } from '@angular/common';
import { type Signal, effect, inject, signal, untracked } from '@angular/core';

import {
	type ClavePaso,
	abrirPaso,
	conservarSinGuardar,
	lecturaTerminada,
	pasosAlEntrar,
} from './acordeon-pasos.logic';
import type { PasoAnio, SeccionEditable } from './configurar-anio.logic';
// #endregion

export interface AcordeonPasos {
	/** Los pasos abiertos ahora; es el `value` del acordeón. */
	readonly abiertos: Signal<ClavePaso[]>;
	/** El acordeón avisó que la persona abrió o plegó un paso: los que tienen cambios sin guardar siguen abiertos. */
	alCambiar(elegidos: string | string[]): void;
	/** Abre el paso si estaba plegado. */
	abrir(clave: ClavePaso): void;
	/** Abre el paso y le da el foco a su encabezado: es el título que siempre está en pantalla, abierto o plegado. */
	irA(clave: ClavePaso): void;
	/** Centrado: arriba lo taparía el encabezado fijo de la intranet. Sin animación si se pidió reducir el movimiento. */
	traerAVista(elemento: HTMLElement | null): void;
}

/**
 * Estado del acordeón de «Configurar año». Hay que llamarlo en un contexto de inyección (inicializador de campo).
 * Al entrar, y cada vez que termina de leerse todo (cambio de año, «Volver a cargar todo»), deja abierto el paso que
 * sigue más los que tengan cambios sin guardar. Después no mueve nada solo: abrir o plegar es de la persona, y que un
 * paso se abra o se pliegue mientras escribe descolocaría la pantalla.
 */
export function crearAcordeonPasos(datos: {
	pasos: Signal<readonly PasoAnio[]>;
	sinGuardar: Signal<readonly SeccionEditable[]>;
}): AcordeonPasos {
	const document = inject(DOCUMENT);
	const abiertos = signal<ClavePaso[]>([]);
	let resuelto = false;

	effect(() => {
		const pasos = datos.pasos();
		if (!lecturaTerminada(pasos)) {
			resuelto = false;
			return;
		}
		if (resuelto) return;
		resuelto = true;
		untracked(() =>
			abiertos.set(conservarSinGuardar(pasosAlEntrar(pasos), datos.sinGuardar())),
		);
	});

	// Un cambio que llega con su paso plegado (no pasa con un clic en el formulario, sí con un facade) lo abre.
	effect(() => {
		const sinGuardar = datos.sinGuardar();
		untracked(() => {
			if (sinGuardar.some((s) => !abiertos().includes(s))) {
				abiertos.update((a) => conservarSinGuardar(a, sinGuardar));
			}
		});
	});

	const traerAVista = (elemento: HTMLElement | null): void => {
		if (!elemento) return;
		const reducirMovimiento =
			document.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
		elemento.scrollIntoView({ block: 'center', behavior: reducirMovimiento ? 'auto' : 'smooth' });
		elemento.focus({ preventScroll: true });
	};

	const abrir = (clave: ClavePaso): void => abiertos.update((a) => abrirPaso(a, clave));

	return {
		abiertos: abiertos.asReadonly(),
		// Siempre una lista nueva: si no, volver a abrir un paso que la persona acaba de plegar no re-sincroniza el acordeón.
		alCambiar: (elegidos) =>
			abiertos.set(conservarSinGuardar([elegidos].flat(), datos.sinGuardar())),
		abrir,
		irA: (clave) => {
			abrir(clave);
			traerAVista(document.querySelector<HTMLElement>(`[data-paso="${clave}"] button`));
		},
		traerAVista,
	};
}
