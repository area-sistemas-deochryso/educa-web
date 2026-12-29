// #region Imports
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { FormField, type FieldTree } from '@angular/forms/signals';

import { EduCheckbox, EduDatePicker, EduInputText, EduSelect, EduSelectButton, EduTextarea } from '@edu-ui';
import type { FichaForm } from './ficha-form.model';
import type { ErroresFicha } from './ficha-form.validation';
import type { SedeFicha } from '@data/models';
import type { OpcionGrado } from './ficha-form.facade';
// #endregion

interface CampoTexto {
	key: 'apellidoPaterno' | 'apellidoMaterno' | 'nombres' | 'paisNacimiento' | 'nacionalidad' | 'domicilio' | 'departamento' | 'provincia' | 'distrito' | 'telefono' | 'telefonoEmergencia' | 'preguntarPor' | 'viveCon' | 'colegioProcedencia';
	etiqueta: string;
	inputmode?: 'tel';
	type?: 'text' | 'tel';
}

/** Orden del papel (el domicilio con su ubicación, los teléfonos y «Preguntar por»). «Con quién vive» y el colegio de procedencia cierran la sección. */
const CAMPOS: readonly CampoTexto[] = [
	{ key: 'apellidoPaterno', etiqueta: 'Apellido paterno' },
	{ key: 'apellidoMaterno', etiqueta: 'Apellido materno' },
	{ key: 'nombres', etiqueta: 'Nombres' },
	{ key: 'paisNacimiento', etiqueta: 'País de nacimiento' },
	{ key: 'nacionalidad', etiqueta: 'Nacionalidad' },
	{ key: 'domicilio', etiqueta: 'Domicilio' },
	{ key: 'departamento', etiqueta: 'Departamento' },
	{ key: 'provincia', etiqueta: 'Provincia' },
	{ key: 'distrito', etiqueta: 'Distrito' },
	{ key: 'telefono', etiqueta: 'Teléfono', inputmode: 'tel', type: 'tel' },
	{ key: 'telefonoEmergencia', etiqueta: 'Teléfono de emergencia', inputmode: 'tel', type: 'tel' },
	{ key: 'preguntarPor', etiqueta: 'Preguntar por' },
	{ key: 'viveCon', etiqueta: 'Vive con' },
	{ key: 'colegioProcedencia', etiqueta: 'Colegio de procedencia' },
];

const TIPOS_DOCUMENTO = [
	{ valor: 'DNI', etiqueta: 'DNI' },
	{ valor: 'CE', etiqueta: 'Carné de extranjería' },
	{ valor: 'OTRO', etiqueta: 'Otro' },
];

const PERIODOS = [
	{ valor: 'REGULAR', etiqueta: 'Regular (marzo a diciembre)' },
	{ valor: 'VERANO', etiqueta: 'Verano (enero y febrero)' },
];

const SEXOS = [
	{ valor: 'M', etiqueta: 'Masculino' },
	{ valor: 'F', etiqueta: 'Femenino' },
];

/** Sección «Postulante» de la ficha. Presentacional: recibe el árbol de campos y las opciones. */
@Component({
	selector: 'app-ficha-postulante',
	standalone: true,
	imports: [EduCheckbox, EduDatePicker, EduInputText, EduSelect, EduSelectButton, EduTextarea, FormField],
	templateUrl: './ficha-postulante.component.html',
	styleUrl: './ficha-persona.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FichaPostulanteComponent {
	readonly campos = input.required<FieldTree<FichaForm>>();
	readonly errores = input<ErroresFicha>({});
	readonly grados = input<OpcionGrado[]>([]);
	readonly errorGrados = input(false);
	readonly anios = input<number[]>([]);
	readonly sedes = input<SedeFicha[]>([]);
	readonly errorSedes = input(false);
	readonly tieneNecesidad = input(false);

	protected readonly textos = CAMPOS;
	protected readonly tiposDocumento = TIPOS_DOCUMENTO;
	protected readonly sexos = SEXOS;
	protected readonly periodos = PERIODOS;
	protected readonly hoy = new Date();

	protected readonly opcionesAnio = computed(() => this.anios().map((a) => ({ valor: a, etiqueta: String(a) })));

	protected error(key: string): string | null {
		return this.errores()[`postulante.${key}`] ?? null;
	}
}
