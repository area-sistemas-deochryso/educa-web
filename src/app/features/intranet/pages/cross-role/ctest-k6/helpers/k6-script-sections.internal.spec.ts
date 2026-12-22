import { describe, expect, it } from 'vitest';
import { pushCredentialsAndSetup } from './k6-script-sections.internal';

describe('pushCredentialsAndSetup', () => {
	it('serializa credenciales como literales JS seguros (comillas y saltos de línea no rompen el script)', () => {
		const lines: string[] = [];
		pushCredentialsAndSetup(
			lines,
			[{ usuario: '12345678', password: "a'b\nc", rol: 'Profesor' }] as never,
			[],
		);
		const entry = lines.find((l) => l.includes('dni:')) ?? '';
		expect(entry).toContain(`password: "a'b\\nc"`);
		expect(entry).not.toContain('\n');
		expect(() => new Function(`return [${entry}]`)()).not.toThrow();
	});
});
