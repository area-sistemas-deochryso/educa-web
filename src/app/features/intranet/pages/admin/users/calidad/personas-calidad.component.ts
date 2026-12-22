import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { EduSkeleton } from '@edu-ui';
import { PersonasCalidadFacade } from './personas-calidad.facade';
import { DIRECTORIO_ROUTE, isCalidadKey, type CalidadKey } from './personas-calidad.logic';

const PAGE_SIZE = 50;

/** Página «Calidad de datos» de Personas: tarjetas-filtro con conteo y, debajo, los casos de la tarjeta elegida con enlace «Corregir» al Directorio. */
@Component({
	selector: 'app-personas-calidad',
	standalone: true,
	imports: [RouterLink, EduSkeleton],
	providers: [PersonasCalidadFacade],
	templateUrl: './personas-calidad.component.html',
	styleUrl: './personas-calidad.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PersonasCalidadComponent implements OnInit {
	private readonly route = inject(ActivatedRoute);
	protected readonly facade = inject(PersonasCalidadFacade);
	protected readonly directorioRoute = DIRECTORIO_ROUTE;

	private readonly selectedKey = signal<CalidadKey | null>(null);
	private readonly visible = signal(PAGE_SIZE);

	/** Tarjetas cuya fuente cargó. */
	protected readonly cards = computed(() => this.facade.cards().filter((c) => c.casos !== null));
	/** La elegida; por defecto la primera con casos (o la primera si todas están en 0). */
	protected readonly selected = computed(() => {
		const cards = this.cards();
		return cards.find((c) => c.key === this.selectedKey()) ?? cards.find((c) => (c.casos?.length ?? 0) > 0) ?? cards[0] ?? null;
	});
	protected readonly shownCasos = computed(() => this.selected()?.casos?.slice(0, this.visible()) ?? []);
	protected readonly hiddenCount = computed(() => Math.max(0, (this.selected()?.casos?.length ?? 0) - this.visible()));

	ngOnInit(): void {
		const key = this.route.snapshot.queryParamMap.get('tarjeta');
		if (isCalidadKey(key)) this.selectedKey.set(key);
		this.facade.load();
	}

	protected select(key: CalidadKey): void {
		this.selectedKey.set(key);
		this.visible.set(PAGE_SIZE);
	}

	protected showMore(): void {
		this.visible.update((n) => n + PAGE_SIZE);
	}
}
