import { describe, expect, it, vi } from 'vitest';

import type { FichaDetalle, FichaFirmaDatos } from '@data/models';
import {
	firmanteInicial,
	mensajeDeErrorFirma,
	motivoSinFirma,
	primerPngQueCabe,
	puedeConfirmar,
	resumenDeFicha,
	siguienteFirmante,
	textoEstadoFirmante,
} from './ficha-firma.logic';

function firma(parcial: Partial<FichaFirmaDatos> = {}): FichaFirmaDatos {
	return {
		fichaId: 9,
		estado: 'PENDIENTE',
		textoAceptado: 'Acepto',
		textoProvisional: false,
		version: 'v1',
		firmantes: [
			{ rol: 'PADRE', nombreCompleto: 'Rojas, Juan', documentoTipo: 'DNI', documentoNumero: '1', firmada: false },
			{ rol: 'MADRE', nombreCompleto: 'Pérez, Ana', documentoTipo: 'DNI', documentoNumero: '2', firmada: false },
		],
		faltaSede: false,
		rowVersion: 'AAA=',
		firmas: [],
		...parcial,
	};
}

describe('mensajeDeErrorFirma', () => {
	it.each([
		['FICHA_FIRMA_IMAGEN_INVALIDA', 'imagen válida'],
		['FICHA_FIRMA_FIRMANTE_INVALIDO', 'firmantes permitidos'],
		['FICHA_FIRMA_SIN_SEDE', 'no tiene sede'],
		['FICHA_DESCARTADA_REABRIR_PRIMERO', 'reábrela'],
	])('traduce %s a español sin texto crudo y sin recargar', (errorCode, fragmento) => {
		const r = mensajeDeErrorFirma({ status: 400, error: { errorCode } });
		expect(r.mensaje).toContain(fragmento);
		expect(r.recargar).toBe(false);
	});

	it('409 FICHA_FIRMA_DATOS_CAMBIARON pide recargar', () => {
		const r = mensajeDeErrorFirma({ status: 409, error: { errorCode: 'FICHA_FIRMA_DATOS_CAMBIARON' } });
		expect(r.recargar).toBe(true);
		expect(r.mensaje).toContain('cambiaron');
	});

	it('un 409 sin código también recarga (guardado simultáneo)', () => {
		expect(mensajeDeErrorFirma({ status: 409 }).recargar).toBe(true);
	});

	it('sin conexión, 429 y código desconocido tienen mensaje propio', () => {
		expect(mensajeDeErrorFirma({ status: 0 }).mensaje).toContain('conexión');
		expect(mensajeDeErrorFirma({ status: 429 }).mensaje).toContain('Espera');
		expect(mensajeDeErrorFirma({ status: 500, error: { errorCode: 'X' } }).mensaje).toContain('No se pudo registrar');
	});
});

describe('motivoSinFirma / puedeConfirmar', () => {
	const ficha = { situacion: 'EN_PROCESO' } as FichaDetalle;

	it('descartada gana sobre sede y firmantes', () => {
		expect(motivoSinFirma(firma({ faltaSede: true }), { situacion: 'DESCARTADO' } as FichaDetalle)).toBe('descartada');
	});

	it('detecta falta de sede y de firmantes', () => {
		expect(motivoSinFirma(firma({ faltaSede: true }), ficha)).toBe('sede');
		expect(motivoSinFirma(firma({ firmantes: [] }), ficha)).toBe('sin-firmantes');
		expect(motivoSinFirma(firma(), ficha)).toBeNull();
	});

	it('no deja confirmar sin trazo, sin firmante o con envío en curso', () => {
		const base = { hayTrazo: true, firmante: 'MADRE' as const, firma: firma(), enviando: false, motivo: null };
		expect(puedeConfirmar(base)).toBe(true);
		expect(puedeConfirmar({ ...base, hayTrazo: false })).toBe(false);
		expect(puedeConfirmar({ ...base, firmante: null })).toBe(false);
		expect(puedeConfirmar({ ...base, enviando: true })).toBe(false);
		expect(puedeConfirmar({ ...base, motivo: 'sede' })).toBe(false);
	});

	it('no deja confirmar si quien estaba elegido ya no es firmante permitido', () => {
		const sinMadre = firma({ firmantes: [firma().firmantes[0]] });
		expect(puedeConfirmar({ hayTrazo: true, firmante: 'MADRE', firma: sinMadre, enviando: false, motivo: null })).toBe(false);
	});
});

