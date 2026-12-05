import { describe, it, expect } from 'vitest';
import { AttendanceStatsService } from './attendance-stats.service';

describe('AttendanceStatsService', () => {
	it('debe inicializar estadísticas de día vacías', () => {
		const service = new AttendanceStatsService();
		expect(service.estadisticasDia()).toEqual({
			total: 0,
			tardanza: 0,
			asistio: 0,
			falta: 0,
			justificado: 0,
			pendiente: 0,
		});
	});

	it('debe permitir setear estadísticas de día', () => {
		const service = new AttendanceStatsService();
		service.setEstadisticasDia({
			total: 25,
			tardanza: 3,
			asistio: 18,
			falta: 2,
			justificado: 1,
			pendiente: 1,
		});
		expect(service.estadisticasDia().total).toBe(25);
		expect(service.estadisticasDia().asistio).toBe(18);
	});

	it('debe inicializar monthSubMode como "mes"', () => {
		const service = new AttendanceStatsService();
		expect(service.monthSubMode()).toBe('mes');
	});

	it('debe inicializar periodoInicio como 1 y periodoFin como el mes actual', () => {
		const service = new AttendanceStatsService();
		const now = new Date();
		expect(service.periodoInicio()).toBe(1);
		expect(service.periodoFin()).toBe(now.getMonth() + 1);
	});

	it('debe inicializar selectedYear como el año actual', () => {
		const service = new AttendanceStatsService();
		expect(service.selectedYear()).toBe(new Date().getFullYear());
	});

	it('debe calcular periodoYear igual a selectedYear', () => {
		const service = new AttendanceStatsService();
		service.setSelectedYear(2025);
		expect(service.periodoYear()).toBe(2025);
	});

	it('debe calcular maxPeriodoMonth basado en el año actual', () => {
		const service = new AttendanceStatsService();
		const now = new Date();
		const anioActual = now.getFullYear();
		service.setSelectedYear(anioActual);
		expect(service.maxPeriodoMonth()).toBe(now.getMonth() + 1);
	});

	it('debe calcular maxPeriodoMonth como 12 para años pasados', () => {
		const service = new AttendanceStatsService();
		service.setSelectedYear(2020);
		expect(service.maxPeriodoMonth()).toBe(12);
	});

	it('debe calcular mesOptionsInicio filtrado por maxPeriodoMonth', () => {
		const service = new AttendanceStatsService();
		service.setSelectedYear(new Date().getFullYear());
		const opciones = service.mesOptionsInicio();
		expect(opciones.length).toBeGreaterThan(0);
		expect(opciones.every((o) => o.value <= service.maxPeriodoMonth())).toBe(true);
	});

	it('debe calcular mesOptionsFiltrado desde periodoInicio hasta maxPeriodoMonth', () => {
		const service = new AttendanceStatsService();
		service.setSelectedYear(new Date().getFullYear());
		service.setPeriodoInicio(6);
		const opciones = service.mesOptionsFin();
		expect(opciones.every((o) => o.value >= 6 && o.value <= service.maxPeriodoMonth())).toBe(
			true,
		);
	});

	it('debe calcular isPeriodoValid como true cuando inicio <= fin', () => {
		const service = new AttendanceStatsService();
		service.setPeriodoInicio(3);
		service.setPeriodoFin(6);
		expect(service.isPeriodoValid()).toBe(true);
	});

	it('debe calcular isPeriodoValid como false cuando inicio > fin', () => {
		const service = new AttendanceStatsService();
		service.setPeriodoInicio(8);
		service.setPeriodoFin(3);
		expect(service.isPeriodoValid()).toBe(false);
	});

	it('debe calcular pdfLabel con nombres de mes y año', () => {
		const service = new AttendanceStatsService();
		service.setSelectedYear(2026);
		service.setPeriodoInicio(3);
		service.setPeriodoFin(6);
		expect(service.pdfLabel()).toContain('Marzo');
		expect(service.pdfLabel()).toContain('Junio');
		expect(service.pdfLabel()).toContain('2026');
	});

	it('debe setear monthSubMode correctamente', () => {
		const service = new AttendanceStatsService();
		service.setMonthSubMode('periodo');
		expect(service.monthSubMode()).toBe('periodo');
		service.setMonthSubMode('mes');
		expect(service.monthSubMode()).toBe('mes');
	});

	it('debe setear periodoInicio y autoajustar periodoFin si queda por debajo', () => {
		const service = new AttendanceStatsService();
		service.setPeriodoFin(3);
		service.setPeriodoInicio(6);
		expect(service.periodoFin()).toBe(6);
	});

	it('debe setear periodoFin sin afectar periodoInicio', () => {
		const service = new AttendanceStatsService();
		service.setPeriodoInicio(3);
		service.setPeriodoFin(8);
		expect(service.periodoInicio()).toBe(3);
		expect(service.periodoFin()).toBe(8);
	});

	it('considera válido un periodo de un solo mes', () => {
		const service = new AttendanceStatsService();
		service.setPeriodoInicio(3);
		service.setPeriodoFin(3);
		expect(service.isPeriodoValid()).toBe(true);
	});
});
