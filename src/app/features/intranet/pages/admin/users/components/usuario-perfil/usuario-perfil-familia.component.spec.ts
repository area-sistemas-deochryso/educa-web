import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';

import type { UsuarioDetalle } from '../../models';
import { UsuarioPerfilFamiliaComponent } from './usuario-perfil-familia.component';

const estudiante = {
	id: 7,
	rol: 'Estudiante',
	nombreCompleto: 'ANA PEREZ',
	nombreApoderado: 'MARIA PEREZ',
	telefonoApoderado: '999 888 777',
	correoApoderado: 'maria@ejemplo.pe',
} as UsuarioDetalle;

function setup(inputs: Record<string, unknown>) {
	const fixture = TestBed.createComponent(UsuarioPerfilFamiliaComponent);
	for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
	fixture.detectChanges();
	return fixture;
}

describe('UsuarioPerfilFamiliaComponent', () => {
	it('muestra el apoderado con teléfono y correo como texto y enlace', () => {
		const el: HTMLElement = setup({ usuario: estudiante }).nativeElement;

		expect(el.textContent).toContain('MARIA PEREZ');
		expect(el.querySelector('a[href="tel:999888777"]')?.textContent).toContain('999 888 777');
		expect(el.querySelector('a[href="mailto:maria@ejemplo.pe"]')?.textContent).toContain('maria@ejemplo.pe');
	});

	it('avisa lo que falta y no ofrece editar sin borrador', () => {
		const el: HTMLElement = setup({ usuario: { ...estudiante, correoApoderado: '', telefonoApoderado: undefined } }).nativeElement;

		expect(el.textContent).toContain('Falta: teléfono, correo');
		expect(el.querySelector('edu-button')).toBeNull();
	});

	it('con borrador permite editar en el sitio y emite el cambio', () => {
		const fixture = setup({ usuario: estudiante, formData: { nombreApoderado: 'MARIA PEREZ' } });
		const emitted = vi.fn();
		fixture.componentInstance.fieldChange.subscribe(emitted);
		const el: HTMLElement = fixture.nativeElement;

		el.querySelector<HTMLElement>('edu-button')?.click();
		fixture.detectChanges();

		expect(el.querySelector('#familia-nombre')).not.toBeNull();
		fixture.componentInstance['onChange']('telefonoApoderado', '911');
		expect(emitted).toHaveBeenCalledWith({ field: 'telefonoApoderado', value: '911' });
	});
});
