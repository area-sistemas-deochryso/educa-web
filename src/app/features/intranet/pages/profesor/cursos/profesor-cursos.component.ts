import { Component, ChangeDetectionStrategy, inject, OnInit, computed, signal } from '@angular/core';
import { Router } from '@angular/router';
import { PageHeaderComponent, CursoPairCardComponent } from '@intranet-shared/components';
import { PluralizePipe } from '@intranet-shared/pipes';
import { buildCursoColorMap } from '@intranet-shared/config/curso-colors';
import { groupHorariosByPair, setupCursoHubLegacyRedirect } from '@intranet-shared/helpers';
import { ThemeService } from '@core/services/theme';
import { ProfesorFacade } from '../services/profesor.facade';
import { EduStateBlock, EduStatusChip } from '@edu-ui';
import { ProfesorCursosHorarioComponent } from './profesor-cursos-horario.component';
import {
	filtrarPorDia,
	opcionesDia,
	resumenCursos,
	progresoPar,
	textoMostrando,
	type DiaFiltro,
} from './profesor-cursos.logic';

@Component({
	selector: 'app-profesor-cursos',
	standalone: true,
	imports: [
		EduStateBlock,
		EduStatusChip,
		PageHeaderComponent,
		CursoPairCardComponent,
		ProfesorCursosHorarioComponent,
		PluralizePipe,
	],
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './profesor-cursos.component.html',
	styleUrl: './profesor-cursos.component.scss',
})
export class ProfesorCursosComponent implements OnInit {
	private readonly facade = inject(ProfesorFacade);
	private readonly theme = inject(ThemeService);
	private readonly router = inject(Router);

	readonly vm = this.facade.vm;

	/** Un fallo de carga sin datos previos es un error con reintento, nunca «no tienes cursos». */
	protected readonly fallo = computed(() => !!this.vm().error && this.vm().horarios.length === 0);

	protected readonly vista = signal<'tarjetas' | 'horario'>('tarjetas');
	protected readonly dia = signal<DiaFiltro>(null);
	private readonly grupos = computed(() => groupHorariosByPair(this.vm().horarios));
	protected readonly resumen = computed(() => resumenCursos(this.vm().horarios));
	protected readonly opciones = computed(() => opcionesDia(this.vm().horarios));
	protected readonly visibles = computed(() => filtrarPorDia(this.grupos(), this.dia()));
	protected readonly textoMostrando = computed(() =>
		textoMostrando(this.visibles().length, this.grupos().length, this.dia()),
	);
	protected readonly colorMap = computed(() => buildCursoColorMap(this.vm().horarios, this.theme.isDarkMode()));

	/** Los enlaces viejos `?horarioId=N` (antes abrían el modal) ahora redirigen al hub del par. */
	protected readonly legacyRedirect = setupCursoHubLegacyRedirect({
		rol: 'profesor',
		horarios: computed(() => this.vm().horarios),
		loading: computed(() => this.vm().loading),
		loadError: computed(() => this.vm().error),
	});

	ngOnInit(): void {
		this.facade.loadData();
	}

	protected reintentar(): void {
		this.facade.loadData();
	}

	protected readonly progreso = progresoPar;

	protected elegirVista(vista: 'tarjetas' | 'horario'): void {
		this.vista.set(vista);
	}

	protected elegirDia(dia: DiaFiltro): void {
		this.dia.set(dia);
	}
}
