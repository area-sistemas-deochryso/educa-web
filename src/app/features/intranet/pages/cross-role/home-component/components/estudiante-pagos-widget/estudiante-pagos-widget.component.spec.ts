// * Tests for EstudiantePagosWidgetComponent — INV-PG17: cuotas en revisión sin importe propio; sin cifras inventadas si falla.
// #region Imports
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it } from 'vitest';

import type { MisPagos } from '@data/models';
import { MisPagosApiService } from '@features/intranet/pages/estudiante/mis-pagos/services/mis-pagos-api.service';
import { EstudiantePagosWidgetComponent } from './estudiante-pagos-widget.component';
import type { Observable } from 'rxjs';
// #endregion

// #region Fixtures
const cuenta = (parcial: Partial<MisPagos> = {}): MisPagos => ({
	fecha: '2026-11-30T00:00:00',
	estudiante: 'Ana Pérez',
	salon: '5to A',
	tieneCargosEnRevision: false,
	deudaVencida: 320,
	pendienteTotal: 470,
	cargos: [],
	pagos: [],
	pagoEnLinea: { disponible: true, topesYapePlin: [] },
	...parcial,
});

function render(respuesta: Observable<MisPagos>): HTMLElement {
	TestBed.configureTestingModule({
		providers: [
			provideRouter([]),
			{ provide: MisPagosApiService, useValue: { estadoCuenta: () => respuesta } },
		],
	});
	const fixture = TestBed.createComponent(EstudiantePagosWidgetComponent);
	fixture.detectChanges();
	return fixture.nativeElement as HTMLElement;
}
// #endregion

describe('EstudiantePagosWidgetComponent', () => {
	it('muestra deuda vencida y pendiente total con enlace a «Mis pagos»', () => {
		const el = render(of(cuenta()));

		expect(el.textContent).toContain('Deuda vencida');
		expect(el.textContent).toContain('320.00');
		expect(el.textContent).toContain('470.00');
		expect(el.querySelector('a')?.getAttribute('href')).toBe('/intranet/estudiante/mis-pagos');
		expect(el.querySelector('[role="note"]')).toBeNull();
	});

	it('dice la próxima cuota con la fecha del estado de cuenta, y no la inventa si falta', () => {
		const con = render(of(cuenta({ proximoVencimiento: { fecha: '2026-11-30', concepto: 'Pension', cuota: null, diasRestantes: 5 } })));
		expect(con.textContent).toContain('Próxima cuota: 30/11');

		TestBed.resetTestingModule();
		const sin = render(of(cuenta({ proximoVencimiento: null })));
		expect(sin.textContent).not.toContain('Próxima cuota');
	});

	it('avisa de las cuotas en revisión sin agregar importes propios', () => {
		const el = render(of(cuenta({ tieneCargosEnRevision: true })));

		expect(el.querySelector('[role="note"]')?.textContent).toContain('cuotas en revisión');
	});

	it('si la consulta falla, deja el acceso sin cifras', () => {
		const el = render(throwError(() => ({ status: 403 })));

		expect(el.textContent).not.toContain('Deuda vencida');
		expect(el.textContent).not.toContain('S/');
		expect(el.querySelector('a')?.getAttribute('href')).toBe('/intranet/estudiante/mis-pagos');
	});
});
