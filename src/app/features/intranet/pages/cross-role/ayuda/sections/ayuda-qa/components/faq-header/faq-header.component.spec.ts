import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { beforeEach, describe, expect, it } from 'vitest';

import { FaqHeaderComponent } from './faq-header.component';

describe('FaqHeaderComponent', () => {
	let fixture: ComponentFixture<FaqHeaderComponent>;

	beforeEach(() => {
		TestBed.configureTestingModule({ imports: [FaqHeaderComponent] });
		fixture = TestBed.createComponent(FaqHeaderComponent);
		fixture.componentRef.setInput('compact', false);
		fixture.componentRef.setInput('searchTerm', '');
		fixture.componentRef.setInput('chips', [
			{ value: null, count: 5 },
			{ value: 'Profesor', count: 2 },
		]);
		fixture.componentRef.setInput('resultCount', 5);
		fixture.componentRef.setInput('populares', [
			{ id: 1, pregunta: '¿Cómo cambio mi contraseña?', respuesta: '', categoria: 'Común', wizard: null },
		]);
	});

	it('estado inicial: buscador grande con «más consultadas»; compacto: barra con conteo de resultados', () => {
		fixture.detectChanges();
		expect(fixture.debugElement.query(By.css('.faq-popular'))).not.toBeNull();
		expect(fixture.debugElement.query(By.css('.faq-header--compact'))).toBeNull();

		fixture.componentRef.setInput('compact', true);
		fixture.componentRef.setInput('resultCount', 1);
		fixture.detectChanges();

		expect(fixture.debugElement.query(By.css('.faq-popular'))).toBeNull();
		expect(fixture.debugElement.query(By.css('.faq-header--compact'))).not.toBeNull();
		expect(fixture.debugElement.query(By.css('.faq-header__meta')).nativeElement.textContent).toContain('1 resultado');
	});

	it('pulsar la categoría activa la quita; una inactiva se selecciona', () => {
		const emitted: (string | null)[] = [];
		fixture.componentInstance.categoriaChange.subscribe((v) => emitted.push(v));
		fixture.componentRef.setInput('categoria', 'Profesor');
		fixture.detectChanges();

		const chips = fixture.debugElement.queryAll(By.css('.faq-chip'));
		chips[1].nativeElement.click();
		chips[0].nativeElement.click();
		fixture.componentRef.setInput('categoria', null);
		fixture.detectChanges();
		fixture.debugElement.queryAll(By.css('.faq-chip'))[1].nativeElement.click();

		expect(emitted).toEqual([null, null, 'Profesor']);
	});

	it('«Limpiar filtros» solo aparece con filtros; al pulsarlo emite y enfoca el buscador', () => {
		let cleared = 0;
		fixture.componentInstance.filtersCleared.subscribe(() => cleared++);
		fixture.detectChanges();
		expect(fixture.debugElement.query(By.css('.faq-clear'))).toBeNull();

		fixture.componentRef.setInput('hasFilters', true);
		fixture.detectChanges();
		fixture.debugElement.query(By.css('.faq-clear')).nativeElement.click();

		expect(cleared).toBe(1);
		expect(document.activeElement).toBe(fixture.debugElement.query(By.css('.faq-search__input')).nativeElement);
	});

	it('emite búsqueda, categoría y pregunta elegida', () => {
		const emitted: unknown[] = [];
		fixture.componentInstance.searchChange.subscribe((v) => emitted.push(['q', v]));
		fixture.componentInstance.categoriaChange.subscribe((v) => emitted.push(['cat', v]));
		fixture.componentInstance.faqSelected.subscribe((v) => emitted.push(['faq', v]));
		fixture.detectChanges();

		const input = fixture.debugElement.query(By.css('.faq-search__input')).nativeElement as HTMLInputElement;
		input.value = 'nota';
		input.dispatchEvent(new Event('input'));
		fixture.debugElement.queryAll(By.css('.faq-chip'))[1].nativeElement.click();
		fixture.debugElement.query(By.css('.faq-popular__item')).nativeElement.click();

		expect(emitted).toEqual([['q', 'nota'], ['cat', 'Profesor'], ['faq', 1]]);
	});
});