describe('firmanteInicial', () => {
	it('preselecciona solo cuando hay uno', () => {
		expect(firmanteInicial(firma({ firmantes: [firma().firmantes[1]] }))).toBe('MADRE');
		expect(firmanteInicial(firma())).toBeNull();
	});
});

describe('siguienteFirmante', () => {
	const [padre, madre] = firma().firmantes;

	it('elige al primer firmante que aún no firmó', () => {
		expect(siguienteFirmante(firma({ firmantes: [{ ...padre, firmada: true }, madre] }), 'PADRE')).toBe('MADRE');
		expect(siguienteFirmante(firma({ firmantes: [padre, { ...madre, firmada: true }] }), 'MADRE')).toBe('PADRE');
	});

	it('si todos firmaron, conserva a quien estaba elegido', () => {
		const todos = firma({ firmantes: [{ ...padre, firmada: true }, { ...madre, firmada: true }] });
		expect(siguienteFirmante(todos, 'MADRE')).toBe('MADRE');
	});

	it('si todos firmaron y quien estaba elegido ya no es firmante, vuelve a la regla inicial', () => {
		const solo = firma({ firmantes: [{ ...madre, firmada: true }] });
		expect(siguienteFirmante(solo, 'PADRE')).toBe('MADRE');
	});
});

describe('textoEstadoFirmante', () => {
	it('dice «Firmó» o «Falta firmar»', () => {
		expect(textoEstadoFirmante(true)).toBe('Firmó');
		expect(textoEstadoFirmante(false)).toBe('Falta firmar');
	});
});

describe('resumenDeFicha', () => {
	it('no incluye números de documento', () => {
		const ficha = {
			anio: 2027,
			periodo: 'VERANO',
			nombres: 'Lucía',
			apellidoPaterno: 'Rojas',
			apellidoMaterno: null,
			documentoNumero: '12345678',
			grado: 'Primero',
			sede: null,
			padre: null,
			madre: { nombres: 'Ana', apellidoPaterno: 'Pérez', apellidoMaterno: null, documentoNumero: '87654321' },
		} as unknown as FichaDetalle;
		const lineas = resumenDeFicha(ficha);
		const texto = JSON.stringify(lineas);
		expect(texto).not.toContain('12345678');
		expect(texto).not.toContain('87654321');
		expect(lineas.find((l) => l.etiqueta === 'Año')?.valor).toBe('2027 (verano)');
		expect(lineas.find((l) => l.etiqueta === 'Sede')?.valor).toBe('Sin sede');
		expect(lineas.find((l) => l.etiqueta === 'Padre')?.valor).toBe('No registrado');
	});
});

describe('primerPngQueCabe', () => {
	it('baja de escala hasta que el PNG cabe en el límite', async () => {
		const render = vi.fn(async (escala: number) => new Blob([new Uint8Array(Math.round(1000 * escala * 10))]));
		const r = await primerPngQueCabe(render, 6000);
		expect(r?.size).toBe(5000);
		expect(render.mock.calls.map((c) => c[0])).toEqual([1, 0.75, 0.5]);
	});

	it('devuelve null si ninguna escala cabe, para no mandar una imagen que el servidor rechaza', async () => {
		const r = await primerPngQueCabe(async () => new Blob([new Uint8Array(9999)]), 10, [1, 0.5]);
		expect(r).toBeNull();
	});

	it('ignora un blob vacío o nulo', async () => {
		const r = await primerPngQueCabe(async () => null, 100, [1]);
		expect(r).toBeNull();
	});
});
