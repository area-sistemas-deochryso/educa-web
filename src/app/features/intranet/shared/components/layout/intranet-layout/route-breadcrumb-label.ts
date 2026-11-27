import type { ActivatedRouteSnapshot } from '@angular/router';

/** Clave de `route.data` con la que una pantalla declara el nombre de su miga de pan. */
export const BREADCRUMB_LABEL_KEY = 'breadcrumbLabel';

/**
 * Nombre de miga que declara la pantalla activa en `route.data.breadcrumbLabel`, o `undefined` si no declara ninguno.
 *
 * Sirve a las pantallas que el menú no lista como entrada propia (p. ej. pestañas de un módulo): sin esto la miga
 * cae en la entrada más larga del menú que prefija su URL y muestra otro nombre. Solo se lee el `data` de la ruta
 * hoja, así que un padre que lo declare no lo propaga a hijas que no lo pidieron.
 */
export function resolveRouteBreadcrumbLabel(root: ActivatedRouteSnapshot): string | undefined {
	let leaf = root;
	while (leaf.firstChild) leaf = leaf.firstChild;
	const label: unknown = leaf.routeConfig?.data?.[BREADCRUMB_LABEL_KEY];
	return typeof label === 'string' && label.trim() ? label : undefined;
}
