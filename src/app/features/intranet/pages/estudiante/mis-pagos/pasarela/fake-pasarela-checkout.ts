import type { IntentoPago } from '@data/models';
import type { PasarelaCheckout, ResultadoCliente } from './pasarela-checkout';

/** Sin formulario: el fake del BE decide el desenlace. En local sirve para recorrer todos los estados. */
export class FakePasarelaCheckout implements PasarelaCheckout {
	iniciar(_intento: IntentoPago): Promise<ResultadoCliente> {
		return Promise.resolve('enviado');
	}
}
