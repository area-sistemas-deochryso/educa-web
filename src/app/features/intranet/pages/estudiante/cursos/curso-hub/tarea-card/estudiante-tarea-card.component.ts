import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FileRowComponent, UPLOAD_ACCEPT, UPLOAD_LIMITS, describeUploadLimits, type ViewableArchivo } from '@shared/components';
import { formatNotaConConfig } from '@shared/utils';
import { EDU_TASK_STATUS, EduButton, EduFileUpload, EduStateBlock, EduStatusChip, EduTooltip, type EduFileUploadSelectEvent } from '@edu-ui';
import type { CalificacionConMiNotaDto, CursoContenidoTareaDto, EstudianteTareaArchivoDto } from '@features/intranet/pages/estudiante/models';
import type { ConfiguracionCalificacionListDto } from '@data/models';
import { derivarEstadoTarea, fechaLimiteEstado, hoyIso, tareaEtiqueta } from '../contenido-tarea.helpers';

/**
 * Tarjeta de una tarea del estudiante: estado, nota y el flujo subir → entregar → retirar.
 * Presentacional: no conoce el facade; el padre ejecuta las acciones. Pensada para que F15 la reutilice.
 */
@Component({
	selector: 'app-estudiante-tarea-card',
	standalone: true,
	imports: [DatePipe, RouterLink, EduButton, EduFileUpload, EduStateBlock, EduStatusChip, EduTooltip, FileRowComponent],
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './estudiante-tarea-card.component.html',
	styleUrl: './estudiante-tarea-card.component.scss',
})
export class EstudianteTareaCardComponent {
	readonly tarea = input.required<CursoContenidoTareaDto>();
	/** Archivos propios de «Mi entrega»; `undefined` = todavía cargando. */
	readonly entregas = input<readonly EstudianteTareaArchivoDto[] | undefined>(undefined);
	readonly entregasFallo = input(false);
	readonly archivosGrupo = input<readonly EstudianteTareaArchivoDto[]>([]);
	readonly evaluacion = input<CalificacionConMiNotaDto | null>(null);
	readonly escala = input<ConfiguracionCalificacionListDto | null>(null);
	readonly esNueva = input(false);

	readonly archivoSeleccionado = output<EduFileUploadSelectEvent>();
	readonly archivoEliminado = output<EstudianteTareaArchivoDto>();
	readonly entregar = output<void>();
	readonly retirar = output<void>();
	readonly reintentar = output<void>();
	readonly abrir = output<ViewableArchivo>();

	protected readonly uploadAccept = UPLOAD_ACCEPT;
	protected readonly uploadMaxBytes = UPLOAD_LIMITS.maxFileSizeBytes;
	protected readonly uploadHint = describeUploadLimits();
	protected readonly etiqueta = computed(() => tareaEtiqueta(this.tarea()));
	protected readonly urgencia = computed(() => fechaLimiteEstado(this.tarea().fechaLimite));

	protected readonly estadoKey = computed(() =>
		derivarEstadoTarea({
			entregas: this.entregas(),
			evaluacion: this.evaluacion(),
			fechaLimite: this.tarea().fechaLimite,
			hoyIso: hoyIso(),
		}),
	);
	protected readonly estado = computed(() => {
		const key = this.estadoKey();
		return key ? EDU_TASK_STATUS[key] : null;
	});
	protected readonly calificada = computed(() => this.estadoKey() === 'graded');
	protected readonly vencida = computed(() => this.estadoKey() === 'overdue');
	protected readonly hayBorradores = computed(() => (this.entregas() ?? []).some((a) => !a.publicado));
	protected readonly hayPublicados = computed(() => (this.entregas() ?? []).some((a) => a.publicado));
	protected readonly pesoPct = computed(() => {
		const peso = this.evaluacion()?.peso;
		return peso == null ? null : Math.round(peso * 100);
	});
	protected readonly notaTexto = computed(() => formatNotaConConfig(this.evaluacion()?.nota ?? null, this.escala()));
}
