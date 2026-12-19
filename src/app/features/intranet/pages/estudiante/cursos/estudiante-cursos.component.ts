import { Component, ChangeDetectionStrategy, DestroyRef, inject, OnInit, computed, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';

import { CursoPairCardComponent } from '@intranet-shared/components';
import { buildCursoColorMap } from '@intranet-shared/config/curso-colors';
import { buildCursoHubLink, groupHorariosByPair, setupCursoHubLegacyRedirect, type CursoHubPairGroup } from '@intranet-shared/helpers';
import { TareasPendientesService } from '@intranet-shared/services';
import { ThemeService } from '@core/services/theme';
import { SkeletonLoaderComponent } from '@shared/components';
import { EduStateBlock, EduStatusChip, type EduStatusTone } from '@edu-ui';
import type { HorarioProfesorDto } from '@features/intranet/pages/estudiante/models';
import { EstudianteCursosFacade } from '../services/estudiante-cursos.facade';
import { EstudianteFacade } from '../services/estudiante.facade';
import { ahoraEscolar } from './cursos-ahora';
import { EstudianteSemanaGridComponent } from './semana-grid/estudiante-semana-grid.component';

type Vista = 'tarjetas' | 'semana';

const DIAS = [
	{ valor: 1, etiqueta: 'Lun' },
	{ valor: 2, etiqueta: 'Mar' },
	{ valor: 3, etiqueta: 'Mié' },
	{ valor: 4, etiqueta: 'Jue' },
	{ valor: 5, etiqueta: 'Vie' },
];
const TICK_MS = 30_000;

/**
 * Mis cursos: tarjetas por curso y horario semanal. «Hoy», «en curso» y la línea de «ahora»
 * salen del servidor (`momentoHoy` y `GET /api/ServerTime`); el navegador solo hace avanzar el reloj.
 */
@Component({
	selector: 'app-estudiante-cursos',
	standalone: true,
	imports: [
		EduStateBlock,
		EduStatusChip,
		SkeletonLoaderComponent,
		CursoPairCardComponent,
		EstudianteSemanaGridComponent,
	],
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './estudiante-cursos.component.html',
	styleUrl: './estudiante-cursos.component.scss',
})
export class EstudianteCursosComponent implements OnInit {
	private readonly facade = inject(EstudianteCursosFacade);
	private readonly estudianteFacade = inject(EstudianteFacade);
	private readonly tareasPendientes = inject(TareasPendientesService);
	private readonly router = inject(Router);
	private readonly theme = inject(ThemeService);
	private readonly destroyRef = inject(DestroyRef);

	readonly vm = this.facade.vm;
	protected readonly dias = DIAS;
	protected readonly vista = signal<Vista>('tarjetas');
	protected readonly diaFiltro = signal<number | null>(null);

	/** Diferencia servidor − navegador, fijada al consultar `ServerTime`; `null` = sin hora del servidor. */
	private readonly offsetMs = signal<number | null>(null);
	private readonly tick = signal(Date.now());

	protected readonly ahora = computed(() => {
		const offset = this.offsetMs();
		return offset === null ? null : ahoraEscolar(this.tick() + offset);
	});

	readonly groups = computed(() => groupHorariosByPair(this.vm().horarios));
	readonly colorMap = computed(() => buildCursoColorMap(this.vm().horarios, this.theme.isDarkMode()));

	/** Día de hoy: el del reloj del servidor; si no llegó, el de las franjas que el servidor marcó como de hoy. */
	protected readonly hoyDia = computed(() => this.ahora()?.dia ?? this.vm().horarios.find((h) => h.momentoHoy)?.diaSemana ?? null);

	protected readonly gruposVisibles = computed(() => {
		const dia = this.diaFiltro();
		return dia === null ? this.groups() : this.groups().filter((g) => g.slots.some((s) => s.diaSemana === dia));
	});
	protected readonly cursosPorDia = computed(() => {
		const porDia = new Map<number, number>();
		for (const dia of DIAS) porDia.set(dia.valor, this.groups().filter((g) => g.slots.some((s) => s.diaSemana === dia.valor)).length);
		return porDia;
	});

	protected readonly clasesHoy = computed(() => this.vm().horarios.filter((h) => !!h.momentoHoy).length);
	/** «—» si el servidor aún no entregó las tareas o falló: un fallo no se lee como «0». */
	protected readonly tareasPorEntregar = computed(() =>
		this.tareasPendientes.loaded() && !this.tareasPendientes.failed() ? String(this.tareasPendientes.tareas().length) : '—',
	);

	/** Tareas vencidas sin entregar: marca `vencida` del servidor, solo se cuentan. */
	protected readonly tareasVencidas = computed(() =>
		this.tareasPendientes.loaded() && !this.tareasPendientes.failed()
			? String(this.tareasPendientes.tareas().filter((t) => t.vencida).length)
			: '—',
	);

	/** Subtítulo con el salón (dato ya cargado); el año no llega en este servicio. */
	protected readonly salones = computed(() => [...new Set(this.groups().map((g) => g.salonDescripcion).filter(Boolean))].join(' · '));

	/** Pendientes agrupadas por curso (`cursoId`; si falta, por `horarioId` de la franja). `count` incluye vencidas; `firstDue` solo mira las vigentes (una fecha pasada no «vence primero»). */
	private readonly pendientesPorGrupo = computed(() => {
		const out = new Map<string, { count: number; firstDue: string | null }>();
		if (!this.tareasPendientes.loaded() || this.tareasPendientes.failed()) return out;
		const tareas = this.tareasPendientes.tareas();
		for (const group of this.groups()) {
			const ids = new Set(group.slots.map((s) => s.id));
			const mine = tareas.filter((t) => (t.cursoId != null ? t.cursoId === group.cursoId : ids.has(t.horarioId)));
			const dues = mine.filter((t) => !t.vencida).map((t) => t.fechaLimite).filter((d): d is string => !!d).sort((x, y) => Date.parse(x) - Date.parse(y));
			out.set(group.key, { count: mine.length, firstDue: dues[0] ?? null });
		}
		return out;
	});

	/** Tareas por entregar del par; `null` mientras no hay dato fiable. */
	protected readonly tareasDe = (group: CursoHubPairGroup): number | null => this.pendientesPorGrupo().get(group.key)?.count ?? null;
	protected readonly primeraVence = (group: CursoHubPairGroup): string | null => this.pendientesPorGrupo().get(group.key)?.firstDue ?? null;

	/** Los enlaces viejos `?horarioId=N` (antes abrían el modal) ahora redirigen al hub del par. */
	protected readonly legacyRedirect = setupCursoHubLegacyRedirect({
		rol: 'estudiante',
		horarios: computed(() => this.vm().horarios),
		loading: computed(() => this.vm().loading),
		loadError: computed(() => this.vm().error),
	});

	ngOnInit(): void {
		this.facade.loadHorarios();
		this.sincronizarHoraServidor();
		const interval = setInterval(() => this.tick.set(Date.now()), TICK_MS);
		this.destroyRef.onDestroy(() => clearInterval(interval));
	}

	protected onReintentar(): void {
		this.facade.loadHorarios();
		this.sincronizarHoraServidor();
	}

	protected readonly textoMostrando = computed(() => {
		if (this.vista() !== 'tarjetas') return '';
		const total = this.groups().length;
		return this.diaFiltro() === null ? `Mostrando los ${total} cursos` : `Mostrando ${this.gruposVisibles().length} de ${total} cursos`;
	});

	protected onVerHorario(horario: HorarioProfesorDto): void {
		const { commands, queryParams } = buildCursoHubLink('estudiante', horario);
		void this.router.navigate(commands, { queryParams });
	}

	protected momentoDe(slots: readonly HorarioProfesorDto[]): { label: string; tone: EduStatusTone }[] {
		return slots
			.filter((s) => !!s.momentoHoy)
			.map((s) => {
				if (s.momentoHoy === 'en_curso') return { label: `En curso · ${s.horaInicio} – ${s.horaFin}`, tone: 'success' as const };
				if (s.momentoHoy === 'proxima') return { label: `Hoy a las ${s.horaInicio}`, tone: 'info' as const };
				return { label: `Hoy ${s.horaInicio}: terminó`, tone: 'neutral' as const };
			});
	}

	private sincronizarHoraServidor(): void {
		this.estudianteFacade
			.getServerTime()
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (iso) => {
					const ms = iso ? new Date(iso).getTime() : Number.NaN;
					if (Number.isFinite(ms)) this.offsetMs.set(ms - Date.now());
				},
				error: () => this.offsetMs.set(null),
			});
	}
}
