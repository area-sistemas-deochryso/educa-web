import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { FaqDto, GuideSummary } from '@features/intranet/pages/cross-role/ayuda/models/faq.models';
import { estimateMinutes } from '../../helpers/faq-guide';
import { highlightSegments } from '../../helpers/faq-highlight';
import { FaqModulo, MODULOS, moduloDe } from '../../helpers/faq-modulo';

interface ModuloGrupo {
	modulo: FaqModulo;
	faqs: FaqDto[];
}

/**
 * Lista presentacional de FAQ agrupada por módulo (columna «maestro» del maestro-detalle).
 * Solo marca la pregunta seleccionada y emite la elección; la respuesta vive en `FaqDetailComponent`,
 * por eso abrir una pregunta no mueve la lista.
 */
@Component({
	selector: 'app-faq-list',
	standalone: true,
	templateUrl: './faq-list.component.html',
	styleUrl: './faq-list.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FaqListComponent {
	readonly faqs = input.required<FaqDto[]>();
	readonly selectedId = input<number | null>(null);
	/** Término de búsqueda activo, para resaltar coincidencias en la pregunta. */
	readonly term = input('');
	/** Avance por pregunta (`faqId`): solo trae las guías en curso o terminadas; las nunca vistas no llevan marca. */
	readonly progress = input<Record<number, GuideSummary>>({});
	readonly faqSelected = output<number>();

	/** Grupos en el orden de `MODULOS`; dentro de cada uno, el orden en que llegan las guías. */
	readonly faqsPorModulo = computed<ModuloGrupo[]>(() => {
		const grouped = new Map<string, FaqDto[]>();
		for (const faq of this.faqs()) {
			const id = moduloDe(faq).id;
			grouped.set(id, [...(grouped.get(id) ?? []), faq]);
		}
		return MODULOS.filter((m) => grouped.has(m.id)).map((modulo) => ({ modulo, faqs: grouped.get(modulo.id) ?? [] }));
	});

	/** Con un solo módulo (el abierto) el encabezado del grupo sobra: ya lo dice la ruta de arriba. */
	readonly sinEncabezados = computed(() => this.faqsPorModulo().length === 1);

	minutes(faq: FaqDto): number {
		return estimateMinutes(faq.wizard?.pasos.length ?? 0);
	}

	segments(pregunta: string) {
		return highlightSegments(pregunta, this.term());
	}
}
