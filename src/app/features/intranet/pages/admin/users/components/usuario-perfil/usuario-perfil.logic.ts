import type { CuentaCargo, EstadoCuenta, EstudianteAsistencia, PagosCategoria } from '@data/models';
import type { ChartDatum, ChartTone } from '@features/intranet/pages/section-hub/widgets/charts';
import type { UsuarioDetalle } from '../../models';

// #region Capacidades del perfil
/** Capabilities que gobiernan cada tarjeta del Resumen: sin ellas la tarjeta no se muestra. */
export const PERFIL_CAPABILITIES = {
	pagos: 'PAGOS_API_MANAGE',
	asistencia: 'ASISTENCIA_ADMIN_PAGE_VIEW',
	permisos: 'PERMISOS_USUARIO_API_MANAGE',
	salones: 'SALONES_PAGE_VIEW',
} as const;

export interface PerfilCapabilities {
	pagos: boolean;
	asistencia: boolean;
	permisos: boolean;
	salones: boolean;
}
// #endregion

// #region Enlaces a otros módulos
export type PerfilLinkKey = 'pagos' | 'asistencia' | 'permisos' | 'salones';

export interface PerfilLink {
	key: PerfilLinkKey;
	label: string;
	description: string;
	icon: string;
	commands: readonly (string | number)[];
	queryParams: Record<string, string | number>;
}

type PerfilLinkSource = Pick<UsuarioDetalle, 'id' | 'dni' | 'rol' | 'nombreCompleto' | 'salonId' | 'salonNombre' | 'salones'>;

/** Código de tipo de persona del módulo de asistencia (`TipoPersonaAsistencia`) según el rol. */
export function tipoPersonaAsistencia(rol: string): string {
	switch (rol) {
		case 'Profesor':
			return 'P';
		case 'Asistente Administrativo':
			return 'A';
		case 'Coordinador Académico':
			return 'C';
		case 'Promotor':
			return 'M';
		case 'Director':
			return 'D';
		default:
			return 'E';
	}
}

/**
 * Enlaces del Resumen visibles para la persona y las capabilities del usuario actual.
 * Estado de cuenta solo existe para estudiantes; Salón, solo si la persona tiene salón.
 */
export function buildPerfilLinks(usuario: PerfilLinkSource, caps: PerfilCapabilities): PerfilLink[] {
	const links: PerfilLink[] = [];
	if (caps.pagos && usuario.rol === 'Estudiante') {
		links.push({
			key: 'pagos',
			label: 'Estado de cuenta',
			description: 'Cargos, pagos y saldo',
			icon: 'pi pi-wallet',
			commands: ['/intranet/admin/pagos/estado-cuenta', usuario.id],
			queryParams: {},
		});
	}
	if (caps.asistencia) {
		links.push({
			key: 'asistencia',
			label: 'Asistencia',
			description: 'Registros de la persona',
			icon: 'pi pi-calendar-clock',
			commands: ['/intranet/admin/asistencias/gestion'],
			queryParams: { tipoPersona: tipoPersonaAsistencia(usuario.rol), dni: usuario.dni },
		});
	}
	if (caps.permisos) {
		links.push({
			key: 'permisos',
			label: 'Permisos por usuario',
			description: 'Excepciones sobre su rol',
			icon: 'pi pi-key',
			commands: ['/intranet/admin/permisos/usuarios'],
			queryParams: { usuario: usuario.id, dni: usuario.dni, nombre: usuario.nombreCompleto, rol: usuario.rol },
		});
	}
	const tieneSalon = !!usuario.salonId || !!usuario.salonNombre || (usuario.salones?.length ?? 0) > 0;
	if (caps.salones && tieneSalon) {
		links.push({
			key: 'salones',
			label: 'Salón',
			description: 'Gestión de salones',
			icon: 'pi pi-building',
			commands: ['/intranet/admin/salones'],
			queryParams: {},
		});
	}
	return links;
}
// #endregion

// #region Asistencia del mes
export interface AsistenciaMesView {
	porcentaje: number | null;
	presentes: number;
	tardanzas: number;
	faltas: number;
	justificados: number;
	diasExigibles: number;
}

