import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { VideoconferenciaItem } from '@features/intranet/pages/cross-role/videoconferencias/services/videoconferencias.models';
import { PrejoinMediaService } from '../../services/prejoin-media.service';
import { PrejoinPanelComponent, PrejoinSeleccion } from './prejoin-panel.component';

const sala: VideoconferenciaItem = {
	horarioId: 1, cursoId: 1, cursoNombre: 'Matemática', salonDescripcion: '1A', diaSemana: 1, diaSemanaDescripcion: 'Lunes',
	horaInicio: '08:00', horaFin: '09:00', profesorNombreCompleto: 'Profesor Uno', cantidadEstudiantes: 10, habilitada: true,
	aperturaFueraDeHorario: false, aperturaDesde: null, aperturaHasta: null, momentoHoy: 'en_curso', salaAbierta: true,
};

describe('PrejoinPanelComponent', () => {
	const medios = { solicitar: vi.fn() };
	const text = (el: Element) => el.textContent?.replace(/\s+/g, ' ').trim() ?? '';
	const flush = () => new Promise((r) => setTimeout(r));

	function render() {
		const fixture = TestBed.createComponent(PrejoinPanelComponent);
		fixture.componentRef.setInput('sala', sala);
		const entrar = vi.fn<(s: PrejoinSeleccion) => void>();
		const cancelar = vi.fn();
		fixture.componentInstance.entrar.subscribe(entrar);
		fixture.componentInstance.cancelar.subscribe(cancelar);
		fixture.detectChanges();
		const root = fixture.nativeElement as HTMLElement;
		const boton = (label: string) => Array.from(root.querySelectorAll<HTMLElement>('button')).find((b) => text(b).startsWith(label)) as HTMLElement;
		return { fixture, root, entrar, cancelar, boton };
	}

	beforeEach(() => {
		vi.clearAllMocks();
		TestBed.configureTestingModule({ providers: [{ provide: PrejoinMediaService, useValue: medios }] });
	});

	it('no pide permisos al abrirse: solo cuando se enciende un interruptor', () => {
		render();
		expect(medios.solicitar).not.toHaveBeenCalled();
	});

	it('sin activar nada entra con micrófono y cámara apagados', () => {
		const { boton, entrar } = render();
		boton('Entrar a la sala').click();
		expect(entrar).toHaveBeenCalledWith({ audioMuted: true, videoMuted: true });
	});

	it('permiso de cámara negado: lo dice con texto, deja el interruptor apagado y se puede entrar igual', async () => {
		medios.solicitar.mockResolvedValue({ ok: false, falla: 'denegado' });
		const { fixture, root, boton, entrar } = render();

		boton('Cámara apagada').click();
		await flush();
		fixture.detectChanges();

		expect(text(root)).toContain('El navegador bloqueó la cámara');
		expect(boton('Cámara apagada').getAttribute('aria-pressed')).toBe('false');
		boton('Entrar a la sala').click();
		expect(entrar).toHaveBeenCalledWith({ audioMuted: true, videoMuted: true });
	});

	it('equipo sin micrófono: avisa y entra sin él', async () => {
		medios.solicitar.mockResolvedValue({ ok: false, falla: 'sin-dispositivo' });
		const { fixture, root, boton, entrar } = render();

		boton('Micrófono apagado').click();
		await flush();
		fixture.detectChanges();

		expect(text(root)).toContain('No encontramos un micrófono');
		boton('Entrar a la sala').click();
		expect(entrar).toHaveBeenCalledWith({ audioMuted: true, videoMuted: true });
	});

	it('micrófono concedido: se prueba y se suelta, y entra con el micrófono activo', async () => {
		const stop = vi.fn();
		medios.solicitar.mockResolvedValue({ ok: true, stream: { getTracks: () => [{ stop }] } });
		const { fixture, boton, entrar } = render();

		boton('Micrófono apagado').click();
		await flush();
		fixture.detectChanges();
		boton('Entrar a la sala').click();

		expect(stop).toHaveBeenCalled();
		expect(entrar).toHaveBeenCalledWith({ audioMuted: false, videoMuted: true });
	});

	it('la cámara se apaga al entrar y al cancelar (no queda encendida)', async () => {
		const stop = vi.fn();
		medios.solicitar.mockResolvedValue({ ok: true, stream: { getTracks: () => [{ stop }] } });
		const { fixture, boton, entrar, cancelar } = render();

		boton('Cámara apagada').click();
		await flush();
		fixture.detectChanges();
		boton('Cancelar').click();

		expect(stop).toHaveBeenCalledTimes(1);
		expect(cancelar).toHaveBeenCalled();
		expect(entrar).not.toHaveBeenCalled();
	});

	it('si el panel se destruye mientras el navegador pide permiso, suelta la cámara cuando llega', async () => {
		const stop = vi.fn();
		let resolver!: (v: unknown) => void;
		medios.solicitar.mockReturnValue(new Promise((r) => (resolver = r)));
		const { fixture, boton } = render();

		boton('Cámara apagada').click();
		fixture.destroy();
		resolver({ ok: true, stream: { getTracks: () => [{ stop }] } });
		await flush();

		expect(stop).toHaveBeenCalled();
	});
});
