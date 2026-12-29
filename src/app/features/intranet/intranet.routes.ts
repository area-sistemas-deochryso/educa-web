/* eslint-disable max-lines -- Razón: archivo central de rutas de la intranet; crece linealmente con cada feature nuevo registrado y cada spread condicional por feature flag. Fraccionarlo (ej: `intranet-admin.routes.ts`) es un refactor transversal y se posterga como deuda técnica menor. */
// #region Imports
import { Route, Routes } from '@angular/router';
import { authGuard, pendingChangesGuard, permissionsGuard, viewAsGateGuard } from '@core/guards';
import type { ViewAsRol } from '@core/services/view-as';

import { IntranetLayoutComponent } from '@intranet-shared/components/layout/intranet-layout';
import { environment } from '@config/environment';

import { sectionHubGuard } from './pages/section-hub/section-hub.access';
// #endregion

// #region "Ver como" (P92 F2)
/**
 * Tags every route in `routesArr` with `canActivate: [viewAsGateGuard]` and
 * `data.viewAsRol`, so an Administrador can't reach any page of the module
 * without first choosing a user of the matching role (decision #3). No-op
 * for real profesores/estudiantes — see `viewAsGateGuard`.
 */
function withViewAsGate(viewAsRol: ViewAsRol, routesArr: Route[]): Route[] {
	return routesArr.map((r) => ({
		...r,
		canActivate: [viewAsGateGuard, ...(r.canActivate ?? [])],
		data: { ...r.data, viewAsRol },
	}));
}
// #endregion

