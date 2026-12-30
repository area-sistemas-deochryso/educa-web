// #region Imports
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormField, type FieldTree } from '@angular/forms/signals';

import { EduCheckbox, EduDatePicker, EduInputText, EduSelectButton } from '@edu-ui';
import type { CampoDni } from './ficha-dni.logic';
import type { DiferenciasPersona } from './ficha-form.diff';
import { ETIQUETA_CAMPO } from './ficha-form.diff';
import type { BloquePersona, CampoTextoPersona, PersonaForm } from './ficha-form.model';
import type { ErroresFicha } from './ficha-form.validation';
// #endregion

interface CampoTexto {
	key: CampoTextoPersona;
	inputmode?: 'tel' | 'email' | 'numeric';
	autocomplete?: string;
	type?: 'text' | 'email' | 'tel';
}

/** Lo que se pide primero, en el orden de velocidad: apellidos, nombres, teléfono y correo (el documento va antes, aparte). */
const CAMPOS_RAPIDOS: readonly CampoTexto[] = [
	{ key: 'apellidoPaterno' },
	{ key: 'apellidoMaterno' },
	{ key: 'nombres' },
	{ key: 'telefono', inputmode: 'tel', type: 'tel' },
	{ key: 'correo', inputmode: 'email', type: 'email' },
];

/** «Completar después»: se completa con más calma, plegado por defecto. */
const CAMPOS_DESPUES: readonly CampoTexto[] = [
	{ key: 'estadoCivil' },
	{ key: 'religion' },
	{ key: 'gradoInstruccion' },
];

/** Domicilio propio de la persona: solo se edita aquí si NO vive con el alumno (si vive con él, copia el del alumno). */
const CAMPOS_DOMICILIO: readonly CampoTexto[] = [
	{ key: 'domicilio' },
	{ key: 'departamento' },
	{ key: 'provincia' },
	{ key: 'distrito' },
];

const CAMPOS_ORIGEN: readonly CampoTexto[] = [{ key: 'paisNacimiento' }, { key: 'nacionalidad' }];

const CAMPOS_LABORALES: readonly CampoTexto[] = [
	{ key: 'ocupacion' },
	{ key: 'laboralCentro' },
	{ key: 'laboralCargo' },
	{ key: 'laboralDireccion' },
	{ key: 'laboralTelefono', inputmode: 'tel', type: 'tel' },
	{ key: 'laboralCorreo', inputmode: 'email', type: 'email' },
];

const TIPOS_DOCUMENTO = [
	{ valor: 'DNI', etiqueta: 'DNI' },
	{ valor: 'CE', etiqueta: 'Carné de extranjería' },
	{ valor: 'OTRO', etiqueta: 'Otro' },
];

const VIVE = [
	{ valor: true, etiqueta: 'Sí' },
	{ valor: false, etiqueta: 'No' },
];

/**
 * Una persona de la ficha (padre, madre o apoderado), en dos modos: `personal` (documento y datos de la
 * persona) y `laboral` (los cinco datos de trabajo, que el papel agrupa aparte). Presentacional: recibe el árbol de
 * campos del formulario y emite «buscar»; la búsqueda y las reglas viven en el facade.
 */
@Component({
	selector: 'app-ficha-persona',
	standalone: true,
	imports: [EduCheckbox, EduDatePicker, EduInputText, EduSelectButton, FormField, NgTemplateOutlet],
	templateUrl: './ficha-persona.component.html',
	styleUrl: './ficha-persona.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FichaPersonaComponent {
	readonly persona = input.required<FieldTree<PersonaForm>>();

	/** Control de un campo de texto: método tipado porque la plantilla de campo recibe la clave como `any`. */
	control(clave: CampoTextoPersona): FieldTree<PersonaForm>[CampoTextoPersona] {
		return this.persona()[clave];
	}
	readonly bloque = input.required<BloquePersona>();
	readonly modo = input<'personal' | 'laboral'>('personal');
	readonly errores = input<ErroresFicha>({});
	readonly diferencias = input<DiferenciasPersona>({});
	readonly buscando = input(false);
	readonly mensaje = input<string | null>(null);
	/** Nombres y apellidos verificados por la consulta de DNI (xrepo-130): no se editan hasta «Corregir». */
	readonly bloqueados = input<ReadonlySet<CampoDni>>(new Set<CampoDni>());
	/** Aviso informativo de la consulta del DNI (cupo agotado o fuente caída); nunca bloquea. */
	readonly mensajeDni = input<string | null>(null);
	readonly soloLectura = input(false);
	/** Solo el apoderado: campo «Parentesco» (tía, tío, abuelo…), primero del bloque. */
	readonly parentesco = input<FieldTree<string> | null>(null);
	/** `true` = vive con el alumno: su domicilio es el del alumno (INV-PG34) y aquí solo se muestra la leyenda. */
	readonly mismoDomicilio = input(false);

	readonly buscar = output();
	/** «Corregir»: la persona pide editar lo que la consulta de DNI verificó. */
	readonly corregir = output();

	protected readonly rapidos = CAMPOS_RAPIDOS;
	protected readonly despues = CAMPOS_DESPUES;
	protected readonly domicilio = CAMPOS_DOMICILIO;
	protected readonly origen = CAMPOS_ORIGEN;
	protected readonly laborales = CAMPOS_LABORALES;
	protected readonly tiposDocumento = TIPOS_DOCUMENTO;
	protected readonly vive = VIVE;
	protected readonly hoy = new Date();
	protected readonly etiqueta = (key: string): string => ETIQUETA_CAMPO[key] ?? key;

	protected readonly hayDiferencias = computed(() => Object.keys(this.diferencias()).length > 0);

	/** «Completar después» se abre solo si ahí hay un dato que difiere de lo guardado o un error: no se esconde un aviso. */
	protected readonly despuesAbierto = computed(() => {
		const claves = [...CAMPOS_DESPUES, ...CAMPOS_DOMICILIO, ...CAMPOS_ORIGEN].map((c) => c.key as string).concat('fechaNacimiento');
		return claves.some((k) => this.diferencia(k) !== null || this.error(k) !== null);
	});

	protected id(key: string): string {
		return `${this.bloque()}-${this.modo()}-${key}`;
	}

	protected error(key: string): string | null {
		return this.errores()[`${this.bloque()}.${key}`] ?? null;
	}

	protected diferencia(key: string): string | null {
		return (this.diferencias() as Record<string, string | undefined>)[key] ?? null;
	}

	/** `aria-describedby` solo con lo que existe en el DOM: el error y/o la nota de lo guardado. */
	protected descripcion(key: string): string | null {
		const ids = [this.error(key) ? `${this.id(key)}-error` : null, this.diferencia(key) ? `${this.id(key)}-dif` : null].filter(Boolean);
		return ids.length > 0 ? ids.join(' ') : null;
	}

	protected onEnterDocumento(event: Event): void {
		event.preventDefault();
		if (!this.soloLectura()) this.buscar.emit();
	}
}
