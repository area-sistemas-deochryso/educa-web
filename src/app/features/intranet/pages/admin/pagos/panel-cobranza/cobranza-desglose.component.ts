import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { PagosAsistencia, PagosPorNivel } from '@data/models';
import { formatFechaConDia, formatPorcentaje } from '../utils/pagos-format.util';

/**
 * Sección «Otros datos» al final del panel: «al día» por nivel y asistencia, en una tarjeta sencilla. La recaudación oportuna subió a la franja de indicadores y
 * la antigüedad vive en `CobranzaAntiguedadComponent`. La asistencia no es de cobranza y se conserva por decisión del
 * usuario (2026-12-07), rotulada como tal.
 * Con el año sin parámetros no hay «al día» que mostrar (no se calcula deuda): la tarjeta de niveles cede su lugar a los
 * matriculados sin cargos, con los conteos que entrega el BE por nivel.
 */
@Component({
	selector: 'app-cobranza-desglose',
	standalone: true,
	imports: [RouterLink],
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<section class="otros" aria-labelledby="h-otros">
			<h3 id="h-otros" class="otros__titulo">Otros datos</h3>
			<div class="otros__cuerpo">
				@if (sinParametros()) {
					<div class="dato" role="group" aria-labelledby="h-sin-cargos" data-testid="sin-cargos-nivel">
						<h4 id="h-sin-cargos">Matriculados sin cargos</h4>
						<p class="big">{{ sinCargos() }}</p>
						<p class="muted">alumnos sin ningún cargo del año</p>
						<ul class="niveles">
							@for (n of porNivel(); track n.nivel) {
								<li>
									<strong>{{ n.sinCargos }}</strong> {{ n.nivel }}
								</li>
							}
						</ul>
						<p class="muted">No se les cobró nada, por eso no cuentan como «al día».</p>
						@if (sinCargos() > 0) {
							<a routerLink="/intranet/admin/pagos/consistencia">Revisar</a>
						}
					</div>
				} @else {
					<div class="dato" role="group" aria-labelledby="h-nivel">
						<h4 id="h-nivel">Al día por nivel</h4>
						@for (n of porNivel(); track n.nivel) {
							<div class="bar">
								<div class="bar__head">
									<span>{{ n.nivel }}</span>
									<span>{{ pct(n.porcentaje) }} ({{ n.alDia }} de {{ n.matriculados - n.sinCargos }})</span>
								</div>
								<div
									class="bar__track"
									role="progressbar"
									aria-valuemin="0"
									aria-valuemax="100"
									[attr.aria-valuenow]="n.porcentaje"
									[attr.aria-label]="'Al día en ' + n.nivel + ': ' + pct(n.porcentaje)"
								>
									<div class="bar__fill" [style.width.%]="ancho(n.porcentaje)"></div>
								</div>
								@if (n.sinCargos > 0) {
									<p class="muted">{{ n.sinCargos }} sin cargos, fuera de este porcentaje.</p>
								}
							</div>
						} @empty {
							<p class="muted">Sin niveles para mostrar.</p>
						}
					</div>
				}

				<div class="dato" role="group" aria-labelledby="h-asistencia" data-testid="asistencia">
					<h4 id="h-asistencia">
						Asistieron <span class="etiqueta">No es de cobranza</span>
					</h4>
					<p class="big">{{ pct(asistencia().porcentaje) }}</p>
					<p class="muted">
						{{ asistencia().asistieron }} de {{ asistencia().universo }} alumnos desde 2.º de Primaria. Del
						{{ fecha(asistencia().desde) }} al {{ fecha(asistencia().hasta) }}. Al inicio del mes puede salir 0 %: aún hay
						pocas marcaciones.
					</p>
				</div>
			</div>
		</section>
	`,
	styleUrl: './cobranza-desglose.component.scss',
})
export class CobranzaDesgloseComponent {
	readonly porNivel = input.required<PagosPorNivel[]>();
	readonly asistencia = input.required<PagosAsistencia>();
	readonly sinParametros = input(false);
	/** Conteo global de matriculados sin cargos que entrega el BE (no se suma desde los niveles). */
	readonly sinCargos = input(0);

	protected readonly pct = formatPorcentaje;
	protected readonly fecha = formatFechaConDia;

	/** Ancho de barra acotado a 0-100; null no dibuja nada. */
	protected ancho(valor: number | null): number {
		return valor === null ? 0 : Math.min(100, Math.max(0, valor));
	}
}
