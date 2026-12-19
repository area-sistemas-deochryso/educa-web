import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { EduTag } from '@edu-ui';
import {
	ESTADO_ASISTENCIA_LABELS,
	ESTADO_ASISTENCIA_SEVERITIES,
	MiAsistenciaCursoItemDto,
} from '@features/intranet/pages/estudiante/models/estudiante.models';

type TagSeverity = 'success' | 'info' | 'warn' | 'danger' | 'secondary' | 'contrast';

/** Lista lateral de clases con tardanza o falta, derivada del detalle que ya entrega el servidor. */
@Component({
	selector: 'app-attendance-issues',
	standalone: true,
	imports: [DatePipe, RouterLink, EduTag],
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<aside class="issues" aria-labelledby="issues-title">
			<h2 id="issues-title" class="issues__title">Clases con tardanza o falta</h2>
			<p class="issues__sub">En todo el año</p>
			@if (items().length === 0) {
				<p class="issues__ok">Sin tardanzas ni faltas. ¡Sigue así!</p>
			} @else {
				<ul class="issues__list">
					@for (item of items(); track item.asistenciaCursoId) {
						<li class="issues__item">
							<span class="issues__date">{{ item.fecha | date : 'dd/MM/yyyy' }}</span>
							<edu-tag [value]="label(item.estado)" [severity]="severity(item.estado)" />
						</li>
					}
				</ul>
			}
			<p class="issues__help">¿Crees que hay un error? <a class="issues__link" routerLink="/intranet/estudiante/mensajeria">Escríbele a tu profesor</a></p>
		</aside>
	`,
	styles: `
		:host {
			display: block;
		}
		.issues {
			box-sizing: border-box;
			height: 100%;
			padding: 1.25rem 1.5rem;
			background: var(--surface-card);
			border: 1px solid var(--surface-border);
			border-radius: var(--eduui-radius-xl);
		}
		.issues__title {
			margin: 0 0 0.25rem;
			font-size: 1.125rem;
			font-weight: 700;
			color: var(--eduui-text-color);
		}
		.issues__sub {
			margin: 0 0 0.75rem;
			font-size: 0.8125rem;
			color: var(--eduui-text-muted-color);
		}
		.issues__ok {
			margin: 0.5rem 0;
			font-weight: 600;
			color: var(--tint-success-text);
		}
		.issues__list {
			display: flex;
			flex-direction: column;
			gap: 0.5rem;
			margin: 0;
			padding: 0;
			list-style: none;
		}
		.issues__item {
			display: flex;
			align-items: center;
			justify-content: space-between;
			gap: 0.625rem;
			padding: 0.625rem 0.875rem;
			border-radius: var(--eduui-radius-lg);
			background: var(--eduui-surface-100);
		}
		.issues__help {
			margin: 0.875rem 0 0;
			font-size: 0.8125rem;
			color: var(--eduui-text-muted-color);
		}
		.issues__link {
			font-weight: 600;
			color: var(--eduui-brand-primary-text);
		}
		.issues__link:focus-visible {
			outline: 2px solid var(--eduui-focus-ring-color);
			outline-offset: 2px;
		}
		.issues__date {
			font-weight: 600;
			font-size: 0.875rem;
			color: var(--eduui-text-color);
		}
	`,
})
export class AttendanceIssuesComponent {
	readonly detalle = input.required<MiAsistenciaCursoItemDto[]>();
	readonly items = computed(() => this.detalle().filter((d) => d.estado === 'T' || d.estado === 'F'));

	label(estado: string): string {
		return ESTADO_ASISTENCIA_LABELS[estado as keyof typeof ESTADO_ASISTENCIA_LABELS] ?? estado;
	}

	severity(estado: string): TagSeverity {
		return (ESTADO_ASISTENCIA_SEVERITIES[estado as keyof typeof ESTADO_ASISTENCIA_SEVERITIES] ?? 'info') as TagSeverity;
	}
}
