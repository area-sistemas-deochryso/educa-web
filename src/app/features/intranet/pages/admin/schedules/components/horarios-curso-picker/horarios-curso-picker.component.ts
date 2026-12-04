// #region Imports
import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output } from '@angular/core';

import type { NivelEducativo } from '@core/helpers';
import type { CursoOption, CursosPorNivel } from '../../models/curso.interface';
import {
	cursosSinGrado,
	groupCursosByNivel,
	groupCursosForGrado,
	nivelKey,
} from '../../helpers/horario-mapping.utils';
import { EduBadge, EduButton, EduDialog, EduSpinner, EduTab, EduTabPanel, EduTabs, EduTooltip } from '@edu-ui';

// #endregion
// #region Types
/** Grado del salón elegido en el formulario: el selector lo usa para mostrar solo sus cursos. */
export interface CoursePickerGrado {
	id: number;
	label: string;
	/** Nivel del salón (derivado del nombre del grado); `null` si no se pudo detectar. */
	nivel: NivelEducativo | null;
}

type NivelTab = keyof CursosPorNivel;
const NIVEL_TABS: NivelTab[] = ['inicial', 'primaria', 'secundaria'];
// #endregion

// #region Implementation
@Component({
	selector: 'app-schedules-course-picker',
	standalone: true,
	imports: [EduBadge, EduButton, EduDialog, EduSpinner, EduTabs, EduTab, EduTabPanel, EduTooltip],
	templateUrl: './horarios-curso-picker.component.html',
	styleUrl: './horarios-curso-picker.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SchedulesCoursePickerComponent {
	// #region Inputs
	readonly visible = input.required<boolean>();
	readonly cursos = input.required<CursoOption[]>();
	/** Grado del salón del formulario; `null` si todavía no se eligió salón. */
	readonly salonGrado = input<CoursePickerGrado | null>(null);
	readonly loading = input<boolean>(false);
	readonly selectedCursoId = input<number | null>(null);
	// #endregion

	// #region Outputs
	readonly visibleChange = output<boolean>();
	readonly cursoSelected = output<number>();
	// #endregion

	// #region Estado
	/** Escape para excepciones: ver cursos de otros grados. Vuelve a `false` en cada apertura o cambio de salón. */
	readonly showAll = linkedSignal<readonly [boolean, number | undefined], boolean>({
		source: () => [this.visible(), this.salonGrado()?.id] as const,
		computation: () => false,
	});

	readonly isFilteredByGrado = computed(() => this.salonGrado() !== null && !this.showAll());

	readonly cursosPorNivel = computed<CursosPorNivel>(() => {
		const grado = this.salonGrado();
		if (!grado || this.showAll()) return groupCursosByNivel(this.cursos());
		return groupCursosForGrado(this.cursos(), grado.id, grado.nivel);
	});

	readonly visibleCount = computed(() => {
		const porNivel = this.cursosPorNivel();
		return new Set(NIVEL_TABS.flatMap((n) => porNivel[n].map((c) => c.value))).size;
	});

	/** Cursos sin ningún grado vinculado: no aparecen en ningún tab (B3). */
	readonly cursosSinGrado = computed(() => cursosSinGrado(this.cursos()));

	readonly cursosSinGradoLabel = computed(() =>
		this.cursosSinGrado()
			.map((c) => c.label)
			.join(', '),
	);

	/** Abre en el nivel del salón; sin salón (o nivel desconocido), en el primer nivel con cursos. */
	readonly initialTab = computed<NivelTab>(() => {
		const nivel = this.salonGrado()?.nivel;
		if (nivel) return nivelKey(nivel);
		const porNivel = this.cursosPorNivel();
		return NIVEL_TABS.find((n) => porNivel[n].length > 0) ?? 'inicial';
	});
	// #endregion

	// #region Event handlers
	onVisibleChange(visible: boolean): void {
		if (!visible) {
			this.visibleChange.emit(false);
		}
	}

	toggleShowAll(): void {
		this.showAll.update((v) => !v);
	}

	onSelectCurso(cursoId: number): void {
		this.cursoSelected.emit(cursoId);
	}

	onCancel(): void {
		this.visibleChange.emit(false);
	}

	onConfirm(): void {
		this.visibleChange.emit(false);
	}

	trackByCursoId(_index: number, curso: CursoOption): number {
		return curso.value;
	}
	// #endregion
}
// #endregion