// #region Rutas por rol
const PROFESOR_ROUTES_RAW: Route[] = [
	{
		path: 'profesor/asistencia',
		loadComponent: () =>
			import('./pages/profesor/attendance/teacher-attendance.component').then(
				(m) => m.TeacherAttendanceComponent,
			),
		title: 'Intranet - Asistencia de mis cursos',
	},
	{
		path: 'profesor/calificaciones',
		loadComponent: () =>
			import('./pages/profesor/grades/profesor-calificaciones.component').then(
				(m) => m.TeacherGradesComponent,
			),
		title: 'Intranet - Calificaciones',
	},
	{
		path: 'profesor/cursos',
		loadComponent: () =>
			import('./pages/profesor/cursos/profesor-cursos.component').then(
				(m) => m.ProfesorCursosComponent,
			),
		title: 'Intranet - Mis Cursos (Profesor)',
	},
	{
		// Hub de curso (P105 D1): par (curso, salón) en el path, franja en `?horarioId=`.
		// Reusa la capability de la página de Cursos del profesor (`CURSOS_PROFESOR_PAGE_VIEW`):
		// el hub es la vista detallada de esa misma página, no una página independiente
		// (ver `.claude/reference/route-permission-sharing.md`, patrón "compartir").
		path: 'profesor/cursos/:cursoId/:salonId',
		loadComponent: () =>
			import('./pages/profesor/cursos/curso-hub/profesor-curso-hub.component').then(
				(m) => m.ProfesorCursoHubComponent,
			),
		title: 'Intranet - Curso (Profesor)',
		data: { permissionPath: 'intranet/profesor/cursos' },
		// Solo en el padre: salir del hub (menú, atrás, otra ruta) con asistencia sin guardar pregunta; cambiar de
		// pestaña no, porque las ediciones viven en un store que sobrevive entre pestañas.
		canDeactivate: [pendingChangesGuard],
		children: [
			// La pestaña es una ruta hija con URL propia; hereda el guard de "ver como" y el
			// `permissionPath` del padre. El redirect conserva el query (`horarioId`).
			{ path: '', pathMatch: 'full', redirectTo: 'contenido' },
			{
				path: 'contenido',
				loadComponent: () =>
					import('./pages/profesor/cursos/curso-hub/profesor-curso-hub-contenido.component').then(
						(m) => m.ProfesorCursoHubContenidoComponent,
					),
				title: 'Intranet - Contenido del Curso (Profesor)',
			},
			{
				path: 'calificaciones',
				loadComponent: () =>
					import('./pages/profesor/cursos/curso-hub/profesor-curso-hub-calificaciones.component').then(
						(m) => m.ProfesorCursoHubCalificacionesComponent,
					),
				title: 'Intranet - Calificaciones del Curso (Profesor)',
			},
			{
				path: 'asistencia',
				loadComponent: () =>
					import('./pages/profesor/cursos/curso-hub/profesor-curso-hub-asistencia.component').then(
						(m) => m.ProfesorCursoHubAsistenciaComponent,
					),
				title: 'Intranet - Asistencia del Curso (Profesor)',
			},
			// La pestaña Información se retiró (sus datos son chips del encabezado): se conserva la ruta para
			// los enlaces guardados. El redirect conserva el query (`horarioId`).
			{ path: 'informacion', pathMatch: 'full', redirectTo: 'contenido' },
			{
				path: 'salon',
				loadComponent: () =>
					import('./pages/profesor/cursos/curso-hub/profesor-curso-hub-salon.component').then(
						(m) => m.ProfesorCursoHubSalonComponent,
					),
				title: 'Intranet - Salón del Curso (Profesor)',
			},
		],
	},
	{
		path: 'profesor/final-salones',
		loadComponent: () =>
			import('./pages/profesor/final-classrooms/profesor-final-salones.component').then(
				(m) => m.TeacherFinalClassroomsComponent,
			),
		title: 'Intranet - Resumen de Salones',
	},
	{
		path: 'profesor/foro',
		loadComponent: () =>
			import('./pages/profesor/foro/profesor-foro.component').then(
				(m) => m.ProfesorForoComponent,
			),
		title: 'Intranet - Foro',
	},
	{
		path: 'profesor/horarios',
		loadComponent: () =>
			import('./pages/profesor/schedules/profesor-horarios.component').then(
				(m) => m.TeacherSchedulesComponent,
			),
		title: 'Intranet - Mi Horario (Profesor)',
	},
	{
		path: 'profesor/mensajeria',
		loadComponent: () =>
			import('./pages/profesor/mensajeria/profesor-mensajeria.component').then(
				(m) => m.ProfesorMensajeriaComponent,
			),
		title: 'Intranet - Mensajería (Profesor)',
	},
	{
		path: 'profesor/salones',
		loadComponent: () =>
			import('./pages/profesor/classrooms/profesor-salones.component').then(
				(m) => m.TeacherClassroomsComponent,
			),
		title: 'Intranet - Mis Salones (Profesor)',
	},
];
const PROFESOR_ROUTES: Route[] = withViewAsGate('Profesor', PROFESOR_ROUTES_RAW);

