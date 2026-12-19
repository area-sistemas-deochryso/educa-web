# edu-ui

Librería de componentes propia (CDK-based) que reemplazó a PrimeNG en el swap de P79 F6 (brief 588, 277 archivos migrados). Vive en `src/app/shared/edu-ui/`, que es la **única fuente de verdad** (decisión del brief 942, 2026-11-19). `educa-libs` quedó congelada y desfasada: no se resincroniza desde ahí ni se porta nada hacia ahí. Tema Aura preservado vía tokens propios. Dark mode con clase `.dark-mode`.

> **Para estructura recomendada por componente** (stat card, tabla, filter bar, dialogs, drawers, alert banners): ver `reference/design-system.md` sección 7 (pautas B1-B11). Esta regla cubre cómo importar y usar edu-ui; el design-system cubre cómo ensamblar los componentes en páginas consistentes.

## Importar componentes

Todo se importa desde el alias `@edu-ui` (barrel `src/app/shared/edu-ui/public-api.ts`), no por componente individual:

```typescript
import { EduButton, EduSelect, EduDialog, EduTable } from '@edu-ui';
import type { EduPaginatorPageEvent } from '@edu-ui';

@Component({
  imports: [EduButton, EduSelect, EduDialog, EduTable],
})
```

## Componentes más usados

| Componente | Selector | Uso |
|------------|----------|-----|
| Button | `edu-button` | Botones con iconos, `severity`/`size`/`text` |
| Table | `edu-table` | Tablas semánticas (`<table>` real, no CdkTable) con `eduSortableColumn` |
| Dialog | `edu-dialog` | Modales, ver regla de slots abajo |
| Drawer | `edu-drawer` | Paneles laterales, mismo patrón de slots que Dialog |
| InputText | `edu-input-text` | Inputs de texto |
| Select | `edu-select` | Dropdowns (`optionLabel`/`optionValue` como PrimeNG) |
| MultiSelect | `edu-multi-select` | Selección múltiple |
| DatePicker | `edu-datepicker` | Selector de fecha (`single`/`range`/`multiple`, popup o inline) |
| Toast | `edu-toast` + `EduMessageService` | Notificaciones (`providedIn: 'root'` por defecto) |
| ConfirmDialog | `edu-confirm-dialog` + `EduConfirmationService` | Confirmaciones |
| Popover | `edu-popover` | Ver regla de contenido abajo |

## `edu-datepicker` — qué valor entra y qué sale

El control **emite `Date`** hacia el modelo. `writeValue` acepta además strings (ISO `'2026-01-02'`, ISO con hora, o texto en el `dateFormat` del campo) y los normaliza a `Date`; vacío, nulo o ilegible queda en `null` (`coerceDateValue`, `date-picker-utils.ts`). Antes un `''` dejaba `viewDate` como string y abrir el calendario fallaba con `getMonth is not a function`, **sin mensaje en consola** (el error solo llegaba a `/api/sistema/errors`).

Aun así, si el modelo guarda texto (`'YYYY-MM-DD'`), convierte en el borde: `[ngModel]="fechaDate()"` con un `computed(() => ymdToDate(...))` (misma instancia mientras el texto no cambie) y `(ngModelChange)` → `dateToYmd`. `dateFormat` es solo de pantalla: `yy` = 2 dígitos, `yyyy` = 4; usa `dd/mm/yyyy`.

## `edu-input-number` — formato del número

Sin `locale`, el campo formatea y lee con el idioma del navegador («100,00» en `es`). Para un formato fijo, pasá `locale`: el módulo de pagos usa `locale="en-US"` con `[minFractionDigits]="2"` para mostrar siempre «1,234.50» (punto decimal). `locale` afecta tanto lo que se muestra como lo que se interpreta al escribir.

## Obligatorio e inválido para el lector de pantalla (`aria-required` / `aria-invalid`)

Un atributo `aria-*` puesto en el host (`<edu-input-number aria-required="true">`) **no llega** al elemento que recibe el foco: Angular no lo reenvía. Según el componente:

