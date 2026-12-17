// #region Imports
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';

import { NuevoMensajeComponent } from './nuevo-mensaje.component';
// #endregion

function crear() {
	const fixture = TestBed.createComponent(NuevoMensajeComponent);
	fixture.componentRef.setInput('profesores', [{ dni: '1', nombre: 'Profesora de prueba' }]);
	fixture.componentRef.setInput('companeros', [{ dni: '2', nombre: 'Compañero de prueba' }]);
	fixture.detectChanges();
	const enviar = vi.fn();
	fixture.componentInstance.enviar.subscribe(enviar);
	return { form: fixture.componentInstance, enviar };
}

describe('NuevoMensajeComponent', () => {
	it('sin destinatario, asunto o mensaje no envía y dice qué falta', () => {
		const { form, enviar } = crear();
		form.asunto.set('Duda');

		form.onEnviar();

		expect(enviar).not.toHaveBeenCalled();
		expect(form.aviso()).toContain('antes de enviar');
	});

	it('envía al destinatario elegido, profesor o compañero, sin espacios sobrantes', () => {
		const { form, enviar } = crear();
		form.destinatario.set('2');
		form.asunto.set('  Duda  ');
		form.contenido.set(' ¿Cuál es la tarea? ');

		form.onEnviar();

		expect(enviar).toHaveBeenCalledWith({ destinatarioDni: '2', asunto: 'Duda', contenido: '¿Cuál es la tarea?' });
		expect(form.aviso()).toBe('');
	});
});
