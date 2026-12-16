# `/wt-new` — override de `educa-web`

> Override de `~/.claude/commands/wt-new.md`. Solo deltas: cada sección de abajo reemplaza a la del mismo nombre en el global (o se suma si no existe). Todo lo no listado sale del global.

## Qué hago

### 1. Resolver contexto

```powershell
$mainRepo = (git rev-parse --git-common-dir | ForEach-Object { (Resolve-Path "$_/..").Path })
$project = Split-Path $mainRepo -Leaf
$parent = Split-Path $mainRepo -Parent
$manifestPath = "$mainRepo/.claude/.locks/worktrees.json"
```

### 2. Validar precondiciones

- El argumento `<NNN>-<slug>` es válido (NNN = 3 dígitos, slug = kebab-case).
- La branch `chat/<NNN>-<slug>` no existe ya (`git branch --list`).
- El directorio `<parent>/<project>-wt/<NNN>-<slug>` no existe.
- Leer manifest — no hay entry activa con el mismo `chatId`.

### 3. Bootstrap (si es primer worktree)

Si `<mainRepo>/.claude/.locks/` no existe:

```powershell
New-Item -ItemType Directory -Force "$mainRepo/.claude/.locks"
```

Si `worktrees.json` no existe, crear con `{ "version": 1, "active": [] }`.

### 4. Buscar brief asociado

Buscar en `<mainRepo>/.claude/chats/open/` un archivo que empiece con `<NNN>-`. Si existe, ese es el brief que se lockea. Si no existe, avisar que no hay brief — el worktree se crea igual pero sin lock (uso informal).

### 5. Crear worktree + branch

```powershell
$wtPath = "$parent/$project-wt/$NNN-$slug"
git worktree add -b "chat/$NNN-$slug" $wtPath
```

### 6. Registrar en manifest

Leer `worktrees.json`, agregar entry al array `active`:

```json
{
  "chatId": "<NNN>",
  "slug": "<slug>",
  "branch": "chat/<NNN>-<slug>",
  "path": "<wtPath>",
  "briefRef": "chats/open/<NNN>-<slug>.md",
  "plan": null,
  "phase": null,
  "startedAt": "<ISO-8601>",
  "lastHeartbeat": "<ISO-8601>",
  "touches": [],
  "exclusive": false
}
```

Si el brief existe y tiene frontmatter con `Plan:`, `Fase:`, `touches:`, `exclusive:`, extraer esos valores.

### 7. Reportar

```text
## ✅ Worktree creado

| Campo | Valor |
|---|---|
| Branch | `chat/<NNN>-<slug>` |
| Path | `<wtPath>` |
| Brief | `chats/open/<NNN>-...md` (lockeado en manifest) |
| Manifest | `.claude/.locks/worktrees.json` (1 active) |

**Siguiente paso**: abrí Claude Code en `<wtPath>` y tipeá `/go`.
```
