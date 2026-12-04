import { darkenColor as darkenCursoColor } from '@intranet-shared/config/curso-colors';
import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import type {
  DiaSemana,
  EmptySlotClickEvent,
  HorarioWeeklyBlock,
} from '../../models/horario.interface';
import { DIAS_SEMANA } from '../../models/horario.interface';
import {
  ADMIN_PX_PER_HOUR,
  assignLanes,
  blockDensity,
  buildAxis,
  hasCollapsibleRuns,
  minutesToTime,
  placeBlock,
  type BlockDensity,
  type HourSegment,
} from '../../helpers/weekly-grid-layout.utils';
import { EduToggle, EduTooltip } from '@edu-ui';

// #region Types
/** Bloque listo para dibujar: posición vertical proporcional y columna paralela si se solapa. */
interface PlacedBlock {
  block: HorarioWeeklyBlock;
  /** Posición ya con el margen entre bloques descontado (lista para el style inline). */
  topPx: number;
  heightPx: number;
  left: string;
  width: string;
  density: BlockDensity;
}
// #endregion

/** Separación vertical (px por lado) entre bloques contiguos: 12:25–13:10 y 13:10–14:00 no se pegan. */
const BLOCK_GAP_Y = 1;
/** Separación horizontal (px por lado) respecto del borde de la columna y de bloques paralelos. */
const BLOCK_GAP_X = 2;

/** Clave de localStorage para la preferencia de compresión (por-navegador, no compartida con el store). */
const COMPRESS_PREF_KEY = 'educaweb.schedule-weekly-grid.compressEmptyHours';

