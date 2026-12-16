import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { VIEW_MODE } from '@features/intranet/components/attendance/attendance-header/attendance-header.component';

import { AttendanceDirectorEstudiantesComponent } from './attendance-director-estudiantes.component';
import { ClassroomPanelComponent } from './classroom-panel/classroom-panel.component';
import { StudentsMonthComponent } from './month/students-month.component';

@Component({ selector: 'app-classroom-panel', standalone: true, template: 'panel' })
class PanelStubComponent {}

@Component({ selector: 'app-students-month', standalone: true, template: 'mes' })
class MonthStubComponent {}

describe('AttendanceDirectorEstudiantesComponent', () => {
	let fixture: ComponentFixture<AttendanceDirectorEstudiantesComponent>;

	beforeEach(async () => {
		TestBed.overrideComponent(AttendanceDirectorEstudiantesComponent, {
			remove: { imports: [ClassroomPanelComponent, StudentsMonthComponent] },
			add: { imports: [PanelStubComponent, MonthStubComponent] },
		});
		fixture = TestBed.createComponent(AttendanceDirectorEstudiantesComponent);
		await fixture.whenStable();
	});

	it('muestra el panel por salones en modo día', () => {
		expect((fixture.nativeElement as HTMLElement).textContent).toContain('panel');
	});

	it('conserva la vista por mes', async () => {
		fixture.componentInstance.setViewMode(VIEW_MODE.Mes);
		await fixture.whenStable();

		expect((fixture.nativeElement as HTMLElement).textContent).toContain('mes');
	});
});
