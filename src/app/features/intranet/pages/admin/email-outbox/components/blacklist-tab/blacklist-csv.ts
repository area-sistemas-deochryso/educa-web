import { escapeCsvCell } from '@core/helpers';
import { EmailBlacklistEntry } from '@data/models';

/** Contenido CSV de las entradas visibles en la página. */
export function buildBlacklistCsv(items: EmailBlacklistEntry[]): string {
	const rows = [
		['id', 'correo', 'motivo', 'motivoLabel', 'estado', 'intentosFallidos', 'ultimoError', 'fechaPrimerFallo', 'fechaUltimoFallo', 'fechaReg', 'usuarioReg'].join(','),
		...items.map((e) =>
			[
				e.id,
				e.correo,
				e.motivo,
				e.motivoLabel,
				e.estado ? 'Activa' : 'Despejada',
				e.intentosFallidos,
				(e.ultimoError ?? '').replace(/[\r\n]/g, ' '),
				e.fechaPrimerFallo ?? '',
				e.fechaUltimoFallo ?? '',
				e.fechaReg,
				e.usuarioReg]
				.map((v) => escapeCsvCell(v, { alwaysQuote: true }))
				.join(','),
		)];
	return rows.join('\n');
}
