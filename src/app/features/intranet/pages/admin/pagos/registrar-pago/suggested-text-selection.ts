/**
 * A1-P06: un texto sugerido (el «S/N» del comprobante) queda seleccionado al enfocar el campo, así lo que se escribe lo
 * reemplaza en vez de sumarse. Sin Angular: la página la crea con la pregunta «¿el campo tiene el sugerido?».
 */
export class SuggestedTextSelection {
	/** Lo pone `focus`: el clic que dio el foco no debe quitar la selección al soltar. */
	private skipMouseup = false;

	constructor(private readonly hasSuggestion: () => boolean) {}

	focus(event: FocusEvent): void {
		if (!this.hasSuggestion()) return;
		const field = event.target as HTMLInputElement;
		this.skipMouseup = true;
		// Después del foco: iOS ignora una selección hecha dentro del propio evento.
		setTimeout(() => field.setSelectionRange(0, field.value.length));
	}

	/** Al soltar el clic que dio el foco el navegador quitaría la selección: se anula ese único `mouseup`. */
	mouseup(event: MouseEvent): void {
		if (!this.skipMouseup) return;
		this.skipMouseup = false;
		event.preventDefault();
	}

	/** Con foco por teclado no llega ese `mouseup`: la anulación no debe quedar para el próximo clic. */
	blur(): void {
		this.skipMouseup = false;
	}
}
