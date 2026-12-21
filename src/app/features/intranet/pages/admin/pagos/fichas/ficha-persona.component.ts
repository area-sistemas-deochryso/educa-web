// #region Imports
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { FormField, type FieldTree } from '@angular/forms/signals';

import { EduCheckbox, EduDatePicker, EduInputText, EduSelectButton } from '@edu-ui';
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

/** Orden del papel: primero los apellidos y los nombres. */
const CAMPOS_PERSONALES: readonly CampoTexto[] = [
	{ key: 'apellidoPaterno' },
	{ key: 'apellidoMaterno' },
	{ key: 'nombres' },
	{ key: 'paisNacimiento' },
	{ key: 'nacionalidad' },
	{ key: 'domicilio' },
	{ key: 'departamento' },
	{ key: 'provincia' },
	{ key: 'distrito' },
	{ key: 'telefono', inputmode: 'tel', type: 'tel' },
	{ key: 'correo', inputmode: 'email', type: 'email' },
	{ key: 'estadoCivil' },
	{ key: 'religion' },
	{ key: 'gradoInstruccion' },
];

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
 * Una persona de la ficha (padre, madre o responsable «otro»), en dos modos: `personal` (documento y datos de la
 * persona) y `laboral` (los cinco datos de trabajo, que el papel agrupa aparte). Presentacional: recibe el árbol de
 * campos del formulario y emite «buscar»; la búsqueda y las reglas viven en el facade.
 */
@Component({
	selector: 'app-ficha-persona',
	standalone: true,
	imports: [EduCheckbox, EduDatePicker, EduInputText, EduSelectButton, FormField],
	templateUrl: './ficha-persona.component.html',
	styleUrl: './ficha-persona.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FichaPersonaComponent {
	readonly persona = input.required<FieldTree<PersonaForm>>();
	readonly bloque = input.required<BloquePersona>();
	readonly modo = input<'personal' | 'laboral'>('personal');
	readonly errores = input<ErroresFicha>({});
	readonly diferencias = input<DiferenciasPersona>({});
	readonly buscando = input(false);
	readonly mensaje = input<string | null>(null);
	readonly soloLectura = input(false);

	readonly buscar = output();

	protected readonly campos = computed(() => (this.modo() === 'personal' ? CAMPOS_PERSONALES : CAMPOS_LABORALES));
	protected readonly tiposDocumento = TIPOS_DOCUMENTO;
	protected readonly vive = VIVE;
	protected readonly hoy = new Date();
	protected readonly etiqueta = (key: string): string => ETIQUETA_CAMPO[key] ?? key;

	protected readonly hayDiferencias = computed(() => Object.keys(this.diferencias()).length > 0);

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
