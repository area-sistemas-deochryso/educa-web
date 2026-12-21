import type { CapabilityCatalogItem } from '@core/services';
import { groupByModulo } from '../../permisos-hub/permisos-modulo';

export interface ModuloCapabilities {
	nombre: string;
	capabilities: CapabilityCatalogItem[];
	seleccionadas: number;
	total: number;
}

export function buildModuloCapabilities(
	catalog: CapabilityCatalogItem[],
	selectedIds: number[],
): ModuloCapabilities[] {
	return groupByModulo(catalog).map(({ label: nombre, items: caps }) => ({
		nombre,
		capabilities: caps.sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre)),
		seleccionadas: caps.filter((c) => selectedIds.includes(c.id)).length,
		total: caps.length,
	}));
}
