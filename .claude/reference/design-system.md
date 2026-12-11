# Design System — Globales del Proyecto

> **Origen**: Extraído de `/intranet/admin/usuarios` como estándar. Tarea completa en `.claude/tasks/design-system-from-usuarios.md`.
>
> **Regla de oro**: todas las overrides y utilidades globales del design system viven en `src/styles.scss`. **NO** duplicar per-component salvo excepciones justificadas.

Este archivo es la fuente de verdad para overrides de edu-ui y utilidades de CSS que aplican a toda la intranet, y para las pautas estructurales recomendadas por componente (B1-B13). Está organizado en dos capas:

| Capa | Cubre | Secciones |
|---|---|---|
| **Globales (A)** — overrides y utilidades en `src/styles.scss` | Qué pinta edu-ui "solo" sin escribir SCSS en el componente | 1-5 |
| **Pautas recomendadas (B)** — estructura, clases y ejemplos canónicos | Cómo armar un componente nuevo para que encaje con el estándar | 6 (B1-B13) |
| **Tokens de color (D)** — variables extraídas del preset Aura (sin runtime PrimeNG) usadas como fuente de verdad | Qué variable usar en lugar de hex literal | 7 |

Cuando aparezca un patrón nuevo que se repite en 3+ páginas, decidir en qué capa vive: si es visualmente invariable (background, color, border-color de edu-ui) → A en `styles.scss`. Si es estructural o requiere clases semánticas (layout de filtros, anatomía de stat card, acciones de fila) → B como pauta.

---

## 1. Transparencia global (tablas, paginadores, stat-cards)

> **Todas las `edu-table`, `edu-paginator` y `.stat-card` del proyecto tienen fondo transparente por defecto.**
> Tablas y paginador lo traen en-componente (edu-ui); `.stat-card` se cubre globalmente en `src/styles.scss` — **NO requiere override per-component**.

El intranet usa `--intranet-background-color: #eeeeee` como base. Cualquier elemento con fondo blanco (o `var(--surface-card)`) rompe la consistencia visual. La transparencia de tablas/paginador vive en `edu-table.scss` / `edu-paginator.scss`; el global de `styles.scss` solo conserva `.stat-card`.

### Tablas y paginador

Sin bloque global — `edu-table` y `edu-paginator` renderizan transparente por defecto (ver `shared/edu-ui/lib/table/edu-table.scss`, `lib/paginator/edu-paginator.scss`). El antiguo bloque `.p-datatable/.p-paginator` se eliminó con la migración PrimeNG → edu-ui (P79): no quedaba ningún selector `.p-*` en `styles.scss`.

Cubre:

- Todas las partes internas de `edu-table` (table, thead, tbody, tfoot, tr, td, th)
- Paginator standalone (`<edu-paginator>` fuera de la tabla)

### Stat cards

```scss
.stat-card {
	background: transparent !important;
}
```

Cubre cualquier card con la clase `.stat-card` — las variantes (`stat-new`, `stat--critical`, `stat-resolved`, etc.) solo modifican `border` y color del texto, no el background.

---

## 2. Reset de inputs y selects — intranet (A2)

> **Los `edu-input-text`, `edu-select` y `edu-textarea` traen su theming en-componente (tokens `--eduui-form-field-*`): fondo, texto, borde y focus ring ya vienen del componente. No hay reset global.**
> No existe bloque `app-intranet-layout` en `src/styles.scss` — se eliminó con la migración PrimeNG → edu-ui (P79). **NO agregar overrides per-component** que imiten el reset viejo.

**Scope**: los fields de edu-ui se ven igual dentro y fuera de la intranet. Los formularios del portal público usan los mismos componentes.

**Focus**: el ring usa tokens edu-ui, no `--primary-color` — evita el ring celeste del ex-tema Aura, que sobre fondo claro pierde contraste (ver `reference/a11y.md`).

**Supersede**: el reset global de esta sección §2 (A2) **ya no existe**. Si al tocar un componente encontrás el override local viejo (`:host ::ng-deep { .p-inputtext, .p-select { ... } }`), eliminarlo: apunta a selectores que ya no existen y no hace nada.

---

## 3. Botones text/outlined — intranet (A3)

> **Las variantes text/outlined son props de `edu-button` (`[text]`, `[outlined]`), no clases globales. Se combinan con `severity` (`primary|secondary|success|info|warn|danger|help|contrast`) y los estados hover/active vienen en-componente.**

```html
<edu-button label="Cancelar" severity="secondary" [text]="true" (click)="onCancel()" />
<edu-button label="Exportar" severity="secondary" [outlined]="true" (click)="onExport()" />
```

No existe bloque `app-intranet-layout` en `src/styles.scss` — se eliminó con la migración PrimeNG → edu-ui (P79).

**Scope**: los CTAs del portal público usan los mismos props con `severity="primary"`.

**Modificadores semánticos** (`severity="danger"`, `"success"`, `"info"`, etc.) se combinan con `[text]`/`[outlined]` — edu-ui resuelve la especificidad en-componente (`edu-button.scss`: `.edu-button--text` / `.edu-button--outlined` por severidad).

---

## 4. Utility `.label-uppercase` (A4)

Utility opt-in para labels UPPERCASE del estándar (headers de tabla, labels de filtros, etc.).

```scss
.label-uppercase {
	font-size: 0.8rem;
	font-weight: 600;
	text-transform: uppercase;
	letter-spacing: 0.5px;
}
```

**Uso**:

```html
<label class="label-uppercase">Filtrar por rol</label>
```

**No afecta** nada salvo que la clase se aplique explícitamente. Los headers de tabla del estándar usuarios ya usan estos valores; la utility permite replicarlos sin repetir propiedades en cada SCSS.

---

## 5. Botón `severity="success"` — texto blanco (A5)

> **`edu-button` con `severity="success"` lleva texto blanco en-componente (`edu-button.scss`).**
> **NO** usar `style="color: white"` inline en los componentes — y ya no existe override global que lo resuelva (se eliminó con la migración PrimeNG → edu-ui, P79).

**Origen**: el ex-tema PrimeNG Aura no garantizaba texto blanco en `p-button-success` y cada consumidor lo resolvía inline (Plan 20 F4.2, 2026-04-17). En edu-ui el blanco vive en el componente, así que el inline simplemente dejó de hacer falta.

**Scope**: intranet y portal público — el blanco por severidad es del componente, no del layout.

---

## 6. `edu-tag` — Convención semántica (A1 · Opción C)

> **Dos tipos de tag en el sistema: `tag-neutral` e `tag-crítico`. La decisión es explícita por tag, no global.**

### La regla

| Intención del tag | Clase | Color |
|---|---|---|
| **Informativo** — responde "¿qué tipo/rol/categoría/metadato es esto?" (rol del usuario, sección, tipo de evento, categoría de notificación, estado de periodo que no requiere atención urgente) | `styleClass="tag-neutral"` | Gris (`--surface-100` + `--text-color`) |
| **Crítico/operativo** — responde "¿necesito atención aquí ya?" (severity de error, asistencia F, aprobación APROBADO/DESAPROBADO, CRITICAL logs) | **Sin clase** (`styleClass` ausente) + `severity="danger"/"success"/...` | Colores del tema por severidad |

### Implementación global (styles.scss)

```scss
.edu-tag.tag-neutral {
	/* !important necesario: edu-tag.scss usa ViewEncapsulation.Emulated
	   (default de Angular), así que su selector [data-severity] compila
	   con el atributo _ngcontent-* agregado, superando en especificidad
	   a esta regla global aunque tengan el mismo número de clases. */
	background: var(--surface-100) !important;
	color: var(--text-color) !important;
	font-weight: 600;
}
```

No existe `.tag-critical` como clase — los tags críticos usan el default de `edu-tag` con `severity`. Se puede introducir en el futuro si se necesita marcador semántico explícito (ej: agregar ícono prefijo a críticos), pero hoy `severity` solo ya hace el trabajo visual.

### Ejemplos canónicos

```html
<!-- ✅ Informativo: rol, sección, categoría → tag-neutral -->
<edu-tag [value]="usuario.rolNombre" styleClass="tag-neutral" />
<edu-tag [value]="'Sección ' + salon.seccion" styleClass="tag-neutral" />
<edu-tag [value]="evento.tipo" styleClass="tag-neutral" />
<edu-tag [value]="notificacion.categoria" styleClass="tag-neutral" />

<!-- ✅ Crítico: severity hace el trabajo → sin tag-neutral -->
<edu-tag [value]="asistencia.estado" [severity]="estadoSeverity" />
<edu-tag [value]="'CRITICAL'" severity="danger" />
<edu-tag [value]="aprobacion.estado" [severity]="aprobacionSeverity" />

<!-- ❌ Incorrecto: tag-neutral + severity pelean -->
<edu-tag value="CRITICAL" severity="danger" styleClass="tag-neutral" />
```

