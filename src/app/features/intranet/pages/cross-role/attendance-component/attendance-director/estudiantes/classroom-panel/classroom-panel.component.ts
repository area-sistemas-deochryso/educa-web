import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

import { ViewAsContextService } from '@core/services/view-as';
import { RevisionDiaSalon } from '@data/models';
import { EduButton, EduConfirmDialog, EduConfirmationService, EduStateBlock } from '@edu-ui';
import { AttendanceTemporalNavComponent } from '@features/intranet/components/attendance/attendance-temporal-nav/attendance-temporal-nav.component';
import { DayReviewBannerComponent } from '@intranet-shared/components/day-review-banner/day-review-banner.component';
import { DayReviewFacade } from '@intranet-shared/services';

import { ClassroomPanelFacade } from './classroom-panel.facade';
import { StudentRow } from './classroom-panel.models';
import { ClassroomDayTableComponent } from './components/classroom-day-table/classroom-day-table.component';
import { ClassroomListComponent } from './components/classroom-list/classroom-list.component';
import { JustifyDialogComponent } from './components/justify-dialog/justify-dialog.component';
import { ReopenDialogComponent } from './components/reopen-dialog/reopen-dialog.component';

/** Administrador, «panel por salones»: qué salones tienen pendientes en el día elegido (P127-F6). */
@Component({
	selector: 'app-classroom-panel',
	standalone: true,
	imports: [
		AttendanceTemporalNavComponent,
		ClassroomDayTableComponent,
		ClassroomListComponent,
		DayReviewBannerComponent,
		EduButton,
		EduConfirmDialog,
		EduStateBlock,
		JustifyDialogComponent,
		ReopenDialogComponent,
	],
	providers: [ClassroomPanelFacade, DayReviewFacade, EduConfirmationService],
	templateUrl: './classroom-panel.component.html',
	styleUrl: './classroom-panel.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClassroomPanelComponent implements OnInit {
	protected readonly panel = inject(ClassroomPanelFacade);
	private readonly confirmation = inject(EduConfirmationService);
	private readonly router = inject(Router);
	private readonly viewAs = inject(ViewAsContextService);

	protected readonly today = new Date();
	/** Con «ver como» el servidor rechaza las escrituras. */
	protected readonly readOnly = computed(() => !!this.viewAs.activeContext());
	protected readonly justifying = signal<StudentRow | null>(null);
	protected readonly reopening = signal<RevisionDiaSalon | null>(null);

	protected readonly openCount = computed(() => {
		const count = this.panel.review()?.salonesSinCerrar ?? 0;
		if (count === 0) return '';
		return count === 1 ? '1 salón sin cerrar' : `${count} salones sin cerrar`;
	});

	ngOnInit(): void {
		this.panel.init();
	}

	reload(): void {
		this.panel.refresh();
	}

	previousDay(): void {
		this.moveDays(-1);
	}

	nextDay(): void {
		this.moveDays(1);
	}

	confirmJustification(observacion: string): void {
		const row = this.justifying();
		if (!row || this.readOnly()) return;
		this.justifying.set(null);
		this.panel.justify(row.estudianteId, observacion, false);
	}

	removeJustification(row: StudentRow): void {
		if (this.readOnly()) return;
		this.panel.justify(row.estudianteId, '', true);
	}

	confirmCloseDay(salon: RevisionDiaSalon): void {
		if (this.readOnly()) return;
		const pending = salon.sinRegistro === 1 ? '1 estudiante queda' : `${salon.sinRegistro} estudiantes quedan`;
		this.confirmation.confirm({
			header: 'Cerrar el día',
			message: `${pending} sin registro en ${salon.nombreSalon}. Cerrar el día solo confirma que se revisó: no cambia ningún estado ni envía correos.`,
			acceptLabel: 'Cerrar el día',
			accept: () => this.panel.closeDay(salon.salonId),
		});
	}

	reopenDay(salon: RevisionDiaSalon): void {
		if (this.readOnly()) return;
		if (salon.requiereObservacion) this.reopening.set(salon);
		else this.panel.reopenDay(salon.salonId);
	}

	confirmReopen(observacion: string): void {
		const salon = this.reopening();
		if (!salon) return;
		this.reopening.set(null);
		this.panel.reopenDay(salon.salonId, observacion);
	}

	goToReports(): void {
		void this.router.navigate(['/intranet/admin/asistencias/reportes']);
	}

	goToRecords(): void {
		void this.router.navigate(['/intranet/admin/asistencias/gestion']);
	}

	private moveDays(days: number): void {
		const date = new Date(this.panel.date());
		date.setDate(date.getDate() + days);
		if (date <= new Date()) this.panel.selectDate(date);
	}
}