const ESTUDIANTE_ROUTES_RAW: Route[] = [
	{
		path: 'estudiante/asistencia',
		loadComponent: () =>
			import('./pages/estudiante/attendance/student-attendance.component').then(
				(m) => m.StudentAttendanceComponent,
			),
		title: 'Intranet - Asistencia por curso',
	},
	{
		path: 'estudiante/cursos',
		loadComponent: () =>
			import('./pages/estudiante/cursos/estudiante-cursos.component').then(
				(m) => m.EstudianteCursosComponent,
			),
		title: 'Intranet - Mis Cursos (Estudiante)',
	},
	{
		// Hub de curso (P105 D1): reusa `CURSOS_ESTUDIANTE_PAGE_API_VIEW` de la página de Cursos
		// del estudiante. Misma razón que el hub del profesor.
		path: 'estudiante/cursos/:cursoId/:salonId',
		loadComponent: () =>
			import('./pages/estudiante/cursos/curso-hub/estudiante-curso-hub.component').then(
				(m) => m.EstudianteCursoHubComponent,
			),
		title: 'Intranet - Curso (Estudiante)',
		data: { permissionPath: 'intranet/estudiante/cursos' },
		children: [
			// La pestaña es una ruta hija con URL propia; hereda el guard de "ver como" y el
			// `permissionPath` del padre. El redirect conserva el query (`horarioId`).
			{ path: '', pathMatch: 'full', redirectTo: 'contenido' },
			{
				path: 'contenido',
				loadComponent: () =>
					import('./pages/estudiante/cursos/curso-hub/estudiante-curso-hub-contenido.component').then(
						(m) => m.EstudianteCursoHubContenidoComponent,
					),
				title: 'Intranet - Contenido del Curso (Estudiante)',
			},
			{
				path: 'calificaciones',
				loadComponent: () =>
					import('./pages/estudiante/cursos/curso-hub/estudiante-curso-hub-calificaciones.component').then(
						(m) => m.EstudianteCursoHubCalificacionesComponent,
					),
				title: 'Intranet - Calificaciones del Curso (Estudiante)',
			},
			{
				path: 'asistencia',
				loadComponent: () =>
					import('./pages/estudiante/cursos/curso-hub/estudiante-curso-hub-asistencia.component').then(
						(m) => m.EstudianteCursoHubAsistenciaComponent,
					),
				title: 'Intranet - Asistencia del Curso (Estudiante)',
			},
			// Igual que en el hub del profesor: la ruta se conserva solo para enlaces guardados.
			{ path: 'informacion', pathMatch: 'full', redirectTo: 'contenido' },
			{
				path: 'salon',
				loadComponent: () =>
					import('./pages/estudiante/cursos/curso-hub/estudiante-curso-hub-salon.component').then(
						(m) => m.EstudianteCursoHubSalonComponent,
					),
				title: 'Intranet - Salón del Curso (Estudiante)',
			},
		],
	},
	{
		path: 'estudiante/foro',
		loadComponent: () =>
			import('./pages/estudiante/foro/estudiante-foro.component').then(
				(m) => m.EstudianteForoComponent,
			),
		title: 'Intranet - Anuncios',
	},
	{
		path: 'estudiante/horarios',
		loadComponent: () =>
			import('./pages/estudiante/schedules/estudiante-horarios.component').then(
				(m) => m.StudentSchedulesComponent,
			),
		title: 'Intranet - Mi Horario (Estudiante)',
	},
	{
		path: 'estudiante/mensajeria',
		loadComponent: () =>
			import('./pages/estudiante/mensajeria/estudiante-mensajeria.component').then(
				(m) => m.EstudianteMensajeriaComponent,
			),
		title: 'Intranet - Mensajería (Estudiante)',
	},
	{
		path: 'estudiante/notas',
		loadComponent: () =>
			import('./pages/estudiante/notas/estudiante-notas.component').then(
				(m) => m.EstudianteNotasComponent,
			),
		title: 'Intranet - Mis Calificaciones',
	},
	{
		path: 'estudiante/rendimiento',
		loadComponent: () =>
			import('./pages/estudiante/rendimiento/estudiante-rendimiento.component').then(
				(m) => m.EstudianteRendimientoComponent,
			),
		title: 'Intranet - Mi Rendimiento',
	},
	{
		path: 'estudiante/salones',
		loadComponent: () =>
			import('./pages/estudiante/classrooms/estudiante-salones.component').then(
				(m) => m.StudentClassroomsComponent,
			),
		title: 'Intranet - Mis Salones (Estudiante)',
	},
	{
		// Página independiente con capability propia (`PAGOS_ESTUDIANTE_PAGE_API_VIEW`, solo Estudiante, INV-PG17/INV-PG18):
		// su `CAP_Ruta` es esta misma ruta, sin `permissionPath` compartido.
		path: 'estudiante/mis-pagos',
		loadComponent: () =>
			import('./pages/estudiante/mis-pagos/estudiante-mis-pagos.component').then(
				(m) => m.EstudianteMisPagosComponent,
			),
		title: 'Intranet - Mis Pagos',
	},
];
const ESTUDIANTE_ROUTES: Route[] = withViewAsGate('Estudiante', ESTUDIANTE_ROUTES_RAW);
// #endregion

