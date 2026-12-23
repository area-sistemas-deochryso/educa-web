import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { IdentityValueDto } from '../../models/diagnostico-db.models';
import { IdentityValuesProgressComponent } from './identity-values-progress.component';

function column(index: number, percentConsumed: number): IdentityValueDto {
	return {
		tableName: `Tabla${index}`,
		columnName: 'Id',
		currentValue: index,
		maxValue: 2147483647,
		percentConsumed,
		maxValueText: '2147483647',
	};
}

describe('IdentityValuesProgressComponent', () => {
	let fixture: ComponentFixture<IdentityValuesProgressComponent>;
	let component: IdentityValuesProgressComponent;

	beforeEach(() => {
		TestBed.configureTestingModule({ imports: [IdentityValuesProgressComponent] });
		fixture = TestBed.createComponent(IdentityValuesProgressComponent);
		component = fixture.componentInstance;
	});

	describe('máximo de bigint', () => {
		it('formatea el máximo exacto desde el texto, sin perder dígitos como lo hace un number', () => {
			const big: IdentityValueDto = {
				tableName: 'HubEvent',
				columnName: 'HEV_CodID',
				currentValue: 11,
				// 9223372036854775807 como number de JS se redondea a 9223372036854775808
				maxValue: Number('9223372036854775807'),
				percentConsumed: 0,
				maxValueText: '9223372036854775807',
			};

			expect(component.formatMax(big)).toBe('9.223.372.036.854.775.807');
			expect(component.formatMax(big)).not.toContain('776.000');
		});

		it('si el BE aún no manda el texto, cae al número (comportamiento anterior)', () => {
			const legacy = { ...column(1, 0), maxValueText: undefined };
			expect(component.formatMax(legacy)).toBe('2.147.483.647');
		});
	});

	describe('lista', () => {
		it('muestra solo las 12 más consumidas por defecto, ordenadas de mayor a menor', () => {
			const columns = Array.from({ length: 30 }, (_, i) => column(i, i === 7 ? 93 : i / 100));
			fixture.componentRef.setInput('columns', columns);
			fixture.detectChanges();

			const visible = component.visibleColumns();
			expect(visible).toHaveLength(12);
			expect(visible[0].tableName).toBe('Tabla7');
			expect(visible.map((c) => c.percentConsumed)).toEqual([...visible.map((c) => c.percentConsumed)].sort((a, b) => b - a));
			expect(component.hiddenCount()).toBe(18);
		});

		it('permite ver todas y volver a la vista corta', () => {
			fixture.componentRef.setInput(
				'columns',
				Array.from({ length: 30 }, (_, i) => column(i, i / 100)),
			);
			fixture.detectChanges();

			component.toggleShowAll();
			expect(component.visibleColumns()).toHaveLength(30);

			component.toggleShowAll();
			expect(component.visibleColumns()).toHaveLength(12);
		});

		it('con pocas columnas no ofrece el botón de mostrar más', () => {
			fixture.componentRef.setInput('columns', [column(1, 5), column(2, 1)]);
			fixture.detectChanges();

			expect(component.hiddenCount()).toBe(0);
			expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Mostrar las otras');
		});
	});
});
