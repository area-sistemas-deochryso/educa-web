/**
 * Reporter que impide que una corrida cortada a la mitad salga en verde.
 *
 * Si un worker muere (p. ej. `ERR_WORKER_OUT_OF_MEMORY`), Vitest 4.0.17 no lo reporta:
 * sus promesas quedan sin resolver, el event loop se vacía y Node sale con código 0,
 * sin resumen. Este reporter fuerza código 1 cuando la corrida empezó y nunca terminó.
 */
import type { Reporter } from 'vitest/node';

export function truncatedRunGuard(): Reporter {
	let running = false;

	return {
		onInit() {
			process.on('exit', () => {
				if (!running) return;
				process.exitCode = 1;
				process.stderr.write(
					'\nCORRIDA INCOMPLETA: el proceso terminó antes de que Vitest cerrara la corrida. ' +
						'Hay specs sin ejecutar (causa habitual: un worker sin memoria).\n',
				);
			});
		},
		onTestRunStart() {
			running = true;
		},
		onTestRunEnd() {
			running = false;
		},
	};
}