### Criterio de decisión para tags dudosos

Preguntarse antes de decidir:

1. **¿El usuario escanea esta columna buscando problemas?** → crítico (sin `tag-neutral`)
2. **¿El color comunica información que el texto ya dice igual de bien?** → informativo (con `tag-neutral`)
3. **¿Eliminar el color haría más difícil el uso operativo de la página?** → crítico (sin `tag-neutral`)
4. **¿El tag es solo para categorizar/agrupar/identificar?** → informativo (con `tag-neutral`)

### Estado de migración

- **F2.1** ✅ (2026-04-17) — Infraestructura + usuarios como ejemplo canónico. 4 archivos de usuarios tocados.
- **F2.2** ⏳ — Estados operativos (asistencia, aprobación, error-logs). Mayoría ya usa `severity`, audit para confirmar que ninguno lleva `tag-neutral` accidental.
- **F2.3** ⏳ — Metadatos admin (vistas, permisos, events, notificaciones, email-outbox, feedback-reports). Candidatos fuertes a `tag-neutral`.
- **F2.4** ⏳ — Académico (horarios, salones, cursos, calificaciones, grupos). Mezcla — requiere audit por tag.
- **F2.5** ⏳ — Misc y cross-role (videoconferencias, mensajería, foro, ctest-k6, campus).

---

## 7. Pautas recomendadas por componente (B1-B14)

> **Estándar extraído literalmente de `/intranet/admin/usuarios`.** Los ejemplos de esta sección son copy-paste-ables — si tu página nueva tiene el mismo componente, copia la estructura y adáptala.
>
> Estas pautas NO viven en `styles.scss`. Viven como convención. El día que alguien se desvíe, el código review apunta aquí.

---

### B1 · Container con border, no background

Las secciones internas de una página (filtros, tabla, bloques de stats) se agrupan con **border + border-radius**, NO con background propio. El fondo lo pone `--surface-ground` a nivel de página.

```scss
.filters-bar,
.table-section {
	background: transparent;
	border: 1px solid var(--surface-300);
	border-radius: 10px;  // filtros
	// border-radius: 12px;  // bloques grandes (tabla, cards)
	overflow: hidden;  // solo para el wrapper de tabla, para que el border-radius recorte el thead
}
```

**Por qué**: el fondo plano `--surface-ground` da continuidad visual. El border delimita áreas sin romper la continuidad. Usar `background: var(--surface-card)` crea "islas" blancas que pelean con el patrón global de transparencia (sección 1).

**Anti-patrón**:

```scss
// ❌ rompe el patrón global y genera islas blancas
.table-section {
	background: var(--surface-card);
	box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}
```

---

### B2 · Page header

Usar el componente shared `<app-page-header>`. Layout canónico: **icono a la izquierda → title+subtitle → acciones a la derecha vía `margin-left: auto`**.

```html
<app-page-header
	icon="pi pi-users"
	title="Administración de Usuarios"
	subtitle="Gestiona todos los usuarios del sistema"
>
	<div class="header-actions">
		<!-- Botones contextuales de la página -->
		<edu-button icon="pi pi-refresh" [text]="true" size="small" eduTooltip="Recargar" ... />
		<span class="action-divider"></span>
		<edu-button icon="pi pi-download" label="Exportar" [outlined]="true" size="small" ... />
		<edu-button icon="pi pi-user-plus" label="Nuevo" severity="success" size="small" ... />
	</div>
</app-page-header>
```

```scss
// SCSS del componente-página para .header-actions (ng-content-projected)
.header-actions {
	display: flex;
	align-items: center;
	gap: 0.5rem;

	.btn-icon {
		width: 2.25rem;
		height: 2.25rem;
		padding: 0;
	}

	.action-divider {
		width: 1px;
		height: 1.5rem;
		background: var(--surface-300);
		margin: 0 0.25rem;
	}
}
```

**Orden recomendado de botones (izquierda → derecha)**: acciones de utilidad (refresh, filtros) → separador → acciones secundarias (exportar, importar) → acción primaria (crear/nuevo).

**Por qué separador**: separa visualmente "acciones que no mutan" (refresh) de "acciones que mutan el sistema" (importar, crear). No es decorativo.

---

### B3 · Stat card

> **F4 (2026-08-03)** — Migrado a componente compartido `<app-kpi-stats>` (`@intranet-shared/components`, carpeta `shared/components/kpi-stats`). **Ya no se copia el HTML/SCSS por página** — este componente reemplazó 8 implementaciones divergentes (Usuarios, Cursos, Horarios, Rendimiento, Salones, Asistencias, Permisos/Roles, Errores, Rate Limit). El HTML/SCSS de abajo documenta qué renderiza el componente por dentro, no algo para copy-pastear.

Anatomía: **content-left (label + valor + sublabel) + icon-right (48×48, border-radius 12px, fondo `--surface-200`)**. El valor grande (1.75rem / 700) es el número; el label (0.85rem) dice qué mide; el sublabel (0.75rem) da contexto.

```html
<app-kpi-stats
	[items]="[
		{ icon: 'pi pi-users', label: 'Total Usuarios', value: estadisticas().totalUsuarios, sublabel: 'usuarios registrados' },
		<!-- ... más KpiStatItem -->
	]"
/>
```

`KpiStatItem = { icon: string; label: string; value: string | number; sublabel?: string; variant?: 'critical' | 'error' | 'warning' | 'success' | 'info' }`. El grid interno usa `repeat(auto-fit, minmax(200px, 1fr))` — se adapta solo a la cantidad de items sin dejar filas huérfanas (era el bug de Horarios con 5 stats).

**Variantes semánticas**: pasar `variant` en el item — modifica `border-left` + `color`, nunca `background`. Ver bloque "✅ SÍ hacer" más abajo.

**Excepción documentada — Usuarios**: la barra de conteos de `/intranet/admin/usuarios` (`usuarios-stats.component`) NO usa `<app-kpi-stats>` a propósito — es un filtro clickeable (cada pill cambia la tabla), no una tarjeta de solo lectura. Es un componente distinto resolviendo un problema distinto; no migrar sin antes decidir si el filtro por click se banca en `app-kpi-stats` o se mantiene separado.

---

### B4 · Tabla

Wrapper `.table-section` con **border, sin background** (`edu-table` ya es transparente por dentro — sección 1). Headers **UPPERCASE 0.8rem + letter-spacing 0.5px**. Rows inactivas con `opacity: 0.5` + `background: var(--surface-100)`. Row-hover con `var(--surface-100)`.

```html
<section class="table-section" appTableLoading [loading]="loading()" [minHeightPx]="420">
	<edu-table
		[value]="items()"
		[lazy]="true"
		[paginator]="true"
		[rows]="rows()"
		[first]="first()"
		[totalRecords]="totalRecords()"
		[rowsPerPageOptions]="[5, 10, 25, 50]"
		[showCurrentPageReport]="true"
		currentPageReportTemplate="Mostrando {first} a {last} de {totalRecords} registros"
		(onLazyLoad)="onLazyLoad($event)"
	>
		<ng-template #header>
			<tr>
				<th style="width: 80px" eduSortableColumn="id">ID</th>
				<th eduSortableColumn="nombreCompleto">NOMBRE</th>
				<!-- ... -->
				<th style="width: 140px">ACCIONES</th>
			</tr>
		</ng-template>

		<ng-template #body let-item>
			<tr [class.row-inactive]="!item.estado">
				<!-- ... celdas ... -->
			</tr>
		</ng-template>

		<ng-template #emptymessage>
			<tr>
				<td colspan="7" class="empty-message">
					<div class="empty-state">
						<i class="pi pi-users"></i>
						<p>No se encontraron resultados</p>
						<span>Intenta ajustar los filtros de búsqueda</span>
					</div>
				</td>
			</tr>
		</ng-template>
	</edu-table>
</section>
```

```scss
.table-section {
	background: transparent;
	border: 1px solid var(--surface-300);
	border-radius: 12px;
	overflow: hidden;
}

// Internos (thead, celdas, hover, paginador) vienen themeados de edu-table —
// no hay ::ng-deep en páginas (cero usos en features/). Solo estados propios:
tr.row-inactive {
	opacity: 0.5;
	> td { background: var(--surface-100); }
	&:hover > td { opacity: 1; background: var(--surface-200); }
}
```

**Tipografía de celdas**: IDs con `.id-badge` (pill `--surface-200`, `border-radius: 6px`), DNIs/códigos con `font-family: monospace`. Nombres en stack `user-name` + `user-email` (secundario en 0.8rem).

---

