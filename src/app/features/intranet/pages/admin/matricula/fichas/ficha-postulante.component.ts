// #region Imports
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { FormField, type FieldTree } from '@angular/forms/signals';

import { EduCheckbox, EduDatePicker, EduInputText, EduSelect, EduSelectButton, EduTextarea } from '@edu-ui';
import type { FichaMedioPago, SedeFicha } from '@data/models';
import { OPCIONES_MEDIO_PAGO, type FichaForm } from './ficha-form.model';
import type { ErroresFicha } from './ficha-form.validation';
import type { OpcionGrado } from './ficha-form.facade';
import { FichaOpcionesComponent } from './ficha-opciones.component';
// #endregion

interface CampoTexto {
	key: 'apellidoPaterno' | 'apellidoMaterno' | 'nombres' | 'paisNacimiento' | 'nacionalidad' | 'domicilio' | 'departamento' | 'provincia' | 'distrito' | 'telefono' | 'telefonoEmergencia' | 'preguntarPor' | 'viveCon' | 'colegioProcedencia';
	etiqueta: string;
	inputmode?: 'tel';
	type?: 'text' | 'tel';
}

/** Orden por velocidad: apellidos y nombres juntos, luego los teléfonos; lo demás, abajo. */
const NOMBRES: readonly CampoTexto[] = [
	{ key: 'apellidoPaterno', etiqueta: 'Apellido paterno' },
	{ key: 'apellidoMaterno', etiqueta: 'Apellido materno' },
	{ key: 'nombres', etiqueta: 'Nombres' },
];

const TELEFONOS: readonly CampoTexto[] = [
	{ key: 'telefono', etiqueta: 'Teléfono', inputmode: 'tel', type: 'tel' },
	{ key: 'telefonoEmergencia', etiqueta: 'Teléfono de emergencia', inputmode: 'tel', type: 'tel' },
];

/** Lo que se pregunta en mostrador además de lo anterior; el colegio de procedencia parte en «Educa» en una ficha nueva. */
const FRECUENTES: readonly CampoTexto[] = [
	{ key: 'preguntarPor', etiqueta: 'Preguntar por' },
	{ key: 'colegioProcedencia', etiqueta: 'Colegio de procedencia' },
];

/** Domicilio del alumno: la única fuente; quien vive con él lo copia (INV-PG34). */
const DOMICILIO: readonly CampoTexto[] = [
	{ key: 'domicilio', etiqueta: 'Dirección' },
	{ key: 'departamento', etiqueta: 'Departamento' },
	{ key: 'provincia', etiqueta: 'Provincia' },
	{ key: 'distrito', etiqueta: 'Distrito' },
];

/** «Más datos»: plegado, se llena con más calma. */
const MAS_DATOS: readonly CampoTexto[] = [
	{ key: 'paisNacimiento', etiqueta: 'País de nacimiento' },
	{ key: 'nacionalidad', etiqueta: 'Nacionalidad' },
	{ key: 'viveCon', etiqueta: 'Con quién vive (nota libre)' },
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

/**
 * Sección «Postulante» de la ficha. Presentacional: recibe el árbol de campos y las opciones. En modo vacacional
 * (`reducido`) muestra solo lo que se pide en mostrador y un botón «Mostrar ficha completa»; los campos ocultos no se
 * borran (solo no se pintan).
 */
@Component({
	selector: 'app-ficha-postulante',
	standalone: true,
	imports: [EduCheckbox, EduDatePicker, EduInputText, EduSelect, EduSelectButton, EduTextarea, FormField, NgTemplateOutlet, FichaOpcionesComponent],
	templateUrl: './ficha-postulante.component.html',
	styleUrl: './ficha-persona.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FichaPostulanteComponent {
	readonly campos = input.required<FieldTree<FichaForm>>();

	/** Control de un campo de texto: método tipado porque la plantilla de campo recibe la clave como `any`. */
	control(clave: CampoTexto['key']): FieldTree<FichaForm>[CampoTexto['key']] {
		return this.campos()[clave];
	}
	readonly errores = input<ErroresFicha>({});
	readonly grados = input<OpcionGrado[]>([]);
	readonly errorGrados = input(false);
	readonly anios = input<number[]>([]);
	readonly sedes = input<SedeFicha[]>([]);
	readonly errorSedes = input(false);
	readonly tieneNecesidad = input(false);
	/** Modo vacacional: formulario reducido. */
	readonly reducido = input(false);
	/** El periodo es verano: se ofrece volver a la versión reducida cuando se expandió. */
	readonly esVerano = input(false);

	readonly mostrarCompleta = output();
	readonly ocultarCompleta = output();

	protected readonly nombres = NOMBRES;
	protected readonly telefonos = TELEFONOS;
	protected readonly frecuentes = FRECUENTES;
	protected readonly domicilio = DOMICILIO;
	protected readonly masDatos = MAS_DATOS;
	protected readonly tiposDocumento = TIPOS_DOCUMENTO;
	protected readonly sexos = SEXOS;
	protected readonly periodos = PERIODOS;
	protected readonly mediosPago = OPCIONES_MEDIO_PAGO;
	protected readonly hoy = new Date();

	protected readonly opcionesAnio = computed(() => this.anios().map((a) => ({ valor: a, etiqueta: String(a) })));
	protected readonly medioPagoElegido = computed<FichaMedioPago | null>(() => this.campos().medioPago().value());

	protected error(key: string): string | null {
		return this.errores()[`postulante.${key}`] ?? null;
	}

	/** Tocar el medio activo lo quita (el método de pago es opcional). Respeta el solo-lectura del formulario. */
	protected elegirMedioPago(valor: string): void {
		const campo = this.campos().medioPago();
		if (campo.disabled()) return;
		campo.value.set(campo.value() === valor ? null : (valor as FichaMedioPago));
		campo.markAsTouched();
	}
}
