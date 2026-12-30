// #region Consulta de DNI (xrepo-130)
/** Resultado de `POST /api/pagos/consulta-dni`: siempre HTTP 200; el BE omite en el JSON las propiedades `null`. */
export type ConsultaDniEstado = 'ENCONTRADO' | 'SIN_DATO' | 'CUOTA_AGOTADA' | 'NO_DISPONIBLE' | 'DESHABILITADO';

export interface ConsultaDniDatos {
	nombres: string;
	apellidoPaterno: string;
	apellidoMaterno?: string | null;
}

export interface ConsultaDniResultado {
	estado: ConsultaDniEstado;
	datos?: ConsultaDniDatos | null;
	/** `true` en ENCONTRADO: son sugerencias editables, no datos confirmados. */
	sugerido: boolean;
	/** SISTEMA, CACHE o el nombre del proveedor. */
	origen?: string | null;
	/** Texto simple para el usuario; solo en CUOTA_AGOTADA y NO_DISPONIBLE. */
	mensaje?: string | null;
	seRestablece?: string | null;
}

/** Cuota de un proveedor (sin datos personales). */
export interface DniCuotaProveedor {
	proveedor: string;
	ciclo: string;
	limiteOficial: number;
	tope: number;
	usados: number;
	restantes: number;
	seRestablece?: string | null;
}

/** `GET /api/pagos/consulta-dni/cuota` (solo Administrador). `habilitado=false` con lista vacía = función apagada. */
export interface DniCuotaEstado {
	habilitado: boolean;
	restantesTotal: number;
	topeTotal: number;
	umbralPorcentaje: number;
	cuotaBaja: boolean;
	proveedores: DniCuotaProveedor[];
}
// #endregion
