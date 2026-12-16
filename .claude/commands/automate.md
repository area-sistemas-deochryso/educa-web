# `/automate` — override de `educa-coord`

> Override de `~/.claude/commands/automate.md`. Solo deltas: cada sección de abajo reemplaza a la del mismo nombre en el global (o se suma si no existe). Todo lo no listado sale del global.

## Herramientas clave

### PowerShell $PROFILE

Path: valor de `$PROFILE` en la terminal del usuario.

Patrón base para una función wrapper:

```powershell
function <alias> {
    # 1. Detect context (git, files, env vars)
    # 2. Build args
    # 3. Schedule SendKeys if needed (Start-Job)
    # 4. Launch the wrapped command
    <command> @args
}
```

### SendKeys

```powershell
Start-Job -ScriptBlock {
    param($text)
    Add-Type -AssemblyName System.Windows.Forms
    Start-Sleep -Milliseconds <delay>
    [System.Windows.Forms.SendKeys]::SendWait("$text{ENTER}")
} -ArgumentList $value | Out-Null
```

Consideraciones:

- **Timing**: empezar con 1500ms, bajar iterativamente. Demasiado bajo = el comando llega antes de que la app esté lista. Demasiado alto = el usuario espera innecesariamente.
- **Race con typing**: si el usuario está tipeando cuando dispara SendKeys, los caracteres se mezclan. Mitigar con delay inicial suficiente.
- **Múltiples comandos secuenciales**: encadenar con `Start-Sleep` entre cada `SendWait`. Ejemplo de auto-tune: `/model` + sleep + `/effort` + sleep + prompt de continuación.
- **Dialogs de confirmación**: algunos slash commands abren un dialog (ej: `/effort` pide "Yes/No"). Agregar `{ENTER}` extra o usar variantes que no abren dialog (ej: `/effort auto`).
- **Foco de ventana**: `SendKeys` envía al proceso con foco. Si el usuario cambia de ventana durante el delay, el input va a la ventana equivocada.

### Detección de contexto

Señales comunes para decisiones automáticas:

| Señal | Cómo detectar | Ejemplo de uso |
|---|---|---|
| Repo actual | `git rev-parse --show-toplevel` | Nombre de sesión |
| Rama actual | `git branch --show-current` | Nombre de sesión |
| Stack/tecnología | `Test-Path` de archivos señal (`*.sln`, `angular.json`, `package.json`, etc.) | Color de sesión |
| Variables de entorno | `$env:VAR` | Ambiente (dev/staging/prod) |
| Directorio actual | `$PWD` | Contexto de trabajo |
