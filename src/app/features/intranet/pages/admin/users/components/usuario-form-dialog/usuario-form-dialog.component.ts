import { UserProfileService } from '@core/services';
import { SalonListDto } from '@features/intranet/pages/admin/schedules/models/salon.interface';
import { CursoListaDto } from '@features/intranet/pages/admin/schedules/models/curso.interface';
import { type ProfesorCursoListaDto } from '@data/models';
import { resolveModoAsignacion } from '@data/adapters';
import {
	ActualizarUsuarioRequest,
	CrearUsuarioRequest,
	SalonAsignacion,
	SedeSimpleDto,
} from '../../services';
import { MatriculaOfertaComponent, type MatriculaOfertaContexto, type MatriculaOfertaResultado } from '@features/intranet/pages/admin/pagos/matricula-oferta';
import {
	computeGradosOptions,
	computeSalonesAsignados,
	computeSalonesMatriz,
	computeSeccionesOptions,
	type SalonNivelView,
} from './usuario-form-dialog.helpers';
import {
	ChangeDetectionStrategy,
	Component,
	computed,
	effect,
	inject,
	input,
	output,
	signal,
} from '@angular/core';
import { detectarNivel, generatePassword } from '@core/helpers';
import { rolRequiereSalon, rolPermiteEsTutor, canEditPassword } from '@shared/models';
import { RolService } from '@core/services/roles';

import { FormFieldErrorComponent } from '@intranet-shared/components';
import { FormsModule } from '@angular/forms';
import { UppercaseInputDirective } from '@intranet-shared/directives';
import { EstadoLabelPipe } from '@intranet-shared/pipes';
import { EduButton, EduCheckbox, EduDialog, EduInputText, EduMultiSelect, EduPassword, EduSelect, EduStep, EduStepList, EduStepPanel, EduStepPanels, EduStepper, EduTab, EduTabPanel, EduTabs, EduToggle } from '@edu-ui';

export type UsuarioFormData = Partial<CrearUsuarioRequest & ActualizarUsuarioRequest>;

export interface FormValidationErrors {
	dniError: string | null;
	correoError: string | null;
	correoApoderadoError: string | null;
	nombreApoderadoError: string | null;
	telefonoApoderadoError: string | null;
}

/**
 * Componente presentacional para el dialog de formulario de usuario
 * Edición y creación de usuarios
 */