- **`edu-input-number`** y **`edu-datepicker`**: entradas `[ariaRequired]` y `[ariaInvalid]` (booleanas, `false` por defecto = sin atributo), aplicadas al `<input>` interno. En el datepicker, `aria-invalid` queda puesto si lo pide la página **o** si el texto escrito no es una fecha válida (su error propio, que es el único que apunta a un mensaje con `aria-describedby`).
- **`edu-select`**: el foco lo recibe un `div[role=combobox]`, que un `<label>` no nombra. Nombre, obligatorio e inválido van por `pt`: `[pt]="{ root: { 'aria-labelledby': 'id-del-rotulo', 'aria-required': 'true', 'aria-invalid': invalido ? 'true' : null } }"`. Evitá `[invalid]` si no querés que el campo se sacuda (`eduShakeOnInvalid`).
- **Inputs nativos**: `[attr.aria-required]` / `[attr.aria-invalid]` con `null` para quitarlo.

Referencia: «Registrar pago» (A1-P09, brief 980).

## Regla CRÍTICA: appendTo="body" en overlays anclados

**SIEMPRE** usar `appendTo="body"` en `edu-select`, `edu-multi-select`, `edu-autocomplete`, `edu-datepicker` y `edu-popover` — igual que en la era PrimeNG. Internamente usan CDK Overlay (`EduOverlayHandle` con `flexibleConnectedTo`), pero el input se mantiene por compatibilidad de API y para evitar regresiones de z-index/overflow dentro de diálogos o contenedores con `overflow: hidden`.

```html
<edu-select
  [options]="options()"
  [optionLabel]="'label'"
  [optionValue]="'value'"
  [(ngModel)]="selected"
  appendTo="body"
/>
```

## Regla CRÍTICA: contenido de `edu-popover` va en `<ng-template>`, no `<ng-content>`

`EduPopover` captura su contenido como `TemplateRef` (`contentChild(TemplateRef)`) para poder proyectarlo dentro del `TemplatePortal` del overlay. Si el consumidor pone el contenido directo (sin envolver en `<ng-template>`), el popover renderiza vacío — este fue el bug crítico de P79 F9 (rompía el menú de perfil, sin forma de cerrar sesión desde la UI).

### ✅ CORRECTO

```html
<edu-popover #myPopover appendTo="body">
  <ng-template>
    <div class="popover-content">...</div>
  </ng-template>
</edu-popover>

<button (click)="myPopover.toggle($event)">Abrir</button>
```

### ❌ INCORRECTO

```html
<!-- Sin <ng-template> — el popover no tiene contenido que proyectar -->
<edu-popover #myPopover appendTo="body">
  <div class="popover-content">...</div>
</edu-popover>
```

## Regla CRÍTICA: slots de header/footer en Dialog/Drawer vía `<ng-template>` nombrado

`EduDialog`/`EduDrawer` capturan header y footer con `contentChild<TemplateRef<unknown>>('header')` / `('footer')` — requieren `<ng-template #header>` / `<ng-template #footer>`, no proyección directa. Sin esto, el diálogo no tiene error visible pero los botones de acción (ej. Guardar/Cancelar) quedan invisibles — bug crítico encontrado y cerrado en P79 F6g.

```html
<edu-dialog [(visible)]="showDialog" header="Crear evento">
  <div class="form-body">...</div>

  <ng-template #footer>
    <edu-button label="Cancelar" [text]="true" (click)="showDialog.set(false)" />
    <edu-button label="Guardar" (click)="onSave()" />
  </ng-template>
</edu-dialog>
```

## ConfirmDialog con tercera acción y `dismiss`

`EduConfirmation` admite, además de `accept`/`reject`, una acción alternativa (botón central, outlined) y un callback de cierre sin elegir:

