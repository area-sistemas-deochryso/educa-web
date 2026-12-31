// #region Imports
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { FormField, type FieldTree } from '@angular/forms/signals';

import { EduCheckbox, EduDatePicker, EduInputText, EduSelect, EduSelectButton, EduTextarea } from '@edu-ui';
import type { FichaMedioPago, SedeFicha } from '@data/models';
import type { CampoDni } from './ficha-dni.logic';
import { OPCIONES_MEDIO_PAGO, OPCIONES_TIPO_VERANO, type FichaForm, opcionesPais } from './ficha-form.model';
import type { CampoLigado, VinculoPersona } from './ficha-form.telefonos';
import type { ErroresFicha } from './ficha-form.validation';
import type { OpcionGrado } from './ficha-form.facade';
import { FichaAdjuntoNeeComponent } from './ficha-adjunto-nee.component';
import { FichaOpcionesComponent } from './ficha-opciones.component';
// #endregion

interface CampoTexto {
	key: 'apellidoPaterno' | 'apellidoMaterno' | 'nombres' | 'paisNacimiento' | 'nacionalidad' | 'domicilio' | 'departamento' | 'provincia' | 'distrito' | 'telefono' | 'preguntarPor' | 'colegioProcedencia';
	etiqueta: string;
	inputmode?: 'tel';
	type?: 'text' | 'tel';
	/** Columnas que ocupa en la grilla compacta: `doble` = 2, `todo` = la fila completa. */
	ancho?: 'doble' | 'todo';
}

/**
 * Nacionalidad: va con los datos del alumno, después del país (que es un selector). Se rellena sola con el gentilicio del país
 * elegido y se puede corregir a mano.
 */
const NACIONALIDAD: CampoTexto = { key: 'nacionalidad', etiqueta: 'Nacionalidad' };

/** Orden por velocidad: apellidos y nombres juntos, luego los teléfonos; lo demás, abajo. */
const NOMBRES: readonly CampoTexto[] = [
	{ key: 'apellidoPaterno', etiqueta: 'Apellido paterno' },
	{ key: 'apellidoMaterno', etiqueta: 'Apellido materno' },
	{ key: 'nombres', etiqueta: 'Nombres' },
];

/** Un solo teléfono, el del apoderado: nunca se pide número a un menor (xrepo-131 F10). */
const TELEFONO: CampoTexto = { key: 'telefono', etiqueta: 'Teléfono del apoderado', inputmode: 'tel', type: 'tel' };

/** Se pregunta en mostrador solo con la ficha completa. */
const PREGUNTAR_POR: CampoTexto = { key: 'preguntarPor', etiqueta: 'Preguntar por' };

/** Colegio de procedencia: vacío en una ficha en blanco; «Educa» llega ya puesto para un alumno que ya estuvo. */
const COLEGIO: CampoTexto = { key: 'colegioProcedencia', etiqueta: 'Colegio de procedencia' };

const ARTICULO: Readonly<Record<VinculoPersona, string>> = { Madre: 'la madre', Padre: 'el padre', Apoderado: 'el apoderado' };

/** Qué parte de los datos del alumno se pinta; el padre arma el paso con varias instancias. */
export type ParteAlumno = 'datos' | 'telefonos' | 'domicilio' | 'inscripcion';

/** Domicilio del alumno: la única fuente; quien vive con él lo copia (INV-PG34). */
const DOMICILIO: readonly CampoTexto[] = [
	{ key: 'domicilio', etiqueta: 'Dirección', ancho: 'todo' },
	{ key: 'departamento', etiqueta: 'Departamento' },
	{ key: 'provincia', etiqueta: 'Provincia' },
	{ key: 'distrito', etiqueta: 'Distrito' },
];

const TIPOS_DOCUMENTO = [
	{ valor: 'DNI', etiqueta: 'DNI' },
	{ valor: 'CE', etiqueta: 'Carné de extranjería' },
	{ valor: 'OTRO', etiqueta: 'Otro' },
];

const SEXOS = [
	{ valor: 'M', etiqueta: 'Masculino' },
	{ valor: 'F', etiqueta: 'Femenino' },
];

/**
 * Datos del alumno, por partes (`parte`): datos personales, teléfonos, domicilio e inscripción; el padre arma cada subpestaña. Presentacional:
 * recibe el árbol de campos y las opciones. En modo vacacional (`reducido`) muestra solo lo que se pide en mostrador;
 * los campos ocultos no se borran (solo no se pintan).
 */
