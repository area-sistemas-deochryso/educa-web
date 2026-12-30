import { describe, expect, it } from 'vitest';

import { aplicarConsulta, dniConsultable, mensajeDeConsulta } from './ficha-dni.logic';

const vacio = { nombres: '', apellidoPaterno: '', apellidoMaterno: '' };
const datos = { nombres: 'Rosa María', apellidoPaterno: 'Díaz', apellidoMaterno: 'Pérez' };

describe('dniConsultable', () => {
	it('solo consulta un DNI de exactamente 8 dígitos', () => {
		expect(dniConsultable('DNI', '40111222')).toBe('40111222');
		expect(dniConsultable('DNI', ' 4011 1222 ')).toBe('40111222');
	});

	it('no consulta un DNI incompleto ni con letras', () => {
		expect(dniConsultable('DNI', '4011122')).toBeNull();
		expect(dniConsultable('DNI', '401112223')).toBeNull();
		expect(dniConsultable('DNI', '4011122A')).toBeNull();
		expect(dniConsultable('DNI', '')).toBeNull();
	});

	it('no consulta otros tipos de documento aunque tengan 8 dígitos', () => {
		expect(dniConsultable('CE', '40111222')).toBeNull();
		expect(dniConsultable('OTRO', '40111222')).toBeNull();
	});
});

describe('aplicarConsulta — origen SISTEMA (sin verificar)', () => {
	it('rellena solo los campos vacíos y no bloquea nada', () => {
		const { valores, bloqueados } = aplicarConsulta(vacio, datos, 'SISTEMA');

		expect(valores).toEqual({ nombres: 'Rosa María', apellidoPaterno: 'Díaz', apellidoMaterno: 'Pérez' });
		expect(bloqueados).toEqual([]);
	});

	it('nunca pisa lo que la persona ya escribió', () => {
		const { valores, bloqueados } = aplicarConsulta({ ...vacio, nombres: 'Rosa', apellidoMaterno: ' ' }, datos, 'SISTEMA');

		expect(valores.nombres).toBe('Rosa');
		expect(valores.apellidoPaterno).toBe('Díaz');
		expect(valores.apellidoMaterno).toBe('Pérez');
		expect(bloqueados).toEqual([]);
	});

	it('con todo escrito no cambia nada y devuelve el mismo objeto', () => {
		const escrito = { nombres: 'A', apellidoPaterno: 'B', apellidoMaterno: 'C' };
		const r = aplicarConsulta(escrito, datos, 'SISTEMA');

		expect(r.valores).toBe(escrito);
		expect(r.bloqueados).toEqual([]);
	});

	it('el origen se compara sin distinguir mayúsculas', () => {
		expect(aplicarConsulta({ ...vacio, nombres: 'Rosa' }, datos, 'sistema').valores.nombres).toBe('Rosa');
	});
});

describe('aplicarConsulta — origen verificado (CACHE o proveedor)', () => {
	it('pisa lo escrito con lo de la fuente y bloquea esos campos', () => {
		const escrito = { nombres: 'Rosa', apellidoPaterno: 'Dias', apellidoMaterno: '' };
		for (const origen of ['CACHE', 'PROVEEDOR_X']) {
			const { valores, bloqueados } = aplicarConsulta(escrito, datos, origen);

			expect(valores).toEqual({ nombres: 'Rosa María', apellidoPaterno: 'Díaz', apellidoMaterno: 'Pérez' });
			expect(bloqueados).toEqual(['nombres', 'apellidoPaterno', 'apellidoMaterno']);
		}
	});

	it('un campo que la fuente no trae no se toca ni se bloquea (apellido materno ausente)', () => {
		const escrito = { ...vacio, apellidoMaterno: 'Escrito' };
		const nulo = aplicarConsulta(escrito, { nombres: 'Rosa', apellidoPaterno: 'Díaz', apellidoMaterno: null }, 'CACHE');
		const blanco = aplicarConsulta(escrito, { nombres: 'Rosa', apellidoPaterno: 'Díaz', apellidoMaterno: '  ' }, 'CACHE');

		for (const r of [nulo, blanco]) {
			expect(r.valores.apellidoMaterno).toBe('Escrito');
			expect(r.bloqueados).toEqual(['nombres', 'apellidoPaterno']);
		}
	});

	it('si ya coincide devuelve el mismo objeto pero igual bloquea', () => {
		const igual = { nombres: 'Rosa María', apellidoPaterno: 'Díaz', apellidoMaterno: 'Pérez' };
		const r = aplicarConsulta(igual, datos, 'CACHE');

		expect(r.valores).toBe(igual);
		expect(r.bloqueados).toHaveLength(3);
	});

	it('recorta espacios de lo que trae la fuente', () => {
		const r = aplicarConsulta(vacio, { nombres: ' Rosa ', apellidoPaterno: 'Díaz ', apellidoMaterno: null }, 'CACHE');

		expect(r.valores.nombres).toBe('Rosa');
		expect(r.valores.apellidoPaterno).toBe('Díaz');
	});
});

describe('mensajeDeConsulta', () => {
	it('muestra el texto del servidor para cupo agotado y fuente caída', () => {
		expect(mensajeDeConsulta({ estado: 'CUOTA_AGOTADA', sugerido: false, mensaje: 'Límite de consultas alcanzado. Se restablece el 01/01/2027.' })).toBe(
			'Límite de consultas alcanzado. Se restablece el 01/01/2027.',
		);
		expect(mensajeDeConsulta({ estado: 'NO_DISPONIBLE', sugerido: false, mensaje: 'No se pudo consultar ahora.' })).toBe('No se pudo consultar ahora.');
	});

	it('sin dato, deshabilitado y encontrado no dicen nada', () => {
		for (const estado of ['SIN_DATO', 'DESHABILITADO', 'ENCONTRADO'] as const) {
			expect(mensajeDeConsulta({ estado, sugerido: false })).toBeNull();
		}
	});

	it('si el servidor omite el texto usa uno simple que no aconseja reintentar', () => {
		const texto = mensajeDeConsulta({ estado: 'CUOTA_AGOTADA', sugerido: false });

		expect(texto).toBe('Límite de consultas alcanzado.');
		expect(texto?.toLowerCase()).not.toContain('intent');
	});
});
