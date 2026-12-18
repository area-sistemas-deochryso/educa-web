// #region Mis pagos (estudiante) — xrepo-124 F8, INV-PG17
/**
 * Estado de cuenta tal como lo entrega `GET /api/mis-pagos/estado-cuenta` al propio estudiante.
 * Es una lista blanca del servidor: NO reutilizar los tipos del colegio (`EstadoCuenta`, `CuentaCargo`),
 * que traen ajustes, bancos y usuarios que el estudiante nunca ve. El FE no recalcula nada.
 */
export type MiCargoEstado = 'Pagado' | 'Vencida' | 'EnPlazo' | 'Pendiente' | 'EnRevision';

export interface MiCargoDetalle {
	vencimiento: string | null;
	/** Monto neto (base − ajuste): no revela que hubo un ajuste. */
	montoAPagar: number;
	pagado: number;
	recargo: number;
	saldo: number;
}

export interface MiCargo {
	concepto: string;
	cuota: string | null;
	anio: number;
	estado: MiCargoEstado;
	/** Texto del colegio para lo «sin dato»: «En revisión por el colegio». */
	mensaje: string | null;
	/** `null` cuando el estado es `EnRevision`: sin monto, saldo, recargo ni vencimiento. */
	detalle: MiCargoDetalle | null;
	/** Id de su propio cargo (el que exige `POST /intentos`). Solo viene en cuotas pagables (xrepo-126 F5b). */
	cargoId?: number | null;
	/** Rango denso por vencimiento: la cuota de orden k exige tener elegidas las de orden menor. Mismo vencimiento = mismo orden. */
	ordenPago?: number | null;
}

export interface MiAplicacion {
	concepto: string;
	cuota: string | null;
	anio: number;
	monto: number;
}

export interface MiPago {
	fechaPago: string;
	/** `HH:mm:ss` (TimeSpan del servidor). */
	horaPago: string | null;
	medio: string;
	comprobante: string;
	/** `false` = anulado, sin motivo ni usuario. */
	vigente: boolean;
	/** Solo la parte aplicada a este estudiante; nunca el total del pago de familia. */
	montoAplicado: number;
	aplicaciones: MiAplicacion[];
}

/** Próxima cuota por vencer, calculada por el servidor (P127 F12): el cliente no deriva fechas ni días. */
export interface ProximoVencimiento {
	fecha: string;
	concepto: string;
	cuota: string | null;
	/** Días entre la fecha de la cuenta y el vencimiento; 0 = vence hoy. */
	diasRestantes: number;
}

export interface MisPagos {
	fecha: string;
	estudiante: string;
	salon: string | null;
	tieneCargosEnRevision: boolean;
	deudaVencida: number;
	pendienteTotal: number;
	/** El BE omite las propiedades `null` del JSON: ausente = sin vencimientos próximos. */
	proximoVencimiento?: ProximoVencimiento | null;
	cargos: MiCargo[];
	pagos: MiPago[];
	pagoEnLinea: PagoEnLinea;
}
// #endregion

// #region Pago en línea — xrepo-126 F5, INV-PG24 / INV-PG25
export type MedioPago = 'TARJETA' | 'YAPE' | 'PLIN';

/** Uno de cuatro: el BE decide; lo que diga el cliente de la pasarela nunca es fuente de verdad (INV-PG24). */
export type EstadoIntento = 'PENDIENTE' | 'APROBADO' | 'RECHAZADO' | 'REVISION';

export interface TopeYapePlin {
	anio: number;
	monto: number;
}

export interface PagoEnLinea {
	/** `false` = pasarela fake en producción: no se ofrece pagar. */
	disponible: boolean;
	/** Un tope por año de las cuotas pagables. El FE no hardcodea el monto. */
	topesYapePlin: TopeYapePlin[];
}

export interface IntentoPago {
	intentoId: number;
	estado: EstadoIntento;
	medio: MedioPago;
	/** Lo calcula el servidor: manda sobre el total que ve el cliente. */
	monto: number;
	moneda: string;
	cargoPasarelaId: string;
	cargoIds: number[];
}

export interface IntentoPagoEstado extends IntentoPago {
	mensaje?: string | null;
}

export interface IniciarIntentoRequest {
	cargoIds: number[];
	medio: MedioPago;
}
// #endregion
