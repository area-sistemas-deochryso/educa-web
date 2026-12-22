import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Subscription } from 'rxjs';

import { UserPermissionsService } from '@core/services';
import { ToneChipComponent } from '@shared/components';
import { formatSoles } from '@shared/utils';
import { ChartGaugeComponent, ChartStackedBarComponent } from '@features/intranet/pages/section-hub/widgets/charts';
import { EduSkeleton } from '@edu-ui';
import type { UsuarioDetalle } from '../../models';
import { UsuarioPerfilFacade } from './usuario-perfil.facade';
import {
	PERFIL_CAPABILITIES,
	buildPerfilLinks,
	categoriaChipTone,
	cuentaFrom,
	pagosSituacionFrom,
	type AsistenciaMesView,
	type PagosSituacionView,
	type PerfilCapabilities,
} from './usuario-perfil.logic';

type CardState<T> = { status: 'idle' } | { status: 'loading' } | { status: 'error' } | { status: 'empty' } | { status: 'ready'; data: T };

const IDLE = { status: 'idle' } as const;
const LOADING = { status: 'loading' } as const;

/**
 * Pestaña «Resumen» del perfil: datos de otros módulos y enlaces para seguir el trabajo allí.
 * - Cada tarjeta existe solo si el usuario actual tiene la capability de ese módulo.
 * - Carga perezosa: nada se pide hasta que `active` es true (la pestaña se abre) y hay persona.
 * - Los errores son silenciosos: la tarjeta dice «No disponible» sin interrumpir con avisos.
 */
@Component({
	selector: 'app-usuario-perfil-resumen',
	standalone: true,
	imports: [RouterLink, ToneChipComponent, ChartGaugeComponent, ChartStackedBarComponent, EduSkeleton],
	templateUrl: './usuario-perfil-resumen.component.html',
	styleUrl: './usuario-perfil-resumen.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UsuarioPerfilResumenComponent {
	private readonly facade = inject(UsuarioPerfilFacade);
	private readonly permisos = inject(UserPermissionsService);
	private readonly destroyRef = inject(DestroyRef);

	readonly usuario = input<UsuarioDetalle | null>(null);
	/** La pestaña está a la vista: recién entonces se piden los datos. */
	readonly active = input(false);

	protected readonly formatSoles = formatSoles;
	protected readonly categoriaTone = categoriaChipTone;

	protected readonly caps = computed<PerfilCapabilities>(() => ({
		pagos: this.permisos.hasCapability(PERFIL_CAPABILITIES.pagos),
		asistencia: this.permisos.hasCapability(PERFIL_CAPABILITIES.asistencia),
		permisos: this.permisos.hasCapability(PERFIL_CAPABILITIES.permisos),
		salones: this.permisos.hasCapability(PERFIL_CAPABILITIES.salones),
	}));

	protected readonly links = computed(() => {
		const u = this.usuario();
		return u ? buildPerfilLinks(u, this.caps()) : [];
	});

	protected readonly cuenta = computed(() => {
		const u = this.usuario();
		return u ? cuentaFrom(u) : null;
	});

	protected readonly esEstudiante = computed(() => this.usuario()?.rol === 'Estudiante');
	protected readonly showPagos = computed(() => this.caps().pagos && this.esEstudiante());
	protected readonly showAsistencia = computed(() => this.caps().asistencia && this.esEstudiante());

	protected readonly pagos = signal<CardState<PagosSituacionView>>(IDLE);
	protected readonly asistencia = signal<CardState<AsistenciaMesView>>(IDLE);

	private pagosSub?: Subscription;
	private asistenciaSub?: Subscription;
	/** Persona ya consultada: evita repetir al alternar de pestaña. */
	private loadedFor: number | null = null;

	constructor() {
		effect(() => {
			const u = this.usuario();
			const active = this.active();
			if (!u) {
				untracked(() => this.reset());
				return;
			}
			if (!active) return;
			untracked(() => this.load(u));
		});
		this.destroyRef.onDestroy(() => this.cancel());
	}

	private reset(): void {
		this.cancel();
		this.loadedFor = null;
		this.pagos.set(IDLE);
		this.asistencia.set(IDLE);
	}

	private cancel(): void {
		this.pagosSub?.unsubscribe();
		this.asistenciaSub?.unsubscribe();
	}

	private load(u: UsuarioDetalle): void {
		if (this.loadedFor === u.id) return;
		this.cancel();
		this.loadedFor = u.id;
		this.pagos.set(IDLE);
		this.asistencia.set(IDLE);

		if (this.showPagos()) {
			this.pagos.set(LOADING);
			this.pagosSub = this.facade.getEstadoCuenta(u.id).subscribe({
				next: (cuenta) => this.pagos.set({ status: 'ready', data: pagosSituacionFrom(cuenta) }),
				error: () => this.pagos.set({ status: 'error' }),
			});
		}

		if (this.showAsistencia()) {
			const request$ = this.facade.getAsistenciaMes(u, new Date());
			if (!request$) {
				this.asistencia.set({ status: 'empty' });
				return;
			}
			this.asistencia.set(LOADING);
			this.asistenciaSub = request$.subscribe({
				next: (data) => this.asistencia.set(data ? { status: 'ready', data } : { status: 'empty' }),
				error: () => this.asistencia.set({ status: 'error' }),
			});
		}
	}
}