| Campo | Cuándo se invoca |
|---|---|
| `accept` / `acceptLabel` | Botón primario (derecha). |
| `alternate` / `alternateLabel` / `alternateButtonStyleClass` | Botón central, solo si hay `alternateLabel`. Ej.: «Salir sin guardar» entre «Quedarme» y «Guardar y salir». |
| `reject` / `rejectLabel` | Botón de texto (izquierda). |
| `dismiss` | Cierre sin elegir (X / ESC). **No** se invoca tras `accept`, `reject` ni `alternate`. |

`dismiss` existe para quien convierte el aviso en una `Promise` (un guard no puede quedar colgado si el usuario cierra con la X). Ver `reference/unsaved-changes.md`.

> Esta extensión (brief 769) vive solo en `shared/edu-ui`, que es la fuente de verdad: no hay re-sync que la pise.

## Por qué es necesario (overlays)

- **Diálogos**: sin `appendTo="body"`, el overlay puede quedar atrapado con z-index menor dentro del dialog padre.
- **Overflow hidden**: contenedores con `overflow: hidden` cortan el overlay si no se ancla a `body`.
- **Popover cerca de bordes del viewport**: `edu-popover` solo tiene posiciones ancladas por el borde izquierdo del trigger — cerca del borde derecho del viewport puede caer a un fallback que solapa otros elementos (hallazgo no resuelto de brief 605, ver `xrepo-79-primeng-replacement-library.md` F9/F10). Si un popover nuevo se ve desalineado cerca del borde, es este bug conocido, no un error de implementación del consumidor.

## UiMappingService - Helpers compartidos

Sin cambios respecto a la era PrimeNG — es un servicio propio de la app, no de la librería de componentes.

```typescript
import { UiMappingService } from '@shared/services';

readonly uiMapping = inject(UiMappingService);

// En template
{{ uiMapping.getModuloFromRuta(ruta) }}
{{ uiMapping.getRolSeverity(rol) }}
{{ uiMapping.getEstadoSeverity(estado) }}
{{ uiMapping.getModulosCount(vistas) }}
```

## Piezas compartidas del rediseño (P127 F3) — API congelada

Presentación pura: **ningún componente calcula porcentajes, promedios ni saldos** (INV-AC11 / INV-C19: el servidor los entrega). **El estado siempre se dice con texto además de color.** Todos son `OnPush`, standalone y se importan de `@edu-ui`. Bloque «P127 F3 (API congelada)» en `public-api.ts`; `public-api.spec.ts` falla si falta un símbolo. Cambiar un nombre, entrada o salida de esta tabla rompe a F4+: revisar a todos los consumidores.

| Pieza | Selector / símbolo | Entradas → salidas | Teclado |
|---|---|---|---|
| Chip de estado | `edu-status-chip` | `label` (req.), `tone`, `size` (`md`\|`sm`), `dashed` | — (estático) |
| Celda de matriz | `edu-status-cell` | `status` (`EduStatusDescriptor`, req.), `label` accesible (req.), `selected`, `disabled` → `pressed` | Enter/Espacio (botón) |
| Mapas de estado | `EDU_ATTENDANCE_STATUS`, `EDU_TASK_STATUS` | `present/late/absent/justified/unregistered` y `pending/draft/submitted/graded/overdue` → `{ label, letter?, tone }` | — |
| Barra apilada | `edu-stacked-bar` | `segments: { label, value, tone }[]` (req.), `ariaLabel` (req.), `showLegend` | — (`role="img"` con la descripción compuesta) |
| Tarjeta ahora/siguiente | `edu-now-card` | `state` (`live`\|`next`\|`done`), `title`, `timeRange` (req.), `subtitle`; slots `[meta]`, `[actions]` | la acción es un `edu-button` del consumidor |
| Navegación de cuadrícula | `eduGridNav` (directiva) | `eduGridNav="selector"` (por defecto `button:not(:disabled)`) | una sola parada de Tab; ←↑→↓, Home/End (fila), Ctrl+Home/End (esquinas); salta celdas sin ítem |
| Calendario mensual | `edu-month-calendar` | `[(month)]` (req.), `days: { date, label, secondary?, status?, disabled? }[]`, `weekdays` (`mon-fri`\|`mon-sun`), `[(selected)]`, `ariaLabel`; detalle en `<ng-template #detail let-day>` | eduGridNav + PageUp/PageDown cambian de mes |
| Barra de acciones | `edu-action-bar` | `count` (req.), `summary` (req.), `label`; slot `[actions]` → `cleared` | Esc dentro de la barra = `cleared` |
| Bloque de estado | `edu-state-block` | `kind` (`empty`\|`error`\|`loading`), `title` (req.), `message`, `icon`, `loadingStyle` (`list`\|`card`\|`spinner`); slot `[actions]` → `retry` | — |
| Navegador de periodo | `edu-period-nav` | `label` (req.), `prevLabel`, `nextLabel`, `groupLabel`, `prevDisabled`, `nextDisabled` → `prev`, `next` | botones ≥ 44 px |
| Pestaña con conteo | `edu-tab [count]` (extensión) | `count?: number \| null` (`0` se muestra; `null` no); nombre accesible «Faltas, 3» | el de `edu-tabs` |
| Matriz fija | `edu-table` (extensión) | clases `edu-col-sticky-start` / `edu-col-sticky-end` en `th`/`td`; con `scrollable` + `[ariaLabel]` la región es `role="region"` + `tabindex=0` | combinar con `eduGridNav` |