### B5 · Row actions (triplet ver / editar / toggle)

Tres botones icon-only `[rounded]` + `[text]`, centrados. Severities (`EduButtonSeverity`: `primary|secondary|success|info|warn|danger|help|contrast`):

| Acción | Severity | Icon |
|---|---|---|
| **Ver** | `severity="secondary"` | `pi pi-eye` |
| **Editar** | `severity="info"` | `pi pi-pencil` |
| **Toggle estado** (dinámico) | `severity="warn"` si activo / `severity="success"` si inactivo | dinámico vía pipe |

```html
<div class="actions">
	<edu-button
		icon="pi pi-eye"
		[rounded]="true"
		[text]="true"
		severity="secondary"
		eduTooltip="Ver detalles"
		(click)="onViewDetail(item)"
		[pt]="{ root: { 'aria-label': 'Ver detalles' } }"
	/>
	<edu-button
		icon="pi pi-pencil"
		[rounded]="true"
		[text]="true"
		severity="info"
		eduTooltip="Editar"
		(click)="onEdit(item)"
		[pt]="{ root: { 'aria-label': 'Editar' } }"
	/>
	<edu-button
		[icon]="item.estado | estadoToggleIcon"
		[rounded]="true"
		[text]="true"
		[severity]="item.estado ? 'warn' : 'success'"
		[eduTooltip]="item.estado | estadoToggleLabel"
		(click)="onToggleEstado(item)"
		[pt]="{ root: { 'aria-label': item.estado | estadoToggleLabel } }"
	/>
</div>
```

```scss
.actions {
	display: flex;
	gap: 0.25rem;
	justify-content: center;
}
```

**Requisito de accesibilidad**: los 3 botones son icon-only, así que `eduTooltip` NO basta — siempre incluir `[pt]="{ root: { 'aria-label': '...' } }"` (ver `reference/a11y.md`).

**Pipes estándar** disponibles en `@intranet-shared/pipes`: `estadoLabel`, `estadoSeverity`, `estadoToggleIcon`, `estadoToggleLabel`. Reusar antes de crear nuevos.

---

### B6 · Filter bar

Flex horizontal con **search-box (relative, icono absolute dentro) + filter-dropdowns + btn-clear con `margin-left: auto`**. Aparece entre page-header y tabla.

```html
<div class="filters-bar">
	<div class="search-box">
		<i class="pi pi-search"></i>
		<input
			type="text"
			eduInputText
			placeholder="Buscar por ID, nombre, DNI o correo..."
			[ngModel]="searchTerm()"
			(ngModelChange)="onSearchChange($event)"
		/>
	</div>

	<div class="filter-dropdowns">
		<edu-select [options]="opts.rolesOptions" optionLabel="label" optionValue="value" [ngModel]="filterRol()" (ngModelChange)="..." placeholder="Rol" appendTo="body" />
		<edu-select [options]="opts.estadoOptions" optionLabel="label" optionValue="value" [ngModel]="filterEstado()" (ngModelChange)="..." placeholder="Estado" appendTo="body" />
	</div>

	<edu-button
		icon="pi pi-filter-slash"
		[text]="true"
		size="small"
		eduTooltip="Limpiar filtros"
		(click)="onClearFilters()"
		[pt]="{ root: { 'aria-label': 'Limpiar filtros' } }"
		class="btn-clear"
	/>
</div>
```

```scss
.filters-bar {
	display: flex;
	align-items: center;
	gap: 0.5rem;
	margin-bottom: 1rem;
	padding: 0.75rem 1rem;
	background: transparent;
	border: 1px solid var(--surface-300);  // B1 aplicado
	border-radius: 10px;
}

.search-box {
	position: relative;
	flex: 1;
	min-width: 180px;
	max-width: 300px;

	i {
		position: absolute;
		left: 0.75rem;
		top: 50%;
		transform: translateY(-50%);
		color: var(--text-color-secondary);
		font-size: 0.85rem;
	}

	input {
		width: 100%;
		padding-left: 2.25rem;
		font-size: 0.875rem;
	}
}

.filter-dropdowns {
	display: flex;
	align-items: center;
	gap: 0.5rem;
}

.btn-clear {
	margin-left: auto;
	opacity: 0.5;

	&:hover { opacity: 1; }
}

@media (max-width: 768px) {
	.filters-bar { flex-wrap: wrap; }
	.search-box { flex: 1 1 100%; max-width: none; }
	.filter-dropdowns { flex-wrap: wrap; flex: 1; }
}
```

**Por qué `opacity: 0.5 → 1` en `.btn-clear`**: el "limpiar filtros" es una acción secundaria, NO debe competir visualmente con los filtros mismos. El hover la "ilumina" cuando el usuario se acerca.

**Requisito de edu-ui**: los `edu-select` SIEMPRE con `appendTo="body"` (ver `reference/eduui.md`).

---

### B7 · Botones canónicos por rol semántico

| Rol | Props | Uso | Ejemplo |
|---|---|---|---|
| **Primary** (acción principal de la página) | `severity="success"` | Guardar, Nuevo, Crear | Botón "Nuevo" del header, "Guardar" de dialog |
| **Secondary** (acción secundaria) | `[outlined]="true"` | Exportar, Importar, Validar | Botones de exportar/importar, "Validar Datos" |
| **Destructive** | `severity="danger" [outlined]="true"` | Eliminar, Descartar | Confirmaciones de borrado |
| **Clear / Close** | `[text]="true"` | Cancelar, Cerrar, Limpiar | Cancelar de dialog, cerrar drawer, clear filters |
| **Icon-only utility** | `[text]="true"` + `btn-icon` | Refresh, acciones de row | Refresh del header, actions triplet (B5) |

**Size estándar**: `size="small"` en header y filtros, tamaño default en dialogs.

**Texto blanco en `severity="success"`**: viene en-componente en `edu-button` (ver sección A5). **NO** usar `style="color: white"` inline en los componentes.

---

### B8 · Dialogs (CRUD form)

Estructura canónica: **header tipado según modo + content con `.form-grid` de 2 columnas + footer con botones alineados a la derecha**.

```html
<edu-dialog
	[visible]="visible()"
	(visibleChange)="onVisibleChange($event)"
	[header]="isEditing() ? 'Editar Usuario' : 'Nuevo Usuario'"
	[modal]="true"
	[style]="{ width: '600px' }"
	[draggable]="false"
	[resizable]="false"
	appendTo="body"
	styleClass="edit-usuario-dialog"
>
	<div class="dialog-content">
		<div class="form-grid">
			<div class="field full-width">
				<label for="rol">Rol *</label>
				<edu-select ... />
			</div>
			<div class="field">
				<label for="nombres">Nombres *</label>
				<input id="nombres" eduInputText ... />
			</div>
			<div class="field">
				<label for="apellidos">Apellidos *</label>
				<input id="apellidos" eduInputText ... />
			</div>
			<!-- ... -->
		</div>
	</div>

	<ng-template #footer>
		<div class="dialog-footer">
			<edu-button
				label="Cancelar"
				icon="pi pi-times"
				[text]="true"
				(click)="onCancel()"
				[pt]="{ root: { 'aria-label': 'Cancelar' } }"
			/>
			<edu-button
				label="Guardar"
				icon="pi pi-check"
				severity="success"
				(click)="onSave()"
				[disabled]="!isFormValid() || loading()"
				[pt]="{ root: { 'aria-label': 'Guardar' } }"
			/>
		</div>
	</ng-template>
</edu-dialog>
```

```scss
.dialog-content .form-grid {
	display: grid;
	grid-template-columns: 1fr 1fr;
	gap: 1rem;

	.field {
		&.full-width { grid-column: 1 / -1; }

		label {
			display: block;
			margin-bottom: 0.5rem;
			font-weight: 500;
			color: var(--text-color);
		}

		input { width: 100%; }

		.p-error {
			display: block;
			margin-top: 0.35rem;
			font-size: 0.8rem;
			color: var(--red-500);
		}
	}
}

.dialog-footer {
	display: flex;
	justify-content: flex-end;
	gap: 0.5rem;
	// severity="success" ya lleva texto blanco en-componente (A5)
}

@media (max-width: 768px) {
	.dialog-content .form-grid { grid-template-columns: 1fr; }
}
```
**Header/Content/Footer con fondo del tema**: `edu-dialog` trae fondo de contenido propio (`--eduui-content-background`); para empatar con `--surface-ground`, estilar por clase plana sobre `styleClass` (cero `::ng-deep` con edu-* en features):

```scss
.edit-usuario-dialog {
	.edu-dialog-header { border-bottom: 1px solid var(--surface-300); }
	.edu-dialog-footer { border-top: 1px solid var(--surface-300); }
}
```

