// #region Imports
import { NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CursoHubContextService } from '@intranet-shared/components';
import { TareasPendientesService } from '@intranet-shared/services';
import { EstudianteCursosFacade } from '../../services/estudiante-cursos.facade';
import { EstudianteCursoHubChipsComponent } from './estudiante-curso-hub-chips.component';
// #endregion

describe('EstudianteCursoHubChipsComponent', () => {
	const baseVm = {
		contentLoading: false,
		contenido: { id: 7 } as { id: number } | null,
		totalArchivos: 2,
		totalTareas: 1,
		semanas: [],
		archivosSummaryDialogVisible: false,
		tareasSummaryDialogVisible: false,
	};
	const vm = signal({ ...baseVm });
	const pendientes = {
		loaded: signal(true),
		failed: signal(false),
		tareas: signal<{ cursoId: number; vencida?: boolean }[]>([]),
	};
	const slot = signal({ id: 1, cursoId: 24 });
	const providers = () => [
		{ provide: EstudianteCursosFacade, useValue: facade },
		{ provide: CursoHubContextService, useValue: { slot } },
		{ provide: TareasPendientesService, useValue: pendientes },
	];
	const facade = {
		vm,
		openArchivosSummaryDialog: vi.fn(),
		closeArchivosSummaryDialog: vi.fn(),
		openTareasSummaryDialog: vi.fn(),
		closeTareasSummaryDialog: vi.fn(),
		loadContenidoForHub: vi.fn(),
		resetForHub: vi.fn(),
	};

	interface Internals {
		onChip(key: string): void;
	}

	function create() {
		const fixture = TestBed.createComponent(EstudianteCursoHubChipsComponent);
		fixture.detectChanges();
		return { fixture, component: fixture.componentInstance as unknown as Internals };
	}

	beforeEach(() => {
		vi.clearAllMocks();
		vm.set({ ...baseVm });
		pendientes.loaded.set(true);
		pendientes.failed.set(false);
		pendientes.tareas.set([]);
		TestBed.configureTestingModule({ providers: providers() });
		TestBed.overrideComponent(EstudianteCursoHubChipsComponent, { set: { imports: [], schemas: [NO_ERRORS_SCHEMA] } });
	});

	const chipsOf = (fixture: { debugElement: { children: { properties: Record<string, unknown> }[] } }) =>
		(fixture.debugElement.children[0]?.properties['chips'] ?? []) as { key: string; count: number | null; tone?: string; ariaLabel: string }[];

	it('shows archivos, tareas and a «por entregar» chip with the course pending count from the server', () => {
		pendientes.tareas.set([{ cursoId: 24, vencida: true }, { cursoId: 24 }, { cursoId: 99 }]);
		const chips = chipsOf(create().fixture);

		expect(chips.map((c) => [c.key, c.count])).toEqual([
			['archivos', 2],
			['tareas', 1],
			['por-entregar', 2],
		]);
		expect(chips[2].tone).toBe('warn');
		expect(chips[2].ariaLabel).toContain('2 tareas por entregar, 1 vencida');
	});

	it('uses singular wording and no warn tone when nothing is pending', () => {
		pendientes.tareas.set([{ cursoId: 24 }]);
		expect(chipsOf(create().fixture)[2].ariaLabel).toContain('1 tarea por entregar.');

		pendientes.tareas.set([]);
		const chip = chipsOf(create().fixture)[2];
		expect(chip.count).toBe(0);
		expect(chip.tone).toBeUndefined();
	});

	it('omits «por entregar» while pending tasks have not loaded', () => {
		pendientes.loaded.set(false);

		expect(chipsOf(create().fixture).map((c) => c.key)).toEqual(['archivos', 'tareas']);
	});

	it('omits «por entregar» when the pending tasks failed', () => {
		pendientes.failed.set(true);

		expect(chipsOf(create().fixture).map((c) => c.key)).toEqual(['archivos', 'tareas']);
	});

	it('por-entregar → opens the tasks summary', () => {
		create().component.onChip('por-entregar');

		expect(facade.openTareasSummaryDialog).toHaveBeenCalledOnce();
	});

	it('renders no chips for a slot without content, but keeps the dialogs in the DOM', () => {
		vm.set({ ...baseVm, contenido: null });
		const { fixture } = create();

		expect(fixture.nativeElement.querySelector('app-curso-hub-chips')).toBeNull();
		expect(fixture.nativeElement.querySelector('app-archivos-summary-dialog')).not.toBeNull();
		expect(fixture.nativeElement.querySelector('app-tareas-summary-dialog')).not.toBeNull();
	});

	it('archivos → opens the files summary through the facade', () => {
		const { component } = create();
		component.onChip('archivos');
		expect(facade.openArchivosSummaryDialog).toHaveBeenCalledOnce();
		expect(facade.openTareasSummaryDialog).not.toHaveBeenCalled();
	});

	it('tareas → opens the tasks summary through the facade', () => {
		const { component } = create();
		component.onChip('tareas');
		expect(facade.openTareasSummaryDialog).toHaveBeenCalledOnce();
		expect(facade.openArchivosSummaryDialog).not.toHaveBeenCalled();
	});

	it('closes the summary dialogs but does not reset the store when the hub goes away', () => {
		const { fixture } = create();

		fixture.destroy();

		expect(facade.closeArchivosSummaryDialog).toHaveBeenCalledOnce();
		expect(facade.closeTareasSummaryDialog).toHaveBeenCalledOnce();
		expect(facade.resetForHub).not.toHaveBeenCalled();
		expect(facade.loadContenidoForHub).not.toHaveBeenCalled();
	});
});
