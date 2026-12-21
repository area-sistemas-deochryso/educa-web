import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { formatDateLimaIso } from '@core/helpers';
import { ExcelService } from '@core/services/excel';
import { CorrelationIdPillComponent, TableSkeletonComponent } from '@intranet-shared/components';
import type { SkeletonColumnDef } from '@intranet-shared/components';
import {
	ConclusionBlockComponent,
	DetailPanelComponent,
	EmptyCardComponent,
	ListCardComponent,
	ListDetailComponent,
} from '@shared/components';
import { EduConfirmationService, EduConfirmDialog, EduMultiSelect, EduPaginator, type EduPaginatorPageEvent } from '@edu-ui';

import { CorreosDiaHeaderComponent } from './components/correos-dia-header/correos-dia-header.component';
import { CorreosDiaResumenComponent } from './components/correos-dia-resumen/correos-dia-resumen.component';
import { DiagnosticoRazon, EntradaSinCorreoEnviado } from './models/correos-dia.models';
import { RAZON_LABELS } from './pipes/razon-label.pipe';
import { CorreosDiaFacade } from './services';
import {
	DiagnosticoItem,
	estadoAsistencia,
	fromAsistencia,
	fromConCorreo,
	fromSinCorreo,
	PerfilDestino,
} from './utils/diagnostico-items';
import { buildGapConclusion, RAZONES_POR_PRIORIDAD } from './utils/gap-conclusion';

type CauseFilter = 'todas' | 'sin-enviar' | DiagnosticoRazon | 'enviados' | 'asistencias';