**Regla de DialogsSync**: NUNCA poner el `<edu-dialog>` dentro de `@if`. Siempre en el DOM con `[visible]` + `(visibleChange)`. Ver `reference/dialogs-sync.md`.

**Fields obligatorios marcados con `*` en el label** (convención de UX, no una regla de un vendor).

---

### B9 · Alert banners con `color-mix()`

Banners de información, advertencia o éxito (migración pending, preview de feature, ambiente dev) usan `color-mix()` para fondo tintado que **respeta tema light/dark**.

```html
<div class="migration-banner">
	<span><i class="pi pi-info-circle"></i> Hay contraseñas en texto plano que pueden migrarse.</span>
	<edu-button label="Migrar" icon="pi pi-shield" severity="warn" size="small" ... />
</div>

<div class="migration-banner migration-success">
	<span><i class="pi pi-check-circle"></i> Migración completada correctamente.</span>
</div>
```

```scss
.migration-banner {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 1rem;
	padding: 0.75rem 1rem;
	margin-bottom: 1rem;
	border-radius: 8px;
	background: color-mix(in srgb, var(--yellow-500) 15%, transparent);
	border: 1px solid var(--yellow-500);
	color: var(--text-color);
	font-size: 0.875rem;

	span {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	&.migration-success {
		background: color-mix(in srgb, var(--green-500) 15%, transparent);
		border-color: var(--green-500);
	}
}
```

**Paleta semántica**:

| Intención | Color base | Icono |
|---|---|---|
| Info / neutro | `var(--blue-500)` | `pi pi-info-circle` |
| Success | `var(--green-500)` | `pi pi-check-circle` |
| Warning (acción recomendada) | `var(--yellow-500)` | `pi pi-exclamation-triangle` |
| Danger (acción inmediata) | `var(--red-500)` | `pi pi-exclamation-circle` |

**Por qué `color-mix()` y no `rgba()` hardcoded**: `rgba(#e6a23c, 0.15)` queda lavado sobre tema dark. `color-mix` con `--yellow-500` resuelve automáticamente a la variante del tema.

---

### B10 · Drawer detalle (right-side)

`edu-drawer` right, **width 450px**. Avatar circle 80px arriba, name 1.25rem/600 centrado, tag de rol, luego **info list en `--surface-50`** con items `flex space-between`. Footer con botones Cerrar (text) + Editar (primary).

```html
<edu-drawer
	[visible]="visible()"
	(visibleChange)="onVisibleChange($event)"
	position="right"
	[style]="{ width: '450px' }"
	[modal]="true"
	header="Detalles del Usuario"
>
	<ng-template #header>
		<div class="drawer-header">
			<span>Detalles del Usuario</span>
		</div>
	</ng-template>

	@if (usuario()) {
		<div class="detail-content">
			<div class="detail-avatar">
				<i class="pi pi-user"></i>
			</div>

			<div class="detail-name">{{ usuario()!.apellidos | fullName: usuario()!.nombres }}</div>

			<edu-tag [value]="usuario()!.rol" [severity]="uiMapping.getRolSeverity(usuario()!.rol)" styleClass="tag-neutral" />

			<div class="detail-info">
				<div class="info-item">
					<span class="info-label">DNI</span>
					<span class="info-value">{{ usuario()!.dni }}</span>
				</div>
				<div class="info-item">
					<span class="info-label">Estado</span>
					<edu-tag [value]="usuario()!.estado | estadoLabel" [severity]="usuario()!.estado | estadoSeverity" styleClass="tag-neutral" />
				</div>
				@if (usuario()!.correo) {
					<div class="info-item">
						<span class="info-label">Correo</span>
						<span class="info-value">{{ usuario()!.correo }}</span>
					</div>
				}
				<!-- ... más info-items -->
			</div>
		</div>

		<div class="drawer-footer">
			<edu-button label="Cerrar" icon="pi pi-times" [text]="true" (click)="onClose()" [pt]="{ root: { 'aria-label': 'Cerrar' } }" />
			<edu-button label="Editar" icon="pi pi-pencil" severity="primary" (click)="onEdit()" [pt]="{ root: { 'aria-label': 'Editar' } }" />
		</div>
	}
</edu-drawer>
```

```scss
.drawer-header { font-weight: 600; font-size: 1.1rem; }

.detail-content {
	display: flex;
	flex-direction: column;
	align-items: center;
	padding: 1rem 0;

	.detail-avatar {
		width: 80px;
		height: 80px;
		display: flex;
		align-items: center;
		justify-content: center;
		background: var(--surface-200);
		border-radius: 50%;
		margin-bottom: 1rem;

		i { font-size: 2.5rem; color: var(--text-color); }
	}

	.detail-name {
		font-size: 1.25rem;
		font-weight: 600;
		margin-bottom: 0.5rem;
		text-align: center;
	}

	.detail-info {
		width: 100%;
		margin-top: 1.5rem;
		display: flex;
		flex-direction: column;
		gap: 1rem;
		padding: 1rem;
		background: var(--surface-50);
		border-radius: 8px;

		.info-item {
			display: flex;
			justify-content: space-between;
			align-items: center;

			.info-label { font-weight: 500; color: var(--text-color-secondary); }
			.info-value { font-weight: 500; color: var(--text-color); }
		}
	}
}

.drawer-footer {
	display: flex;
	justify-content: flex-end;
	gap: 0.5rem;
	padding-top: 1rem;
	border-top: 1px solid var(--surface-200);
	margin-top: 1.5rem;
}
```

// Sin `::ng-deep`: `edu-drawer` trae su theming en-componente (cero usos de `::ng-deep` con edu-* en features/) — acá solo layout propio (`.detail-content`, `.drawer-footer`).

**Cuándo usar drawer vs dialog**:

| Usar drawer | Usar dialog |
|---|---|
| Ver detalles read-only (sin editar) | Crear o editar (formulario) |
| Info adicional sin bloquear el flujo principal | Acción que requiere confirmación explícita |
| Puede quedar abierto mientras el usuario navega la lista | Modal estricto — bloquea hasta decisión |

---

### B11 · Dev banners (ambientes de desarrollo, features opt-in)

Variante de B9 pensada para información **visible solo en dev** o features en migración. Border dashed + tinte fuerte:

```scss
.dev-migration-panel {
	margin: 1.5rem 0;
	padding: 1.5rem;
	border: 2px dashed var(--yellow-500);
	border-radius: 8px;
	background: var(--yellow-50);

	h3 {
		margin: 0 0 0.5rem;
		color: var(--yellow-800);
		font-size: 1rem;
		i { margin-right: 0.5rem; }
	}

	p {
		margin: 0 0 1rem;
		color: var(--yellow-700);
		font-size: 0.875rem;
	}

	.migration-result {
		margin-top: 1rem;
		padding: 0.75rem;
		background: var(--green-50);
		border-radius: 6px;
		color: var(--green-800);
		font-size: 0.875rem;
	}
}
```

**Mostrarlo condicional a `isDev`** en el componente:

```typescript
readonly isDev = !environment.production;
```

```html
@if (isDev && !migracionCompletada()) {
	<div class="dev-migration-panel">
		<h3><i class="pi pi-wrench"></i> Migración de contraseñas pendiente</h3>
		<p>Hay N contraseñas en texto plano que pueden migrarse al campo encriptado.</p>
		<edu-button label="Ejecutar migración" severity="warn" size="small" (click)="onMigrar()" />
	</div>
}
```

**Diferencia vs B9**: B9 es un banner operativo (puede quedarse en producción). B11 es un banner de deuda técnica / migración one-time que vive hasta que la migración se ejecute. Border `dashed` + flag `isDev` son las señales visuales de "esto no es permanente".

---

### B12 · Tabs vs. segmented control (navegación por secciones)

La intranet usa **dos idiomas de navegación por secciones**, cada uno reservado para un propósito distinto. No son intercambiables — mezclarlos o usarlos sin criterio es lo que Case 5 de la auditoría de diseño (2026-08-03) marcó como inconsistencia.

**Tabs con subrayado verde (`edu-tabs`/`edu-tab`)** — usar cuando las secciones son **la misma vista, filtrada distinto** (mismo dataset, mismo layout, cambia el subconjunto o el modo). Ejemplos: Tickets (Bandeja / Tipos), Permisos (Por Rol / Catálogo), Asistencias (Gestión / Reportes / Panel).

**Segmented control de fondo sólido** — reservado para cuando las secciones son **visualizaciones de naturaleza distinta de los mismos datos** (no un filtro, una representación distinta: tabla vs. kanban vs. heatmap). Única instancia hoy: Monitoreo > Incidencias > Errores (Kanban / Tabla / Eventos / Heatmap / Priorización). Forzar esas 5 vistas a tabs les quitaría expresividad — la excepción es intencional, no accidental.

