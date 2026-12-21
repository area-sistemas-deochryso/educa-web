import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';

import { StatsSkeletonComponent, TableSkeletonComponent } from '@intranet-shared/components';
import {
	ConclusionBlockComponent,
	DetailPanelComponent,
	EmptyCardComponent,
	ErrorStateComponent,
	ListCardComponent,
	ListDetailComponent,
	PageContainerComponent,
	type DetailRow,
} from '@shared/components';
import type { SkeletonColumnDef } from '@intranet-shared/components';

import { buildDashboardDiaConclusion } from './dashboard-dia.conclusion';
import { buildHourActivity, failuresOfHour, hourChip, limaHour } from './dashboard-dia.horas';
import { EMAIL_OUTBOX_TIPO_LABELS, type EmailOutboxTipo } from '@data/models';
import { DashboardBouncersTableComponent } from './components/dashboard-bouncers-table/dashboard-bouncers-table.component';
import { DashboardChartHoraComponent } from './components/dashboard-chart-hora/dashboard-chart-hora.component';
import { DashboardFallosTableComponent } from './components/dashboard-fallos-table/dashboard-fallos-table.component';
import { DashboardHeaderComponent } from './components/dashboard-header/dashboard-header.component';
import { DashboardPorTipoTableComponent } from './components/dashboard-por-tipo-table/dashboard-por-tipo-table.component';
import { DashboardResumenComponent } from './components/dashboard-resumen/dashboard-resumen.component';
import { DashboardFallosPorSenderTableComponent } from './components/dashboard-fallos-por-sender-table/dashboard-fallos-por-sender-table.component';
import { MapaEnvioTabComponent } from './components/mapa-envio-tab/mapa-envio-tab.component';
import { EmailDeferFailBannerComponent } from '../email-outbox-shared';
import { EmailOutboxDashboardDiaFacade } from './services';
import { EduTab, EduTabPanel, EduTabs, type EduTabValue } from '@edu-ui';

const PORTIPO_SKELETON_COLUMNS: SkeletonColumnDef[] = [
	{ width: 'flex', cellType: 'badge' },
	{ width: '100px', cellType: 'text' },
	{ width: '100px', cellType: 'text' },
	{ width: '100px', cellType: 'text' }];

const BOUNCERS_SKELETON_COLUMNS: SkeletonColumnDef[] = [
	{ width: 'flex', cellType: 'text' },
	{ width: '90px', cellType: 'badge' },
	{ width: '140px', cellType: 'text' },
	{ width: '220px', cellType: 'text' },
	{ width: '70px', cellType: 'actions' }];

const FALLOS_SKELETON_COLUMNS: SkeletonColumnDef[] = [
	{ width: '72px', cellType: 'text' },
	{ width: 'flex', cellType: 'text' },
	{ width: '120px', cellType: 'badge' },
	{ width: '160px', cellType: 'badge' },
	{ width: '240px', cellType: 'text' },
	{ width: '92px', cellType: 'text' },
	{ width: '70px', cellType: 'actions' }];

const BOUNCES_CRITICAL_THRESHOLD = 3;

interface DetalleKpiCard {
	readonly key: string;
	readonly label: string;
	readonly value: number;
	readonly sublabel: string;
	readonly icon: string;
	readonly variant: 'danger' | 'warning' | 'info' | 'success';
}

