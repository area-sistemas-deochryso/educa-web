// #region Imports
import { Component, ChangeDetectionStrategy, inject, OnInit, computed, signal, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';

import { PageHeaderComponent } from '@intranet-shared/components';
import { buildBlocks, buildCursoHubLink, getNextOccurrence, type HorarioBlock } from '@intranet-shared/helpers';
import { PluralizePipe } from '@intranet-shared/pipes';
import { SkeletonLoaderComponent } from '@shared/components';
import { StudentSchedulesFacade } from './services/estudiante-horarios.facade';
import { EstudianteFacade } from '../services/estudiante.facade';
import { ThemeService } from '@core/services/theme';
import { EduTooltip } from '@edu-ui';

// #endregion
// #region Types
type CountdownUrgency = 'normal' | 'warning' | 'danger-low' | 'danger';

interface CountdownInfo {
	blockId: number;
	label: string;
	urgency: CountdownUrgency;
}

// #endregion
// #region Helpers
function getUrgency(remainingMs: number): CountdownUrgency {
	const mins = remainingMs / 60_000;
	if (mins < 10) return 'danger';
	if (mins < 30) return 'danger-low';
	if (mins < 60) return 'warning';
	return 'normal';
}

function formatCountdown(remainingMs: number): string {
	const totalSecs = Math.max(0, Math.floor(remainingMs / 1000));
	const d = Math.floor(totalSecs / 86400);
	const h = Math.floor((totalSecs % 86400) / 3600);
	const m = Math.floor((totalSecs % 3600) / 60);
	const s = totalSecs % 60;

	if (d > 0) return `${d}d ${h}h`;
	if (h > 0) return `${h}h ${m}m`;
	if (m > 0) return `${m}m ${s}s`;
	return `${s}s`;
}

function buildCountdownMap(blocks: HorarioBlock[], now: Date): Map<number, CountdownInfo> {
	const map = new Map<number, CountdownInfo>();
	for (const block of blocks) {
		const nextDate = getNextOccurrence(block, now);
		const remainingMs = nextDate.getTime() - now.getTime();
		map.set(block.id, {
			blockId: block.id,
			label: formatCountdown(remainingMs),
			urgency: getUrgency(remainingMs),
		});
	}
	return map;
}

// #endregion
// #region Component
@Component({
	selector: 'app-student-schedules',
	standalone: true,
	imports: [CommonModule, EduTooltip, PageHeaderComponent, PluralizePipe, SkeletonLoaderComponent],
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './estudiante-horarios.component.html',
	styleUrl: './estudiante-horarios.component.scss',
})
export class StudentSchedulesComponent implements OnInit {
	// #region Dependencias
	private readonly facade = inject(StudentSchedulesFacade);
	private readonly api = inject(EstudianteFacade);
	private readonly router = inject(Router);
	private readonly destroyRef = inject(DestroyRef);
	private readonly theme = inject(ThemeService);

	// #endregion
	// #region Estado
	readonly vm = this.facade.vm;
	readonly skeletonColumns = Array(6);

	readonly weeklyBlocks = computed<HorarioBlock[]>(() =>
		buildBlocks(this.vm().horarios, new Map(), this.theme.isDarkMode()),
	);

	readonly blocksByDay = computed<Map<number, HorarioBlock[]>>(() => {
		const map = new Map<number, HorarioBlock[]>();
		for (const b of this.weeklyBlocks()) {
			const list = map.get(b.dia);
			if (list) list.push(b);
			else map.set(b.dia, [b]);
		}
		return map;
	});

	// #endregion
	// #region Countdown (server-synced)
	private readonly _now = signal(Date.now());
	private readonly _serverOffset = signal(0);
	private _lastSyncPerfMs = 0;
	private _lastSyncDateMs = 0;
	private _syncing = false;

	readonly countdownMap = computed<Map<number, CountdownInfo>>(() =>
		buildCountdownMap(this.weeklyBlocks(), new Date(this._now() + this._serverOffset())),
	);

	// #endregion
	// #region Mobile view
	readonly selectedDay = signal(this.getCurrentWeekday());
	readonly selectedDayBlocks = computed(() =>
		this.weeklyBlocks()
			.filter((b) => b.dia === this.selectedDay())
			.sort((a, b) => a.topPx - b.topPx),
	);

	private getCurrentWeekday(): number {
		const jsDay = new Date().getDay();
		return jsDay >= 1 && jsDay <= 5 ? jsDay : 1;
	}

	selectDay(day: number): void {
		this.selectedDay.set(day);
	}

	// #endregion
	// #region Constantes
	readonly DIAS = [
		{ label: 'Lunes', short: 'Lun', value: 1 },
		{ label: 'Martes', short: 'Mar', value: 2 },
		{ label: 'Miércoles', short: 'Mié', value: 3 },
		{ label: 'Jueves', short: 'Jue', value: 4 },
		{ label: 'Viernes', short: 'Vie', value: 5 },
	];

	readonly HORAS = [
		'07:00', '08:00', '09:00', '10:00', '11:00',
		'12:00', '13:00', '14:00', '15:00', '16:00', '17:00',
	];

	// #endregion
	// #region Lifecycle
	ngOnInit(): void {
		this.facade.loadData();
		this.syncServerTime();

		const interval = setInterval(() => {
			this._now.set(Date.now());
			this.checkClockDrift();
		}, 1000);
		this.destroyRef.onDestroy(() => clearInterval(interval));
	}

	// #endregion
	// #region Server time sync
	private syncServerTime(): void {
		if (this._syncing) return;
		this._syncing = true;

		this.api.getServerTime().subscribe({
			next: (isoStr) => {
				if (isoStr) {
					const serverMs = new Date(isoStr).getTime();
					if (!isNaN(serverMs)) {
						this.applyOffset(serverMs);
						return;
					}
				}
				this.syncViaDateHeader();
			},
			error: () => this.syncViaDateHeader(),
		});
	}

	private syncViaDateHeader(): void {
		fetch('/api/EstudianteCurso/mis-horarios', { method: 'HEAD', credentials: 'include' })
			.then((res) => {
				const dateStr = res.headers.get('Date');
				if (dateStr) {
					this.applyOffset(new Date(dateStr).getTime());
				} else {
					this._syncing = false;
				}
			})
			.catch(() => {
				this._syncing = false;
			});
	}

	private applyOffset(serverMs: number): void {
		this._serverOffset.set(serverMs - Date.now());
		this._lastSyncPerfMs = performance.now();
		this._lastSyncDateMs = Date.now();
		this._syncing = false;
	}

	private checkClockDrift(): void {
		if (this._syncing || this._lastSyncPerfMs === 0) return;

		const elapsedPerf = performance.now() - this._lastSyncPerfMs;
		const elapsedDate = Date.now() - this._lastSyncDateMs;
		const drift = Math.abs(elapsedDate - elapsedPerf);

		if (drift > 20 * 60_000) {
			this.syncServerTime();
		}
	}

	// #endregion
	// #region Event handlers
	verCursoContenido(block: HorarioBlock): void {
		const { commands, queryParams } = buildCursoHubLink('estudiante', {
			id: block.id,
			cursoId: block.cursoId,
			salonId: block.salonId,
		});
		this.router.navigate(commands, { queryParams });
	}
	// #endregion
}
// #endregion
