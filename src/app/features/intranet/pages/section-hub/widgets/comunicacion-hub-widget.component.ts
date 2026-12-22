import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';

import { environment } from '@config/environment';
import { UserPermissionsService } from '@core/services/permissions';
import type { EventoCalendarioActivo, NotificacionLista } from '@data/models';
import { EduSkeleton } from '@edu-ui';
import { dateToYmd } from '@shared/utils';
import { VideoconferenciasFacade } from '@features/intranet/pages/cross-role/videoconferencias/services/videoconferencias.facade';
import { HubWidgetsFacade } from './hub-widgets.facade';
import { ChartBarsComponent, ChartProgressComponent } from './charts';
import {
	buildWeekTimeline,
	lastNotification,
	mapAtencion,
	mapKpis,
	pendingVideoconferencesToday,
	videoconferenceProgress,
	windowYears,
} from './comunicacion-hub-widget.logic';

const CAPABILITY_EVENTS = 'EVENTOS_CALENDARIO_API_MANAGE';
const CAPABILITY_CALENDAR = 'CALENDARIO_PAGE_USE';
const CAPABILITY_NOTIFICATIONS = 'NOTIFICACIONES_API_SEND';
const NOTIFICATIONS_PAGE_SIZE = 100;

/** Widget en vivo del hub «Comunicación»: eventos próximos, notificaciones recientes y videoconferencias de hoy. Una carga al entrar; falla en silencio. */
@Component({
	selector: 'app-comunicacion-hub-widget',
	standalone: true,
	imports: [RouterLink, EduSkeleton, ChartBarsComponent, ChartProgressComponent],
	templateUrl: './comunicacion-hub-widget.component.html',
	styleUrl: './comunicacion-hub-widget.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ComunicacionHubWidgetComponent implements OnInit {
	private readonly perms = inject(UserPermissionsService);
	private readonly hubData = inject(HubWidgetsFacade);
	private readonly videoconferences = inject(VideoconferenciasFacade);
	private readonly destroyRef = inject(DestroyRef);

	private readonly canEvents =
		this.perms.hasCapability(CAPABILITY_EVENTS) || (environment.features.calendario && this.perms.hasCapability(CAPABILITY_CALENDAR));
	private readonly canNotifications = this.perms.hasCapability(CAPABILITY_NOTIFICATIONS);
	protected readonly allowed = this.canEvents || this.canNotifications;
	protected readonly loading = signal(this.allowed);

	private readonly today = signal(dateToYmd(new Date()));
	private readonly events = signal<EventoCalendarioActivo[] | null>(null);
	private readonly notifications = signal<NotificacionLista[] | null>(null);

	protected readonly kpis = computed(() =>
		mapKpis({
			events: this.events(),
			notifications: this.notifications(),
			videoconferences: environment.features.videoconferencias ? pendingVideoconferencesToday(this.videoconferences.vm().items) : null,
			today: this.today(),
		}),
	);
	protected readonly atencion = computed(() => mapAtencion(this.events(), this.today()));
	protected readonly timeline = computed(() => buildWeekTimeline(this.events(), this.today()));
	protected readonly vcProgress = computed(() =>
		environment.features.videoconferencias ? videoconferenceProgress(this.videoconferences.vm().items) : null,
	);
	protected readonly lastNotif = computed(() => lastNotification(this.notifications()));
	protected readonly hasCharts = computed(() => !!this.timeline() || !!this.vcProgress() || !!this.lastNotif());
	/** Sin ningún dato (todo falló) el widget se oculta. */
	protected readonly hasData = computed(() => this.kpis().length > 0);

	ngOnInit(): void {
		if (this.allowed) this.load();
	}

	protected load(force = false): void {
		this.loading.set(true);
		const today = dateToYmd(new Date());
		this.today.set(today);

		const events$ = this.canEvents
			? forkJoin(windowYears(today).map((year) => this.hubData.getActiveEvents(year, { force }).pipe(catchError(() => of(null)))))
			: of([]);
		const notifications$ = this.canNotifications
			? this.hubData.listNotifications([Number(today.slice(0, 4)), 1, NOTIFICATIONS_PAGE_SIZE], { force }).pipe(catchError(() => of(null)))
			: of(null);

		forkJoin({ events: events$, notifications: notifications$ })
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe(({ events, notifications }) => {
				const loaded = events.filter((list): list is EventoCalendarioActivo[] => list !== null);
				this.events.set(loaded.length > 0 ? loaded.flat() : null);
				this.notifications.set(notifications ? notifications.data : null);
				this.loading.set(false);
			});

		if (environment.features.videoconferencias) this.videoconferences.refreshCursos();
	}
}