**Orden obligatorio: `<app-page-header>` va ANTES de `edu-tabs`, siempre, a nivel del componente shell — nunca dentro de cada tab-panel.** Si cada pestaña necesita acciones propias (un date-picker, un buscador), esas acciones van en un toolbar propio dentro del tab-panel, o se proyectan condicionalmente en el `header-actions` del shell — pero el `<app-page-header>` (ícono + H1 + subtítulo) no se duplica por pestaña. Ver `TicketAdminComponent`/`PermissionsRolesComponent` como referencia tras el fix de Case 5.

**Estas reglas son para vistas del mismo dato.** Si las secciones son **pantallas distintas** (cada una con su ruta, su título y sus datos) y son muchas, no son pestañas: ver B18 (menú lateral de módulo).

**Más de ~6 pestañas: agrupar, no desplazar (P-F12 F5; hoy sin consumidor, Pagos pasó al menú lateral de B18).** Una tira que se desplaza esconde pestañas (y la activa puede quedar fuera de vista). Se agrupan en **una sola `edu-tabs`** (una tablist: el teclado recorre todas; dos `edu-tabs` dejarían el grupo sin pestaña activa fuera del Tab) con un rótulo por grupo: `<span ngProjectAs="edu-tab" role="presentation">` antes de las pestañas del grupo, y la tira con `flex-wrap: wrap; overflow: visible` vía `:host ::ng-deep .edu-tabs__list`. Cada grupo es su propio `@for` de **un solo** `<edu-tab>` (un `@for` con varios nodos raíz no se proyecta). `edu-tabs-template-guard.spec.ts` acepta hijos con `ngProjectAs="edu-tab"`.

---

### B13 · Estado vacío — nunca sin encabezado (`app-empty-state`)

Case 10 de la auditoría de diseño (2026-08-03) encontró que varias pantallas (`ProfesorCursosComponent`, `EstudianteCursosComponent`) tenían una rama `@else if (lista vacía)` que reemplazaba TODO el contenido, incluido `<app-page-header>` — al quedarse sin datos, la pantalla perdía ícono + H1 + subtítulo por completo.

**Regla**: cualquier pantalla con un estado "sin datos" usa `<app-empty-state icon="..." title="..." [subtitle]="...opcional" message="...">` en lugar de armar el bloque a mano. El componente (`shared/components/empty-state`) renderiza siempre el `<app-page-header>` internamente — es estructuralmente imposible perder el encabezado al usarlo, porque no es una opción del componente, es su implementación.

```html
@if (vm().loading) {
	<edu-spinner />
} @else if (vm().items.length === 0) {
	<app-empty-state icon="pi pi-book" title="Mis Cursos" message="No tienes cursos asignados" />
} @else {
	<app-page-header icon="pi pi-book" title="Mis Cursos">...</app-page-header>
	...
}
```

No usar para estados vacíos DENTRO de una pantalla que ya tiene su propio `<app-page-header>` fijo (p. ej. una tabla vacía bajo un header que no depende de los datos) — ahí el `#emptymessage` de `edu-table` o un div simple siguen siendo correctos. `app-empty-state` es específicamente para cuando la ausencia de datos reemplazaba la pantalla completa, header incluido.

### B14 · Fila de archivo (`app-file-row`)

Antes de brief 747 la fila ícono + nombre + tamaño estaba copiada en 5 sitios del módulo de cursos, con 3 clasificadores de tipo y 2 formateadores de tamaño distintos.

**Regla**: toda lista de archivos adjuntos usa `<app-file-row>` (`shared/components/file-row`) en vez de armar la fila a mano. No definas `getFileIcon`/`getFileIconClass` locales: el tipo sale de `classifyFile` / `getFileKindMeta` y el tamaño de `formatFileSize` (`@core/helpers`, `file-type.utils.ts`), que también usan `FormatFileSizePipe` y `BlobStorageService`.

```html
<app-file-row
	[name]="archivo.nombreArchivo"
	[mimeType]="archivo.tipoArchivo"
	[sizeBytes]="archivo.tamanoBytes"
	(open)="openArchivo(archivo.urlArchivo)"
>
	<span actions><edu-button icon="pi pi-trash" [text]="true" severity="danger" /></span>
</app-file-row>
```

- La fila es un `<button>` (foco por teclado); el nombre se trunca con elipsis y `eduTooltip` muestra el nombre completo. `[small]="true"` para listas anidadas (p. ej. material de una tarea).
- El slot `actions` también admite una marca de estado junto a los botones (p. ej. `<span class="draft-tag">Borrador</span>` en archivos de profesor aún no publicados, P113 F4). La marca lleva **texto**, no solo color, y su `eduTooltip` explica la consecuencia («solo tú lo ves»).
- `(open)` es el gancho del visor in-app (F4 del P105): hoy los consumidores hacen `window.open`.
- Subida: `edu-file-upload` con `[accept]="UPLOAD_ACCEPT"` y `[maxFileSize]="UPLOAD_LIMITS.maxFileSizeBytes"`, y `validateUploadFile(file)` para extensión y largo de nombre (límites alineados con `FileUploadConfig.cs` del BE). Para avisar un rechazo usa `ErrorHandlerService.showWarning`, no `EduMessageService` inyectado: `ToastContainerComponent` provee su propia instancia y un toast enviado a la raíz nunca se ve.

### B15 · Listas por mes, formularios en panel lateral y piezas del calendario

Rediseño del módulo de calendario (`.claude/plan/calendario-redesign-b.md`): las páginas admin de **Eventos** y **Notificaciones** dejaron la tabla paginada por una lista y editan en un `edu-drawer` lateral. Reglas para repetirlo:

- **Tipo = forma + color, nunca solo color** (WCAG 1.4.1). `<app-event-type-marker [kind]>` dibuja rombo, triángulo, cuadrado, círculo, aro o círculo con halo (feriado). La paleta vive en un solo parcial (`event-type-marker/_event-kind-colors.scss`, mixin `event-kind-colors`) que consumen el marcador, `<app-date-badge>` y los chips del calendario. Un tipo que el sistema no conoce se muestra como `other` (`resolveEventMarkerKind`).
- **Estado temporal con texto**: `<app-time-status-chip [start] [end]>` (Próximo / En curso / Finalizado); `[labels]` cambia el texto de un estado (ej. «Vigente» para una vigencia). La lógica es `getTimeStatus` (`@shared/utils`), que compara días locales.
- **Lista agrupada por mes** con `groupByMonth` (`@shared/utils`). Sin paginación ni orden por columna cuando el volumen anual es de decenas; si crece, vuelve a `edu-table`.
- **Formulario largo en panel lateral**: `edu-drawer` (nunca dentro de `@if`, ver `dialogs-sync.md`) con bloques `<app-form-section heading hint>`, ícono con `<app-icon-picker>` (cuadrícula, no un select de nombres), opciones como **fila** (texto + descripción a la izquierda, `edu-toggle` con `ariaLabel` a la derecha) y una **vista previa viva** al inicio del formulario. Los campos de selección corta (tipo, prioridad, «Todos/Segmentar») son `edu-select-button`.
- **Textarea en el panel**: dale `min-height` propia; el `rows` y el autoajuste no alcanzan dentro de un overlay oculto y quedaba de una línea.
- **Años de un selector**: `buildYearOptions` (`@shared/utils`), nunca una lista fija.
- **Fechas**: el formulario guarda `'YYYY-MM-DD'`; al `edu-datepicker` se le pasa un `Date` estable (`computed` con `ymdToDate`) y se convierte al volver con `dateToYmd`. Formato de pantalla `dd/mm/yyyy`. Un `Date` nuevo en cada ciclo reinicia el mes visible del calendario.


### B16 · Tarjeta móvil de registro (`app-record-card`)

Patrón creado en P-F12 F7 (A2-P02) para que una tabla con muchas columnas se lea y se opere a 375 px **sin scroll horizontal**. Lo reutilizan las fases F8-F13 de pagos (Meses pagados, Panel, Sin dato, Consistencia, Importar). Vive en `@shared/components/record-card`.

