import { describe, expect, it } from 'vitest';
import { blockGeometry, timeToMinutes } from '@intranet-shared/helpers';
import {
	ADMIN_PX_PER_HOUR,
	COLLAPSED_SEGMENT_PX,
	assignLanes,
	axisRange,
	blockDensity,
	buildAxis,
	hasCollapsibleRuns,
	isHourTouched,
	placeBlock,
	type TimeSpan,
} from './weekly-grid-layout.utils';

const PX = ADMIN_PX_PER_HOUR;
const span = (inicio: string, fin: string): TimeSpan => ({
	startMinutes: timeToMinutes(inicio),
	endMinutes: timeToMinutes(fin),
});
const fullAxis = (spans: TimeSpan[]) => buildAxis(spans, { compress: false, expanded: new Set(), pxPerHour: PX });
const minutesToPx = (min: number) => (min / 60) * PX;

describe('weekly-grid-layout — posición proporcional (brief 1006, A1/A2)', () => {
	it('08:00–09:30 arranca a 60 min de las 07:00 y mide 90 min', () => {
		const block = span('08:00', '09:30');
		expect(placeBlock(block, fullAxis([block]), PX)).toEqual({ topPx: minutesToPx(60), heightPx: minutesToPx(90) });
	});

	it('11:40–12:25 mide 45 min (no una fila de hora entera)', () => {
		const block = span('11:40', '12:25');
		expect(placeBlock(block, fullAxis([block]), PX).heightPx).toBe(minutesToPx(45));
	});

	it('bloques contiguos no se solapan: uno termina exactamente donde empieza el otro', () => {
		const a = span('12:25', '13:10');
		const b = span('13:10', '14:00');
		const axis = fullAxis([a, b]);
		const pa = placeBlock(a, axis, PX);
		const pb = placeBlock(b, axis, PX);
		expect(pa.topPx + pa.heightPx).toBe(pb.topPx);
	});

	it('11:40–13:10 ocupa las filas 11, 12 y 13 (la de 12:00 no queda libre)', () => {
		const block = span('11:40', '13:10');
		expect(isHourTouched(timeToMinutes('11:00'), [block])).toBe(true);
		expect(isHourTouched(timeToMinutes('12:00'), [block])).toBe(true);
		expect(isHourTouched(timeToMinutes('13:00'), [block])).toBe(true);
		expect(isHourTouched(timeToMinutes('14:00'), [block])).toBe(false);
	});

	it('el recreo 11:00–11:40 queda como hueco entre 09:30–11:00 y 11:40–13:10', () => {
		const antes = span('09:30', '11:00');
		const despues = span('11:40', '13:10');
		const axis = fullAxis([antes, despues]);
		const finAntes = placeBlock(antes, axis, PX);
		const inicioDespues = placeBlock(despues, axis, PX).topPx;
		expect(inicioDespues - (finAntes.topPx + finAntes.heightPx)).toBe(minutesToPx(40));
	});

	it('misma geometría que la vista de estudiante/profesor (blockGeometry) con el eje sin comprimir', () => {
		for (const [inicio, fin] of [['08:00', '09:30'], ['11:40', '13:10'], ['13:10', '14:00']]) {
			const block = span(inicio, fin);
			expect(placeBlock(block, fullAxis([block]), PX)).toEqual(blockGeometry(inicio, fin, PX));
		}
	});
});

describe('weekly-grid-layout — eje', () => {
	it('por defecto cubre 07:00–17:00 (10 horas)', () => {
		const axis = fullAxis([span('08:00', '09:00')]);
		expect(axis.segments).toHaveLength(10);
		expect(axis.heightPx).toBe(10 * PX);
		expect(axis.endMinutes).toBe(timeToMinutes('17:00'));
	});

	it('se extiende si un bloque viejo cae fuera de 07:00–17:00, para que no desaparezca', () => {
		expect(axisRange([span('06:30', '07:30'), span('16:30', '17:15')])).toEqual({
			start: timeToMinutes('06:00'),
			end: timeToMinutes('18:00'),
		});
	});
});

