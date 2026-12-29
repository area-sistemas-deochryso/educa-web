import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { VideoPromoComponent } from './video-promo.component';
import { VideoPromo, filtrarVigentes } from './video-promo.config';

const LISTA: VideoPromo[] = [
	{ id: 1, titulo: 'Uno', duracionSeg: 10, archivo: '1.mp4' },
	{ id: 2, titulo: 'Dos', duracionSeg: 20, archivo: '2.mp4' },
	{ id: 3, titulo: 'Tres', duracionSeg: 30, archivo: '3.mp4' },
];

describe('filtrarVigentes', () => {
	it('quita los videos vencidos y conserva los vigentes o sin fecha', () => {
		const lista: VideoPromo[] = [
			{ id: 1, titulo: 'A', duracionSeg: 1, archivo: '1.mp4', vigenteHasta: '2026-12-31' },
			{ id: 2, titulo: 'B', duracionSeg: 1, archivo: '2.mp4', vigenteHasta: '2026-12-30' },
			{ id: 3, titulo: 'C', duracionSeg: 1, archivo: '3.mp4' },
		];
		const r = filtrarVigentes(lista, new Date(2026, 11, 31));
		expect(r.map((v) => v.id)).toEqual([1, 3]);
	});
});

describe('VideoPromoComponent', () => {
	let fixture: ComponentFixture<VideoPromoComponent>;
	let cmp: VideoPromoComponent;
	let play: ReturnType<typeof vi.spyOn>;
	let pause: ReturnType<typeof vi.spyOn>;

	function video(): HTMLVideoElement {
		return fixture.nativeElement.querySelector('video') as HTMLVideoElement;
	}

	beforeEach(() => {
		play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve());
		pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
		fixture = TestBed.createComponent(VideoPromoComponent);
		fixture.componentRef.setInput('lista', LISTA);
		fixture.detectChanges();
		cmp = fixture.componentInstance;
	});

	afterEach(() => vi.restoreAllMocks());

	it('arranca mudo en el primer video', () => {
		expect(cmp.indiceEfectivo()).toBe(0);
		expect(cmp.silenciado()).toBe(true);
		expect(fixture.nativeElement.textContent).toContain('Sin sonido');
	});

	it('al terminar un video pasa al siguiente y al terminar el último vuelve al primero', () => {
		video().dispatchEvent(new Event('ended'));
		fixture.detectChanges();
		expect(cmp.indiceEfectivo()).toBe(1);
		video().dispatchEvent(new Event('ended'));
		fixture.detectChanges();
		expect(cmp.indiceEfectivo()).toBe(2);
		video().dispatchEvent(new Event('ended'));
		fixture.detectChanges();
		expect(cmp.indiceEfectivo()).toBe(0);
	});

	it('Siguiente y Anterior recorren la lista de forma circular', () => {
		cmp.anterior();
		expect(cmp.indiceEfectivo()).toBe(2);
		cmp.siguiente();
		expect(cmp.indiceEfectivo()).toBe(0);
	});

	it('Repetir reinicia el video actual sin cambiar de índice', () => {
		const v = video();
		v.currentTime = 5;
		cmp.repetir();
		expect(v.currentTime).toBe(0);
		expect(play).toHaveBeenCalled();
		expect(cmp.indiceEfectivo()).toBe(0);
	});

	it('elegir por chip salta al video indicado y muestra el contador', () => {
		const chips = fixture.nativeElement.querySelectorAll('.video-promo__chip') as NodeListOf<HTMLButtonElement>;
		expect(chips.length).toBe(3);
		chips[2].click();
		fixture.detectChanges();
		expect(cmp.indiceEfectivo()).toBe(2);
		expect(fixture.nativeElement.querySelector('.video-promo__contador').textContent).toContain('3 de 3');
	});

	it('excluye de la lista los videos vencidos', () => {
		fixture.componentRef.setInput('lista', [{ ...LISTA[0], vigenteHasta: '2000-01-01' }, LISTA[1]]);
		fixture.detectChanges();
		expect(cmp.total()).toBe(1);
		expect(cmp.actual()?.id).toBe(2);
	});

	it('pausar externo pausa el video y al volver a false lo reanuda', () => {
		fixture.componentRef.setInput('pausar', true);
		fixture.detectChanges();
		expect(pause).toHaveBeenCalled();
		play.mockClear();
		fixture.componentRef.setInput('pausar', false);
		fixture.detectChanges();
		expect(play).toHaveBeenCalled();
	});

	it('un error de carga muestra el mensaje y Siguiente sigue funcionando', () => {
		video().dispatchEvent(new Event('error'));
		fixture.detectChanges();
		expect(fixture.nativeElement.textContent).toContain('No se pudo cargar este video');
		cmp.siguiente();
		fixture.detectChanges();
		expect(cmp.indiceEfectivo()).toBe(1);
		expect(cmp.falloCarga()).toBe(false);
	});
});