### Decisiones que conviene recordar

- **`edu-status-chip` y no `edu-tag`**: `edu-tag` está en ~277 archivos y su `tag-neutral` pisa estilos con `!important`; no se tocó.
- **`edu-month-calendar` no reutiliza `edu-datepicker`** (sirve para *elegir* una fecha) **ni `calendar-month-view`** (acoplado a eventos): este *recorre* registros de un mes. Las celdas sin dato son `aria-hidden` y sin foco. `days[].date` debe ser fecha local (cualquier hora del día vale: se compara por año-mes-día).
- **Matriz** (24 estudiantes × ~21 días ≈ 500 botones): sin `eduGridNav` serían ~500 paradas de Tab. Poner `role="grid"` en el contenedor o usar `<table>`; las filas son `[role=row]`/`<tr>` y cada hijo directo es una celda.
- **Tamaño de celda de matriz (D3)**: `edu-status-cell` mide 32 px con ratón y 44 px con `@media (pointer: coarse)`. Es una excepción acotada a la regla de ≥ 44 px (aprobada en el brief 1047): 44 px fijos a 21 días exigirían scroll horizontal también en escritorio.
- **`edu-table [ariaLabel]`**: la región enfocable se activa solo con `scrollable` **y** nombre, para no añadir paradas de Tab a tablas existentes. Se subió el `z-index` del encabezado fijo de 1 a 3 (cuerpo fijo 2, esquina 4).
- **Barra de acciones**: `position: sticky` (no `fixed`: la página entra con un `transform`), reserva 4,5 rem a la derecha para el FAB «Acciones» en su posición por defecto (si la persona lo arrastró, puede tapar la barra), y el área segura abajo. Pantallas bajas (< 500 px de alto): estática.
- **`edu-ui` está fuera de ESLint**: la calidad la sostienen los tests de comportamiento, el build AOT y la verificación visual.

### Tokens `--eduui-status-*` (claro / oscuro)

Familia `--eduui-status-{success|warn|danger|violet|info|neutral}-{bg|fg|border|solid}` en `styles/tokens.css`, con variante `.dark-mode`. `bg`/`fg` son el par de texto sobre su tinte; `border` es decorativo (el significado lo lleva el texto); `solid` es para marcas sin texto (segmentos de barra, puntos).

| Tono | fg/bg claro | fg/bg oscuro | solid/página claro | solid/página oscuro |
|---|---|---|---|---|
| success | 9,08 | 9,60 | 4,21 | 8,20 |
| warn | 9,00 | 10,53 | 3,73 | 10,31 |
| danger | 7,68 | 10,07 | 4,88 | 5,89 |
| violet | 8,99 | 9,89 | 6,02 | 6,14 |
| info | 8,11 | 10,28 | 4,77 | 7,23 |
| neutral | 8,16 | 9,28 | 4,76 | 6,20 |