@Component({
	selector: 'app-tab-correos-dia',
	standalone: true,
	imports: [
		DatePipe,
		NgTemplateOutlet,
		FormsModule,
		TableSkeletonComponent,
		CorrelationIdPillComponent,
		CorreosDiaHeaderComponent,
		CorreosDiaResumenComponent,
		ConclusionBlockComponent,
		DetailPanelComponent,
		EmptyCardComponent,
		ListCardComponent,
		ListDetailComponent,
		EduConfirmDialog,
		EduMultiSelect,
		EduPaginator,
	],
	providers: [EduConfirmationService],
	templateUrl: './tab-correos-dia.component.html',
	styleUrl: './tab-correos-dia.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TabCorreosDiaComponent {
	readonly openCorreo = output<void>();

	// #region Dependencias
	private facade = inject(CorreosDiaFacade);
	private confirmationService = inject(EduConfirmationService);
	private router = inject(Router);
	private excelService = inject(ExcelService);
	// #endregion

	// #region Estado
	readonly vm = this.facade.vm;
	readonly skeletonColumns: SkeletonColumnDef[] = [{ width: 'flex', cellType: 'text-subtitle' }];
	readonly hasData = computed(() => this.vm().dto !== null);
	readonly isEmpty = computed(() => {
		const vm = this.vm();
		return (
			!vm.attendanceGapsFailed &&
			vm.entradasSinCorreoEnviado.length === 0 &&
			vm.entradasConCorreoEnviado.length === 0 &&
			vm.attendanceGaps.length === 0
		);
	});

	readonly conclusion = computed(() => {
		const vm = this.vm();
		return buildGapConclusion({
			loading: vm.loading,
			failed: vm.error !== null,
			entradasMarcadas: vm.resumen?.entradasMarcadas ?? null,
			rows: vm.entradasSinCorreoEnviado,
		});
	});

	readonly eyebrow = computed(() => {
		const vm = this.vm();
		const fecha = (vm.loading || vm.error ? vm.fechaConsulta : vm.fecha)?.slice(0, 10);
		const dia = !fecha || fecha === formatDateLimaIso() ? 'hoy' : fecha.split('-').reverse().join('/');
		return `Entradas sin aviso al apoderado · ${dia}`;
	});

	readonly actionLabel = computed(() => {
		const { cause, tone } = this.conclusion();
		if (tone === 'unknown') return this.vm().error ? 'Reintentar' : null;
		return cause ? 'Ver esos casos' : null;
	});
	// #endregion

	// #region Filtros
	readonly cause = signal<CauseFilter>('todas');
	readonly search = signal('');
	readonly selectedSalonIds = signal<number[]>([]);

	readonly causeOptions = computed<{ id: CauseFilter; label: string; count: number | null }[]>(() => {
		const vm = this.vm();
		const rows = vm.entradasSinCorreoEnviado;
		const count = (value: number) => (vm.dto ? value : null);
		return [
			{ id: 'todas', label: 'Todas las entradas', count: count(rows.length + vm.entradasConCorreoEnviado.length) },
			{ id: 'sin-enviar', label: 'Sin correo enviado', count: count(rows.length) },
			...RAZONES_POR_PRIORIDAD.map((razon) => ({
				id: razon,
				label: RAZON_LABELS[razon],
				count: count(rows.filter((row) => row.razon === razon).length),
			})),
			{ id: 'enviados', label: 'Con correo enviado', count: count(vm.entradasConCorreoEnviado.length) },
			{
				id: 'asistencias',
				label: 'Asistencia sin correo confirmado',
				count: vm.attendanceGapsFailed ? null : count(vm.attendanceGaps.length),
			},
		];
	});

	readonly salonOptions = computed(() => {
		const map = new Map<number, string>();
		for (const row of this.vm().attendanceGaps) {
			if (row.salonId != null && row.salonNombre != null) map.set(row.salonId, row.salonNombre);
		}
		return Array.from(map, ([id, nombre]) => ({ id, nombre })).sort((a, b) => a.nombre.localeCompare(b.nombre));
	});
	// #endregion

	// #region Lista y selección
	readonly items = computed<DiagnosticoItem[]>(() => {
		const term = this.search().trim().toLowerCase();
		const all = this.itemsByCause();
		return term ? all.filter((item) => item.title.toLowerCase().includes(term)) : all;
	});

	readonly reencolables = computed(() => this.items().flatMap((item) => item.reencolable ?? []));

	private readonly pageIndex = signal(0);
	readonly pageSize = signal(10);
	readonly first = computed(() => {
		const last = Math.max(0, Math.ceil(this.items().length / this.pageSize()) - 1);
		return Math.min(this.pageIndex(), last) * this.pageSize();
	});
	readonly pageItems = computed(() => this.items().slice(this.first(), this.first() + this.pageSize()));

	private readonly selectedKey = signal<string | null>(null);
	readonly selected = computed(() => this.items().find((item) => item.key === this.selectedKey()) ?? null);
	// #endregion

	// #region Lifecycle
	constructor() {
		this.facade.loadData();
	}
	// #endregion

	// #region Handlers
	onCauseChange(cause: CauseFilter): void {
		this.cause.set(cause);
		this.pageIndex.set(0);
	}

	onCauseSelect(value: string): void {
		this.onCauseChange(this.causeOptions().find((option) => option.id === value)?.id ?? 'todas');
	}

	onSearch(term: string): void {
		this.search.set(term);
		this.pageIndex.set(0);
	}

	onSalonesChange(ids: number[] | null): void {
		this.selectedSalonIds.set(ids ?? []);
		this.pageIndex.set(0);
	}

	onPageChange(event: EduPaginatorPageEvent): void {
		this.pageSize.set(event.rows);
		this.pageIndex.set(event.page);
	}

	onSelect(key: string | null): void {
		this.selectedKey.set(key);
	}

	onConclusionAction(): void {
		const { cause, tone } = this.conclusion();
		if (tone === 'unknown') this.onRefresh();
		else if (cause) this.onCauseChange(cause);
	}

	onRefresh(): void {
		this.facade.refresh();
	}

	onFechaChange(fecha: string | null): void {
		this.facade.setFecha(fecha);
	}

	onOpenPerfil({ estudianteId, ...state }: PerfilDestino): void {
		this.router.navigate(['/intranet/admin/monitoreo/correos/estudiante', estudianteId], { state });
	}

	onOpenBandeja(destinatario: string): void {
		this.router.navigate(['/intranet/admin/email-outbox'], { queryParams: { destinatario } });
	}

	onReencolarUno(row: EntradaSinCorreoEnviado): void {
		this.confirmationService.confirm({
			header: 'Reencolar correo',
			message: `¿Reencolar el correo de "${row.nombreCompleto}"?`,
			acceptLabel: 'Reencolar',
			rejectLabel: 'Cancelar',
			acceptButtonStyleClass: 'p-button-warning',
			rejectButtonStyleClass: 'p-button-text',
			icon: 'pi pi-refresh',
			accept: () => this.facade.reencolar([row.asistenciaId]),
		});
	}

	onReencolarTodos(rows: EntradaSinCorreoEnviado[]): void {
		if (rows.length === 0) return;

		this.confirmationService.confirm({
			header: 'Reencolar todos',
			message: `¿Reencolar ${rows.length} correo(s) sin enviar? Se respetan blacklist/cuarentena — no se duplican los que ya salieron.`,
			acceptLabel: `Reencolar ${rows.length}`,
			rejectLabel: 'Cancelar',
			acceptButtonStyleClass: 'p-button-warning',
			rejectButtonStyleClass: 'p-button-text',
			icon: 'pi pi-refresh',
			accept: () => this.facade.reencolar(rows.map((r) => r.asistenciaId)),
		});
	}

	onExport(): void {
		const ids = new Set(this.items().map((item) => item.key));
		const rows = this.vm().attendanceGaps.filter((_, index) => ids.has(`att-${index}`));
		this.excelService.exportToXlsx({
			sheetName: 'Gap asistencias',
			fileName: 'asistencias-sin-correo.xlsx',
			columns: [
				{ header: 'Alumno', key: 'alumno', width: 30 },
				{ header: 'Grado', key: 'grado', width: 15 },
				{ header: 'Salón', key: 'salonNombre', width: 15 },
				{ header: 'Tipo', key: 'tipo', width: 12 },
				{ header: 'Hora registro', key: 'horaRegistro', width: 14 },
				{ header: 'Estado correo', key: 'estadoLabel', width: 14 },
			],
			data: rows.map((row) => ({
				alumno: row.alumno,
				grado: row.grado,
				salonNombre: row.salonNombre ?? '—',
				tipo: row.tipo,
				horaRegistro: row.horaRegistro,
				estadoLabel: estadoAsistencia(row),
			})),
		});
	}
	// #endregion

	// #region Helpers
	private itemsByCause(): DiagnosticoItem[] {
		const vm = this.vm();
		const cause = this.cause();
		if (cause === 'asistencias') {
			const salones = this.selectedSalonIds();
			const items = vm.attendanceGaps.map(fromAsistencia);
			return salones.length === 0
				? items
				: items.filter((item) => item.salonId !== null && salones.includes(item.salonId));
		}

		const enviados = () => vm.entradasConCorreoEnviado.map(fromConCorreo);
		if (cause === 'enviados') return enviados();

		const sinCorreo = vm.entradasSinCorreoEnviado
			.filter((row) => cause === 'todas' || cause === 'sin-enviar' || row.razon === cause)
			.map(fromSinCorreo);
		return cause === 'todas' ? [...sinCorreo, ...enviados()] : sinCorreo;
	}
	// #endregion
}
