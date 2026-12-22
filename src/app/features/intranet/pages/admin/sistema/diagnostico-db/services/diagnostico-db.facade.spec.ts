// Tests de comportamiento: carga por pestaña (una vez) y polling limitado a Recursos/Bloqueos.
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { of } from 'rxjs';

import { ErrorHandlerService } from '@core/services/error';

import { DiagnosticoDbFacade } from './diagnostico-db.facade';
import { DiagnosticoDbService } from './diagnostico-db.service';

const POLL_MS = 30_000;

function mockApi() {
	return {
		getResourceStats: vi.fn().mockReturnValue(of([])),
		getTopQueries: vi.fn().mockReturnValue(of([])),
		getActiveBlocking: vi.fn().mockReturnValue(of([])),
		getStorage: vi.fn().mockReturnValue(of([])),
		getTableSizes: vi.fn().mockReturnValue(of([])),
		getMissingIndexes: vi.fn().mockReturnValue(of([])),
		getIndexFragmentation: vi.fn().mockReturnValue(of([])),
		getUnusedIndexes: vi.fn().mockReturnValue(of([])),
		getIdentityValues: vi.fn().mockReturnValue(of([])),
	};
}

describe('DiagnosticoDbFacade', () => {
	let api: ReturnType<typeof mockApi>;
	let facade: DiagnosticoDbFacade;

	beforeEach(() => {
		vi.useFakeTimers();
		api = mockApi();
		TestBed.configureTestingModule({
			providers: [
				DiagnosticoDbFacade,
				{ provide: DiagnosticoDbService, useValue: api },
				{ provide: ErrorHandlerService, useValue: { showError: vi.fn(), handle: vi.fn() } },
			],
		});
		facade = TestBed.inject(DiagnosticoDbFacade);
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it('opening a tab loads only that tab', () => {
		facade.selectTab('storage');

		expect(api.getStorage).toHaveBeenCalledTimes(1);
		expect(api.getResourceStats).not.toHaveBeenCalled();
		expect(api.getTopQueries).not.toHaveBeenCalled();
		expect(api.getActiveBlocking).not.toHaveBeenCalled();
	});

	it('does not reload a tab that was already loaded', () => {
		facade.selectTab('table-sizes');
		facade.selectTab('storage');
		facade.selectTab('table-sizes');

		expect(api.getTableSizes).toHaveBeenCalledTimes(1);
	});

	it('polls only resource stats while the Recursos tab is active', () => {
		facade.selectTab('resource-stats');
		vi.advanceTimersByTime(POLL_MS);

		expect(api.getResourceStats).toHaveBeenCalledTimes(2);
		expect(api.getActiveBlocking).not.toHaveBeenCalled();
	});

	it('polls only active blocking while the Bloqueos tab is active', () => {
		facade.selectTab('active-blocking');
		vi.advanceTimersByTime(POLL_MS);

		expect(api.getActiveBlocking).toHaveBeenCalledTimes(2);
		expect(api.getResourceStats).not.toHaveBeenCalled();
	});

	it('stops polling when switching to a non-polled tab', () => {
		facade.selectTab('resource-stats');
		facade.selectTab('storage');
		vi.advanceTimersByTime(POLL_MS * 3);

		expect(api.getResourceStats).toHaveBeenCalledTimes(1);
	});
});