@Component({
	selector: 'app-ficha-postulante',
	standalone: true,
	imports: [EduCheckbox, EduDatePicker, EduInputText, EduSelect, EduSelectButton, EduTextarea, FormField, NgTemplateOutlet, FichaAdjuntoNeeComponent, FichaOpcionesComponent],
	templateUrl: './ficha-postulante.component.html',
	styleUrl: './ficha-persona.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FichaPostulanteComponent {
	readonly campos = input.required<FieldTree<FichaForm>>();
	readonly parte = input<ParteAlumno>('datos');
	/** De quién sale cada campo que sigue a la familia; `null` = escrito a mano. */
	readonly vinculos = input<Readonly<Record<CampoLigado, VinculoPersona | null>>>({ preguntarPor: null });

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
	/** Pestaña Verano: se pide el tipo de verano (solo seguimiento). */
	readonly verano = input(false);
	/** Adjunto de la necesidad especial (xrepo-131 F10): nombre actual, si ya está guardado, si espera al guardado, y su estado. */
	readonly adjuntoNombre = input<string | null>(null);
	readonly adjuntoGuardado = input(false);
	readonly adjuntoEnCola = input(false);
	readonly adjuntoOcupado = input(false);
	readonly errorAdjunto = input<string | null>(null);
	/** Modo vacacional: formulario reducido. */
	readonly reducido = input(false);
	/** Ficha de solo consulta: no se ofrece «Corregir». */
	readonly soloLectura = input(false);
	/** Nombres y apellidos verificados por la consulta de DNI (xrepo-130): no se editan hasta «Corregir». */
	readonly bloqueados = input<ReadonlySet<CampoDni>>(new Set<CampoDni>());
	/** Aviso informativo de la consulta del DNI (cupo agotado o fuente caída); nunca bloquea. */
	readonly mensajeDni = input<string | null>(null);
	/** «Corregir»: la persona pide editar lo que la consulta de DNI verificó. */
	readonly corregir = output();
	readonly adjuntoElegido = output<File>();
	readonly adjuntoQuitado = output();
	readonly adjuntoDescargado = output();
	/** La casilla de necesidad especial se tocó: quien lo usa decide si pide confirmar (p. ej. al desmarcar con adjunto). */
	readonly necesidadTocada = output();

	protected readonly nombres = NOMBRES;
	protected readonly telefonos = computed(() => (this.reducido() ? [TELEFONO] : [TELEFONO, PREGUNTAR_POR]));
	protected readonly nacionalidad = NACIONALIDAD;
	protected readonly colegio = COLEGIO;
	protected readonly domicilio = DOMICILIO;
	protected readonly tiposDocumento = TIPOS_DOCUMENTO;
	protected readonly sexos = SEXOS;
	protected readonly tiposVerano = [...OPCIONES_TIPO_VERANO];
	protected readonly mediosPago = OPCIONES_MEDIO_PAGO;
	protected readonly hoy = new Date();

	/** País: la lista fija y, si la ficha trae uno fuera de ella (texto libre antiguo), ese valor como opción extra. */
	protected readonly opcionesPais = computed(() => opcionesPais(this.campos().paisNacimiento().value()));
	protected readonly opcionesAnio = computed(() => this.anios().map((a) => ({ valor: a, etiqueta: String(a) })));
	protected readonly medioPagoElegido = computed<FichaMedioPago | null>(() => this.campos().medioPago().value());

	protected error(key: string): string | null {
		return this.errores()[`postulante.${key}`] ?? null;
	}

	/** «Mismo número que la madre» / «Sugerido desde el padre»; `null` si el campo no está ligado a nadie. */
	protected leyenda(key: string): string | null {
		if (key !== 'preguntarPor') return null;
		const vinculo = this.vinculos()[key];
		if (vinculo === null) return null;
		return `Sugerido desde ${ARTICULO[vinculo]}. Escribe otro nombre si es distinto.`;
	}

	protected descripcion(key: string): string | null {
		const ids = [this.error(key) ? `postulante-${key}-error` : null, this.leyenda(key) ? `postulante-${key}-vinculo` : null].filter(Boolean);
		return ids.length > 0 ? ids.join(' ') : null;
	}

	/** Con el campo ligado, al tocarlo se selecciona todo: escribir encima reemplaza el número sugerido. */
	protected seleccionarSiVinculado(evento: Event, key: string): void {
		if (this.leyenda(key) !== null) (evento.target as HTMLInputElement).select();
	}

	/** Tocar el medio activo lo quita (el método de pago es opcional). Respeta el solo-lectura del formulario. */
	protected elegirMedioPago(valor: string): void {
		const campo = this.campos().medioPago();
		if (campo.disabled()) return;
		campo.value.set(campo.value() === valor ? null : (valor as FichaMedioPago));
		campo.markAsTouched();
	}
}
