import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';

import {
	ConclusionBlockComponent,
	DetailPanelComponent,
	EmptyCardComponent,
	ListCardComponent,
	ListDetailComponent,
	PageContainerComponent,
	type ChipTone,
	type DetailRow,
} from '@shared/components';

import { buildAuditoriaConclusion } from './auditoria-correos.conclusion';

import { AuditoriaCorreosFiltersComponent } from './components/auditoria-correos-filters/auditoria-correos-filters.component';
import { AuditoriaCorreosSkeletonComponent } from './components/auditoria-correos-skeleton/auditoria-correos-skeleton.component';
import { AuditoriaCorreosFacade } from './services';
import {
	AuditoriaCorreoAsistenciaDto,
	TIPO_FALLO_LABEL,
	TIPO_FALLO_SEVERITY,
	TipoFalloAuditoria,
	TipoOrigenAuditoria,
} from './models';
import { EmailDeferFailBannerComponent } from '@features/intranet/pages/admin/email-outbox-shared';

@Component({
	selector: 'app-auditoria-correos',
	standalone: true,
	imports: [ConclusionBlockComponent, DetailPanelComponent, EmptyCardComponent, ListCardComponent, ListDetailComponent, PageContainerComponent, AuditoriaCorreosFiltersComponent, AuditoriaCorreosSkeletonComponent, EmailDeferFailBannerComponent],
	templateUrl: './auditoria-correos.component.html',
	styleUrl: './auditoria-correos.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuditoriaCorreosComponent implements OnInit {
	private readonly facade = inject(AuditoriaCorreosFacade);
	private readonly destroyRef = inject(DestroyRef);
	private successTimer: ReturnType<typeof setTimeout> | undefined;

	readonly vm = this.facade.vm;
	readonly conclusion = computed(() => {
		const vm = this.vm();
		return buildAuditoriaConclusion({
			stats: vm.stats,
			ready: vm.tableReady,
			loading: vm.loading,
			failed: !!vm.error,
		});
	});
	/** Piloto F11 F2: muestra el check del botón tras un refresco exitoso (el consumidor lo apaga). */
	readonly refreshed = signal(false);

	// #region Lista y detalle
	readonly rows = computed(() =>
		this.vm().items.map((item) => ({
			item,
			key: `${item.tipoOrigen}-${item.entidadId}`,
			meta: `${item.tipoOrigen} · ${item.correoActual}`,
			chip: TIPO_FALLO_LABEL[item.tipoFallo as TipoFalloAuditoria] ?? item.tipoFallo,
			tone: (TIPO_FALLO_SEVERITY[item.tipoFallo as TipoFalloAuditoria] === 'danger' ? 'critical' : 'warn') as ChipTone,
		})),
	);
	/** Fila elegida; en dos columnas la primera se muestra de entrada. */
	readonly selectedKey = signal<string | null>(null);
	private readonly narrow = window.matchMedia?.('(max-width: 900px)').matches ?? false;
	readonly selected = computed(() => {
		const rows = this.rows();
		return rows.find((row) => row.key === this.selectedKey()) ?? (this.narrow ? null : (rows[0] ?? null));
	});
	readonly detailRows = computed<DetailRow[]>(() => {
		const row = this.selected();
		if (!row) return [];
		return [
			{ label: 'Tipo', value: row.item.tipoOrigen },
			{ label: 'DNI', value: row.item.dni },
			{ label: 'Correo actual', value: row.item.correoActual },
			{ label: 'Fallo', value: row.chip },
			{ label: 'Razón', value: row.item.razon },
		];
	});

	readonly helpOpen = signal(false);
	/** Refleja INV-MAIL01: rechazo silencioso pre-encolado en EmailOutboxService. */
	readonly helpText =
		'Se revisa el formato de los correos activos: el sistema no encola los que no pasan el validador. Lo más común son caracteres invisibles (espacios no rompibles) o tildes y ñ en la dirección. Desde «Ir a Usuarios» se abre el registro afectado para corregirlo en su origen.';

	toggleHelp(): void {
		this.helpOpen.update((open) => !open);
	}
	// #endregion

	constructor() {
		this.destroyRef.onDestroy(() => clearTimeout(this.successTimer));
	}

	ngOnInit(): void {
		this.facade.loadAuditoria();
	}

	refresh(): void {
		this.facade.refresh(() => {
			this.refreshed.set(true);
			clearTimeout(this.successTimer);
			this.successTimer = setTimeout(() => this.refreshed.set(false), 1600);
		});
	}

	onSearchChange(term: string): void {
		this.facade.setSearchTerm(term);
	}

	onFilterTipoChange(tipo: TipoOrigenAuditoria | null): void {
		this.facade.setFilterTipo(tipo);
	}

	onClearFilters(): void {
		this.facade.clearFilters();
	}

	onNavegarUsuario(item: AuditoriaCorreoAsistenciaDto): void {
		this.facade.navegarAUsuario(item);
	}

	onVerHistorial(item: AuditoriaCorreoAsistenciaDto): void {
		this.facade.navegarAHistorialCorreo(item);
	}
}
