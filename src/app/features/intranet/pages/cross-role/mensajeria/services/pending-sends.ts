/**
 * Envíos propios aún sin confirmar por el servidor.
 *
 * El BE emite el eco por SignalR con la identidad efectiva ("ver como"), que puede
 * no coincidir con el DNI de sesión. El contenido pendiente identifica el eco propio
 * sin depender de la identidad.
 */
export class PendingSends {
	private items: { tempId: number; contenido: string; conversacionId: number }[] = [];

	add(tempId: number, contenido: string, conversacionId: number): void {
		this.items.push({ tempId, contenido, conversacionId });
	}

	remove(tempId: number): void {
		this.items = this.items.filter((p) => p.tempId !== tempId);
	}

	/**
	 * Consume y devuelve el `tempId` del envío pendiente más antiguo con ese contenido en esa
	 * conversación, o `null`. El contenido solo no identifica el eco: un mensaje ajeno idéntico
	 * en otra conversación no debe consumir un envío propio.
	 */
	take(contenido: string, conversacionId: number | null): number | null {
		if (conversacionId === null) return null;
		const pending = this.items.find((p) => p.contenido === contenido && p.conversacionId === conversacionId);
		if (!pending) return null;
		this.remove(pending.tempId);
		return pending.tempId;
	}
}