@Component({
	selector: 'app-email-outbox-dashboard-dia',
	standalone: true,
	imports: [ConclusionBlockComponent, DetailPanelComponent, EmptyCardComponent, ListCardComponent, ListDetailComponent, PageContainerComponent, RouterLink, StatsSkeletonComponent, TableSkeletonComponent, DashboardHeaderComponent, DashboardResumenComponent, DashboardChartHoraComponent, DashboardPorTipoTableComponent, DashboardBouncersTableComponent, DashboardFallosTableComponent, DashboardFallosPorSenderTableComponent, MapaEnvioTabComponent, EmailDeferFailBannerComponent, ErrorStateComponent, EduTab, EduTabPanel, EduTabs],
	templateUrl: './email-outbox-dashboard-dia.component.html',
	styleUrl: './email-outbox-dashboard-dia.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmailOutboxDashboardDiaComponent {
	// #region Dependencias
	private facade = inject(EmailOutboxDashboardDiaFacade);
	// #endregion

	// #region Estado
	readonly vm = this.facade.vm;
	readonly activeTab = signal<EduTabValue>('resumen');
	readonly conclusion = computed(() => {
		const vm = this.vm();
		return buildDashboardDiaConclusion({
			resumen: vm.resumen,
			loading: vm.loading,
			failed: !!vm.error,
			fecha: vm.fechaConsulta,
		});
	});
	readonly porTipoSkeletonColumns = PORTIPO_SKELETON_COLUMNS;
	readonly bouncersSkeletonColumns = BOUNCERS_SKELETON_COLUMNS;
	readonly fallosSkeletonColumns = FALLOS_SKELETON_COLUMNS;
	readonly hasData = computed(() => this.vm().dto !== null);
	readonly totalFallos = computed(() => this.vm().resumen?.fallidos ?? 0);
	readonly totalBounces = computed(() => this.vm().bouncesAcumulados.length);
	readonly bouncesCriticos = computed(
		() =>
			this.vm().bouncesAcumulados.filter(
				(b) => b.bouncesAcumulados >= BOUNCES_CRITICAL_THRESHOLD,
			).length,
	);
	readonly tiposConFallos = computed(
		() => this.vm().porTipo.filter((t) => t.fallidos > 0).length,
	);

	readonly detalleKpiCards = computed<DetalleKpiCard[]>(() => {
		const fallos = this.totalFallos();
		const bouncers = this.totalBounces();
		const criticos = this.bouncesCriticos();
		const tipos = this.tiposConFallos();
		return [
			{
				key: 'fallos',
				label: 'Fallos del día',
				value: fallos,
				sublabel: fallos === 0 ? 'sin correos fallidos' : 'correos fallidos',
				icon: 'pi pi-times-circle',
				variant: fallos === 0 ? 'success' : 'danger',
			},
			{
				key: 'bouncers',
				label: 'Direcciones que rebotan',
				value: bouncers,
				sublabel: bouncers === 0 ? 'sin rebotes acumulados' : 'con 2 o más rebotes acumulados',
				icon: 'pi pi-reply',
				variant: bouncers === 0 ? 'success' : 'warning',
			},
			{
				key: 'criticos',
				label: 'A punto de bloquearse',
				value: criticos,
				sublabel: '3 o más rebotes acumulados: se bloquean al siguiente',
				icon: 'pi pi-exclamation-triangle',
				variant: criticos === 0 ? 'success' : 'danger',
			},
			{
				key: 'tipos',
				label: 'Tipos afectados',
				value: tipos,
				sublabel: tipos === 0 ? 'ningún tipo con fallos' : 'tipos de correo con fallos ese día',
				icon: 'pi pi-tag',
				variant: tipos === 0 ? 'success' : 'info',
			}];
	});
	// #endregion

	// #region Actividad por hora
	/** Hoy llega hasta la hora actual; un día pasado muestra las 24. */
	readonly hours = computed(() =>
		buildHourActivity(this.vm().porHora, this.vm().fechaConsulta ? 23 : limaHour()),
	);
	readonly activeHours = computed(() =>
		this.hours()
			.filter((hour) => hour.total > 0)
			.reverse()
			.map((hour) => ({
				hour,
				title: `${hour.label} · ${hour.total} ${hour.total === 1 ? 'correo' : 'correos'}`,
				meta: `${hour.enviados} enviados · ${hour.fallidos} fallidos`,
				chip: hourChip(hour),
			})),
	);
	/** Hora elegida; en dos columnas la más reciente se muestra de entrada. */
	readonly selectedHour = signal<number | null>(null);
	private readonly narrow = window.matchMedia?.('(max-width: 900px)').matches ?? false;
	readonly selected = computed(() => {
		const rows = this.activeHours();
		const chosen = rows.find((row) => row.hour.hora === this.selectedHour()) ?? (this.narrow ? undefined : rows[0]);
		return chosen?.hour ?? null;
	});
	readonly failures = computed(() => {
		const hour = this.selected();
		return hour ? failuresOfHour(this.vm().fallosDia, hour.hora) : [];
	});
	readonly detailRows = computed<DetailRow[]>(() => {
		const hour = this.selected();
		if (!hour) return [];
		const rows: DetailRow[] = [
			{ label: 'Enviados', value: hour.enviados },
			{ label: 'Fallidos', value: hour.fallidos },
		];
		if (hour.enTransito > 0) rows.push({ label: 'En tránsito', value: hour.enTransito });
		// El listado de fallidos puede no haber cargado: no se confunde con «ninguno».
		if (hour.fallidos > 0 && this.failures().length === 0) rows.push({ label: 'Destinatarios', value: 'Sin datos' });
		return rows;
	});

	tipoLabel(tipo: string): string {
		return EMAIL_OUTBOX_TIPO_LABELS[tipo as EmailOutboxTipo] ?? tipo;
	}

	private readonly tabsRegion = viewChild<ElementRef<HTMLElement>>('tabsRegion');

	showFailures(): void {
		this.activeTab.set('detalle');
		this.tabsRegion()?.nativeElement.scrollIntoView?.({ behavior: 'smooth' });
	}
	// #endregion

	// #region Lifecycle
	constructor() {
		this.facade.loadData();
	}
	// #endregion

	// #region Handlers
	onRefresh(): void {
		this.facade.refresh();
	}

	onFechaChange(fecha: string | null): void {
		this.facade.setFecha(fecha);
	}

	getErrorMessage(code: string): string {
		switch (code) {
			case 'FECHA_FORMATO_INVALIDO':
				return 'Formato de fecha inválido. Usa yyyy-MM-dd.';
			case 'FECHA_FUTURA_INVALIDA':
				return 'La fecha no puede ser posterior a hoy.';
			case 'FECHA_DEMASIADO_ANTIGUA':
				return 'Solo se pueden consultar los últimos 90 días.';
			default:
				return 'No se pudo cargar el dashboard del día.';
		}
	}
	// #endregion
}
