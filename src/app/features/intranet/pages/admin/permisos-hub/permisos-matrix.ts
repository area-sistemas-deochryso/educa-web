// #region Imports
import { capitalize } from '@core/helpers';
import type { CapabilityCatalogItem, RolCapabilityMatrixRow } from '@core/services';
// #endregion

// #region Tipos
export type MatrixCellState = 'none' | 'partial' | 'full';

export interface MatrixCell {
	modulo: string;
	/** Capabilities del módulo que el rol tiene. */
	granted: number;
	/** Capabilities del módulo en el catálogo. */
	total: number;
	state: MatrixCellState;
}

export interface MatrixRow {
	rolId: number;
	rolNombre: string;
	cells: MatrixCell[];
}

export interface PermisosMatrix {
	/** Módulos del catálogo, ordenados, con la misma capitalización que usa la pantalla de Roles. */
	modulos: string[];
	rows: MatrixRow[];
}
// #endregion

// #region Derivación
function stateOf(granted: number, total: number): MatrixCellState {
	if (granted === 0) return 'none';
	return granted >= total ? 'full' : 'partial';
}

/** Cruza roles x módulos. Ids del rol que ya no están en el catálogo no cuentan. */
export function buildPermisosMatrix(
	catalog: readonly CapabilityCatalogItem[],
	matrix: readonly RolCapabilityMatrixRow[],
): PermisosMatrix {
	const idsByModulo = new Map<string, Set<number>>();
	for (const cap of catalog) {
		const modulo = capitalize(cap.modulo);
		const ids = idsByModulo.get(modulo) ?? new Set<number>();
		ids.add(cap.id);
		idsByModulo.set(modulo, ids);
	}
	const modulos = [...idsByModulo.keys()].sort((a, b) => a.localeCompare(b));

	const rows = matrix.map((row) => {
		const owned = new Set(row.capabilityIds);
		const cells = modulos.map((modulo): MatrixCell => {
			const ids = idsByModulo.get(modulo) ?? new Set<number>();
			let granted = 0;
			for (const id of ids) if (owned.has(id)) granted++;
			return { modulo, granted, total: ids.size, state: stateOf(granted, ids.size) };
		});
		return { rolId: row.rolId, rolNombre: row.rolNombre, cells };
	});

	return { modulos, rows };
}

/** Módulos en los que ningún rol tiene acceso. Sin roles no hay nada que afirmar: lista vacía. */
export function modulosSinRol(matrix: PermisosMatrix): string[] {
	if (matrix.rows.length === 0) return [];
	return matrix.modulos.filter((_, i) => matrix.rows.every((r) => r.cells[i].state === 'none'));
}

/** Celdas rol x módulo sin ninguna capability. */
export function countCeldasSinAcceso(matrix: PermisosMatrix): number {
	return matrix.rows.reduce((acc, r) => acc + r.cells.filter((c) => c.state === 'none').length, 0);
}
// #endregion