Contraste WCAG medido con la fórmula de luminancia relativa (página clara `#ffffff`, oscura `#18181b`). Todo texto ≥ 4,5:1; todo `solid` ≥ 3:1. Los `--attendance-*` de la capa app **no** se usan: `falta #f44336` no llega a 4,5:1 como texto.

### Tokens `--eduui-brand-*` (P127 F18, claro / oscuro)

Fuente: prototipo del estudiante. Navy = identidad; verde = acción "en vivo / unirme". `primary`/`success` son **relleno** con su `on-*` como texto; `-text` es para texto/íconos sobre el fondo de página. `warn` (ámbar de "Tareas por entregar") **no** tiene token brand: se reutiliza `--eduui-status-warn-{bg,fg,border,solid}` (#fdf0cf/#5c3a00 ya coinciden con el prototipo).

| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| `--eduui-brand-primary` | #1f2a6b | #3a49a8 | fondo emblema, avatar usuario, tile de iniciales |
| `--eduui-brand-on-primary` | #ffffff | #ffffff | texto sobre `brand-primary` |
| `--eduui-brand-primary-hover` | #151d4f | #2f3d94 | hover del relleno |
| `--eduui-brand-primary-text` | #1f2a6b | #b4bdf7 | texto/íconos navy sobre la página |
| `--eduui-brand-primary-soft-bg` / `-soft-fg` / `-soft-border` | #eef0fb / #1f2a6b / #c3cff0 | #262b52 / #c9d0fa / #3c4690 | chip suave ("Hoy"), botón secundario |
| `--eduui-brand-success` | #3b7a14 | #3b7a14 | botón «Unirme a la sala», progreso, En curso |
| `--eduui-brand-on-success` | #ffffff | #ffffff | texto sobre `brand-success` |
| `--eduui-brand-success-hover` | #2f6a0d | #2f6a0d | hover del relleno |
| `--eduui-brand-success-text` | #3b7a14 | #9bd66a | texto verde sobre la página |
| `--eduui-brand-success-soft-bg` / `-soft-fg` | #d7f0c2 / #1f4a08 | #234012 / #cdeeb2 | chip "Disponible ahora" |
| `--eduui-brand-success-ring` | #86c955 | #86c955 | borde/anillo de tarjeta en vivo (decorativo; el significado lo lleva el texto) |
| `--eduui-brand-ink` | #141a3d | #e4e4e7 | títulos fuertes |
| `--eduui-brand-tint-base` | #ffffff | #18181b | base para teñir el color del curso |

Tinte de avatar de curso: `curso-colors` ya da un color único por curso (relleno, texto blanco) y no se duplica una paleta pastel del prototipo (sus ink/tint son datos de ejemplo). Para tile pastel: `background: color-mix(in srgb, <color del curso> 14%, var(--eduui-brand-tint-base))` con texto del color del curso.

Contraste medido (WCAG, página `#ffffff` / `#18181b`): claro: on-primary/primary 13,11; primary-text/página 13,11; soft-fg/soft-bg 11,55; on-success/success 5,28; success-text/página 5,28; hover 6,59; soft success 8,39; ink 16,87. Oscuro: on-primary/primary 7,78; primary-text/página 9,76; soft-fg/soft-bg 8,96; on-success/success 5,28; success vs página 3,36 (relleno, >= 3); success-text 10,31; soft success 9,08; ink 13,96. `success-ring` claro es 2,0:1 vs blanco (solo decorativo, nunca único portador de significado).

## Ver también

- `src/app/shared/edu-ui/public-api.ts` — barrel completo, comentado por fase de migración (F1-F6).
- `educa-coord/plans/xrepo-79-primeng-replacement-library.md` — historia completa del swap y los 3 gaps de fidelidad visual encontrados post-migración (F8/F9).
