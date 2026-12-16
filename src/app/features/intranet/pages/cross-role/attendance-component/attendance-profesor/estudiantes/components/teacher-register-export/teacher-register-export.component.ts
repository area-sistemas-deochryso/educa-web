import { ChangeDetectionStrategy, Component, computed, inject, input, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { EduButton, EduDialog, EduMenu, EduSelect } from '@edu-ui';
import type { EduMenuItem } from '@edu-ui';
import { buildPdfExcelMenuItems } from '@features/intranet/pages/cross-role/attendance-component/attendance-director/consolidated-pdf.helper';
import { MONTH_OPTIONS } from '@features/intranet/pages/cross-role/attendance-component/config/attendance.constants';
import { AttendancePdfService } from '@features/intranet/services/attendance/attendance-pdf.service';

/** PDF y Excel del mes en pantalla y de un rango de meses del mismo año. */
@Component({
	selector: 'app-teacher-register-export',
	standalone: true,
	imports: [FormsModule, EduButton, EduDialog, EduMenu, EduSelect],
	templateUrl: './teacher-register-export.component.html',
	styleUrl: './teacher-register-export.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TeacherRegisterExportComponent {
	/** Lo provee el contenedor, ya configurado con el salón elegido. */
	protected readonly pdf = inject(AttendancePdfService);

	/** 1-12. */
	readonly month = input.required<number>();
	readonly year = input.required<number>();

	private readonly menu = viewChild.required(EduMenu);

	protected readonly rangeVisible = signal(false);
	readonly from = signal(1);
	readonly to = signal(1);

	protected readonly monthOptions = computed(() => {
		const now = new Date();
		const last = this.year() === now.getFullYear() ? now.getMonth() + 1 : 12;
		return MONTH_OPTIONS.filter((m) => m.value <= last);
	});
	readonly rangeValid = computed(() => this.from() <= this.to());

	readonly menuItems = computed<EduMenuItem[]>(() => [
		...buildPdfExcelMenuItems({
			verPdf: () => this.pdf.verMesFromContext(this.month(), this.year()),
			descargarPdf: () => this.pdf.descargarMesFromContext(this.month(), this.year()),
			descargarExcel: () => this.pdf.descargarExcelMesFromContext(this.month(), this.year()),
			labelSuffix: 'del mes',
		}),
		{ label: 'Exportar un rango de meses…', icon: 'pi pi-calendar', command: () => this.openRange() },
	]);

	toggleMenu(event: Event): void {
		this.menu().toggle(event);
	}

	openRange(): void {
		this.from.set(1);
		this.to.set(this.month());
		this.rangeVisible.set(true);
	}

	viewRange(): void {
		this.pdf.verPeriodoFromContext(this.from(), this.year(), this.to());
	}

	downloadRangePdf(): void {
		this.pdf.descargarPeriodoFromContext(this.from(), this.year(), this.to());
	}

	downloadRangeExcel(): void {
		this.pdf.descargarExcelPeriodoFromContext(this.from(), this.year(), this.to());
	}

	protected closeRange(visible: boolean): void {
		this.rangeVisible.set(visible);
	}
}
