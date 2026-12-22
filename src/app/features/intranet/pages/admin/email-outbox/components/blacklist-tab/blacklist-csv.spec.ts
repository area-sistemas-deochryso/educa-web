import { describe, expect, it } from 'vitest';
import type { EmailBlacklistEntry } from '@data/models';
import { buildBlacklistCsv } from './blacklist-csv';

describe('buildBlacklistCsv', () => {
	it('neutraliza celdas que empiezan con caracteres de fórmula', () => {
		const entry = {
			id: 1,
			correo: '=HYPERLINK("http://x")',
			motivo: 'HARD_BOUNCE',
			motivoLabel: 'Rebote',
			estado: true,
			intentosFallidos: 2,
			ultimoError: '@cmd|x',
			fechaPrimerFallo: null,
			fechaUltimoFallo: null,
			fechaReg: '2026-12-01',
			usuarioReg: 'admin',
		} as unknown as EmailBlacklistEntry;
		const lines = buildBlacklistCsv([entry]).split('\n');
		expect(lines[1]).toContain(`"'=HYPERLINK(""http://x"")"`);
		expect(lines[1]).toContain(`"'@cmd|x"`);
	});
});