describe('weekly-grid-layout — comprimir horas sin clases (A7)', () => {
	it('no colapsa 12:00–13:00 si 11:40–13:10 la cruza', () => {
		const blocks = [span('08:00', '09:30'), span('11:40', '13:10')];
		const axis = buildAxis(blocks, { compress: true, expanded: new Set(), pxPerHour: PX });
		const collapsed = axis.segments.filter((s) => s.kind === 'collapsed');
		expect(collapsed.some((s) => s.startMinutes <= timeToMinutes('12:00') && s.endMinutes > timeToMinutes('12:00'))).toBe(false);
	});

	it('colapsa tramos de ≥2 horas sin bloques y deja una hora suelta sin colapsar', () => {
		const blocks = [span('08:00', '09:00'), span('12:00', '13:00')];
		const axis = buildAxis(blocks, { compress: true, expanded: new Set(), pxPerHour: PX });
		expect(axis.segments.map((s) => s.key)).toEqual(['h-07:00', 'h-08:00', 'c-540', 'h-12:00', 'c-780']);
		const medio = axis.segments[2];
		expect(medio.kind === 'collapsed' && [medio.from, medio.to, medio.hourCount]).toEqual(['09:00', '12:00', 3]);
	});

	it('un bloque después de un tramo colapsado se posiciona sobre el eje comprimido', () => {
		const blocks = [span('08:00', '09:00'), span('12:00', '13:00')];
		const axis = buildAxis(blocks, { compress: true, expanded: new Set(), pxPerHour: PX });
		expect(placeBlock(blocks[1], axis, PX)).toEqual({ topPx: 2 * PX + COLLAPSED_SEGMENT_PX, heightPx: PX });
	});

	it('un tramo expandido vuelve a mostrar sus horas', () => {
		const blocks = [span('08:00', '09:00'), span('12:00', '13:00')];
		const axis = buildAxis(blocks, { compress: true, expanded: new Set([timeToMinutes('09:00')]), pxPerHour: PX });
		expect(axis.segments.filter((s) => s.kind === 'collapsed').map((s) => s.key)).toEqual(['c-780']);
	});

	it('hasCollapsibleRuns es false si todas las horas tienen clase', () => {
		expect(hasCollapsibleRuns([span('07:00', '17:00')])).toBe(false);
		expect(hasCollapsibleRuns([span('08:00', '09:00')])).toBe(true);
	});
});

describe('weekly-grid-layout — columnas paralelas', () => {
	it('dos bloques que se solapan van lado a lado', () => {
		const a = span('08:00', '09:30');
		const b = span('09:00', '10:00');
		const lanes = assignLanes([a, b]);
		expect(lanes.get(a)).toEqual({ lane: 0, laneCount: 2 });
		expect(lanes.get(b)).toEqual({ lane: 1, laneCount: 2 });
	});

	it('bloques contiguos comparten columna y ocupan el ancho completo', () => {
		const a = span('12:25', '13:10');
		const b = span('13:10', '14:00');
		const lanes = assignLanes([a, b]);
		expect(lanes.get(a)).toEqual({ lane: 0, laneCount: 1 });
		expect(lanes.get(b)).toEqual({ lane: 0, laneCount: 1 });
	});

	it('un solapamiento no angosta a los bloques de otro tramo del día', () => {
		const a = span('08:00', '09:00');
		const b = span('08:30', '09:30');
		const c = span('11:00', '12:00');
		expect(assignLanes([a, b, c]).get(c)).toEqual({ lane: 0, laneCount: 1 });
	});
});

describe('weekly-grid-layout — densidad de la tarjeta (A6)', () => {
	it('a 96 px/h: 30 min es compact, 45 min medium, 60 y 90 min full', () => {
		expect(blockDensity(minutesToPx(30))).toBe('compact');
		expect(blockDensity(minutesToPx(45))).toBe('medium');
		expect(blockDensity(minutesToPx(60))).toBe('full');
		expect(blockDensity(minutesToPx(90))).toBe('full');
	});
});