@Component({
	selector: 'app-user-form-dialog',
	standalone: true,
	imports: [
		FormsModule,
		EduDialog,
		EduButton,
		EduInputText,
		EduMultiSelect,
		EduSelect,
		EduTabs, EduTab, EduTabPanel,
		EduStepper, EduStepList, EduStep, EduStepPanels, EduStepPanel,
		EduToggle,
		EduPassword,
		FormFieldErrorComponent,
		UppercaseInputDirective,
		EduCheckbox,
		MatriculaOfertaComponent,
		EstadoLabelPipe],
	templateUrl: './usuario-form-dialog.component.html',
	styleUrl: './usuario-form-dialog.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserFormDialogComponent {
	// #region Dependencias
	private userProfile = inject(UserProfileService);
	private rolService = inject(RolService);
	// #endregion

	// #region Inputs / Outputs
	readonly visible = input.required<boolean>();
	readonly isEditing = input.required<boolean>();
	readonly formData = input.required<UsuarioFormData>();
	readonly errors = input.required<FormValidationErrors>();
	readonly isFormValid = input.required<boolean>();
	readonly loading = input<boolean>(false);
	readonly salones = input<SalonListDto[]>([]);
	readonly sedes = input<SedeSimpleDto[]>([]);
	readonly profesorCursos = input<ProfesorCursoListaDto[]>([]);
	readonly cursosDisponibles = input<CursoListaDto[]>([]);
	readonly profesorCursosLoading = input<boolean>(false);
	/** Paso 2 del alta de un estudiante: oferta de generar su matrícula e inscripción (P123 F8). */
	readonly matriculaOferta = input<MatriculaOfertaContexto | null>(null);
	/** Al crear con salón se ofrecerá generar la matrícula (permiso de pagos). */
	readonly ofreceMatricula = input<boolean>(false);

	readonly visibleChange = output<boolean>();
	readonly fieldChange = output<{ field: string; value: unknown }>();
	readonly save = output<void>();
	readonly cancelDialog = output<void>();
	readonly asignarCursos = output<number[]>();
	readonly desasignarCurso = output<number>();
	readonly ofertaTerminada = output<MatriculaOfertaResultado>();
	// #endregion

	// #region Estado local
	readonly rolesSelectOptions = computed(() => {
		const puedeAsignarAdministrador = this.userProfile.userRole() === 'Administrador';
		return this.rolService
			.all()
			.filter((r) => puedeAsignarAdministrador || r.nombre !== 'Administrador')
			.map((r) => ({ label: r.nombre, value: r.nombre }));
	});
	readonly activeFormTab = signal<string>('datos');
	readonly asignacionStep = signal<'salones' | 'cursos'>('salones');

	readonly _gradoSeleccionado = signal<string | null>(null);
	readonly _salonElegidoId = signal<number | null>(null);

	readonly canEditPassword = computed(() => canEditPassword(this.userProfile.userRole()));
	readonly showAsignacionesTab = computed(() => this.needsSalon() || this.isProfesor());

	private readonly _resetTabOnRoleChange = effect(() => {
		const show = this.showAsignacionesTab();
		if (!show && this.activeFormTab() === 'asignaciones') {
			this.activeFormTab.set('datos');
		}
	});
	// #endregion

	// #region Computed — validaciones de contraseña

	private readonly _contrasena = computed(() => {
		const pwd = this.formData().contrasena;
		return typeof pwd === 'string' ? pwd : '';
	});

	// INV-S10/INV-S11 (server-confirmed): mayúsculas, mínimo 6, sin exigir minúscula.
	readonly contrasenaMinLengthValid = computed(() => this._contrasena().length >= 6);
	readonly contrasenaHasUppercase = computed(() => /[A-Z]/.test(this._contrasena()));
	readonly contrasenaHasNumber = computed(() => /[0-9]/.test(this._contrasena()));
	readonly contrasenaHasSpecialChar = computed(() => /[!@#$%^&*(),.?":{}|<>]/.test(this._contrasena()));

	readonly contrasenaValidationsValid = computed(
		() =>
			!this._contrasena() ||
			(this.contrasenaMinLengthValid() && this.contrasenaHasUppercase() && this.contrasenaHasNumber() && this.contrasenaHasSpecialChar()),
	);

	autoGeneratedValue = computed(() => {
		if (this.isEditing()) {
			return this.formData().contrasena ?? '';
		}
		return generatePassword(this.formData().apellidos ?? '', this.formData().dni ?? '');
	});
	// #endregion

	// #region Computed — opciones de salón
	readonly isEstudiante = computed(() => this.formData().rol === 'Estudiante');
	readonly isProfesor = computed(() => rolPermiteEsTutor(this.formData().rol));
	readonly needsSalon = computed(() => rolRequiereSalon(this.formData().rol));

	get rolValue(): string | undefined {
		return this.formData().rol;
	}

	readonly gradosOptions = computed(() => computeGradosOptions(this.salones()));

	readonly seccionesOptions = computed(() =>
		computeSeccionesOptions(this.salones(), this._gradoSeleccionado()),
	);

	readonly ayudaSeccion = computed(() =>
		this.ofreceMatricula() && !this.isEditing()
			? 'Opcional. Si asigna un salón, al guardar se le ofrecerá generar su matrícula e inscripción.'
			: 'Opcional: Asigne un salón al estudiante',
	);

	// Salones ya asignados al profesor — enriquecidos con nombre
	readonly salonesAsignados = computed(() =>
		computeSalonesAsignados(this.formData().salones ?? [], this.salones()),
	);

	// Matriz grado × sección (profesor): cada celda es un salón asignable con un clic
	readonly salonesMatriz = computed(() =>
		computeSalonesMatriz(this.salones(), this.formData().salones ?? []),
	);

	// Niveles plegables: por defecto abiertos solo los que ya tienen salones; un clic del usuario manda
	private readonly nivelesOverride = signal<Record<string, boolean>>({});

	isNivelAbierto(nivel: SalonNivelView): boolean {
		return this.nivelesOverride()[nivel.key] ?? nivel.total > 0;
	}

	toggleNivel(nivel: SalonNivelView): void {
		const abierto = this.isNivelAbierto(nivel);
		this.nivelesOverride.update((o) => ({ ...o, [nivel.key]: !abierto }));
	}

	// Solo los salones Flexibles (verano) permiten elegir si el profesor es tutor
	readonly salonesFlexibles = computed(() => this.salonesAsignados().filter((s) => s.modo === 'Flexible'));
	// #endregion

	// #region Computed — opciones de sede
	readonly sedeOptions = computed(() =>
		this.sedes().map((s) => ({ label: s.nombre, value: s.id })),
	);

	// Auto-selecciona la única sede disponible cuando el form no tiene sede asignada aún
	private readonly _autoSelectSedeUnica = effect(() => {
		const sedes = this.sedes();
		if (sedes.length !== 1) return;
		if (this.formData().sedeId != null) return;
		this.fieldChange.emit({ field: 'sedeId', value: sedes[0].id });
	});
	// #endregion

	// #region Computed — ProfesorCurso (sección "Cursos que dicta")

	/** Visible si el profesor tiene salones que NO son TutorPleno (PorCurso o Flexible/Verano). */
	readonly showCursosSection = computed(() => {
		if (!this.isProfesor() || !this.isEditing()) return false;
		const asignaciones = this.formData().salones ?? [];
		const allSalones = this.salones();
		return asignaciones.some((a) => {
			const salon = allSalones.find((s) => s.salonId === a.salonId);
			return salon && resolveModoAsignacion(salon.gradoOrden, salon.seccion) !== 'TutorPleno';
		});
	});

	/** IDs de grados no-TutorPleno del profesor (para filtrar cursos disponibles). */
	private readonly gradosPorCurso = computed(() => {
		const asignaciones = this.formData().salones ?? [];
		const allSalones = this.salones();
		const gradoIds = new Set<number>();
		for (const a of asignaciones) {
			const salon = allSalones.find((s) => s.salonId === a.salonId);
			if (salon && resolveModoAsignacion(salon.gradoOrden, salon.seccion) !== 'TutorPleno') {
				gradoIds.add(salon.gradoId);
			}
		}
		return gradoIds;
	});

	/** Cursos disponibles filtrados por los grados PorCurso del profesor, excluyendo ya asignados. */
	readonly cursosOptions = computed(() => {
		const gradoIds = this.gradosPorCurso();
		const asignados = new Set(this.profesorCursos().map((c) => c.cursoId));
		return this.cursosDisponibles()
			.filter((c) => c.estado && c.grados.some((g) => gradoIds.has(g.id)))
			.filter((c) => !asignados.has(c.id))
			.map((c) => ({ label: c.nombre, value: c.id }));
	});

	// Si el profesor deja de tener salones Por curso, el paso "cursos" desaparece: volver a salones
	readonly stepActual = computed(() => (this.showCursosSection() ? this.asignacionStep() : 'salones'));

	// Cursos seleccionados en el multi-select para agregar
	readonly _cursosSeleccionados = signal<number[]>([]);
	// #endregion

	// #region Event handlers
	onTabChange(value: unknown): void {
		this.activeFormTab.set(value as string);
	}

	onVisibleChange(visible: boolean): void {
		if (!visible) {
			this.activeFormTab.set('datos');
			this.asignacionStep.set('salones');
			this.nivelesOverride.set({});
		}
		this.visibleChange.emit(visible);
	}

	onFieldChange(field: string, value: unknown): void {
		this.fieldChange.emit({ field, value });
	}

	onGradoChange(grado: string | null): void {
		this._gradoSeleccionado.set(grado);
		this._salonElegidoId.set(null);
		// Para Estudiante, limpiar salonId
		if (this.isEstudiante()) {
			this.fieldChange.emit({ field: 'salonId', value: undefined });
			this.fieldChange.emit({ field: 'grado', value: undefined });
			this.fieldChange.emit({ field: 'seccion', value: undefined });
		}
	}

	onSeccionChange(salonId: number | null): void {
		this._salonElegidoId.set(salonId);
		const salon = this.salones().find((s) => s.salonId === salonId);

		// Para Estudiante, asignar directamente salonId
		if (this.isEstudiante()) {
			if (salon) {
				this.fieldChange.emit({ field: 'salonId', value: salon.salonId });
				this.fieldChange.emit({ field: 'grado', value: salon.grado });
				this.fieldChange.emit({ field: 'seccion', value: salon.seccion });
			} else {
				this.fieldChange.emit({ field: 'salonId', value: undefined });
				this.fieldChange.emit({ field: 'grado', value: undefined });
				this.fieldChange.emit({ field: 'seccion', value: undefined });
			}
		}
		// Para Profesor, no hacer nada aquí — se agrega via "Agregar"
	}

	// Marca o desmarca un salón en la matriz del profesor
	onToggleSalon(salonId: number): void {
		const current = this.formData().salones ?? [];
		if (current.some((s) => s.salonId === salonId)) {
			this.onRemoverSalon(salonId);
			return;
		}

		const salon = this.salones().find((s) => s.salonId === salonId);
		if (!salon) return;

		// En modo tutor pleno, la asignación siempre queda marcada como Tutor (INV-AS06)
		const esTutor = resolveModoAsignacion(salon.gradoOrden, salon.seccion) === 'TutorPleno';
		// Fija el nivel abierto para que no se pliegue solo al cambiar su conteo
		const nivel = detectarNivel(salon.grado);
		if (nivel) this.nivelesOverride.update((o) => ({ ...o, [nivel.toLowerCase()]: true }));
		const newSalones: SalonAsignacion[] = [...current, { salonId, esTutor }];
		this.fieldChange.emit({ field: 'salones', value: newSalones });
	}

	// Remover salón de la lista del profesor
	onRemoverSalon(salonId: number): void {
		const current = this.formData().salones ?? [];
		const newSalones = current.filter((s) => s.salonId !== salonId);
		this.fieldChange.emit({ field: 'salones', value: newSalones.length > 0 ? newSalones : undefined });
	}

	// Toggle tutor de un salón en la lista del profesor (solo aplica en modo Flexible — TutorPleno y PorCurso no muestran el control)
	onToggleTutor(salonId: number, esTutor: boolean): void {
		const current = this.formData().salones ?? [];
		const newSalones = current.map((s) =>
			s.salonId === salonId ? { ...s, esTutor } : s,
		);
		this.fieldChange.emit({ field: 'salones', value: newSalones });
	}

	// Sync grado/sección local cuando cambia formData.salonId (al abrir edición de estudiante)
	private readonly _syncGradoSeccion = effect(() => {
		const formData = this.formData();
		const salonId = formData.salonId;
		const salones = this.salones();

		if (salonId && salones.length > 0) {
			const salon = salones.find((s) => s.salonId === salonId);
			if (salon) {
				this._gradoSeleccionado.set(salon.grado);
				this._salonElegidoId.set(salon.salonId);

				if (formData.grado !== salon.grado) {
					this.fieldChange.emit({ field: 'grado', value: salon.grado });
				}
				if (formData.seccion !== salon.seccion) {
					this.fieldChange.emit({ field: 'seccion', value: salon.seccion });
				}
			}
		} else if (formData.grado && !this.isProfesor()) {
			this._gradoSeleccionado.set(formData.grado ?? null);
			this._salonElegidoId.set(null);
		}
	});

	// ProfesorCurso handlers
	onAgregarCursos(): void {
		const ids = this._cursosSeleccionados();
		if (ids.length === 0) return;
		this.asignarCursos.emit(ids);
		this._cursosSeleccionados.set([]);
	}

	onDesasignarCurso(profesorCursoId: number): void {
		this.desasignarCurso.emit(profesorCursoId);
	}

	onSave(): void {
		this.save.emit();
	}

	onCancel(): void {
		this.cancelDialog.emit();
	}
	// #endregion
}
