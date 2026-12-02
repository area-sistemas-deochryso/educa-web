// #region Imports
import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs/operators';

import { PageHeaderComponent } from '@intranet-shared/components';
import { EduTab, EduTabs } from '@edu-ui';
// #endregion

interface ShellTab {
	value:
		| 'panel'
		| 'registrar'
		| 'meses-pagados'
		| 'estado-cuenta'
		| 'sin-dato'
		| 'fichas'
		| 'consistencia'
		| 'configurar-anio'
		| 'importar';
	label: string;
	icon: string;
}

/**
 * Las pestañas en dos grupos (T-05): «Operación» es la gestión diaria; «Configuración», lo que se prepara o se revisa
 * contra la configuración del año (consistencia entre matrícula y cargos, parámetros del año, importación). El
 * nombre y el reparto los decidió el usuario en el diseño de F12·F5 (2026-11-27). Qué ve cada rol no cambia: los
 * permisos viven en la ruta padre, no acá.
 */
const OPERACION: ShellTab[] = [
	{ value: 'panel', label: 'Panel de cobranza', icon: 'pi pi-chart-pie' },
	{ value: 'registrar', label: 'Registrar pago', icon: 'pi pi-plus-circle' },
	{ value: 'meses-pagados', label: 'Meses pagados', icon: 'pi pi-table' },
	{ value: 'estado-cuenta', label: 'Estado de cuenta', icon: 'pi pi-file' },
	{ value: 'sin-dato', label: 'Sin dato', icon: 'pi pi-question-circle' },
	{ value: 'fichas', label: 'Fichas', icon: 'pi pi-id-card' },
];

const CONFIGURACION: ShellTab[] = [
	{ value: 'consistencia', label: 'Consistencia', icon: 'pi pi-exclamation-triangle' },
	{ value: 'configurar-anio', label: 'Configurar año', icon: 'pi pi-cog' },
	{ value: 'importar', label: 'Importar', icon: 'pi pi-upload' },
];

interface ShellHeader {
	icon: string;
	title: string;
	subtitle: string;
}

/** Encabezado por pestaña. Es uno solo y vive en el shell (design-system B12); solo cambian sus textos. */
const HEADERS: Record<ShellTab['value'], ShellHeader> = {
	panel: {
		icon: 'pi pi-chart-pie',
		title: 'Panel de cobranza',
		subtitle: 'Cuántos alumnos están al día y cuánto dinero falta cobrar',
	},
	registrar: {
		icon: 'pi pi-plus-circle',
		title: 'Registrar pago',
		subtitle: 'Para anotar un pago hecho en el banco, por transferencia o en el colegio',
	},
	'meses-pagados': {
		icon: 'pi pi-table',
		title: 'Meses pagados',
		subtitle: 'Qué cuotas pagó cada alumno de un salón, a hoy o a un corte',
	},
	'estado-cuenta': {
		icon: 'pi pi-file',
		title: 'Estado de cuenta',
		subtitle: 'Todo lo que debe y lo que ha pagado un alumno, en un solo lugar',
	},
	'sin-dato': {
		icon: 'pi pi-question-circle',
		title: 'Sin dato',
		subtitle: 'Cargos que el sistema no sabe si se pagaron: no cuentan como deuda',
	},
	fichas: {
		icon: 'pi pi-id-card',
		title: 'Fichas de inscripción',
		subtitle: 'Los datos del postulante y su familia, copiados del papel, hasta que se promueva a estudiante',
	},
	consistencia: {
		icon: 'pi pi-exclamation-triangle',
		title: 'Consistencia',
		subtitle: 'Matriculados que no tienen cargos y cargos de alumnos que no están matriculados',
	},
	'configurar-anio': {
		icon: 'pi pi-cog',
		title: 'Configurar año',
		subtitle: 'Parámetros, montos y cronograma del año, y la generación de sus cargos',
	},
	importar: {
		icon: 'pi pi-upload',
		title: 'Importar',
		subtitle: 'Saldos, pagos anteriores y descuentos desde la plantilla de Excel',
	},
};

const HEADER_POR_DEFECTO = HEADERS.panel;

/**
 * Shell del módulo Pagos: rutas hijas reales por pestaña (mismo patrón que `AttendancesShellComponent`).
 * Todas heredan `permissionPath: 'intranet/admin/pagos'` desde `intranet.routes.ts`.
 */
@Component({
	selector: 'app-pagos-shell',
	standalone: true,
	imports: [RouterOutlet, EduTab, EduTabs, PageHeaderComponent],
	templateUrl: './pagos-shell.component.html',
	styles: `
		edu-tabs {
			display: block;
			margin-bottom: 1rem;
		}

		/*
		 * Dos grupos de pestañas en una sola tira (una sola tablist: la navegación por teclado recorre las 8).
		 * La tira parte en líneas en vez de desplazarse, así que ninguna pestaña queda cortada u oculta y la activa
		 * siempre se ve. Los rótulos y la línea de cada grupo se proyectan con ngProjectAs; no son pestañas.
		 * edu-tabs proyecta solo hijos directos, por eso el estilo de la tira va con ::ng-deep (igual que curso-hub).
		 */
		:host ::ng-deep .edu-tabs__list {
			flex-wrap: wrap;
			overflow: visible;
			border-bottom: 0;
		}

		:host ::ng-deep .edu-tabs__list > .grupo-rotulo {
			flex: 0 0 100%;
			padding: 0.5rem 0.25rem 0.125rem;
			font-size: 0.75rem;
			font-weight: 600;
			letter-spacing: 0.04em;
			text-transform: uppercase;
			color: var(--eduui-text-muted-color);
		}

		:host ::ng-deep .edu-tabs__list > .grupo-linea {
			flex: 0 0 100%;
			height: 1px;
			background: var(--eduui-content-border-color);
		}
	`,
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PagosShellComponent {
	private readonly route = inject(ActivatedRoute);
	private readonly router = inject(Router);

	readonly operacion = OPERACION;
	readonly configuracion = CONFIGURACION;

	/** La pestaña de la ruta vigente: cambia solo cuando una navegación termina. */
	private readonly routeTab = toSignal(
		this.router.events.pipe(
			filter((e) => e instanceof NavigationEnd),
			map(() => this.resolveActiveTab()),
		),
		{ initialValue: this.resolveActiveTab() },
	);

	/**
	 * La pestaña marcada. Sigue a la ruta, pero se adelanta al elegir otra (la tira ya la marcó): así, si la navegación
	 * se cancela («Quedarme» ante cambios sin guardar en «Configurar año»), volver a la de la ruta es un cambio que la
	 * tira ve.
	 */
	readonly activeTab = linkedSignal(() => this.routeTab());

	readonly header = computed(
		() => HEADERS[this.routeTab() as ShellTab['value']] ?? HEADER_POR_DEFECTO,
	);

	onTabChange(value: string | number | undefined): void {
		if (value === undefined) return;
		const revert = () => this.activeTab.set(this.routeTab());
		this.activeTab.set(String(value));
		void this.router.navigate([String(value)], { relativeTo: this.route }).then((navigated) => {
			if (!navigated) revert();
		}, revert);
	}

	private resolveActiveTab(): string {
		return this.route.firstChild?.snapshot?.url?.[0]?.path ?? 'panel';
	}
}
