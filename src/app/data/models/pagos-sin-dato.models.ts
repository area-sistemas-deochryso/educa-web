import type { PagosSalonOpcion } from './pagos.models';

// #region Sin dato (P-F12)
export interface SinDatoCargo {
	cargoId: number;
	concepto: string;
	cuota: string | null;
	vencimiento: string | null;
	montoBase: number;
}

export interface SinDatoFila {
	estudianteId: number;
	estudiante: string;
	salonId: number;
	salon: string;
	cargos: number;
	detalle: SinDatoCargo[];
	dni: string | null; // 8 dígitos (INV-D01); null sin DNI legible
}

/** `GET /api/pagos/sin-dato`. Refleja hoy, sin fecha. */
export interface SinDato {
	fecha: string;
	alumnos: number;
	cargos: number;
	salones: PagosSalonOpcion[];
	filas: { data: SinDatoFila[]; total: number; page: number; pageSize: number };
}

export interface SinDatoFiltros {
	buscar?: string;
	salonId?: number | null;
	page?: number;
	pageSize?: number;
}
// #endregion
