import type { PagosCategoria, QuienDebeFila } from '@data/models';
import type { EduTagSeverity } from '@edu-ui';

export interface CategoriaView {
	label: string;
	severity: EduTagSeverity;
	icon: string;
}

/** Cómo se rotula cada categoría de pago (texto + icono + color: nunca solo color). */
export const CATEGORIAS: Record<PagosCategoria, CategoriaView> = {
	AlDia: { label: 'Al día', severity: 'success', icon: 'pi pi-check-circle' },
	PagoParcial: { label: 'Pago parcial', severity: 'warn', icon: 'pi pi-exclamation-circle' },
	ConDeuda: { label: 'Con deuda', severity: 'danger', icon: 'pi pi-times-circle' },
};

/**
 * «Cobrar matrícula» se ofrece salvo que el BE diga explícitamente que no hay nada que cobrar (`Cobrada` o `NoAplica`).
 * Si el campo no llega (BE sin BE-04) se conserva el botón: así el FE puede publicarse antes sin quitárselo a nadie.
 */
export function puedeCobrarMatricula(fila: Pick<QuienDebeFila, 'estadoMatricula'>): boolean {
	return fila.estadoMatricula == null || fila.estadoMatricula === 'Cobrable';
}
