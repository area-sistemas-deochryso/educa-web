import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import type { CalificacionConNotasDto, CalificarLoteDto, GrupoContenidoDto } from '@features/intranet/pages/profesor/models';
import { CalificarPanelComponent } from './calificar-panel.component';

const cal = (over: Partial<CalificacionConNotasDto> = {}): CalificacionConNotasDto =>
	({
		id: 10,
		titulo: 'Práctica 1',
		tipo: 'Tarea',
		peso: 0.2,
		fechaEvaluacion: '2026-10-05T00:00:00',
		numeroSemana: 3,
		esGrupal: false,
		tareaId: null,
		notas: [],
		entregas: [],
		...over,
	}) as CalificacionConNotasDto;

describe('CalificarPanelComponent', () => {
	let fixture: ComponentFixture<CalificarPanelComponent>;

	function render(inputs: Record<string, unknown>): void {
		TestBed.configureTestingModule({ imports: [CalificarPanelComponent] });
		fixture = TestBed.createComponent(CalificarPanelComponent);
		for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
		fixture.detectChanges();
	}

	const el = (): HTMLElement => fixture.nativeElement as HTMLElement;
	const anchor = (name: string) => el().querySelector<HTMLElement>(`[data-info-anchor="${name}"]`);
	const click = (name: string) => (anchor(name)?.querySelector('button') ?? anchor(name))?.click();

	afterEach(() => {
		fixture?.destroy();
		TestBed.resetTestingModule();
	});

	it('se pinta inline (sin diálogo) con el título de la evaluación', () => {
		render({ calificacion: cal() });

		expect(el().querySelector('.calificar__eyebrow')?.textContent).toContain('Calificando');
		expect(el().querySelector('.calificar__titulo')?.textContent?.trim()).toBe('Práctica 1');
		expect(document.body.querySelector('.p-dialog, edu-dialog')).toBeNull();
	});

	it('marca la evaluación grupal en el título', () => {
		render({ calificacion: cal({ esGrupal: true }), grupos: [], gruposCargados: false });

		expect(el().querySelector('.calificar__eyebrow')?.textContent).toContain('Calificando (grupal)');
		expect(el().querySelector('.calificar__titulo')?.textContent?.trim()).toBe('Práctica 1');
	});

	it('Cancelar y la X emiten cerrar', () => {
		render({ calificacion: cal() });
		let cerrados = 0;
		fixture.componentInstance.cerrar.subscribe(() => cerrados++);

		click('profesor-calificar-cancelar');
		click('profesor-calificar-cerrar');

		expect(cerrados).toBe(2);
	});

	describe('guardar', () => {
		it('no se puede guardar sin notas', () => {
			render({ calificacion: cal(), estudiantes: [{ id: 1, nombre: 'Ana' }] });
			let emitido = false;
			fixture.componentInstance.save.subscribe(() => (emitido = true));

			fixture.componentInstance.onSave();

			expect(fixture.componentInstance.hasChanges()).toBe(false);
			expect(emitido).toBe(false);
		});

		it('emite solo las notas puestas, con la observación', () => {
			render({
				calificacion: cal(),
				estudiantes: [
					{ id: 1, nombre: 'Ana' },
					{ id: 2, nombre: 'Beto' },
				],
			});
			const comp = fixture.componentInstance;
			let dto: CalificarLoteDto | null = null;
			comp.save.subscribe((d) => (dto = d));

			const ana = comp.notaRows().find((r) => r.estudianteId === 1);
			if (!ana) throw new Error('fila de Ana no encontrada');
			ana.nota = 15;
			ana.observacion = 'Buen trabajo';
			comp.onEdited();
			comp.onSave();

			expect(comp.hasChanges()).toBe(true);
			expect(dto).toEqual({ notas: [{ estudianteId: 1, nota: 15, observacion: 'Buen trabajo' }] });
		});

		it('no emite un segundo guardado mientras guarda', () => {
			render({ calificacion: cal(), estudiantes: [{ id: 1, nombre: 'Ana' }], saving: true });
			const comp = fixture.componentInstance;
			let emisiones = 0;
			comp.save.subscribe(() => emisiones++);

			comp.notaRows()[0].nota = 10;
			comp.onEdited();
			comp.onSave();

			expect(emisiones).toBe(0);
		});
	});

	describe('evaluación grupal sin grupos', () => {
		it('dice qué hacer y ofrece ir a crear los grupos', () => {
			render({ calificacion: cal({ esGrupal: true }), grupos: [], gruposCargados: true });
			let pedido = false;
			fixture.componentInstance.irACrearGrupos.subscribe(() => (pedido = true));

			expect(el().textContent).toContain('el curso todavía no tiene grupos');
			click('profesor-calificar-crear-grupos');

			expect(pedido).toBe(true);
		});

		it('no afirma que no hay grupos mientras todavía se cargan', () => {
			render({ calificacion: cal({ esGrupal: true }), grupos: [], gruposCargados: false });

			expect(anchor('profesor-calificar-sin-grupos')).toBeNull();
		});

		it('no muestra el estado vacío si el curso sí tiene grupos', () => {
			const grupos = [
				{ id: 5, nombre: 'Grupo 5', estudiantes: [{ estudianteId: 1, estudianteNombre: 'Ana' }] },
			] as unknown as GrupoContenidoDto[];
			render({ calificacion: cal({ esGrupal: true }), grupos, gruposCargados: true });

			expect(anchor('profesor-calificar-sin-grupos')).toBeNull();
		});

		it('no lo muestra en una evaluación individual aunque no haya grupos', () => {
			render({ calificacion: cal({ esGrupal: false }), grupos: [], gruposCargados: true });

			expect(anchor('profesor-calificar-sin-grupos')).toBeNull();
		});
	});

	describe('«Ver entregas de la tarea»', () => {
		it('se ofrece con tarea enlazada cuando quien aloja el panel sabe abrirlas', () => {
			render({ calificacion: cal({ tareaId: 7 }), puedeVerEntregas: true });
			let pedido = false;
			fixture.componentInstance.verEntregas.subscribe(() => (pedido = true));

			click('profesor-calificar-ver-entregas');

			expect(pedido).toBe(true);
		});

		it('no se ofrece sin tarea enlazada', () => {
			render({ calificacion: cal({ tareaId: null }), puedeVerEntregas: true });

			expect(anchor('profesor-calificar-ver-entregas')).toBeNull();
		});

		it('no se ofrece si el anfitrión no puede abrirlas (botón muerto)', () => {
			render({ calificacion: cal({ tareaId: 7 }), puedeVerEntregas: false });

			expect(anchor('profesor-calificar-ver-entregas')).toBeNull();
		});
	});
});
