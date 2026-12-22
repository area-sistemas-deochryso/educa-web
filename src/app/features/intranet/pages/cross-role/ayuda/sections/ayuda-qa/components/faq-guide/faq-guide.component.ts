import {
	ChangeDetectionStrategy,
	Component,
	DestroyRef,
	ElementRef,
	Injector,
	afterNextRender,
	computed,
	effect,
	inject,
	input,
	output,
	signal,
	untracked,
} from '@angular/core';

import { FaqWizardDto, GuideProgress } from '@features/intranet/pages/cross-role/ayuda/models/faq.models';
import { clipGuideProgress, deriveStepTitle, estimateMinutes } from '../../helpers/faq-guide';

/**
 * Guía paso a paso como checklist dentro del detalle (sin modal): un indicador de progreso,
 * título por paso, captura opcional y avance por persona. El avance inicial llega por `progress` y cada
 * cambio sale por `progressChange`: quien lo guarda en el servidor es el facade, no la guía.
 * Cada paso se identifica por su posición: `orden` puede repetirse en los datos.
 * ↑↓ mueven entre pasos; Enter o espacio marcan el paso enfocado (es un `<button>`).
 * Al marcar un paso el siguiente pasa a ser el actual y se le hace scroll; el progreso va pegado arriba
 * (con anterior/siguiente) y en escritorio hay un índice lateral de pasos.
 */
@Component({
	selector: 'app-faq-guide',
	standalone: true,
	templateUrl: './faq-guide.component.html',
	styleUrl: './faq-guide.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
	host: { '(keydown)': 'onKeydown($event)' },
})
export class FaqGuideComponent {
	private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
	private readonly injector = inject(Injector);
	private readonly destroyRef = inject(DestroyRef);

	/** Mientras dura el scroll que provocó la propia guía (siguiente, índice), el scroll-spy no cambia el paso actual. */
	private spyPausedUntil = 0;
	private spyFrame = 0;

	readonly faqId = input.required<number>();
	readonly wizard = input.required<FaqWizardDto>();
	/** Avance guardado de la persona; solo se lee al abrir la guía (después manda el estado interno). */
	readonly progress = input<GuideProgress | null>(null);
	readonly progressChange = output<GuideProgress>();

	private readonly done = signal<ReadonlySet<number>>(new Set());
	private readonly currentIndex = signal<number | null>(null);

	/** Último paso marcado por la persona (no al cargar): solo ese hace la animación del check. */
	readonly justDone = signal<number | null>(null);
	/** `true` si la persona acaba de completar la guía (no al reabrir una ya completa): dispara la celebración. */
	readonly celebrate = signal(false);

	readonly steps = computed(() =>
		this.wizard().pasos.map((paso, index) => ({
			index,
			title: paso.titulo?.trim() || deriveStepTitle(paso.texto),
			texto: paso.texto,
			imagenUrl: paso.imagenUrl,
			done: this.done().has(index),
		})),
	);
	readonly total = computed(() => this.steps().length);
	readonly doneCount = computed(() => this.steps().filter((s) => s.done).length);
	readonly percent = computed(() => (this.total() === 0 ? 0 : Math.round((this.doneCount() / this.total()) * 100)));
	readonly minutes = computed(() => estimateMinutes(this.total()));
	readonly finished = computed(() => this.total() > 0 && this.doneCount() === this.total());

	/** Paso resaltado: el último trabajado o, si no hay, el primero pendiente. */
	readonly current = computed(() => {
		const stored = this.currentIndex();
		const steps = this.steps();
		if (stored !== null && steps.some((s) => s.index === stored)) return stored;
		return steps.find((s) => !s.done)?.index ?? null;
	});

	readonly currentStep = computed(() => this.steps().find((s) => s.index === this.current()) ?? null);
	readonly hasPrev = computed(() => (this.current() ?? 0) > 0);
	readonly hasNext = computed(() => {
		const current = this.current();
		return current !== null && current < this.total() - 1;
	});

	/**
	 * Al cambiar de pregunta se aplica su avance (recortado a los pasos actuales). Una guía en curso se abre
	 * con su paso actual a la vista; una terminada o sin avance, desde arriba.
	 */
	private readonly loadProgress = effect(() => {
		this.faqId();
		untracked(() => {
			const saved = clipGuideProgress(this.progress()?.done ?? [], this.progress()?.current, this.total());
			this.done.set(new Set(saved.done));
			this.currentIndex.set(saved.current);
			this.justDone.set(null);
			this.celebrate.set(false);

			const target = this.current();
			if (this.doneCount() > 0 && !this.finished() && target !== null) {
				afterNextRender(() => this.scrollToStep(target), { injector: this.injector });
			}
		});
	});

