import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { PagosConteos } from '@data/models';
import { FRASES_CIFRAS, totalExclusivo } from './panel-cobranza.logic';

/**
 * Barra de situación de los alumnos **con cargos**. Sus tres segmentos (al día, pago parcial, con deuda) son exclusivos
 * y suman `matriculados − sinCargos` (xrepo-123 F4). «Sin cargos» y «con cargos por confirmar» quedan fuera de la barra,
 * como notas con enlace a su lista (INV-PG14). Solo se muestran conteos del BE: no se deriva ninguna cifra (INV-PG10).
 * La barra no depende del color: cada segmento tiene su nombre y su cifra en la leyenda.
 */
@Component({
	selector: 'app-cobranza-situacion',
	standalone: true,
	imports: [RouterLink],
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<section class="card" aria-labelledby="h-situacion">
			<h3 id="h-situacion">Alumnos por situación de pago</h3>
			<p class="total" data-testid="total"><strong>{{ total() }}</strong> con cargos</p>

			@if (total() > 0) {
				<div class="barra" role="img" [attr.aria-label]="resumen()">
					@for (s of segmentos(); track s.clave) {
						@if (s.valor > 0) {
							<span class="barra__seg barra__seg--{{ s.clave }}" [style.flex-grow]="s.valor"></span>
						}
					}
				</div>
			}

			<ul class="leyenda" aria-label="Detalle por situación">
				@for (s of segmentos(); track s.clave) {
					<li>
						<span class="leyenda__punto barra__seg--{{ s.clave }}" aria-hidden="true"></span>
						<strong>{{ s.valor }}</strong> {{ s.etiqueta }}
					</li>
				}
			</ul>

			<p class="notas__titulo">Fuera de la barra</p>
			<ul class="notas" aria-label="Alumnos fuera de la barra">
				<li data-testid="sin-confirmar">
					<strong>{{ conteos().conDatosSinConfirmar }}</strong> con cargos por confirmar
					<span class="notas__frase">· {{ frases.sinConfirmarBreve }}</span>
					@if (conteos().conDatosSinConfirmar > 0) {
						<a routerLink="/intranet/admin/pagos/sin-dato" aria-label="Revisar cargos por confirmar">Revisar</a>
					}
				</li>
				<li data-testid="sin-cargos">
					<strong>{{ conteos().sinCargos }}</strong> matriculados sin cargos
					<span class="notas__frase">· {{ frases.sinCargosBreve }}</span>
					@if (conteos().sinCargos > 0) {
						<a routerLink="/intranet/admin/pagos/consistencia" aria-label="Revisar matriculados sin cargos">Revisar</a>
					}
				</li>
			</ul>
		</section>
	`,
	styleUrl: './cobranza-situacion.component.scss',
})
export class CobranzaSituacionComponent {
	readonly conteos = input.required<PagosConteos>();

	protected readonly frases = FRASES_CIFRAS;
	protected readonly total = computed(() => totalExclusivo(this.conteos()));

	protected readonly segmentos = computed(() => {
		const c = this.conteos();
		return [
			{ clave: 'ok', etiqueta: 'Al día', valor: c.alDia },
			{ clave: 'parcial', etiqueta: 'Pago parcial', valor: c.pagoParcial },
			{ clave: 'deuda', etiqueta: 'Con deuda', valor: c.conDeuda },
		] as const;
	});

	protected readonly resumen = computed(
		() =>
			`${this.total()} alumnos con cargos: ` +
			this.segmentos()
				.map((s) => `${s.valor} ${s.etiqueta.toLowerCase()}`)
				.join(', ') +
			'.',
	);
}