- **Qué es**: `<app-record-card-list>` (`role="list"`) con una `<app-record-card>` (`role="listitem"`) por fila. La tarjeta lleva `title` + insignia `[badge]`, los datos en **dos columnas** (`[fields]`: `{ label, value, emphasis? }`), una nota `[detail]` y los botones `[actions]` debajo (44 px de alto). `[muted]` apaga y tacha un registro anulado.
- **Cuándo**: la tabla tiene ≥5 columnas, o acciones por fila que hoy quedan tras un scroll horizontal. Una lista larga de un solo dato (tickets, FAQ) sigue con `app-mobile-card-list` (paginada de a 5).
- **Tabla o tarjetas es decisión de la página**: `injectIsMobile('(max-width: 640px)')` (corte móvil de «Pagos»). La tarjeta no mira el ancho. `EstadoCuentaTablaComponent` ya hace el cambio: una misma definición de columnas (`ColumnaTabla`) alimenta tabla y tarjetas — `etiqueta` = insignia, `soloTabla` = la columna es el título, `destacada` = dato resaltado — y la plantilla `acciones` pasa tal cual a `[actions]`.
- **Título como texto, no `h4`**: una lista de 12 tarjetas no debe llenar el índice de encabezados del lector de pantalla. Cada botón de acción conserva su texto oculto («en Pensión · Septiembre»).
- **Sin fondo propio** (B1): solo borde de 12 px. Sin datos proyectados, `[detail]` y `[actions]` no ocupan espacio.
- **Botones táctiles**: el contenedor de acciones fija `--eduui-form-field-padding-y-sm` para que `size="small"` llegue a 44 px; las custom properties atraviesan el encapsulado de edu-ui (sin `::ng-deep`).
- **Sin `ColumnaTabla`** (F9, «¿Quiénes deben?»): cuando la tabla es del servidor (orden y paginación remotos) y sus acciones son enlaces, la página arma sus propias tarjetas con `app-record-card` (`QuienesDebenTarjetasComponent`) y `injectIsMobile` decide. Las tarjetas no ofrecen orden por columna: el servidor ordena por su criterio por defecto (decidido en F7/F8/F9). Los botones de acción se proyectan desde la plantilla del que los usa, así que el `.accion` de 44 px (azul oscuro, no `--primary-color`) se define en su propio `.scss`.
- **Tabla de ≥8 columnas en escritorio** (F9): el objetivo es que quepa sin scroll lateral a ~1100 px (rótulos cortos con el nombre completo en un `sr-only`, el chevron de detalle dentro de la celda del alumno, `padding` de celda de `0.5rem`). Si aun así falta ancho, la columna de acciones va fija a la derecha (`position: sticky; right: 0` con fondo opaco) para que la acción nunca quede fuera de pantalla. Medir con el mismo viewport y `scrollWidth` antes y después.
- **Panel de cifras en móvil** (F9): solo cambia el aspecto, así que va por CSS (`@media (max-width: 640px)`), sin duplicar el DOM: las frases largas pasan a un `<details>` («Qué significa cada cifra»), un texto de ayuda largo se pliega («Cómo se calcula») y un botón «Ir a …» lleva el foco al encabezado de la lista (`tabindex="-1"`, `scrollIntoView` respetando `prefers-reduced-motion`).

### B17 · Barra fija de cambios sin guardar

Patrón creado en P-F12 F14 (C1-P01) para una página con varias secciones editables, donde el botón de guardar queda lejos de lo editado. Hoy vive en la página (`pages/admin/pagos/configurar-anio/barra-cambios.component`), no en `shared`: promoverlo cuando una segunda pantalla lo necesite.

- **Presentacional**: recibe una entrada por sección con cambios (`nombre`, etiqueta de la acción, `motivo`) y emite «ir» y «descartar». La página decide qué hace cada una; «Descartar» siempre confirma.
- **No guarda**: lleva a la revisión o a la sección, así lo que viaja es lo que la persona confirmó.
- **Posición**: `sticky` en el `:host` (hijo directo de la página) con el mixin `pagos.sticky-actions`, que reserva el hueco del FAB. Los títulos que reciben el foco llevan `scroll-margin-block` para no quedar debajo.
- **Móvil (≤640 px)**: una línea por sección, botones de 44 px y sin `motivo` (lo muestra la sección). Medir el alto con el máximo de secciones: la primera versión ocupaba 412 de 600 px y quedó en 191.

### B18 · Menú lateral de módulo (excepción a las pestañas)

Patrón creado en P-F12-bis F4. Es una **excepción deliberada** a B12 y hoy tiene un solo consumidor: Pagos (`pages/admin/pagos/pagos-shell/pagos-nav.*`). Vive en la página, no en `shared`: promoverlo cuando un segundo módulo cumpla los criterios.

**Cuándo usarlo** (las cuatro a la vez):

- Las secciones son **pantallas distintas**: cada una con su ruta, su título y sus datos (no filtros del mismo dato).
- Son **7 o más** y se agrupan por propósito (Pagos: 9 en «Operación» y «Configuración»).
- La tira de pestañas se come el alto útil antes de que empiece el contenido.
- El módulo se usa **sobre todo en escritorio**.

**Cuándo NO**:

- Vistas del mismo dato, o 6 secciones o menos: pestañas (B12).
- Módulo que se usa sobre todo en el teléfono y con cambios frecuentes de sección: por debajo de 1024 px cambiar de pantalla cuesta **2 toques** dentro del grupo actual (botón, pantalla) y **4** hacia otro grupo (botón, «Volver», grupo, pantalla), frente a 1 de una pestaña visible.
- Pantallas con tablas anchas que no admiten perder **224 px** (13rem de menú más 1rem de separación). Medir cada tabla a 1024 px antes de aplicarlo: en Pagos, dos tablas pasaron a desplazarse de lado entre 1024 y ~1150 px. Se resolvió compactándolas según el ancho de su contenedor (`container-type: inline-size` en el envoltorio con scroll y `@container (max-width: …)`), no según el de la ventana.

**Cómo**:

- Es navegación de enlaces (`<nav aria-label>`, `aria-current="page"`, Tab y Enter), no un `tablist`: sin flechas ← →.
- La marca activa sale **solo** de la ruta vigente; no se adelanta al elegir.
- Desde 1024 px: grid `13rem minmax(0, 1fr)` y menú `sticky` bajo el encabezado (`--intranet-header-height`).
- Por debajo: botón de 44 px con la pantalla actual, que abre un `edu-drawer` desde abajo ya en las pantallas del grupo actual, con el foco en la vigente (`cdkFocusInitial`); «Volver» lleva a la lista de grupos. El corte móvil del **contenido** sigue en 640 px (B16).
- Los enlaces del cajón **no usan `routerLink`**: se cierra el cajón, se espera a que salga del DOM y recién se navega. Navegar con el cajón montado puede colgar la pestaña (`debt/debt-educa-web-drawer-navegacion-cuelga-pestana.md`).
- Un solo `<app-page-header>` en el shell (B12); cambian sus textos según la pantalla.
- Los textos de la UI dicen «pantalla», no «pestaña».

---

---

## 8. Tokens de color — Convención (D)

> **"Ningún color hex literal sobre fondo plano de la intranet. Siempre token."**

> ⚠️ **Corrección (brief 467, 2026-07-18)**: el tema PrimeNG Aura (v18+, ver `app.config.ts`) expone sus tokens **con prefijo `--p-`** (`--p-red-500`, `--p-blue-800`, `--p-surface-300`, `--p-text-color`, etc.) — **no** con el naming sin prefijo documentado abajo. Los nombres `--red-500`, `--blue-800`, `--surface-300`, `--text-color`, etc. **nunca fueron definidos por PrimeNG en este proyecto** y resolvían vacío en ~229 archivos `.scss` (~2598 usos) hasta que se agregó un alias de compatibilidad en `src/styles.scss` (bloque "PRIMENG TOKEN COMPATIBILITY SHIM") que reenvía cada nombre legacy a su `--p-*` real. **Seguí usando los nombres sin prefijo de la tabla de abajo** — funcionan gracias al shim — pero si necesitás un token que no está en la tabla, buscá el nombre real con prefijo `--p-` (inspeccionar `getComputedStyle(document.documentElement)` en devtools), no asumas que existe la variante sin prefijo.

### Mapa canónico

| Intención | Token | Valor aproximado | Usos |
|---|---|---|---|
| Error de formulario (invalid state, `.p-error`) | `var(--red-500)` | `#ef4444` | Borde + texto de campo inválido, mensaje de error bajo input |
| Error operativo fuerte (CRITICAL, eliminar, métrica alarmante) | `var(--red-600)` | `#dc2626` | Stat críticos, banner de error, icono de peligro, texto de alerta alta |
| Acento azul sobre fondo claro (textos y bordes destacados) | `var(--blue-800)` | `#1e40af` | Icono/texto sobre `--surface-100`, header destacado, link fuerte |
| Fondo de sección destacada | `var(--blue-100)` | `#dbeafe` | Fondo suave de banners informativos |
| Éxito operativo | `var(--green-500)`, `var(--green-600)` | `#22c55e`, `#16a34a` | Estado APROBADO, success banner |
| Advertencia | `var(--yellow-500)`, `var(--yellow-700)` | `#eab308`, `#a16207` | Tag warn, borde de alerta de cuidado |
| Texto blanco sobre fondo primario | `var(--white-color)` | `#ffffff` | Texto en botones `p-button-success` (ver A5) |