// #region Rutas con feature flags
/**
 * Rutas de roles activas según environment.features.
 * El flag permite despliegue gradual; ambas son true en producción.
 */
const roleFeatureRoutes: Route[] = [
	...(environment.features.profesor ? PROFESOR_ROUTES : []),
	...(environment.features.estudiante ? ESTUDIANTE_ROUTES : []),
];

/**
 * Rutas experimentales o en desarrollo activo.
 * Por defecto false en producción hasta que estén listas.
 */
const experimentalRoutes: Route[] = [
	...(environment.features.horarios
		? [
				{
					path: 'horarios',
					loadComponent: () =>
						import('./pages/cross-role/schedule-component/schedule.component').then(
							(m) => m.ScheduleComponent,
						),
					title: 'Intranet - Horarios',
				},
			]
		: []),
	...(environment.features.calendario
		? [
				{
					path: 'calendario',
					loadComponent: () =>
						import('./pages/cross-role/calendary-component/calendary.component').then(
							(m) => m.CalendaryComponent,
						),
					title: 'Intranet - Calendario',
				},
			]
		: []),
	...(environment.features.videoconferencias
		? [
				{
					path: 'videoconferencias',
					loadComponent: () =>
						import('./pages/cross-role/videoconferencias').then(
							(m) => m.VideoconferenciasRolComponent,
						),
					title: 'Intranet - Videoconferencias',
				},
			]
		: []),
	...(environment.features.campusNavigation
		? [
				{
					path: 'admin/campus',
					loadComponent: () =>
						import('./pages/admin/campus').then((m) => m.CampusComponent),
					title: 'Intranet - Editor de Campus',
				},
				// Navegación de campus NO es una ruta independiente —
				// se embebe directamente en EstudianteSalonDialog y SalonEstudiantesDialog
				// vía el mismo feature flag (campusNavigation)
			]
		: []),
	...(environment.features.ctestK6
		? [
				{
					path: 'ctest-k6',
					loadComponent: () =>
						import('./pages/cross-role/ctest-k6').then((m) => m.CTestK6Component),
					title: 'Intranet - Prueba k6',
				},
			]
		: []),
	// P107 F1: entorno de desarrollo orientado a pruebas. Gateado solo por environment.debug
	// (swap build-time vía fileReplacements) — NO isDevMode(), roto en Angular 22 + esbuild
	// (ver reference/debug.md).
	...(environment.debug.testTools
		? [
				{
					path: 'herramientas-prueba',
					loadComponent: () =>
						import('./pages/cross-role/test-tools').then((m) => m.TestToolsComponent),
					title: 'Intranet - Herramientas de prueba',
				},
			]
		: []),
	...(environment.features.runtimeHealth
		? [
				{
					path: 'admin/sistema/runtime-health',
					loadComponent: () =>
						import('./pages/admin/sistema/runtime-health/runtime-health.component').then(
							(m) => m.RuntimeHealthPageComponent,
						),
					title: 'Intranet - Salud del runtime',
				},
			]
		: []),
	...(environment.features.dbDiagnostics
		? [
				{
					path: 'admin/sistema/db-diagnostics',
					loadComponent: () =>
						import('./pages/admin/sistema/diagnostico-db/diagnostico-db.component').then(
							(m) => m.DiagnosticoDbPageComponent,
						),
					title: 'Intranet - Diagnóstico de base de datos',
				},
			]
		: []),
];

/**
 * Redirects de las 7 URLs antiguas del submódulo "Monitoreo" hacia su nueva
 * ubicación bajo `/admin/monitoreo`. Conservan bookmarks, deep-links externos
 * (correos, Slack, Plan 32) y referencias en histórico.
 *
 * Plan 35 — Rediseño UX/UI Monitoreo, 2026-04-27.
 */