/** Clave `yyyy-mm` del mes de consulta (mes local). */
export function monthKey(date: Date): string {
	return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * Cifra del mes de un estudiante dentro de la respuesta del salón. El porcentaje lo calcula el servidor (INV-C19):
 * aquí solo se elige la fila de la persona. `null` si no está en la lista o el servidor no envió el resumen.
 */
export function asistenciaMesFromSalon(lista: readonly EstudianteAsistencia[], estudianteId: number): AsistenciaMesView | null {
	const resumen = lista.find((e) => e.estudianteId === estudianteId)?.resumen;
	if (!resumen) return null;
	return {
		porcentaje: resumen.porcentaje,
		presentes: resumen.presentes,
		tardanzas: resumen.tardanzas,
		faltas: resumen.faltas,
		justificados: resumen.justificados,
		diasExigibles: resumen.diasExigibles,
	};
}
// #endregion

// #region Situación de pagos
export interface PagosSituacionView {
	categoria: PagosCategoria;
	categoriaLabel: string;
	tone: ChartTone;
	cuotasVencidas: number;
	deudaVencida: number;
	pendienteTotal: number;
	sinConfirmar: boolean;
	segments: ChartDatum[];
}

const CATEGORIA_LABEL: Readonly<Record<PagosCategoria, string>> = {
	AlDia: 'Al día',
	PagoParcial: 'Pago parcial',
	ConDeuda: 'Con deuda',
};

const CATEGORIA_TONE: Readonly<Record<PagosCategoria, ChartTone>> = {
	AlDia: 'success',
	PagoParcial: 'warn',
	ConDeuda: 'danger',
};

/** Tono de la etiqueta de categoría (texto + color, nunca solo color). */
export function categoriaChipTone(categoria: PagosCategoria): 'ok' | 'warn' | 'critical' {
	return categoria === 'AlDia' ? 'ok' : categoria === 'PagoParcial' ? 'warn' : 'critical';
}

function countBy(cargos: readonly CuentaCargo[], estados: readonly CuentaCargo['estado'][]): number {
	return cargos.filter((c) => estados.includes(c.estado)).length;
}

/** Resume el estado de cuenta tal como lo informa el servidor (categoría, deuda vencida y pendiente). */
export function pagosSituacionFrom(cuenta: EstadoCuenta): PagosSituacionView {
	const cargos = cuenta.cargos ?? [];
	const vencidas = countBy(cargos, ['Vencida']);
	const segments: ChartDatum[] = [
		{ label: 'Pagadas', value: countBy(cargos, ['Pagado']), tone: 'success' as ChartTone },
		{ label: 'En plazo', value: countBy(cargos, ['EnPlazo', 'Pendiente']), tone: 'info' as ChartTone },
		{ label: 'Vencidas', value: vencidas, tone: 'danger' as ChartTone },
	].filter((s) => s.value > 0);
	return {
		categoria: cuenta.categoria,
		categoriaLabel: CATEGORIA_LABEL[cuenta.categoria] ?? cuenta.categoria,
		tone: CATEGORIA_TONE[cuenta.categoria] ?? 'neutral',
		cuotasVencidas: vencidas,
		deudaVencida: cuenta.deudaVencida,
		pendienteTotal: cuenta.pendienteTotal,
		sinConfirmar: cuenta.tieneDatosSinConfirmar,
		segments,
	};
}
// #endregion

// #region Cuenta
export interface CuentaView {
	correo: string | null;
	registrado: string | null;
	modificado: string | null;
}

function datePart(iso: string | undefined | null): string | null {
	if (!iso || iso.length < 10) return null;
	const [y, m, d] = iso.slice(0, 10).split('-');
	return `${d}/${m}/${y}`;
}

/** Datos de cuenta que ya trae el modelo (el detalle no incluye «último ingreso»). */
export function cuentaFrom(usuario: Pick<UsuarioDetalle, 'correo' | 'fechaRegistro' | 'fechaModificacion'>): CuentaView {
	return {
		correo: usuario.correo?.trim() || null,
		registrado: datePart(usuario.fechaRegistro),
		modificado: datePart(usuario.fechaModificacion),
	};
}
// #endregion

// #region Familia
export interface ApoderadoView {
	nombre: string | null;
	telefono: string | null;
	correo: string | null;
	telHref: string | null;
	mailHref: string | null;
	faltantes: string[];
}

function clean(value: string | undefined | null): string | null {
	const v = value?.trim();
	return v ? v : null;
}

/** Apoderado con enlaces `tel:`/`mailto:` (solo si hay dato) y lista de lo que falta. */
export function apoderadoFrom(datos: { nombreApoderado?: string | null; telefonoApoderado?: string | null; correoApoderado?: string | null }): ApoderadoView {
	const nombre = clean(datos.nombreApoderado);
	const telefono = clean(datos.telefonoApoderado);
	const correo = clean(datos.correoApoderado);
	const telDigits = telefono?.replace(/[^\d+]/g, '') ?? '';
	const faltantes: string[] = [];
	if (!nombre) faltantes.push('nombre');
	if (!telefono) faltantes.push('teléfono');
	if (!correo) faltantes.push('correo');
	return {
		nombre,
		telefono,
		correo,
		telHref: telDigits ? `tel:${telDigits}` : null,
		mailHref: correo ? `mailto:${correo}` : null,
		faltantes,
	};
}
// #endregion