**Tokens nuevos (brief 521, `src/_tokens.scss`)** — capa de tokens semánticos, separada del `styles.scss` monolítico:

| Intención | Token | Valor aproximado | Usos |
|---|---|---|---|
| Acento interactivo (foco/hover/selección) | `var(--accent-interactive)`, `-hover`, `-light` | `#4338ca`, `#3730a3`, `#4f46e5` | Bordes/texto de foco, hover de nav, gradiente de avatar. Reemplaza el uso indebido de `--primary-color` (celeste de landing) como acento en la intranet |
| Elevación (`box-shadow` sin escala) | `var(--shadow-1)`, `-2`, `-3` | sutil → fuerte | Sustituye `rgba(0,0,0,x)` sueltos reinventados por componente |
| Tinte de estado (badge/banner fondo+borde+ícono) | `var(--tint-danger/warning/success/info-bg/border/icon)` | `color-mix()` sobre `--red/yellow/green/blue-500` | Mismo patrón que B9 (alert banners), centralizado |
| Estado de asistencia | `var(--attendance-presente/tardanza/falta/justificado/pendiente)` | verde/amarillo marca, `#f44336`, `#9c27b0`, `#9e9e9e` | Antes duplicado literal en 7 componentes de `components/attendance/*` |
| Indicador de navegación activa | `var(--nav-active)`, `-hover` | `#5c7a28`, `#7a9e3a` | Ítem/ruta activa en el menú lateral, distinto del verde de marca |
| Ámbar (advertencia fuerte / pendiente) | `var(--accent-amber)`, `-dark`, `--amber-100/800/900` | `#f59e0b`, `#d97706`, `#fef3c7`, `#92400e`, `#664d03` | Hex más repetido sin token detectado por el brief 521 (14 ocurrencias) |
| Esmeralda (distinto de `--green-500/600`) | `var(--emerald-50/200/300/500/600/800)` | familia Tailwind emerald | Íconos de estado "resuelto", leyenda de ambientes (campus-map) |
| Violeta (distinto de `--purple-500/700` de PrimeNG) | `var(--violet-50/200/500/600)` | familia Tailwind violet | Indicador "tipo imagen"/"académico", 6+ archivos |
| Oro (badge de prioridad alta) | `var(--gold-600/700/800)` | `#e6b800`, `#d4a700`, `#b8960a` | Rampa oscurecida de `--intranet-accent-color-yellow`, floating-notification-bell |
| Extremo oscuro del azul de marca | `var(--intranet-accent-color-blue-dark)` | `#1a2550` | Stop oscuro de gradientes con `--intranet-accent-color-blue` |
| Navy de tile/panel oscuro | `var(--navy-800/900)` | `#1e3a5f`, `#1a1a2e` | Headers de tabla (reports-result), tiles/fondo de video (videoconferencias) |
| Rosa | `var(--pink-500/600)` | `#ec4899`, `#db2777` | Categoría de prioridad, floating-notification-bell |
| Grises neutros puros (sin tinte azulado) | `var(--gray-200/300/400/500/600/700)`, `var(--black-color)` | `#e8e8e8`…`#333333`, `#000000` | Bordes de nav/scrollbar, texto fijo sobre badge saturado — distintos de `--surface-*` (tinte azulado deliberado) |
| Azul claro / cielo puntuales | `var(--blue-200)`, `var(--sky-bg)`, `var(--sky-500)` | `#bfdbfe`, `#e0f2fe`, `#0ea5e9` | Rungs faltantes en el shim, usos puntuales ya recurrentes |
| Rojo oscuro / amarillo claro puntuales | `var(--red-800)`, `var(--yellow-200)` | `#991b1b`, `#fde68a` | Badges "F"/crítico en reports, borde de folder tarea |

### Reglas

1. **No usar hex literal** (`#dc2626`, `#1e40af`, `#e24c4c`) en SCSS de componentes. Usar siempre el token equivalente.
2. **No reinventar variables locales** (`$priority-urgent: #dc2626`): si existe el token, usarlo directo (`$priority-urgent: var(--red-600)`). La SCSS var se mantiene solo como alias semántico local.
3. **No usar `color: white`** inline: el global (A5) lo aplica en `p-button-success`. Para otros botones con fondo oscuro, usar `var(--white-color)` del `:root`.
4. **Excepciones legítimas** (documentar inline con comentario `// motivo`):
   - **Sass color functions** (`color.adjust`, `darken`): la función necesita un color literal en compile time, no resuelve `var()`. Ej: `notification-quick-access.scss` usa `$priority-map` con hex literales para generar gradientes Sass.
   - **Canvas API** (`ctx.fillStyle = '#dc2626'`): el Canvas API no soporta `var()` directamente.
   - **Paletas de avatares / decorativas** (chat, foro): los colores son slots rotativos, no semánticos; no aplica esta convención.
5. **Fallback defensivo aceptable**: `var(--red-600, #dc2626)` es válido si el archivo se carga antes del tema o para resiliencia. Preferir sin fallback; con fallback si ya existe y funciona.

### Estado de migración (Plan 20 F4, 2026-04-17 — actualizado brief 521, 2026-08-04)

> ⚠️ **Corrección (brief 521, 2026-08-04)**: esta sección decía "3 excepciones activas" desde abril, pero el audit `xrepo-95` (segunda pasada) encontró 636 líneas de hex hardcodeado vigentes en 143 archivos el mismo día que se escribe esta nota — la migración de Plan 20 F4 nunca cubrió toda la intranet, o hubo regresión sostenida desde entonces. No se investigó la causa (no es el objetivo del brief 521); esta sección ahora refleja el estado real verificado, no el historial de abril.

- **Brief 521 (2026-08-04)**: migración completa de ~130 archivos / ~660 hex bare hacia el vocabulario de esta tabla + la capa de tokens nuevos en `src/_tokens.scss` (ver bloque debajo). **0 hex bare sin resolver** en `features/intranet` al cierre — el único hex restante son las 3 excepciones documentadas (Sass compile-time, avatar/decorativas) más una paleta autocontenida de un solo archivo resuelta con variables Sass locales (`campus-3d-view.component.scss`, sin equivalente global porque no se reusa en ningún otro lado).
- **Admin pages**: migradas (usuarios, error-logs, feedback-reports, classrooms, schedules, campus, ctest-k6).
- **Shared**: migrado (form-field-error, feedback-report-dialog, voice-button, user-profile-menu, floating-notification-bell, feedback-report-launcher — brief 463).
- **Cross-role + profesor + estudiante**: migrados (reports, attendance widgets, home widgets, student tabs, health-justification-list).
- **Excepciones activas**: 3 archivos con hex literal justificado (notification-quick-access Sass, campus-minimap Canvas, mensajería/foro avatar palettes) — confirmadas vigentes por el brief 521.

### Shim de compatibilidad de tokens (brief 467, 2026-07-18)

Los nombres sin prefijo (`--red-600`, `--surface-300`, `--text-color`, etc.) resuelven vía un alias `:root` en `src/styles.scss` que reenvía a su equivalente real `--p-*`. Cubre paleta completa (blue/green/orange/purple/red/yellow/primary/surface 0-950) + `--text-color`/`--text-color-secondary`/`--primary-color-text`.

**5 tokens semánticos con mapeo best-effort** (PrimeNG v18 no tiene equivalente 1:1, el concepto fue renombrado — verificar visualmente si se nota drift sutil):

| Legacy | Alias aplicado |
|---|---|
| `--surface-card` | `var(--p-content-background)` |
| `--surface-ground` | `var(--p-surface-50)` |
| `--surface-hover` | `var(--p-content-hover-background)` |
| `--surface-overlay` | `var(--p-overlay-modal-background)` |
| `--surface-border` | `var(--p-content-border-color)` |

**No cubierto por el shim** (bugs preexistentes, separados de este root cause — no tocar sin brief dedicado): `--primary-color-rgb` (1 uso, `features/public/contact`, necesita triplete RGB no un hex), `--border-radius`, `--font-family-mono`/`--font-family-monospace`, `--font-weight-medium`, `--menu-font-size`, `--intranet-accent-color-blue-hover`/`--intranet-accent-color-red`/`--intranet-border-color`/`--intranet-primary-color`.

Buscar tokens hardcoded restantes:

```bash
# Los 3 tokens principales del design system
grep -rn "#e24c4c\|#dc2626\|#1e40af" src/ --include="*.scss" --include="*.ts"

# color: white inline (solo HTML)
grep -rn 'style="color: white' src/ --include="*.html"
```

---

## ❌ NO hacer