const MONITOREO_LEGACY_REDIRECTS: Route[] = [
	{ path: 'admin/email-outbox', redirectTo: 'admin/monitoreo/correos/bandeja', pathMatch: 'full' },
	{
		path: 'admin/email-outbox/dashboard-dia',
		redirectTo: 'admin/monitoreo/correos/dashboard',
		pathMatch: 'full',
	},
	{
		path: 'admin/email-outbox/diagnostico',
		redirectTo: 'admin/monitoreo/correos/diagnostico',
		pathMatch: 'full',
	},
	{
		path: 'admin/auditoria-correos',
		redirectTo: 'admin/monitoreo/correos/auditoria',
		pathMatch: 'full',
	},
	{
		path: 'admin/trazabilidad-errores',
		redirectTo: 'admin/monitoreo/incidencias/errores',
		pathMatch: 'full',
	},
	{
		path: 'admin/reportes-usuario',
		redirectTo: 'admin/monitoreo/incidencias/reportes',
		pathMatch: 'full',
	},
	{
		path: 'admin/rate-limit-events',
		redirectTo: 'admin/monitoreo/seguridad/rate-limit',
		pathMatch: 'full',
	},
];
// #endregion

export const INTRANET_ROUTES: Routes = [
	{
		path: 'login',
		loadComponent: () => import('./pages/login').then((m) => m.LoginIntranetComponent),
		title: 'Intranet - Iniciar Sesión',
	},
	{
		path: '',
		component: IntranetLayoutComponent,
		canActivate: [authGuard],
		canActivateChild: [authGuard, permissionsGuard],
		children: [
			// #region Shared
			{
				path: '',
				loadComponent: () =>
					import('./pages/cross-role/home-component/home.component').then(
						(m) => m.HomeComponent,
					),
				title: 'Intranet - Inicio',
			},
			{
				path: 'asistencia',
				loadComponent: () =>
					import('./pages/cross-role/attendance-component/attendance.component').then(
						(m) => m.AttendanceComponent,
					),
				title: 'Intranet - Asistencias',
			},
			{
				// Bandeja de aprobación de justificaciones de inasistencia (Plan 101 F4).
				// Cross-role (Profesor + roles administrativos), scoping resuelto server-side
				// — ver decisión en brief 559. CAP_Ruta seedeada en Educa.API chat 560.
				path: 'justificacion-asistencia',
				loadComponent: () =>
					import(
						'./pages/cross-role/justificacion-asistencia-bandeja-component/justificacion-asistencia-bandeja.component'
					).then((m) => m.JustificacionAsistenciaBandejaComponent),
				title: 'Intranet - Justificaciones de inasistencia',
			},
			{
				// Panel de ayuda (xrepo-panel-ayuda-intranet F4) — visible a todo usuario
				// logueado, sin gate de capability propio: el `permissionPath` apunta al
				// mismo path que Home ('intranet'), que la capability genérica `INTRANET`
				// ya concede a todos los roles. Ver brief 479 § DECISIONES YA TOMADAS.
				path: 'ayuda',
				loadComponent: () =>
					import('./pages/cross-role/ayuda/ayuda-shell.component').then(
						(m) => m.AyudaShellComponent,
					),
				loadChildren: () => import('./pages/cross-role/ayuda/ayuda.routes').then((m) => m.default),
				data: { permissionPath: 'intranet' },
				title: 'Intranet - Ayuda',
			},
			// #endregion

			// #region Por rol (profesor / estudiante)
			...roleFeatureRoutes,
			// #endregion

			// #region Admin
			...experimentalRoutes,
			{
				// P92 F2 (brief 499) — gate de selección de usuario para "ver como".
				// `permissionPath: 'intranet'` reusa la capability genérica ya
				// concedida a todo rol logueado (mismo truco que la ruta 'ayuda',
				// ver comentario más abajo) — el gate real de "quién puede ver como
				// quién" vive en el backend (`ADMIN_VER_COMO`, F1 brief 498), esta
				// ruta solo redirige a quien no sea Administrador (ver
				// `ViewAsGateComponent.ngOnInit`).
				path: 'ver-como/:rol',
				loadComponent: () =>
					import('./pages/admin/view-as-gate').then((m) => m.ViewAsGateComponent),
				data: { permissionPath: 'intranet' },
				title: 'Intranet - Ver como',
			},
			{
				// Hub genérico de sección (`hub/:modulo/:grupo`, dirigido por MENU_ITEMS). Sin `CAP_Ruta` propia:
				// `permissionPath: 'intranet'` (capability genérica que tiene todo rol logueado) solo deja pasar a
				// `permissionsGuard`; la autorización real la decide `sectionHubGuard` (≥1 página accesible del grupo).
				path: 'hub/:modulo/:grupo',
				canActivate: [sectionHubGuard],
				loadComponent: () => import('./pages/section-hub').then((m) => m.SectionHubComponent),
				data: { permissionPath: 'intranet' },
				title: 'Intranet - Sección',
			},
			{
				// Hub del área Permisos + Catálogo (antes pestaña de Roles): no tienen `CAP_Ruta`
				// propia; reusan la de Roles (`PERMISOS_ROL_API_MANAGE`) por ser vistas del mismo
				// administrador de permisos (ver `reference/route-permission-sharing.md`).
				path: 'admin/permisos',
				pathMatch: 'full' as const,
				loadComponent: () => import('./pages/admin/permisos-hub').then((m) => m.PermisosHubComponent),
				data: { permissionPath: 'intranet/admin/permisos/roles' },
				title: 'Intranet - Permisos',
			},
			{
				path: 'admin/permisos/catalogo',
				loadComponent: () =>
					import('./pages/admin/permisos-catalogo').then((m) => m.PermisosCatalogoComponent),
				data: { permissionPath: 'intranet/admin/permisos/roles' },
				title: 'Intranet - Catálogo de Capabilities',
			},
			{
				path: 'admin/permisos/roles',
				loadComponent: () =>
					import('./pages/admin/permissions-roles').then((m) => m.PermissionsRolesComponent),
				title: 'Intranet - Permisos por Rol',
				canDeactivate: [pendingChangesGuard],
			},
			{
				path: 'admin/permisos/usuarios',
				loadComponent: () =>
					import('./pages/admin/permissions-users').then(
						(m) => m.PermissionsUsersComponent,
					),
				title: 'Intranet - Permisos por Usuario',
				canDeactivate: [pendingChangesGuard],
			},
			{
				// Debe ir antes de cualquier ruta que capture `admin/usuarios/:algo`.
				// Misma `CAP_Ruta` que el Directorio (sin seed nuevo).
				path: 'admin/usuarios/calidad',
				loadComponent: () =>
					import('./pages/admin/users/calidad').then((m) => m.PersonasCalidadComponent),
				data: { permissionPath: 'intranet/admin/usuarios' },
				title: 'Intranet - Calidad de datos',
			},
			{
				path: 'admin/usuarios',
				loadComponent: () =>
					import('./pages/admin/users').then((m) => m.UsersComponent),
				title: 'Intranet - Administración de Usuarios',
			},
			{
				// Panel de ayuda — administración de FAQ (xrepo-panel-ayuda-intranet F7b,
				// brief 483). Ruta debe coincidir con la capability `AYUDA_FAQ_API_MANAGE`
				// seed en `Educa.API/Migrations/Manual/20260724_CreateFaqWizardTables.sql`
				// ('intranet/admin/ayuda/faq').
				path: 'admin/ayuda/faq',
				loadComponent: () =>
					import('./pages/admin/ayuda-faq').then((m) => m.AyudaFaqAdminComponent),
				title: 'Intranet - Ayuda: Gestión de FAQ',
			},
			{
				// Panel del modo informativo — administración del contenido explicativo
				// (plan xrepo-96 F3, brief 525). Ruta debe coincidir con la capability
				// `EXPLICACIONES_API_MANAGE` seed en
				// `Educa.API/Migrations/Manual/20260805_CreateExplicacionesTable.sql`
				// ('intranet/admin/explicaciones'). Panel propio, separado del de FAQ.
				path: 'admin/explicaciones',
				loadComponent: () =>
					import('./pages/admin/explicaciones').then((m) => m.ExplicacionesAdminComponent),
				title: 'Intranet - Admin: Modo informativo',
			},
			{
				path: 'admin/cursos',
				loadComponent: () =>
					import('./pages/admin/cursos').then((m) => m.CursosComponent),
				title: 'Intranet - Administración de Cursos',
			},
			{
				path: 'admin/horarios',
				loadComponent: () =>
					import('./pages/admin/schedules').then((m) => m.SchedulesComponent),
				title: 'Intranet - Gestión de Horarios',
			},
			{
				path: 'admin/salones',
				loadComponent: () =>
					import('./pages/admin/classrooms').then((m) => m.ClassroomsAdminComponent),
				title: 'Intranet - Gestión de Salones',
			},
			// B1 (Opción B) — mismo mecanismo que `admin/ayuda/tickets`: shell con `data.permissionPath`
			// + `loadChildren` a rutas hijas reales (`gestion`/`reportes`/`panel`), reemplazando el
			// patrón previo de tabs por queryParam (`.claude/reference/route-permission-sharing.md`).
			{
				path: 'admin/asistencias',
				loadComponent: () =>
					import('./pages/admin/attendances').then((m) => m.AttendancesShellComponent),
				loadChildren: () =>
					import('./pages/admin/attendances/attendances.routes').then((m) => m.default),
				data: { permissionPath: 'intranet/admin/asistencias' },
				title: 'Intranet - Gestión de Asistencias',
			},
			// xrepo-119 F5a — Pagos y cobranza. Mismo mecanismo que `admin/asistencias`: shell con
			// `data.permissionPath` y rutas hijas reales. `PAGOS_API_MANAGE` debe tener `CAP_Ruta` = 'intranet/admin/pagos'
			// (SQL manual; el seed de F2 la dejó en NULL a propósito).
			{
				path: 'admin/pagos',
				loadComponent: () => import('./pages/admin/pagos').then((m) => m.PagosShellComponent),
				loadChildren: () => import('./pages/admin/pagos/pagos.routes').then((m) => m.default),
				data: { permissionPath: 'intranet/admin/pagos' },
				title: 'Intranet - Pagos',
			},
			// Módulo Matrícula (ficha de inscripción y su proceso, separado de Pagos). Reusa por ahora la capability
			// `PAGOS_API_MANAGE` declarando el MISMO `permissionPath` que Pagos (una capability propia queda para después).
			{
				path: 'admin/matricula',
				loadComponent: () => import('./pages/admin/matricula').then((m) => m.MatriculaShellComponent),
				loadChildren: () => import('./pages/admin/matricula/matricula.routes').then((m) => m.default),
				data: { permissionPath: 'intranet/admin/pagos' },
				title: 'Intranet - Matrícula',
			},
			{
				// P91 F2 (brief 495) — gateado por `RENDIMIENTO_ADMIN_PAGE_VIEW` (capability de página,
				// separada de `REPORTES_RENDIMIENTO` que valida el endpoint). Ver
				// `intranet-menu.config.ts` y migración manual `20260727_AddAdminRendimientoCapability.sql`.
				path: 'admin/rendimiento',
				loadComponent: () =>
					import('./pages/admin/admin-rendimiento').then((m) => m.AdminRendimientoComponent),
				title: 'Intranet - Rendimiento Institucional',
			},
			{
				path: 'admin/permisos-salud',
				loadComponent: () =>
					import('./pages/admin/health-permissions/admin-health-permissions.component').then(
						(m) => m.AdminHealthPermissionsComponent,
					),
				title: 'Intranet - Permisos de Salud',
			},
			{
				path: 'admin/eventos-calendario',
				loadComponent: () =>
					import('./pages/admin/events-calendar').then(
						(m) => m.EventsCalendarComponent,
					),
				title: 'Intranet - Gestión de Eventos',
			},
			{
				path: 'admin/notificaciones',
				loadComponent: () =>
					import('./pages/admin/notificaciones-admin').then(
						(m) => m.NotificacionesAdminComponent,
					),
				title: 'Intranet - Gestión de Notificaciones',
			},
			{
				path: 'admin/registro-vistas',
				redirectTo: 'admin/permisos/roles',
				pathMatch: 'full' as const,
			},
			// xrepo-panel-ayuda-intranet F7b — bandeja de tickets + catálogo de tipos, contraparte
			// admin de la sección Ticket pública (F5, `intranet/ayuda`). Piloto de la convención
			// `data.permissionPath` (ver `.claude/reference/route-permission-sharing.md`): las 2
			// rutas hijas reales (`bandeja`/`tipos`) heredan la autorización de este shell — mismo
			// mecanismo que `ayuda` arriba — reusando la ÚNICA `CAP_Ruta` seedeada para
			// `AYUDA_TICKET_API_MANAGE` (`intranet/admin/ayuda/tickets`) sin pedir un segundo seed
			// en Educa.API. Reemplaza el patrón previo de tabs por queryParam.
			{
				path: 'admin/ayuda/tickets',
				loadComponent: () =>
					import('./pages/admin/ayuda-tickets/ticket-admin/ticket-admin.component').then(
						(m) => m.TicketAdminShellComponent,
					),
				loadChildren: () =>
					import('./pages/admin/ayuda-tickets/ticket-admin.routes').then((m) => m.default),
				data: { permissionPath: 'intranet/admin/ayuda/tickets' },
				title: 'Intranet - Tickets de soporte',
			},
			// Plan 35 — Submódulo "Monitoreo" reagrupado en hub + 3 dominios.
			// Las 7 rutas viejas (email-outbox, trazabilidad-errores, reportes-usuario,
			// rate-limit-events, auditoria-correos, dashboard-dia, diagnostico) viven ahora
			// dentro de `admin/monitoreo` con shells. Los redirects abajo conservan URLs viejas.
			{
				path: 'admin/monitoreo',
				loadChildren: () =>
					import('./pages/admin/monitoreo/monitoreo.routes').then((m) => m.default),
			},
			...MONITOREO_LEGACY_REDIRECTS,
			{
				// Plan 41 F5 (brief 720) — búsqueda full-text de correlation ids.
				// Ruta literal, debe listarse antes de `:id` para que el routing la
				// resuelva por precedencia (segmento literal > parámetro). Reusa el
				// mismo permissionPath que el hub de detalle — misma capability BE
				// (CORRELATION_LOGS) — sin necesidad de sembrar un CAP_Ruta nuevo.
				path: 'admin/correlation/buscar',
				loadComponent: () =>
					import('./pages/admin/correlation/search').then((m) => m.CorrelationSearchComponent),
				data: { permissionPath: 'intranet/admin/monitoreo/incidencias/errores' },
				title: 'Intranet - Buscar correlación',
			},
			{
				// Plan 32 Chat 4 — Hub central que cruza los 4 tipos de telemetría que
				// comparten un correlation id. Deep-link only (sin entrada de menú).
				// Reusa el permiso de error-logs vía data.permissionPath porque la ruta
				// con :id nunca matchea exact en vistasPermitidas.
				path: 'admin/correlation/:id',
				loadComponent: () =>
					import('./pages/admin/correlation').then((m) => m.CorrelationComponent),
				data: { permissionPath: 'intranet/admin/monitoreo/incidencias/errores' },
				title: 'Intranet - Eventos correlacionados',
			},
			// #endregion
		],
	},
];