	constructor() {
		afterNextRender(() => {
			const onScroll = () => this.scheduleSpy();
			// En captura para oír el scroll de cualquier contenedor con scroll, no solo el de la ventana.
			window.addEventListener('scroll', onScroll, { capture: true, passive: true });
			this.destroyRef.onDestroy(() => {
				window.removeEventListener('scroll', onScroll, { capture: true });
				cancelAnimationFrame(this.spyFrame);
			});
		}, { injector: this.injector });
	}

	toggle(index: number): void {
		const marking = !this.done().has(index);
		this.done.update((current) => {
			const next = new Set(current);
			if (!next.delete(index)) next.add(index);
			return next;
		});
		this.currentIndex.set(index);
		this.justDone.set(marking ? index : null);
		this.celebrate.set(marking && this.finished());

		// Auto-avance: solo al paso inmediato y si sigue pendiente, para no mover a quien marca a destiempo.
		const next = index + 1;
		if (marking && next < this.total() && !this.done().has(next)) {
			this.currentIndex.set(next);
			this.scrollToStep(next);
		}
		this.persist();
	}

	/** Vuelve la guía a cero: el estado vacío borra el avance guardado. */
	reset(): void {
		this.done.set(new Set());
		this.currentIndex.set(null);
		this.justDone.set(null);
		this.celebrate.set(false);
		this.persist();
	}

	/** Lleva a un paso (índice, anterior/siguiente): lo deja actual, con foco y a la vista. */
	goTo(index: number): void {
		if (index < 0 || index >= this.total()) return;
		this.currentIndex.set(index);
		this.persist();
		this.scrollToStep(index);
		this.stepButtons()[index]?.focus({ preventScroll: true });
	}

	goPrev(): void {
		this.goTo((this.current() ?? 0) - 1);
	}

	goNext(): void {
		this.goTo((this.current() ?? -1) + 1);
	}

	onStepFocus(index: number): void {
		if (this.currentIndex() === index) return;
		this.currentIndex.set(index);
		this.persist();
	}

	onKeydown(event: KeyboardEvent): void {
		if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
		const buttons = this.stepButtons();
		const index = buttons.findIndex((b) => b === document.activeElement);
		if (index === -1) return;
		event.preventDefault();
		buttons[index + (event.key === 'ArrowDown' ? 1 : -1)]?.focus();
	}

	private stepButtons(): HTMLButtonElement[] {
		return Array.from(this.host.nativeElement.querySelectorAll<HTMLButtonElement>('.faq-guide__check'));
	}

	/** El `scroll-margin-top` del paso deja libre el progreso pegado; sin animación si la persona pidió menos movimiento. */
	private scrollToStep(index: number): void {
		const step = this.host.nativeElement.querySelectorAll<HTMLElement>('.faq-guide__step')[index];
		const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
		this.spyPausedUntil = Date.now() + (reduceMotion ? 150 : 900);
		step?.scrollIntoView?.({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
	}

	/** Un fotograma como máximo por ráfaga de scroll. */
	private scheduleSpy(): void {
		if (this.spyFrame) return;
		this.spyFrame = requestAnimationFrame(() => {
			this.spyFrame = 0;
			this.syncCurrentWithScroll();
		});
	}

	/**
	 * Scroll-spy: el paso actual es el último cuya parte superior ya pasó por debajo del progreso pegado (o el último
	 * si se llegó al final de la página). No guarda el avance: solo mueve el resalte y el índice lateral.
	 */
	private syncCurrentWithScroll(): void {
		if (Date.now() < this.spyPausedUntil) return;
		const root = this.host.nativeElement;
		const steps = Array.from(root.querySelectorAll<HTMLElement>('.faq-guide__step'));
		if (steps.length === 0) return;

		const progress = root.querySelector<HTMLElement>('.faq-guide__progress');
		const line = (progress?.getBoundingClientRect().bottom ?? 0) + 40;
		const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;

		let active = 0;
		steps.forEach((el, i) => {
			if (el.getBoundingClientRect().top <= line) active = i;
		});
		if (atBottom) active = steps.length - 1;

		if (active !== this.currentIndex()) this.currentIndex.set(active);
		this.keepIndexItemVisible(active);
	}

	/** El índice lateral puede ser más alto que la pantalla: se desplaza solo, sin mover la página. */
	private keepIndexItemVisible(index: number): void {
		const nav = this.host.nativeElement.querySelector<HTMLElement>('.faq-guide__index');
		const item = nav?.querySelectorAll<HTMLElement>('.faq-guide__index-item')[index];
		if (!nav || !item || nav.scrollHeight <= nav.clientHeight) return;
		const top = item.offsetTop - nav.offsetTop;
		if (top < nav.scrollTop) nav.scrollTop = top;
		else if (top + item.offsetHeight > nav.scrollTop + nav.clientHeight) nav.scrollTop = top + item.offsetHeight - nav.clientHeight;
	}

	private persist(): void {
		this.progressChange.emit({ done: [...this.done()].sort((a, b) => a - b), current: this.currentIndex() });
	}
}
