// #region Imports
import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { EduStateBlock } from '@edu-ui';
import { CursoChipComponent } from '@intranet-shared/components';

import { MensajesAvatarComponent } from '../components/mensajes-avatar/mensajes-avatar.component';
import { MensajesHeaderComponent } from '../components/mensajes-header/mensajes-header.component';
import { EstudianteAnunciosFacade } from './estudiante-anuncios.facade';
// #endregion

// #region Implementation
/** Anuncios del estudiante (P127 F8): solo lo que publican sus profesores en los foros de su salón. */
@Component({
	selector: 'app-estudiante-foro',
	standalone: true,
	imports: [DatePipe, RouterLink, EduStateBlock, CursoChipComponent, MensajesHeaderComponent, MensajesAvatarComponent],
	providers: [EstudianteAnunciosFacade],
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './estudiante-foro.component.html',
	styleUrl: './estudiante-foro.component.scss',
})
export class EstudianteForoComponent implements OnInit {
	protected readonly facade = inject(EstudianteAnunciosFacade);

	/** `null` = todos los cursos. */
	readonly cursoFiltro = signal<number | null>(null);

	readonly cursos = computed(() => {
		const porId = new Map<number, string>();
		for (const a of this.facade.anuncios()) {
			if (a.cursoId && a.cursoNombre) porId.set(a.cursoId, a.cursoNombre);
		}
		return [...porId].map(([id, nombre]) => ({ id, nombre })).sort((a, b) => a.nombre.localeCompare(b.nombre));
	});

	readonly visibles = computed(() => {
		const curso = this.cursoFiltro();
		const anuncios = this.facade.anuncios();
		return curso === null ? anuncios : anuncios.filter((a) => a.cursoId === curso);
	});

	ngOnInit(): void {
		this.facade.cargar();
	}
}
// #endregion
