import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, of, switchMap } from 'rxjs';

import { logger } from '@core/helpers';
import { EstadisticasMultiRolDia, TipoPersona } from '@data/models';
import { EduSkeleton } from '@edu-ui';
import { DirectorAttendanceApiService } from '@intranet-shared/services';

const ROL_CONFIG: Record<TipoPersona, { label: string; icon: string }> = {
	E: { label: 'Estudiantes', icon: 'pi pi-graduation-cap' },
	P: { label: 'Profesores', icon: 'pi pi-user' },
	A: { label: 'Asist. Admin', icon: 'pi pi-id-card' },
	C: { label: 'Coordinadores', icon: 'pi pi-briefcase' },
	M: { label: 'Promotores', icon: 'pi pi-megaphone' },
	D: { label: 'Directores', icon: 'pi pi-building' },
	N: { label: 'Administradores', icon: 'pi pi-cog' },
};

const ROL_ORDER: TipoPersona[] = ['E', 'P', 'A', 'C', 'M', 'D', 'N'];

export interface RoleCard {
	tipo: TipoPersona;
	label: string;
	icon: string;
	value: string;
	/** Texto junto a la cifra («de 18»); vacío en modo mes o sin datos. */
	of: string;
	/** Ancho de la barra: solo maquetación, no se muestra como porcentaje (`INV-C19`). */
	width: number | null;
	hasData: boolean;
}

/** Indicadores por tipo de persona del día elegido. Cada tarjeta es además la pestaña de su tipo. */
@Component({
	selector: 'app-attendance-dashboard',
	standalone: true,
	imports: [EduSkeleton],
	templateUrl: './attendance-dashboard.component.html',
	styleUrl: './attendance-dashboard.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AttendanceDashboardComponent {
	private readonly api = inject(DirectorAttendanceApiService);
	private readonly requests = new Subject<Date>();

	readonly date = input.required<Date>();
	/** Cambia cuando se justifica o se cierra un día: obliga a releer las cifras. */
	readonly dataVersion = input(0);
	readonly selectedRole = input<TipoPersona>('E');
	readonly viewMode = input<string>('dia');
	readonly roleSelect = output<TipoPersona>();

	readonly loading = signal(true);
	readonly data = signal<EstadisticasMultiRolDia | null>(null);

	readonly cards = computed<RoleCard[]>(() => {
		const data = this.data();
		const isMonth = this.viewMode() === 'mes';
		return ROL_ORDER.map((tipo) => {
			const rol = data?.roles.find((r) => r.tipoPersona === tipo);
			const config = ROL_CONFIG[tipo];
			const base = { tipo, label: config.label, icon: config.icon };
			if (!rol || rol.total <= 0) return { ...base, value: '—', of: '', width: null, hasData: false };
			if (isMonth) return { ...base, value: `${rol.total}`, of: '', width: null, hasData: true };
			return {
				...base,
				value: `${rol.conEntrada}`,
				of: `de ${rol.total}`,
				width: (rol.conEntrada / rol.total) * 100,
				hasData: true,
			};
		});
	});

	constructor() {
		this.requests
			.pipe(
				switchMap((date) =>
					this.api.getEstadisticasMultiRol(date, false).pipe(
						catchError(() => {
							logger.error('Error loading attendance dashboard');
							return of(null);
						}),
					),
				),
				takeUntilDestroyed(),
			)
			.subscribe((data) => {
				this.data.set(data);
				this.loading.set(false);
			});

		effect(() => {
			const date = this.date();
			this.dataVersion();
			untracked(() => this.requests.next(date));
		});
	}
}
