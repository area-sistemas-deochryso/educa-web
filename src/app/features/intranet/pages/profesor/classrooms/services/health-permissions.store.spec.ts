import { describe, it, expect } from 'vitest';
import { HealthPermissionsStore } from './health-permissions.store';
import type {
	HealthExitPermissionDto,
	HealthJustificationDto,
	StudentForHealthDto,
	SymptomDto,
	DateValidationResult,
} from '@features/intranet/pages/profesor/models';

describe('HealthPermissionsStore', () => {
	it('debe inicializar con estado vacío', () => {
		const store = new HealthPermissionsStore();
		expect(store.permisosSalida()).toEqual([]);
		expect(store.justificaciones()).toEqual([]);
		expect(store.estudiantes()).toEqual([]);
		expect(store.sintomas()).toEqual([]);
		expect(store.fechasValidacion()).toEqual([]);
		expect(store.loading()).toBe(false);
		expect(store.saving()).toBe(false);
		expect(store.exitDialogVisible()).toBe(false);
		expect(store.justificationDialogVisible()).toBe(false);
	});

	it('debe setear y obtener permisos de salida', () => {
		const store = new HealthPermissionsStore();
		const permiso: HealthExitPermissionDto = {
			id: 1,
			estudianteId: 10,
			estudianteNombre: 'Juan Pérez',
			fecha: '2026-03-15',
			horaSalida: '10:00',
			sintomas: ['fiebre'],
			sintomasDisplay: 'Fiebre',
			sintomaDetalle: null,
			observacion: 'Salida temprana',
			profesorNombre: 'Profesor Test',
			estado: true,
		};
		store.setPermisosSalida([permiso]);
		expect(store.permisosSalida()).toHaveLength(1);
		expect(store.permisosSalida()[0].id).toBe(1);
	});

	it('debe agregar permiso de salida al inicio de la lista', () => {
		const store = new HealthPermissionsStore();
		const p1: HealthExitPermissionDto = {
			id: 1,
			estudianteId: 10,
			estudianteNombre: 'Juan',
			fecha: '2026-03-15',
			horaSalida: '10:00',
			sintomas: [],
			sintomasDisplay: '',
			sintomaDetalle: null,
			observacion: null,
			profesorNombre: 'P1',
			estado: true,
		};
		const p2: HealthExitPermissionDto = {
			id: 2,
			estudianteId: 11,
			estudianteNombre: 'Ana',
			fecha: '2026-03-15',
			horaSalida: '11:00',
			sintomas: [],
			sintomasDisplay: '',
			sintomaDetalle: null,
			observacion: null,
			profesorNombre: 'P2',
			estado: true,
		};
		store.setPermisosSalida([p1]);
		store.addPermisoSalida(p2);
		expect(store.permisosSalida()).toHaveLength(2);
		expect(store.permisosSalida()[0].id).toBe(2);
		expect(store.permisosSalida()[1].id).toBe(1);
	});

	it('debe remover permiso de salida por id', () => {
		const store = new HealthPermissionsStore();
		const p1: HealthExitPermissionDto = {
			id: 1,
			estudianteId: 10,
			estudianteNombre: 'Juan',
			fecha: '2026-03-15',
			horaSalida: '10:00',
			sintomas: [],
			sintomasDisplay: '',
			sintomaDetalle: null,
			observacion: null,
			profesorNombre: 'P1',
			estado: true,
		};
		const p2: HealthExitPermissionDto = {
			id: 2,
			estudianteId: 11,
			estudianteNombre: 'Ana',
			fecha: '2026-03-15',
			horaSalida: '11:00',
			sintomas: [],
			sintomasDisplay: '',
			sintomaDetalle: null,
			observacion: null,
			profesorNombre: 'P2',
			estado: true,
		};
		store.setPermisosSalida([p1, p2]);
		store.removePermisoSalida(1);
		expect(store.permisosSalida()).toHaveLength(1);
		expect(store.permisosSalida()[0].id).toBe(2);
	});

	it('debe setear y obtener justificaciones', () => {
		const store = new HealthPermissionsStore();
		const j: HealthJustificationDto = {
			id: 1,
			estudianteId: 10,
			estudianteNombre: 'Juan Pérez',
			documentoUrl: '/docs/just.pdf',
			documentoNombre: 'just.pdf',
			observacion: 'Enfermedad',
			dias: [],
			profesorNombre: 'Profesor Test',
			fechaRegistro: '2026-03-15',
			estado: true,
		};
		store.setJustificaciones([j]);
		expect(store.justificaciones()).toHaveLength(1);
		expect(store.justificaciones()[0].id).toBe(1);
	});

	it('debe agregar justificación al inicio de la lista', () => {
		const store = new HealthPermissionsStore();
		const j1: HealthJustificationDto = {
			id: 1,
			estudianteId: 10,
			estudianteNombre: 'Juan',
			documentoUrl: '',
			documentoNombre: '',
			observacion: null,
			dias: [],
			profesorNombre: 'P1',
			fechaRegistro: '2026-03-15',
			estado: true,
		};
		const j2: HealthJustificationDto = {
			id: 2,
			estudianteId: 11,
			estudianteNombre: 'Ana',
			documentoUrl: '',
			documentoNombre: '',
			observacion: null,
			dias: [],
			profesorNombre: 'P2',
			fechaRegistro: '2026-03-16',
			estado: true,
		};
		store.setJustificaciones([j1]);
		store.addJustificacion(j2);
		expect(store.justificaciones()).toHaveLength(2);
		expect(store.justificaciones()[0].id).toBe(2);
	});

	it('debe remover justificación por id', () => {
		const store = new HealthPermissionsStore();
		const j1: HealthJustificationDto = {
			id: 1,
			estudianteId: 10,
			estudianteNombre: 'Juan',
			documentoUrl: '',
			documentoNombre: '',
			observacion: null,
			dias: [],
			profesorNombre: 'P1',
			fechaRegistro: '2026-03-15',
			estado: true,
		};
		const j2: HealthJustificationDto = {
			id: 2,
			estudianteId: 11,
			estudianteNombre: 'Ana',
			documentoUrl: '',
			documentoNombre: '',
			observacion: null,
			dias: [],
			profesorNombre: 'P2',
			fechaRegistro: '2026-03-16',
			estado: true,
		};
		store.setJustificaciones([j1, j2]);
		store.removeJustificacion(1);
		expect(store.justificaciones()).toHaveLength(1);
		expect(store.justificaciones()[0].id).toBe(2);
	});

	it('debe setear estudiantes', () => {
		const store = new HealthPermissionsStore();
		const estudiantes: StudentForHealthDto[] = [
			{ id: 1, dni: '12345678', nombreCompleto: 'Juan Pérez', tieneEntradaHoy: true },
			{ id: 2, dni: '87654321', nombreCompleto: 'Ana García', tieneEntradaHoy: false },
		];
		store.setEstudiantes(estudiantes);
		expect(store.estudiantes()).toHaveLength(2);
		expect(store.estudiantesConEntrada()).toHaveLength(1);
		expect(store.estudiantesConEntrada()[0].dni).toBe('12345678');
	});

	it('debe setear síntomas', () => {
		const store = new HealthPermissionsStore();
		const sintomas: SymptomDto[] = [
			{ codigo: 'fiebre', nombre: 'Fiebre' },
			{ codigo: 'tos', nombre: 'Tos' },
		];
		store.setSintomas(sintomas);
		expect(store.sintomas()).toHaveLength(2);
		expect(store.sintomas()[0].codigo).toBe('fiebre');
	});

	it('debe setear y limpiar fechas de validación', () => {
		const store = new HealthPermissionsStore();
		const fechas: DateValidationResult[] = [
			{ fecha: '2026-03-15', valida: true, razon: null },
			{ fecha: '2026-03-16', valida: false, razon: 'Feriado' },
		];
		store.setFechasValidacion(fechas);
		expect(store.fechasValidacion()).toHaveLength(2);
		store.clearFechasValidacion();
		expect(store.fechasValidacion()).toEqual([]);
	});

	it('debe setear loading y saving', () => {
		const store = new HealthPermissionsStore();
		store.setLoading(true);
		expect(store.loading()).toBe(true);
		store.setSaving(true);
		expect(store.saving()).toBe(true);
		store.setLoading(false);
		store.setSaving(false);
		expect(store.loading()).toBe(false);
		expect(store.saving()).toBe(false);
	});

	it('debe abrir y cerrar diálogo de salida', () => {
		const store = new HealthPermissionsStore();
		store.openExitDialog();
		expect(store.exitDialogVisible()).toBe(true);
		expect(store.saving()).toBe(false);
		store.closeExitDialog();
		expect(store.exitDialogVisible()).toBe(false);
	});

	it('debe abrir y cerrar diálogo de justificación', () => {
		const store = new HealthPermissionsStore();
		store.openJustificationDialog();
		expect(store.justificationDialogVisible()).toBe(true);
		expect(store.saving()).toBe(false);
		store.closeJustificationDialog();
		expect(store.justificationDialogVisible()).toBe(false);
		expect(store.fechasValidacion()).toEqual([]);
	});

	it('debe obtener permiso de salida por id', () => {
		const store = new HealthPermissionsStore();
		const p1: HealthExitPermissionDto = {
			id: 1,
			estudianteId: 10,
			estudianteNombre: 'Juan',
			fecha: '2026-03-15',
			horaSalida: '10:00',
			sintomas: [],
			sintomasDisplay: '',
			sintomaDetalle: null,
			observacion: null,
			profesorNombre: 'P1',
			estado: true,
		};
		store.setPermisosSalida([p1]);
		const encontrado = store.getPermisoSalidaById(1);
		expect(encontrado?.id).toBe(1);
		expect(store.getPermisoSalidaById(999)).toBeUndefined();
	});

	it('debe obtener justificación por id', () => {
		const store = new HealthPermissionsStore();
		const j: HealthJustificationDto = {
			id: 1,
			estudianteId: 10,
			estudianteNombre: 'Juan',
			documentoUrl: '',
			documentoNombre: '',
			observacion: null,
			dias: [],
			profesorNombre: 'P1',
			fechaRegistro: '2026-03-15',
			estado: true,
		};
		store.setJustificaciones([j]);
		const encontrado = store.getJustificacionById(1);
		expect(encontrado?.id).toBe(1);
		expect(store.getJustificacionById(999)).toBeUndefined();
	});

	it('debe calcular vm correctamente', () => {
		const store = new HealthPermissionsStore();
		const p: HealthExitPermissionDto = {
			id: 1,
			estudianteId: 10,
			estudianteNombre: 'Juan',
			fecha: '2026-03-15',
			horaSalida: '10:00',
			sintomas: [],
			sintomasDisplay: '',
			sintomaDetalle: null,
			observacion: null,
			profesorNombre: 'P1',
			estado: true,
		};
		const e: StudentForHealthDto = {
			id: 1,
			dni: '12345678',
			nombreCompleto: 'Juan Pérez',
			tieneEntradaHoy: true,
		};
		store.setPermisosSalida([p]);
		store.setEstudiantes([e]);
		store.setLoading(true);
		const vm = store.vm();
		expect(vm.permisosSalida).toHaveLength(1);
		expect(vm.estudiantes).toHaveLength(1);
		expect(vm.estudiantesConEntrada).toHaveLength(1);
		expect(vm.loading).toBe(true);
	});

	it('cerrar el diálogo de justificación limpia las fechas validadas', () => {
		const store = new HealthPermissionsStore();
		store.setFechasValidacion([{} as never]);
		store.closeJustificationDialog();
		expect(store.fechasValidacion()).toEqual([]);
	});
});
