/**
 * Graficos SVG inline para los widgets de hubs e inicio administrativo (sin chart.js: mas livianos y accesibles).
 * Todos: standalone, OnPush, colores solo con tokens (claro/oscuro), `role="img"` + `aria-label` con los datos,
 * valores visibles en leyenda/etiquetas y animacion de entrada solo si no hay `prefers-reduced-motion`.
 *
 * Tipos comunes: `ChartTone = 'success' | 'warn' | 'danger' | 'info' | 'neutral'`;
 * `ChartDatum = { label: string; value: number; tone: ChartTone }`.
 *
 * - `<app-chart-donut [segments]="ChartDatum[]" centerLabel="Total" centerValue="120" ariaTitle="Alumnos" />`
 *   Donut con leyenda (valor y %). `centerLabel`/`centerValue` opcionales.
 * - `<app-chart-stacked-bar [segments]="ChartDatum[]" ariaTitle="Alumnos por situación" />`
 *   Barra horizontal segmentada (proporcional al valor) + leyenda.
 * - `<app-chart-bars [items]="ChartDatum[]" orientation="horizontal|vertical" [max]="number?" ariaTitle="Deuda por antigüedad" />`
 *   Barras con etiqueta y valor; escala al mayor valor o a `max`.
 * - `<app-chart-gauge [value]="n" label="Asistencia de hoy" [min]="0" [max]="100" unit="%" [thresholds]="{ warn: 90, danger: 80 }" direction="higher-better|lower-better" />`
 *   Medidor semicircular; el estado (Bien/Atención/Crítico) se muestra en texto.
 * - `<app-chart-sparkline [series]="number[]" label="Cobros 7 días" tone="info" unit="" />`
 *   Linea/area con el ultimo valor destacado.
 * - `<app-chart-progress [value]="n" [goal]="n" label="Meta del mes" unit="" [toneOverride]="ChartTone?" />`
 *   Barra de progreso con meta ("x% de la meta" / "Meta alcanzada").
 * - `<app-block-header kind="pagos|asistencia|ayuda|monitoreo|diagnostico|permisos|comunicacion|academico|personas" title="Pagos" [route]="'/intranet/...'" subtitle="" linkLabel="Ver todo" headingId="" />`
 *   Cabecera de bloque con ilustracion del area (`app-block-illustration` se puede usar suelto con `[kind]`).
 *
 * Calculos puros (angulos, escalas, porcentajes, tonos) en `charts.logic.ts`.
 */
export { BlockHeaderComponent } from './block-header.component';
export { BlockIllustrationComponent, type BlockIllustrationKind } from './block-illustration.component';
export { ChartBarsComponent } from './chart-bars.component';
export { ChartDonutComponent } from './chart-donut.component';
export { ChartGaugeComponent } from './chart-gauge.component';
export { ChartProgressComponent } from './chart-progress.component';
export { ChartSparklineComponent } from './chart-sparkline.component';
export { ChartStackedBarComponent } from './chart-stacked-bar.component';
export * from './charts.logic';
