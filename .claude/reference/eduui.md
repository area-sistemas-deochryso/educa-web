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

## Ver también

- `src/app/shared/edu-ui/public-api.ts` — barrel completo, comentado por fase de migración (F1-F6).
- `educa-coord/plans/xrepo-79-primeng-replacement-library.md` — historia completa del swap y los 3 gaps de fidelidad visual encontrados post-migración (F8/F9).