@Component({
  selector: 'app-schedule-weekly-grid',
  standalone: true,
  imports: [FormsModule, EduTooltip, EduToggle],
  templateUrl: './schedule-weekly-grid.component.html',
  styleUrl: './schedule-weekly-grid.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScheduleWeeklyGridComponent {
  // #region Inputs / Outputs
  readonly blocks = input.required<HorarioWeeklyBlock[]>();
  readonly loading = input<boolean>(false);
  readonly isAdmin = input<boolean>(true);
  readonly contextSalonId = input<number | null>(null);

  readonly blockClick = output<number>();
  readonly emptySlotClick = output<EmptySlotClickEvent>();
  readonly editClick = output<number>();
  readonly viewDetailClick = output<number>();
  // #endregion

  // #region Estado
  readonly DIAS = DIAS_SEMANA.filter((d) => d.value <= 5);
  readonly pxPerHour = ADMIN_PX_PER_HOUR;

  /** Preferencia persistida: comprimir tramos de horas sin clases. */
  readonly compressEmptyHours = signal<boolean>(this.readCompressPref());

  /** Tramos colapsados que el usuario expandió manualmente (por minuto de inicio). */
  private readonly expandedRuns = signal<ReadonlySet<number>>(new Set<number>());
  // #endregion

  // #region Eje y posicionamiento
  /** Solo los bloques de lunes a viernes cuentan para el eje (son los únicos que se dibujan). */
  private readonly visibleBlocks = computed(() =>
    this.blocks().filter((b) => this.DIAS.some((d) => d.value === b.dia)),
  );

  readonly axis = computed(() =>
    buildAxis(this.visibleBlocks(), {
      compress: this.compressEmptyHours(),
      expanded: this.expandedRuns(),
      pxPerHour: this.pxPerHour,
    }),
  );

  readonly hourSegments = computed<HourSegment[]>(() =>
    this.axis().segments.filter((s): s is HourSegment => s.kind === 'hour'),
  );

  readonly collapsedSegments = computed(() => this.axis().segments.filter((s) => s.kind === 'collapsed'));

  readonly axisEndLabel = computed(() => minutesToTime(this.axis().endMinutes));

  readonly hasCompressibleGaps = computed(() => hasCollapsibleRuns(this.visibleBlocks()));

  readonly placedBlocksByDay = computed<Map<number, PlacedBlock[]>>(() => {
    const axis = this.axis();
    const byDay = new Map<number, HorarioWeeklyBlock[]>();
    for (const block of this.visibleBlocks()) {
      const list = byDay.get(block.dia);
      if (list) list.push(block);
      else byDay.set(block.dia, [block]);
    }

    const result = new Map<number, PlacedBlock[]>();
    for (const [dia, dayBlocks] of byDay) {
      const lanes = assignLanes(dayBlocks);
      result.set(
        dia,
        dayBlocks.map((block) => {
          const { topPx, heightPx } = placeBlock(block, axis, this.pxPerHour);
          const { lane, laneCount } = lanes.get(block) ?? { lane: 0, laneCount: 1 };
          const leftPct = (lane / laneCount) * 100;
          const widthPct = 100 / laneCount;
          return {
            block,
            topPx: topPx + BLOCK_GAP_Y,
            heightPx: Math.max(heightPx - 2 * BLOCK_GAP_Y, 0),
            left: `calc(${leftPct}% + ${BLOCK_GAP_X}px)`,
            width: `calc(${widthPct}% - ${2 * BLOCK_GAP_X}px)`,
            density: blockDensity(heightPx),
          };
        }),
      );
    }
    return result;
  });

  placedBlocksFor(dia: number): PlacedBlock[] {
    return this.placedBlocksByDay().get(dia) ?? [];
  }

  /** true si el día no tiene bloques (columna completa vacía). */
  isDayEmpty(dia: number): boolean {
    return !this.blocks().some((block) => block.dia === dia);
  }
  // #endregion

  // #region Compresión
  onToggleCompress(value: boolean): void {
    this.compressEmptyHours.set(value);
    this.expandedRuns.set(new Set<number>());
    this.writeCompressPref(value);
  }

  /** Expande in-place un tramo colapsado sin desactivar la compresión global. */
  expandRun(startMinutes: number): void {
    const next = new Set(this.expandedRuns());
    next.add(startMinutes);
    this.expandedRuns.set(next);
  }

  private readCompressPref(): boolean {
    try {
      return globalThis.localStorage?.getItem(COMPRESS_PREF_KEY) === 'true';
    } catch {
      return false;
    }
  }

  private writeCompressPref(value: boolean): void {
    try {
      globalThis.localStorage?.setItem(COMPRESS_PREF_KEY, String(value));
    } catch {
      // localStorage no disponible (modo privado / SSR): la preferencia queda solo en memoria.
    }
  }
  // #endregion

  // #region Estado del bloque
  hasNoProfesor(block: HorarioWeeklyBlock): boolean {
    return block.horario.profesorId === null;
  }

  hasNoEstudiantes(block: HorarioWeeklyBlock): boolean {
    return block.horario.cantidadEstudiantes === 0;
  }

  hasConflict(block: HorarioWeeklyBlock): boolean {
    const status = block.horario.validationStatus;
    return status === 'conflict' || status === 'conflict_incomplete';
  }

  getBlockTooltip(block: HorarioWeeklyBlock): string {
    const h = block.horario;
    const lines = [
      h.cursoNombre,
      `${h.horaInicio} - ${h.horaFin}`,
      `Salón: ${h.salonDescripcion}`];
    if (h.profesorNombreCompleto) {
      lines.push(`Profesor: ${h.profesorNombreCompleto}`);
    } else {
      lines.push('⚠ Sin profesor asignado');
    }
    if (h.cantidadEstudiantes > 0) {
      lines.push(`${h.cantidadEstudiantes} estudiantes`);
    } else {
      lines.push('⚠ Sin estudiantes asignados');
    }
    if (this.hasConflict(block)) {
      lines.push('⚠ Conflicto de horario (cruce de salón o profesor)');
    }
    return lines.join('\n');
  }
  // #endregion

  // #region Event handlers
  onBlockClick(block: HorarioWeeklyBlock): void {
    this.blockClick.emit(block.horario.id);
  }

  onEditClick(event: Event, block: HorarioWeeklyBlock): void {
    event.stopPropagation();
    this.editClick.emit(block.horario.id);
  }

  onViewDetailClick(event: Event, block: HorarioWeeklyBlock): void {
    event.stopPropagation();
    this.viewDetailClick.emit(block.horario.id);
  }

  onEmptySlotClick(dia: number, hora: string): void {
    if (!this.isAdmin()) return;
    this.emptySlotClick.emit({
      dia: dia as DiaSemana,
      hora,
      salonId: this.contextSalonId() ?? undefined,
    });
  }
  // #endregion

  readonly darkenColor = darkenCursoColor;
}
