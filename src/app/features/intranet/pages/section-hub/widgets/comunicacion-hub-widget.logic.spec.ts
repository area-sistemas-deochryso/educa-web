import { describe, expect, it } from 'vitest';

import type { EventoCalendarioActivo, NotificacionLista } from '@data/models';
import {
	addDays,
	mapAtencion,
	mapKpis,
	pendingVideoconferencesToday,
	recentNotifications,
	upcomingEvents,
	windowYears,
} from './comunicacion-hub-widget.logic';

function evento(id: number, inicio: string, fin: string | null = null, titulo = `Evento ${id}`): EventoCalendarioActivo {
	return { id, titulo, descripcion: '', icono: '', fechaInicio: inicio, fechaFin: fin, hora: null, ubicacion: null } as unknown as EventoCalendarioActivo;
}

function notif(id: number, inicio: string, estado = true): NotificacionLista {
	return { id, fechaInicio: inicio, estado } as unknown as NotificacionLista;
}

const TODAY = '2026-12-22';

describe('comunicacion-hub-widget.logic', () => {
	it('adds days across month and year boundaries', () => {
		expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
		expect(addDays('2026-12-22', -7)).toBe('2026-12-15');
	});

	it('requests two years when the window crosses new year', () => {
		expect(windowYears('2026-12-22')).toEqual([2026]);
		expect(windowYears('2026-12-28')).toEqual([2026, 2027]);
	});

	it('keeps events overlapping the next 7 days and drops the rest', () => {
		const list = [evento(1, '2026-12-21', '2026-12-22'), evento(2, '2026-12-29'), evento(3, '2026-12-30'), evento(4, '2026-12-10')];
		expect(upcomingEvents(list, TODAY).map((e) => e.id)).toEqual([1, 2]);
	});

	it('counts only active notifications started in the last 7 days', () => {
		const list = [notif(1, '2026-12-20T08:00:00'), notif(2, '2026-12-01'), notif(3, '2026-12-21', false), notif(4, '2026-12-23')];
		expect(recentNotifications(list, TODAY).map((n) => n.id)).toEqual([1]);
	});

	it('counts videoconferences not finished yet', () => {
		expect(
			pendingVideoconferencesToday([{ momentoHoy: 'proxima' }, { momentoHoy: 'terminada' }, { momentoHoy: 'en_curso' }, { momentoHoy: null }]),
		).toBe(2);
	});

	it('omits KPIs whose source failed and the videoconference KPI without classes', () => {
		const kpis = mapKpis({ events: [evento(1, '2026-12-23')], notifications: null, videoconferences: 0, today: TODAY });
		expect(kpis.map((k) => k.id)).toEqual(['eventos-semana']);
		expect(kpis[0].valor).toBe('1');
	});

	it('builds attention rows for today and tomorrow', () => {
		const list = [evento(1, '2026-12-22', null, 'Izamiento'), evento(2, '2026-12-23'), evento(3, '2026-12-23')];
		expect(mapAtencion(list, TODAY).map((f) => f.texto)).toEqual(['Hoy: Izamiento', '2 eventos mañana']);
		expect(mapAtencion(null, TODAY)).toEqual([]);
		expect(mapAtencion([], TODAY)).toEqual([]);
	});
});
