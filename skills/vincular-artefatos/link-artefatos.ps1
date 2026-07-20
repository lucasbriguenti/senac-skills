# Cria links simbólicos entre a raiz do repositório atual e a pasta
# correspondente em SENAC.Modelos.Artefatos\artefatos\<projeto>.
# Uso: link-artefatos.ps1 [-Projeto NOME] [-ArtefatosPath CAMINHO]
[CmdletBinding()]
param(
    [string]$Projeto,
    [string]$ArtefatosPath
)

$ErrorActionPreference = "Stop"

function Resolve-MaybePath {
    param([string]$Path, [string]$BaseDir)
    if ([System.IO.Path]::IsPathRooted($Path)) {
        return [System.IO.Path]::GetFullPath($Path)
    }
    return [System.IO.Path]::GetFullPath((Join-Path $BaseDir $Path))
}

$gitRoot = git rev-parse --show-toplevel 2>$null
if (-not $gitRoot) {
    Write-Error "Rode isso dentro de um repositorio git."
    exit 1
}
$projectRoot = ($gitRoot -replace '/', '\')

if (-not $Projeto) { $Projeto = Split-Path $projectRoot -Leaf }
$parentDir = Split-Path $projectRoot -Parent
if (-not $ArtefatosPath) { $ArtefatosPath = Join-Path $parentDir "SENAC.Modelos.Artefatos" }

if (-not (Test-Path -LiteralPath $ArtefatosPath -PathType Container)) {
    Write-Error "Repositorio SENAC.Modelos.Artefatos nao encontrado em '$ArtefatosPath'. Clone-o como pasta irma de '$projectRoot', ou passe -ArtefatosPath <caminho>."
    exit 1
}

$sourceDir = Join-Path $ArtefatosPath "artefatos\$Projeto"
if (-not (Test-Path -LiteralPath $sourceDir -PathType Container)) {
    Write-Error "Pasta de artefatos '$sourceDir' nao existe."
    Write-Host "Projetos disponiveis em '$ArtefatosPath\artefatos':"
    Get-ChildItem (Join-Path $ArtefatosPath "artefatos") -Directory | Select-Object -ExpandProperty Name
    exit 1
}

Write-Host "Projeto:            $Projeto"
Write-Host "Pasta do projeto:   $projectRoot"
Write-Host "Fonte de artefatos: $sourceDir"
Write-Host ""

$created = @()
$alreadyOk = @()
$conflicts = @()
$privilegeError = $false

Get-ChildItem -Force -LiteralPath $sourceDir | ForEach-Object {
    $name = $_.Name
    $entry = $_.FullName
    $dest = Join-Path $projectRoot $name

    $existing = Get-Item -Force -LiteralPath $dest -ErrorAction SilentlyContinue

    if ($existing -and $existing.LinkType) {
        $rawTarget = $existing.Target
        if ($rawTarget -is [array]) { $rawTarget = $rawTarget[0] }
        $currentResolved = Resolve-MaybePath -Path $rawTarget -BaseDir $projectRoot
        if ($currentResolved -eq $entry) {
            $alreadyOk += $name
        } else {
            $conflicts += "$name (link aponta para: $rawTarget)"
        }
        return
    } elseif ($existing) {
        $conflicts += "$name (ja existe como arquivo/pasta real, nao e link)"
        return
    }

    try {
        New-Item -ItemType SymbolicLink -Path $dest -Target $entry -ErrorAction Stop | Out-Null
        $created += $name
    } catch {
        if ($_.Exception.Message -match "privilege|elevat|denied|acesso") {
            $privilegeError = $true
        }
        $conflicts += "$name (falha ao criar link: $($_.Exception.Message))"
    }
}

Write-Host "Criados agora ($($created.Count)):"
$created | ForEach-Object { Write-Host "  $_" }
Write-Host ""
Write-Host "Ja vinculados ($($alreadyOk.Count)):"
$alreadyOk | ForEach-Object { Write-Host "  $_" }
Write-Host ""
Write-Host "Conflitos - resolva manualmente ($($conflicts.Count)):"
$conflicts | ForEach-Object { Write-Host "  $_" }

if ($privilegeError) {
    Write-Host ""
    Write-Host "Falha de permissao ao criar link simbolico no Windows. Resolva com UMA das opcoes e rode de novo:"
    Write-Host "  1) Ative o Modo de Desenvolvedor: Configuracoes > Privacidade e seguranca > Para desenvolvedores > Modo de desenvolvedor (ON)."
    Write-Host "  2) Ou abra o PowerShell 'Como Administrador' uma unica vez."
}

$gitignorePath = Join-Path $projectRoot ".gitignore"
$gitignoreAdded = @()
if (Test-Path -LiteralPath $gitignorePath -PathType Leaf) {
    $allNames = $created + $alreadyOk
    $existingLines = @(Get-Content -LiteralPath $gitignorePath)
    foreach ($name in $allNames) {
        if ($existingLines -notcontains $name) {
            Add-Content -LiteralPath $gitignorePath -Value $name
            $gitignoreAdded += $name
            $existingLines += $name
        }
    }
    Write-Host ""
    Write-Host "Adicionados ao .gitignore ($($gitignoreAdded.Count)):"
    $gitignoreAdded | ForEach-Object { Write-Host "  $_" }
}
