// #region FAQ Admin (GET/POST/PUT/DELETE /api/admin/faq*)
// Ver `educa-coord/contracts/api-catalog.md` § Ayuda y `Educa.API` FaqAdminDto/CrearFaqDto/
// ActualizarFaqDto/WizardInputDto/WizardPasoInputDto.

/** Paso del wizard tal como lo envía/recibe el admin (editable). */
export interface WizardPasoInput {
	orden: number;
	/** Título corto del paso (máx. 120). `null`/ausente → la guía deriva uno del texto. */
	titulo?: string | null;
	texto: string;
	imagenUrl: string | null;
}

/** Captura subida desde la intranet: nombre final y URL pública para el paso de una guía. */
export interface FaqImagenSubida {
	fileName: string;
	url: string;
}

/** Wizard completo tal como lo envía el admin al crear/editar — se reemplaza en bloque. */
export interface WizardInput {
	titulo: string | null;
	pasos: WizardPasoInput[];
}

/** FAQ para el panel de administración — incluye estado, capability cruda y RowVersion. */
export interface FaqAdminDto {
	id: number;
	pregunta: string;
	respuesta: string;
	categoria: string | null;
	/** Palabras clave separadas por `, ` (máx. 500 caracteres); el servidor las normaliza. */
	palabrasClave?: string | null;
	capabilityId: number | null;
	capabilityCodigo: string | null;
	estado: boolean;
	wizard: WizardInput | null;
	rowVersion: string;
}

export interface CrearFaqRequest {
	pregunta: string;
	respuesta: string;
	categoria: string | null;
	/** Omitirla en el PUT la borra: siempre se reenvía. */
	palabrasClave: string | null;
	capabilityId: number | null;
	wizard: WizardInput | null;
}

export interface ActualizarFaqRequest {
	pregunta: string;
	respuesta: string;
	categoria: string | null;
	/** Omitirla en el PUT la borra: siempre se reenvía. */
	palabrasClave: string | null;
	capabilityId: number | null;
	wizard: WizardInput | null;
	rowVersion: string;
}

/** Shape del formulario de crear/editar (previo a construir el request). */
export interface FaqAdminFormData {
	pregunta: string;
	respuesta: string;
	categoria: string | null;
	/** Omitirla en el PUT la borra: siempre se reenvía. */
	palabrasClave: string | null;
	capabilityId: number | null;
	wizard: WizardInput | null;
}
// #endregion
