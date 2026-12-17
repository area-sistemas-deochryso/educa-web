import { InjectionToken } from '@angular/core';

import type { IntentoPago } from '@data/models';
import { FakePasarelaCheckout } from './fake-pasarela-checkout';

/**
 * Lo que el navegador sabe del cobro. **Nunca «aprobado»**: solo el BE, consultando a la pasarela, confirma un pago
 * (INV-PG24). `enviado` significa «se mandó», no «se cobró».
 */
export type ResultadoCliente = 'enviado' | 'cancelado' | 'falloLocal';

/** Frontera con la pasarela: la pantalla no importa nada de Culqi. El adaptador real llega con el brief 1024. */
export interface PasarelaCheckout {
	iniciar(intento: IntentoPago): Promise<ResultadoCliente>;
}

export const PASARELA_CHECKOUT = new InjectionToken<PasarelaCheckout>('PASARELA_CHECKOUT', {
	providedIn: 'root',
	factory: () => new FakePasarelaCheckout(),
});
