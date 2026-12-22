const REMOTE_SRC = /^\s*(?:https?:)?\/\//i;

/**
 * Prepara el HTML de un correo para la vista previa dentro de la intranet: quita las imágenes remotas
 * (evita tracking pixels y filtrar la IP del admin) y fuerza `rel="noopener noreferrer"` en los enlaces.
 * Angular sigue sanitizando el resultado en `[innerHTML]` (sin scripts ni handlers).
 */
export function sanitizeEmailPreviewHtml(html: string): string {
	if (typeof DOMParser === 'undefined') return html;
	const doc = new DOMParser().parseFromString(html, 'text/html');
	doc.querySelectorAll('img').forEach((img) => {
		if (REMOTE_SRC.test(img.getAttribute('src') ?? '')) {
			img.removeAttribute('src');
			img.removeAttribute('srcset');
		}
	});
	doc.querySelectorAll('a').forEach((a) => {
		a.setAttribute('rel', 'noopener noreferrer');
		a.setAttribute('target', '_blank');
	});
	return doc.body.innerHTML;
}
