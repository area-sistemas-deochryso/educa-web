import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { PagosApiService } from '../services/pagos-api.service';
import { ConfirmarLoteDialogComponent } from './confirmar-lote-dialog.component';

interface Interno {
	salonId: () => number | null;
	desenlace: () => string | null;
	concepto: () => string | null;
	puedeCalcular: () => boolean;
	motivoSinCalcular: () => string | null;
}

function crear() {
	TestBed.configureTestingModule({
		imports: [ConfirmarLoteDialogComponent],
		providers: [{ provide: PagosApiService, useValue: {} }],
	});
	const fixture = TestBed.createComponent(ConfirmarLoteDialogComponent);
	fixture.componentRef.setInput('salones', [{ salonId: 3, nombre: '5TO PRIMARIA B' }]);
	fixture.detectChanges();
	return fixture.componentInstance;
}

describe('ConfirmarLoteDialogComponent — parte del salón de la lista (A5a-P03)', () => {
	it('abierto con un salón arranca con ese salón y ya se puede calcular, sin elegirlo otra vez', () => {
		const dialogo = crear();

		dialogo.open(3);

		const interno = dialogo as unknown as Interno;
		expect(interno.salonId()).toBe(3);
		expect(interno.puedeCalcular()).toBe(true);
		expect(interno.motivoSinCalcular()).toBeNull();
	});

	it('el salón adelantado no adelanta el desenlace ni el concepto: «Saldado» no se confirma por descuido', () => {
		const dialogo = crear();

		dialogo.open(3);

		const interno = dialogo as unknown as Interno;
		expect(interno.desenlace()).toBeNull();
		expect(interno.concepto()).toBeNull();
	});

	it('abierto sin salón parte de «Todos los salones» y dice por qué no se puede calcular (A5a-P10)', () => {
		const dialogo = crear();

		dialogo.open();

		const interno = dialogo as unknown as Interno;
		expect(interno.salonId()).toBeNull();
		expect(interno.puedeCalcular()).toBe(false);
		expect(interno.motivoSinCalcular()).toContain('Elige un salón, un concepto o un rango de cuotas');
	});

	it('reabrir tras un salón anterior no arrastra ese salón', () => {
		const dialogo = crear();
		dialogo.open(3);

		dialogo.open();

		expect((dialogo as unknown as Interno).salonId()).toBeNull();
	});
});