```scss
// ❌ INCORRECTO - duplica lo que ya trae edu-table en-componente
:host ::ng-deep {
	edu-table {
		background: transparent;
		// ...
	}
}

// ❌ INCORRECTO - override per-component de inputs/selects (el reset global ya no existe;
// los fields traen theming propio; esto además apunta a selectores muertos si usa .p-*)
:host ::ng-deep {
	.p-inputtext {
		background: transparent;
		color: var(--text-color);
		border-color: var(--surface-300);
		// ...
	}
}

// ❌ INCORRECTO - cada stat-card repetía esto
.stat-card {
	background: var(--surface-card, #ffffff);
	// ...
}
```

## ✅ SÍ hacer

- Confiar en los componentes — basta usar `<edu-table>`, `<edu-select>`, `<edu-button [text]="true">`, `class="stat-card"`, `class="label-uppercase"` dentro de la intranet y funciona.
- Para variantes de color de stat-card, modificar `border` y `color`, no `background`:

```scss
.stat-card {
	&.stat-new { border-left: 4px solid #1e40af; }
	&.stat-resolved { border-left: 4px solid #16a34a; }

	.stat-icon { color: var(--text-color-secondary); }
	.stat-value { color: var(--text-color); }

	&--critical {
		border-color: var(--red-600);
		.stat-icon { color: var(--red-600); }
		.stat-value { color: var(--red-600); }
	}
}
```

---

## ⚠️ Cuidado con wrappers

La transparencia en-componente cubre `edu-table`, `edu-paginator` y el global `.stat-card`, pero **NO** contenedores custom (`section`, `div`) que los envuelvan. Si ves fondo blanco detrás de estos elementos, revisa el padre:

```scss
// ❌ INCORRECTO — el wrapper rompe la transparencia visualmente
.table-section {
	background: var(--surface-card, #ffffff);
	// ...
}

// ✅ CORRECTO — el wrapper también respeta --surface-ground
.table-section {
	background: transparent;
	// ...
}
```

**Regla práctica**: cualquier `section`/`div` que envuelva tablas, paginadores o stat-cards debe tener `background: transparent` (o no declarar background), salvo casos excepcionales con motivo documentado.

---

## Excepciones legítimas (raras)

Si una tabla/card/input específica requiere fondo propio (ej: enfatizar un panel de resumen), override explícito con justificación:

```scss
// Motivo: panel de KPIs destacado en dashboard de dirección
:host ::ng-deep edu-table {
	background: var(--surface-card) !important;
}
```

El escape hatch exige comentario con la razón específica del negocio — "lo necesito" no es razón suficiente.

### Canvas / editores imperativos

Las páginas que renderizan sobre `<canvas>` o usan layout imperativo no se rigen por las pautas B1-B11. La página `/intranet/admin/campus` (editor 2D/3D del campus) es el caso canónico:

- Header + toolbar siguen el estándar (B2/B7, A2 vía global).
- El área del editor (canvas + tooltips de selección + overlays decorativos) usa shadows y backgrounds propios porque el feedback visual depende del depth (selección flotante, drag previews, overlays sobre el grid).
- Los subcomponentes `campus-editor`, `horarios-curso-picker`, `permisos-edit-dialog` están listados como excepciones (Plan 20 F5.2). (`horarios-weekly-view` se borró como código muerto en el brief 1006.)
- `campus-minimap.service.ts` usa `ctx.fillStyle = '#dc2626'` literal porque Canvas API no resuelve `var()`.

No abrir excepciones nuevas para "componentes con animación" o "páginas complejas" — el listado vive en la task `design-system-from-usuarios.md` y se actualiza con justificación.

---

## Historial

- **Fase 0 (pre-2026-04-17)** — Transparencia per-component (pattern `::ng-deep .p-datatable { ... }` repetido en cada `.scss`, y `.stat-card { background: var(--surface-card) }` en 19+ archivos).
- **Fase 1 (2026-04-17)** — Migrado a global: tablas, paginador, stat-cards. Regla original `table-transparency.md` creada.
- **Fase 2 (2026-04-17, Design System F1)** — Renombrado a `design-system.md`. Agregados A2 (inputs/selects reset), A3 (buttons text/outlined), A4 (utility `.label-uppercase`).
- **Fase 3 (2026-04-17, Design System F3)** — Agregada sección 7 (antes 6) con pautas recomendadas B1-B11 (container con border, page header, stat card, tabla, row actions triplet, filter bar, botones canónicos, dialogs, alert banners con `color-mix()`, drawer detalle, dev banners). Extraídas literalmente de `/intranet/admin/usuarios`.
- **Fase 4 (2026-08-03, Design System F4)** — B3 (stat card) migrado de "copiá este HTML" a componente compartido `<app-kpi-stats>`. Auditoría de consistencia visual detectó 8 implementaciones divergentes del mismo patrón (Usuarios, Cursos, Horarios, Rendimiento, Salones, Asistencias, Permisos/Roles, Errores, Rate Limit); todas migradas salvo Usuarios (excepción documentada — es un filtro clickeable, no una tarjeta de solo lectura).
- **Fase 4 (2026-04-17, Design System F4)** — Agregada sección 5 (A5: `p-button-success` con texto blanco global) + sección 8 (D: Tokens de color con mapa canónico). Migrados ~30 archivos de admin/shared/cross-role/profesor/estudiante: `#e24c4c → var(--red-500)`, `#dc2626 → var(--red-600)`, `#1e40af → var(--blue-800)`. Eliminado `style="color: white"` inline en `usuarios-header`. Excepciones justificadas documentadas (Sass color functions, Canvas API, avatar palettes). Deuda C1/C4 resuelta, C3 resuelta con token; C2 resuelta en todas las rutas migrables.
- **Fase 5 (2026-08-03, Design System F5, Case 5 de la auditoría)** — Agregado B12 (tabs vs. segmented control): documenta como regla intencional los dos idiomas de navegación (tabs = filtrar la misma vista, segmented control = visualización alternativa — reservado a Monitoreo > Incidencias > Errores) y fija el orden `<app-page-header>` antes de `p-tabs`, a nivel del shell. Corregido el orden invertido (header duplicado dentro de cada tab-panel) en `TicketAdminComponent` (Bandeja/Tipos) y `PermissionsRolesComponent` (Por Rol/Catálogo — `VistasComponent` perdió su `<app-page-header>` propio, el botón "Refrescar" se movió al toolbar de filtros).
- **Fase 5 (2026-08-03, Design System F5, Case 10 de la auditoría)** — Agregado B13 (estado vacío nunca sin encabezado) y creado el componente compartido `<app-empty-state>` (`shared/components/empty-state`), que envuelve `<app-page-header>` internamente. Migrados `ProfesorCursosComponent` y `EstudianteCursosComponent` (ambos perdían el header completo en la rama de "sin cursos asignados").
- **Fase 6 (2026-09-17, brief 658)** — Migración PrimeNG → edu-ui del propio doc: `p-table/p-select/p-dialog/p-drawer/pButton/pInputText` → `edu-table/edu-select/edu-dialog/edu-drawer/edu-button` + `input eduInputText`; variantes por clase (`p-button-text/outlined/success`, `p-button-sm`) → props (`[text]/[outlined]/severity/size`); bloques `::ng-deep .p-*` eliminados (cero usos de `::ng-deep` con edu-* en features/ — los internos vienen themeados en-componente); bloques globales `.p-datatable/.p-inputtext/.p-button` de §1-§3/§5 marcados como eliminados de `styles.scss` (P79). §8 Tokens intacto (shim `--p-*` intencional).

- **Fase 7 (2026-10-01, brief 747)** — Agregado B14 (fila de archivo compartida `app-file-row`, clasificador/formateador únicos en `@core/helpers`, límites de subida). Piloto: `curso-content-readonly-dialog`; resto de sitios en F2/F3 del P105.

Overrides existentes son redundantes con los globales pero no rompen nada — se pueden limpiar incrementalmente al tocar cada archivo.

---

## Buscar overrides redundantes (cleanup gradual)

```bash
# Tablas con override local redundante (incluye restos p-* muertos)
grep -rn "p-datatable\|edu-table" src/ --include="*.scss" | grep -v "styles.scss"

# Stat-cards con background explícito
grep -rn "stat-card" src/ --include="*.scss" | grep -i "background"

# Inputs/selects con patrón de reset viejo (los selectores .p-* ya no existen)
grep -rn "p-inputtext\|p-select\|eduInputText\|edu-select" src/app/features/intranet --include="*.scss" | grep -v "styles.scss"

# Botones text/outlined con overrides de color local
grep -rn "p-button-text\|p-button-outlined\|\[text\]\|\[outlined\]" src/app/features/intranet --include="*.scss" | grep -i "color:"
```
