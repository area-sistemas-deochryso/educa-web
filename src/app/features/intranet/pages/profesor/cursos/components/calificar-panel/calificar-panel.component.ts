import {
	Component,
	ChangeDetectionStrategy,
	ElementRef,
	afterNextRender,
	computed,
	effect,
	inject,
	input,
	output,
	signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
	CalificacionConNotasDto,
	CalificarLoteDto,
	CalificarEstudianteDto,
	CalificarGruposLoteDto,
	GrupoContenidoDto,
	NotaRow,
	GrupoNotaRow,
} from '@features/intranet/pages/profesor/models';
import type { ConfiguracionCalificacionListDto } from '@data/models';
import { tipoEvaluacionLabel } from '@data/models';
import {
	buildNotaRows,
	buildGrupoNotaRows,
	buildGruposPayload,
	calcIndividualStats,
	calcGrupoStats,
	notasFueraDeGrupo,
} from '../calificar-dialog/calificar-dialog.helpers';
import { CalificarIndividualTableComponent } from '../calificar-dialog/components/calificar-individual-table/calificar-individual-table.component';
import { CalificarGrupoListComponent } from '../calificar-dialog/components/calificar-grupo-list/calificar-grupo-list.component';
import { EduButton, EduInputText, EduTag } from '@edu-ui';

/**
 * Calificar inline (prototipo F16b): misma lógica que `CalificarDialogComponent`, pero como
 * tarjeta dentro de la pestaña. Existe solo mientras se califica: el anfitrión la monta con `@if`,
 * así las ediciones sin guardar viven lo que dure la tarjeta (las entregas se abren encima sin cerrarla).
 */
@Component({
	selector: 'app-calificar-panel',
	standalone: true,
	imports: [
		DatePipe,
		FormsModule,
		EduButton,
		EduInputText,
		EduTag,
		CalificarIndividualTableComponent,
		CalificarGrupoListComponent,
	],
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './calificar-panel.component.html',
	styleUrl: './calificar-panel.component.scss',
})
export class CalificarPanelComponent {
	readonly tipoLabel = tipoEvaluacionLabel;
	private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

	// #region Inputs / Outputs
	readonly saving = input(false);
	readonly calificacion = input<CalificacionConNotasDto | null>(null);
	readonly estudiantes = input<{ id: number; nombre: string }[]>([]);
	readonly grupos = input<GrupoContenidoDto[]>([]);
	readonly calificacionConfig = input<ConfiguracionCalificacionListDto | null>(null);
	/** Los grupos ya respondieron: sin esto «cargando» y «el curso no tiene grupos» serían iguales. */
	readonly gruposCargados = input(false);
	/** Quien aloja el panel sabe abrir las entregas de la tarea; sin esto el botón no se ofrece. */
	readonly puedeVerEntregas = input(false);

	readonly cerrar = output<void>();
	readonly save = output<CalificarLoteDto>();
	readonly saveGrupos = output<CalificarGruposLoteDto>();
	/** Abrir las entregas de la tarea enlazada sin cerrar el panel (no se pierden notas sin guardar). */
	readonly verEntregas = output<void>();
	/** Evaluación grupal sin grupos: llevar a Mis Salones a crearlos. */
	readonly irACrearGrupos = output<void>();
	// #endregion

	// #region Estado local
	readonly notaRows = signal<NotaRow[]>([]);
	readonly grupoNotaRows = signal<GrupoNotaRow[]>([]);
	readonly searchQuery = signal('');
	// Las filas se mutan en los hijos; este contador invalida stats y hasChanges.
	private readonly _editVersion = signal(0);
	// #endregion

	// #region Computed
	readonly isGrupal = computed(() => !!this.calificacion()?.esGrupal);

	/** Solo con tarea enlazada existe el estado de entrega (INV-C18). */
	readonly conTarea = computed(() => this.calificacion()?.tareaId != null);

	/** Grupal, grupos ya cargados y ninguno creado: no hay a quién calificar. */
	readonly sinGrupos = computed(() => this.isGrupal() && this.gruposCargados() && this.grupos().length === 0);

