// #region Imports
import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { catchError, of } from 'rxjs';

import { EduButton, EduInputText, EduStateBlock, EduStatusChip } from '@edu-ui';
import { ForoUnreadService } from '@intranet-shared/services';
import { SalonMensajeriaFacade } from '@features/intranet/pages/cross-role/mensajeria/services/mensajeria.facade';

import { MensajesAvatarComponent } from '../components/mensajes-avatar/mensajes-avatar.component';
import { MensajesHeaderComponent } from '../components/mensajes-header/mensajes-header.component';
import { EstudianteFacade } from '../services/estudiante.facade';
import { MensajeNuevo, NuevoMensajeComponent } from './components/nuevo-mensaje/nuevo-mensaje.component';
import { esForoDeSalon } from './estudiante-mensajeria.logic';
// #endregion

const DOS_COLUMNAS = '(min-width: 769px)';

// #region Implementation
/**
 * Mensajería del estudiante (P127 F8): todas sus conversaciones en una lista, sin elegir curso. En el foro del salón
 * solo lee; escribe a un profesor o a un compañero en una conversación aparte.
 */
@Component({
	selector: 'app-estudiante-mensajeria',
	standalone: true,
	imports: [
		DatePipe,
		FormsModule,
		EduButton,
		EduInputText,
		EduStateBlock,
		EduStatusChip,
		MensajesHeaderComponent,
		MensajesAvatarComponent,
		NuevoMensajeComponent,
	],
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './estudiante-mensajeria.component.html',
	styleUrl: './estudiante-mensajeria.component.scss',
})
export class EstudianteMensajeriaComponent implements OnInit, OnDestroy {
	// #region Dependencias
	private readonly facade = inject(SalonMensajeriaFacade);
	private readonly estudiante = inject(EstudianteFacade);
	protected readonly unread = inject(ForoUnreadService);
	// #endregion

	// #region Estado
	readonly vm = this.facade.mensajeriaVm;
	readonly borrador = signal('');
	readonly redactando = signal(false);
	private readonly autoAbierta = signal(false);

	/** Solo para reconocer el foro del salón; si no llega, ninguna conversación queda de solo lectura. */
	private readonly horarios = toSignal(this.estudiante.getMisHorarios().pipe(catchError(() => of([]))), {
		initialValue: [],
	});

	readonly soloLectura = computed(() => {
		const detalle = this.vm().detalle;
		return !!detalle && esForoDeSalon(detalle.asunto, this.horarios().map((h) => h.salonDescripcion));
	});

	readonly companeros = computed(() => {
		const profesores = new Set(this.vm().profesoresDisponibles.map((p) => p.dni));
		return this.vm().destinatarios.filter((d) => !profesores.has(d.dni));
	});

	readonly panelAbierto = computed(() => this.redactando() || this.vm().vistaDetalle);
	// #endregion

	constructor() {
		// * With both columns visible, open the most recent conversation instead of an empty panel (design audit case 8).
		effect(() => {
			const vm = this.vm();
			if (this.autoAbierta() || vm.loading || vm.vistaDetalle || vm.conversaciones.length === 0) return;
			this.autoAbierta.set(true);
			if (window.matchMedia?.(DOS_COLUMNAS).matches) this.abrir(vm.conversaciones[0].id);
		});
	}

	// #region Lifecycle
	ngOnInit(): void {
		this.unread.refresh();
		this.cargar();
	}

	ngOnDestroy(): void {
		this.facade.reset();
	}
	// #endregion

	// #region Comandos
	cargar(): void {
		this.facade.loadConversaciones(undefined, true);
	}

	abrir(id: number): void {
		this.redactando.set(false);
		this.borrador.set('');
		this.facade.openConversacion(id);
	}

	volver(): void {
		this.redactando.set(false);
		this.facade.backToList();
	}

	redactar(): void {
		this.facade.loadDestinatarios();
		this.redactando.set(true);
	}

	reintentarDestinatarios(): void {
		this.facade.loadDestinatarios();
	}

	responder(): void {
		const contenido = this.borrador().trim();
		const id = this.vm().detalle?.id;
		if (!contenido || !id || this.vm().sending) return;

		this.facade.enviarMensaje(id, contenido);
		this.borrador.set('');
	}

	/** El formulario se cierra solo cuando el servidor creó la conversación: si falla, lo escrito se conserva. */
	enviarNuevo(mensaje: MensajeNuevo): void {
		this.facade.crearConversacion(
			{ asunto: mensaje.asunto, destinatariosDni: [mensaje.destinatarioDni], mensajeInicial: mensaje.contenido },
			() => this.redactando.set(false),
		);
	}
	// #endregion
}
// #endregion
