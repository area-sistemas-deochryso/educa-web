// #region Imports
import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import type { DestinatarioDto } from '@data/models';
import { EduButton, EduInputText, EduSelect, EduStateBlock } from '@edu-ui';
// #endregion

export interface MensajeNuevo {
	destinatarioDni: string;
	asunto: string;
	contenido: string;
}

// #region Implementation
/** Formulario «Nuevo mensaje» del estudiante: a un profesor o a un compañero. */
@Component({
	selector: 'app-nuevo-mensaje',
	standalone: true,
	imports: [FormsModule, EduButton, EduInputText, EduSelect, EduStateBlock],
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<div class="cabecera">
			<h2>Nuevo mensaje</h2>
			<edu-button label="Cancelar" severity="secondary" [text]="true" data-info-anchor="mensajeria-dialog-cancelar" (click)="cancelar.emit()" />
		</div>

		@if (destinatariosError()) {
			<edu-state-block kind="error" title="No pudimos cargar a quién escribir" (retry)="reintentar.emit()" />
		} @else {
			<label for="nuevo-destinatario">Para</label>
			<edu-select
				inputId="nuevo-destinatario"
				data-info-anchor="mensajeria-dialog-destinatario"
				[options]="grupos()"
				[group]="true"
				optionGroupLabel="label"
				optionGroupChildren="items"
				optionLabel="nombre"
				optionValue="dni"
				[ngModel]="destinatario()"
				(ngModelChange)="destinatario.set($event)"
				placeholder="Elige un profesor o compañero"
				appendTo="body"
				[filter]="true"
				filterPlaceholder="Buscar..."
				[style]="{ width: '100%' }"
			/>
		}

		<label for="nuevo-asunto">Asunto</label>
		<input
			eduInputText
			id="nuevo-asunto"
			maxlength="200"
			[ngModel]="asunto()"
			(ngModelChange)="asunto.set($event)"
			placeholder="Por ejemplo: Duda sobre la tarea"
		/>

		<label for="nuevo-contenido">Mensaje</label>
		<textarea
			eduInputText
			id="nuevo-contenido"
			rows="5"
			[ngModel]="contenido()"
			(ngModelChange)="contenido.set($event)"
			placeholder="Escribe tu mensaje"
		></textarea>

		<div class="pie">
			<p role="status" aria-live="polite">{{ aviso() }}</p>
			<edu-button label="Enviar mensaje" icon="pi pi-send" severity="secondary" data-info-anchor="mensajeria-dialog-enviar" [loading]="enviando()" [disabled]="enviando()" (click)="onEnviar()" />
		</div>
	`,
	styles: `
		:host {
			display: flex;
			flex-direction: column;
			gap: 0.5rem;
		}
		.cabecera,
		.pie {
			display: flex;
			flex-wrap: wrap;
			justify-content: space-between;
			align-items: center;
			gap: 0.5rem;
		}
		h2 {
			margin: 0;
			font-size: 1.1rem;
		}
		label {
			font-weight: 600;
			color: var(--text-color);
		}
		input,
		textarea {
			width: 100%;
		}
		.pie p {
			margin: 0;
			color: var(--text-color);
		}
	`,
})
export class NuevoMensajeComponent {
	readonly profesores = input.required<DestinatarioDto[]>();
	readonly companeros = input.required<DestinatarioDto[]>();
	readonly destinatariosError = input(false);
	readonly enviando = input(false);

	readonly enviar = output<MensajeNuevo>();
	readonly cancelar = output<void>();
	readonly reintentar = output<void>();

	readonly destinatario = signal('');
	readonly asunto = signal('');
	readonly contenido = signal('');
	readonly aviso = signal('');

	protected readonly grupos = computed(() =>
		[
			{ label: 'Profesores', items: this.profesores() },
			{ label: 'Compañeros', items: this.companeros() },
		].filter((g) => g.items.length > 0),
	);

	onEnviar(): void {
		const mensaje = {
			destinatarioDni: this.destinatario(),
			asunto: this.asunto().trim(),
			contenido: this.contenido().trim(),
		};
		if (!mensaje.destinatarioDni || !mensaje.asunto || !mensaje.contenido) {
			this.aviso.set('Elige a quién escribes y completa el asunto y el mensaje antes de enviar.');
			return;
		}
		this.aviso.set('');
		this.enviar.emit(mensaje);
	}
}
// #endregion