	readonly isLiteral = computed(() => {
		const config = this.calificacionConfig();
		return config?.tipoCalificacion === 'LITERAL' && config.literales.length > 0;
	});

	readonly literalesOrdenados = computed(() =>
		[...(this.calificacionConfig()?.literales ?? [])].sort((a, b) => a.orden - b.orden),
	);

	readonly filteredRows = computed(() => {
		const query = this.searchQuery().toLowerCase().trim();
		const rows = this.notaRows();
		if (!query) return rows;
		return rows.filter((r) => r.estudianteNombre.toLowerCase().includes(query));
	});

	readonly filteredGrupoRows = computed(() => {
		const query = this.searchQuery().toLowerCase().trim();
		const rows = this.grupoNotaRows();
		if (!query) return rows;
		return rows.filter(
			(r) =>
				r.grupoNombre.toLowerCase().includes(query) ||
				r.miembros.some((m) => m.nombre.toLowerCase().includes(query)),
		);
	});

	readonly grupoStats = computed(() => {
		this._editVersion();
		const cal = this.calificacion();
		const rows = this.grupoNotaRows();
		return calcGrupoStats(rows, this.calificacionConfig(), cal ? notasFueraDeGrupo(cal, rows) : []);
	});

	readonly stats = computed(() => {
		this._editVersion();
		if (this.isGrupal()) return this.grupoStats();
		return calcIndividualStats(this.notaRows(), this.calificacionConfig());
	});

	private readonly gruposPayload = computed(() => {
		this._editVersion();
		return buildGruposPayload(this.grupoNotaRows());
	});

	/** Grupos con excepciones que no se pueden guardar aún (faltan notas de otros miembros). */
	readonly gruposIncompletos = computed(() => this.gruposPayload().incompletos);

	readonly hasChanges = computed(() => {
		this._editVersion();
		if (this.isGrupal()) {
			const { grupos, incompletos } = this.gruposPayload();
			return grupos.length > 0 && incompletos.length === 0;
		}
		return this.notaRows().some((r) => r.nota !== null && r.nota !== undefined);
	});
	// #endregion

	constructor() {
		effect(() => {
			const cal = this.calificacion();
			const estudiantes = this.estudiantes();
			if (!cal || cal.esGrupal || estudiantes.length === 0) return;
			this.notaRows.set(buildNotaRows(cal, estudiantes));
			this.searchQuery.set('');
		});

		effect(() => {
			const cal = this.calificacion();
			const grupos = this.grupos();
			if (!cal || !cal.esGrupal || grupos.length === 0) return;
			this.grupoNotaRows.set(buildGrupoNotaRows(cal, grupos));
			this.searchQuery.set('');
		});

		// La tarjeta aparece sobre la lista: se trae a la vista para que el clic en «Calificar» tenga respuesta visible.
		afterNextRender(() => this.host.nativeElement.scrollIntoView?.({ block: 'start', behavior: 'smooth' }));
	}

	// #region Handlers
	onEdited(): void {
		this._editVersion.update((v) => v + 1);
	}

	onSave(): void {
		if (this.saving()) return;
		if (this.isGrupal()) {
			this.onSaveGrupos();
		} else {
			this.onSaveIndividual();
		}
	}
	// #endregion

	// #region Helpers privados
	private onSaveIndividual(): void {
		const notas: CalificarEstudianteDto[] = this.notaRows()
			.filter((r): r is NotaRow & { nota: number } => r.nota !== null && r.nota !== undefined && r.esEditable)
			.map((r) => ({
				estudianteId: r.estudianteId,
				nota: r.nota,
				observacion: r.observacion || null,
			}));

		if (notas.length === 0) return;
		this.save.emit({ notas });
	}

	private onSaveGrupos(): void {
		const { grupos, incompletos } = this.gruposPayload();
		if (grupos.length === 0 || incompletos.length > 0) return;
		this.saveGrupos.emit({ grupos });
	}
	// #endregion
}
