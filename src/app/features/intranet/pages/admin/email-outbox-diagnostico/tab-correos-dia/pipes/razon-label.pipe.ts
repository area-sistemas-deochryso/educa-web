import { Pipe, PipeTransform } from '@angular/core';

import { DiagnosticoRazon } from '../models/correos-dia.models';

export const RAZON_LABELS: Record<DiagnosticoRazon, string> = {
	SIN_CORREO: 'Sin correo apoderado',
	BLACKLISTED: 'Apoderado bloqueado',
	FALLIDO: 'Envío fallido',
	PENDIENTE: 'Aún pendiente',
	SIN_RASTRO: 'Sin registro de envío',
};

@Pipe({ name: 'razonLabel', standalone: true, pure: true })
export class RazonLabelPipe implements PipeTransform {
	transform(value: DiagnosticoRazon | string): string {
		return RAZON_LABELS[value as DiagnosticoRazon] ?? value;
	}
}
