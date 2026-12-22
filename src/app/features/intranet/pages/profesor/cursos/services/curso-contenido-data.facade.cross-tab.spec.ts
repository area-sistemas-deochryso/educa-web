// * Behavior test: a content mutation committed by another tab refreshes this tab's content.
// #region Imports
import { TestBed } from '@angular/core/testing';
import { Subject, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ErrorHandlerService, WalFacadeHelper } from '@core/services';
import { WalCrossTabRefetchService } from '@core/services/wal';
// eslint-disable-next-line layer-enforcement/imports-error -- Razón: el spec stubea el emisor cross-tab de WalLeaderService (impl privada) para simular otra pestaña
import { WalLeaderService } from '@core/services/wal/wal-leader.service';
import { ProfesorApiService } from '../../services/profesor-api.service';
import { CursoContenidoDataFacade } from './curso-contenido-data.facade';
import { CursoContenidoStore } from './curso-contenido.store';
// #endregion

describe('CursoContenidoDataFacade — cross-tab refetch', () => {
	let committedByOtherTab$: Subject<{ entryId: string; resourceType: string }>;
	let api: { getContenido: ReturnType<typeof vi.fn> };

	beforeEach(() => {
		committedByOtherTab$ = new Subject();
		api = { getContenido: vi.fn().mockReturnValue(of({ id: 8, horarioId: 1, numeroSemanas: 3, semanas: [] })) };

		TestBed.configureTestingModule({
			providers: [
				CursoContenidoDataFacade,
				CursoContenidoStore,
				WalCrossTabRefetchService,
				{ provide: WalLeaderService, useValue: { entryCommittedByOtherTab$: committedByOtherTab$ } },
				{ provide: ProfesorApiService, useValue: api },
				{ provide: ErrorHandlerService, useValue: { showError: vi.fn(), showSuccess: vi.fn() } },
				{ provide: WalFacadeHelper, useValue: { execute: vi.fn() } },
			],
		});
		TestBed.inject(CursoContenidoDataFacade);
		TestBed.inject(CursoContenidoStore).setSelectedHorarioId(1);
	});

	// Resource types exactly as the facades enqueue them in the WAL (lower-case first letter).
	it.each(['cursoContenido', 'cursoContenidoSemana', 'cursoContenidoTarea', 'cursoContenidoArchivo', 'tareaArchivo'])(
		'refetches the content when another tab commits a %s entry',
		(resourceType) => {
			committedByOtherTab$.next({ entryId: 'e1', resourceType });

			expect(api.getContenido).toHaveBeenCalledWith(1);
		},
	);

	it('ignores commits of unrelated resource types', () => {
		committedByOtherTab$.next({ entryId: 'e2', resourceType: 'horarios' });

		expect(api.getContenido).not.toHaveBeenCalled();
	});
});
