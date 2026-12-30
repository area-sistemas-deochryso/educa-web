/**
 * Open a Blob in a new browser tab and revoke its object URL.
 *
 * @param blob File data to view.
 * @example
 * viewBlobInNewTab(pdfBlob);
 */
export function viewBlobInNewTab(blob: Blob): void {
	const url = window.URL.createObjectURL(blob);
	window.open(url, '_blank');
	setTimeout(() => window.URL.revokeObjectURL(url), 100);
}

/**
 * Strip accents, spaces and punctuation from a label so it's safe to use as a filename segment.
 *
 * @example
 * sanitizeFileNameSegment('Asist. Admin.'); // 'AsistAdmin'
 * sanitizeFileNameSegment('Día'); // 'Dia'
 */
export function sanitizeFileNameSegment(label: string): string {
	return label.normalize('NFD').replace(/[^a-zA-Z0-9]/g, '');
}

/**
 * Slugify a label into lowercase, underscore-separated, accent-free segments
 * for filenames that follow the `word_word_word` convention (as opposed to
 * {@link sanitizeFileNameSegment}'s PascalCase-concatenated style).
 *
 * @example
 * slugifyFileNameSegment('María José Pérez'); // 'maria_jose_perez'
 */
export function slugifyFileNameSegment(label: string): string {
	return label
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '_')
		.replace(/^_+|_+$/g, '');
}

/**
 * Download a Blob as a file and revoke its object URL.
 *
 * @param blob File data to download.
 * @param fileName File name to save as.
 * @example
 * downloadBlob(pdfBlob, 'report.pdf');
 */
export function downloadBlob(blob: Blob, fileName: string): void {
	const url = window.URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = fileName;
	document.body.appendChild(a);
	a.click();
	document.body.removeChild(a);
	window.URL.revokeObjectURL(url);
}

/**
 * Open a Blob in a new tab; if the browser blocks the pop-up, download it instead.
 *
 * @param blob File data to view.
 * @param fileName File name used when falling back to a download.
 * @returns `'abierto'` when a tab was opened, `'descargado'` when the pop-up was blocked.
 * @example
 * openBlobInNewTabOrDownload(pdfBlob, 'ficha.pdf');
 */
export function openBlobInNewTabOrDownload(blob: Blob, fileName: string): 'abierto' | 'descargado' {
	const url = window.URL.createObjectURL(blob);
	const ventana = window.open(url, '_blank');
	if (ventana) {
		// La pestaña nueva necesita la URL viva mientras carga el visor: se revoca con holgura.
		setTimeout(() => window.URL.revokeObjectURL(url), 60_000);
		return 'abierto';
	}
	window.URL.revokeObjectURL(url);
	downloadBlob(blob, fileName);
	return 'descargado';
}

/**
 * Muestra un Blob en una pestaña que se abrió ANTES de la petición (dentro del clic del usuario, así el navegador no la
 * bloquea aunque la respuesta tarde). Si esa pestaña no existe o se cerró, descarga el archivo.
 *
 * @param ventana Pestaña abierta con `window.open('', '_blank')` al hacer clic (o `null` si la bloquearon).
 * @param blob File data to view.
 * @param fileName File name used when falling back to a download.
 * @returns `'abierto'` when it was shown in the tab, `'descargado'` otherwise.
 */
export function showBlobInWindowOrDownload(ventana: Window | null, blob: Blob, fileName: string): 'abierto' | 'descargado' {
	const url = window.URL.createObjectURL(blob);
	if (ventana && !ventana.closed) {
		ventana.location.href = url;
		// El visor necesita la URL viva mientras carga: se revoca con holgura.
		setTimeout(() => window.URL.revokeObjectURL(url), 60_000);
		return 'abierto';
	}
	window.URL.revokeObjectURL(url);
	downloadBlob(blob, fileName);
	return 'descargado';
}
