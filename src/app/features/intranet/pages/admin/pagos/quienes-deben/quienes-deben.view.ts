import type { PagosCategoria } from '@data/models';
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
