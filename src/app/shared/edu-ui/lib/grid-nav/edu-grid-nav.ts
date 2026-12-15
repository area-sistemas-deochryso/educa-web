import { afterNextRender, computed, DestroyRef, Directive, ElementRef, inject, input } from '@angular/core';

const DEFAULT_ITEM_SELECTOR = 'button:not(:disabled)';

/**
 * Navegación con flechas para una cuadrícula (calendario, matriz). Va sobre el contenedor
 * (`role="grid"` o una `<table>`): una sola parada de Tab (tabindex móvil) y flechas ←↑→↓,
 * `Home`/`End` (fila), `Ctrl+Home`/`Ctrl+End` (esquinas). Las celdas sin ítem enfocable se saltan.
 *
 * Estructura esperada: filas = `[role="row"]` o `<tr>`; cada hijo directo de la fila es una celda;
 * el ítem es la celda misma o el primer descendiente que cumpla el selector (`eduGridNav="…"`,
 * por defecto `button:not(:disabled)`). Sin `PageUp/PageDown`: cada consumidor decide qué significan.
 */
@Directive({
	selector: '[eduGridNav]',
	standalone: true,
	host: {
		'(keydown)': 'onKeydown($event)',
		'(focusin)': 'onFocusIn($event)',
	},
})
export class EduGridNav {
	readonly eduGridNav = input('');

	private readonly host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
	private readonly selector = computed(() => this.eduGridNav() || DEFAULT_ITEM_SELECTOR);
	private current: HTMLElement | null = null;

	constructor() {
		const observer = new MutationObserver(() => this.syncTabindex());
		observer.observe(this.host, { childList: true, subtree: true });
		inject(DestroyRef).onDestroy(() => observer.disconnect());
		afterNextRender(() => this.syncTabindex());
	}

	protected onFocusIn(event: FocusEvent): void {
		const target = event.target;
		if (target instanceof HTMLElement && this.items().includes(target)) {
			this.current = target;
			this.syncTabindex();
		}
	}

	protected onKeydown(event: KeyboardEvent): void {
		const from = event.target instanceof HTMLElement ? event.target : null;
		if (!from || event.altKey || event.metaKey) return;
		const grid = this.grid();
		const position = this.locate(grid, from);
		if (!position) return;

		const target = this.resolveTarget(grid, position, event.key, event.ctrlKey);
		if (target === undefined) return;
		event.preventDefault();
		target?.focus();
	}

	/** `undefined` = tecla no manejada; `null` = manejada pero sin destino (borde de la cuadrícula). */
	private resolveTarget(
		grid: (HTMLElement | null)[][],
		{ row, col }: { row: number; col: number },
		key: string,
		ctrl: boolean,
	): HTMLElement | null | undefined {
		switch (key) {
			case 'ArrowRight':
				return this.scanRow(grid[row], col + 1, 1);
			case 'ArrowLeft':
				return this.scanRow(grid[row], col - 1, -1);
			case 'ArrowDown':
				return this.scanColumn(grid, row + 1, col, 1);
			case 'ArrowUp':
				return this.scanColumn(grid, row - 1, col, -1);
			case 'Home':
				return ctrl ? this.edge(grid, 1) : this.scanRow(grid[row], 0, 1);
			case 'End':
				return ctrl ? this.edge(grid, -1) : this.scanRow(grid[row], grid[row].length - 1, -1);
			default:
				return undefined;
		}
	}

	private scanRow(cells: (HTMLElement | null)[], start: number, step: 1 | -1): HTMLElement | null {
		for (let i = start; i >= 0 && i < cells.length; i += step) {
			if (cells[i]) return cells[i];
		}
		return null;
	}

	private scanColumn(grid: (HTMLElement | null)[][], start: number, col: number, step: 1 | -1): HTMLElement | null {
		for (let r = start; r >= 0 && r < grid.length; r += step) {
			const item = grid[r][col];
			if (item) return item;
		}
		return null;
	}

	/** Primer (`1`) o último (`-1`) ítem de toda la cuadrícula, en orden de filas. */
	private edge(grid: (HTMLElement | null)[][], step: 1 | -1): HTMLElement | null {
		const rows = step === 1 ? grid : [...grid].reverse();
		for (const cells of rows) {
			const item = this.scanRow(cells, step === 1 ? 0 : cells.length - 1, step);
			if (item) return item;
		}
		return null;
	}

	private items(): HTMLElement[] {
		return Array.from(this.host.querySelectorAll<HTMLElement>(this.selector()));
	}

	private grid(): (HTMLElement | null)[][] {
		const rows = Array.from(this.host.querySelectorAll('[role="row"], tr'));
		return rows.map((row) => Array.from(row.children).map((cell) => this.itemIn(cell)));
	}

	private itemIn(cell: Element): HTMLElement | null {
		const selector = this.selector();
		if (cell instanceof HTMLElement && cell.matches(selector)) return cell;
		return cell.querySelector<HTMLElement>(selector);
	}

	private locate(grid: (HTMLElement | null)[][], item: HTMLElement): { row: number; col: number } | null {
		for (let row = 0; row < grid.length; row++) {
			const col = grid[row].indexOf(item);
			if (col >= 0) return { row, col };
		}
		return null;
	}

	/** Deja exactamente un ítem con `tabindex=0`: el último enfocado, el seleccionado o el primero. */
	private syncTabindex(): void {
		const items = this.items();
		if (items.length === 0) return;
		const active =
			(this.current && items.includes(this.current) ? this.current : null) ??
			items.find((i) => i.getAttribute('aria-pressed') === 'true' || i.getAttribute('aria-selected') === 'true') ??
			items[0];
		this.current = active;
		for (const item of items) {
			const wanted = item === active ? '0' : '-1';
			if (item.getAttribute('tabindex') !== wanted) item.setAttribute('tabindex', wanted);
		}
	}
}
