param(
    [string]$Godot = "godot",
    [switch]$SkipTests
)

$ErrorActionPreference = "Stop"
$desktop = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$repoRoot = (Resolve-Path (Join-Path $desktop "..")).Path
$projectFile = Join-Path $desktop "project.godot"
$versionMatch = [regex]::Match((Get-Content -LiteralPath $projectFile -Raw), 'config/version="([^"]+)"')
if (-not $versionMatch.Success) {
    throw "Could not read config/version from project.godot"
}
$version = $versionMatch.Groups[1].Value
$stageName = "Scattershift-beta-win64"
$stage = Join-Path $desktop "exports\$stageName"
$zipPath = Join-Path $desktop "exports\Scattershift-$version-win64.zip"
$hashPath = "$zipPath.sha256"

if (-not (Get-Command $Godot -ErrorAction SilentlyContinue) -and -not (Test-Path -LiteralPath $Godot)) {
    throw "Godot executable not found: $Godot. Pass -Godot <path-to-godot.exe>."
}

if (Test-Path -LiteralPath $stage) {
    Remove-Item -LiteralPath $stage -Recurse -Force
}
New-Item -ItemType Directory -Force -Path $stage | Out-Null

if (-not $SkipTests) {
    Write-Host "Running headless checks before export..."
    & $Godot --headless --path $desktop -- --wide-check
    if ($LASTEXITCODE -ne 0) { throw "wide-check failed ($LASTEXITCODE)" }
    & $Godot --headless --path $desktop -- --smoke
    if ($LASTEXITCODE -ne 0) { throw "smoke check failed ($LASTEXITCODE)" }
}

Write-Host "Exporting Windows release preset ($version)..."
& $Godot --headless --editor --path $desktop --import --quit
if ($LASTEXITCODE -ne 0) { throw "import failed ($LASTEXITCODE)" }
& $Godot --headless --path $desktop --export-release "Windows Desktop" "exports/$stageName/Scattershift.exe"
if ($LASTEXITCODE -ne 0) { throw "export failed ($LASTEXITCODE)" }
$exe = Join-Path $stage "Scattershift.exe"
if (-not (Test-Path -LiteralPath $exe)) {
    throw "Export did not produce $exe"
}

# Godot copies the Terrain3D GDExtension DLL beside the executable, while the exported
# .gdextension still resolves its library under addons/terrain_3d/bin/. Put it where the
# runtime looks for it so the 3D valley loads in the exported build.
$dllName = "libterrain.windows.release.x86_64.dll"
$dllRoot = Join-Path $stage $dllName
$dllDir = Join-Path $stage "addons\terrain_3d\bin"
$dllTarget = Join-Path $dllDir $dllName
if (Test-Path -LiteralPath $dllRoot) {
    New-Item -ItemType Directory -Force -Path $dllDir | Out-Null
    Move-Item -LiteralPath $dllRoot -Destination $dllTarget -Force
}
if (-not (Test-Path -LiteralPath $dllTarget)) {
    throw "Missing Terrain3D runtime DLL: $dllTarget"
}

$notices = Join-Path $stage "licenses"
New-Item -ItemType Directory -Force -Path $notices | Out-Null
$terrainLicense = Join-Path $desktop "addons\terrain_3d\LICENSE.txt"
if (Test-Path -LiteralPath $terrainLicense) {
    Copy-Item -LiteralPath $terrainLicense -Destination (Join-Path $notices "Terrain3D-LICENSE.txt") -Force
}
$iconsLicense = Join-Path $desktop "addons\at-icons\LICENSE.txt"
if (Test-Path -LiteralPath $iconsLicense) {
    Copy-Item -LiteralPath $iconsLicense -Destination (Join-Path $notices "at-icons-LICENSE.txt") -Force
}
$godotLicense = @'
MIT License

Copyright (c) 2014-present Godot Engine contributors.
Copyright (c) 2007-2014 Juan Linietsky, Ariel Manzur.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
'@
Set-Content -LiteralPath (Join-Path $notices "Godot-LICENSE.txt") -Value $godotLicense -Encoding ascii

$readme = @'
SCATTERSHIFT - WINDOWS BETA
Version: {{VERSION}}

Thanks for testing the beta. Double-click Scattershift.exe to play. Keep this folder
intact: the addons\terrain_3d\bin DLL must stay beside the executable for the 3D
valley and mountains to load (without it the game falls back to the road only).

CONTROLS
  Steer: A / D or arrow keys (controller: left stick)
  Nitro: Space (A)
  Fire: F (X)
  Missile: G
  Air trick: Q (Y)
  Shockwave Slam (while airborne): S / Down (B)
  Classic active reload / rail-beam: F at the sweet spot at 0/5 ammo
  Start / retry: Enter        Pause: Esc
  Fullscreen: F11             Mute: M
  Switch wide style in a run: 1 CRUISE / 2 BOUNTY / 3 GAUNTLET

WHAT TO TRY
  - Solo Play: seven-lane highway, CRUISE/BOUNTY/GAUNTLET styles, Terrain3D valley.
  - Regular ammo (F): forward tracer streams; side tracers unlock at combo 4 and 7.
  - Scattershift chains: shot cones hop into neighbors, cargo tumbles, tyres roll, fuel
    barrels blast nearby lanes, and barricades become golden boost ramps. Chain up to x4.
  - Ballistic missile (G): flies straight down your lane like a bullet and explodes on the
    first obstacle or interceptor it reaches; barrels still explode and barricades still
    pop into ramps.
  - Boost ramps: golden ramps launch you over hazards. Q tricks, S slams, or land clean.
  - Optional interceptors: Settings -> Interceptors (wide) toggles Hunter/Warden/Phantom
    rivals with inbound warnings, nitro boosts, rail/plasma shots and barricade drops.
  - Settings has separate MUSIC and EFFECTS sliders, ghost toggle and remappable keys.
  - MULTIPLAYER hub: BOT DUEL vs 1-3 smart AI rivals (Distance/Sprint/Knockout,
    difficulty + wide style, lives, results/rematch) or LAN ROOM on UDP 7777.
    LAN now uses the same wide 7-lane mechanics and smooth remote racers.
  - Daily Run still uses the classic three-lane mode.

BETA NOTES / KNOWN GAPS
  - Contracts, heat gates, mini-contract goals, the classic Interceptor boss and weather
    have not been ported to the wide highway yet. Wide runs one active interceptor at a
    time; Bot Duel supports 1-3 AI rivals; classic/Daily still use the older obstacle
    collision.
  - LAN is for trusted local networks (UDP port 7777); there is no online matchmaking.
  - Bot Duel and the wide interceptors are native GDScript AI; no LimboAI runtime is needed.
  - The executable is unsigned, so Windows SmartScreen may warn on first launch.
    Choose "More info" then "Run anyway" if you trust the build.
  - Existing saves/settings/ghosts stay in the Godot user-data directory.
  - Logs live in that folder under logs\godot.log if you need to report a crash.
  - Please report what you were doing, what happened, and if possible a screenshot.

THIRD-PARTY
  Godot Engine (MIT), Terrain3D 1.1.0 (MIT) and the @icons bullet silhouette (MIT).
  License texts are in the licenses\ folder.
'@
$readme = $readme.Replace("{{VERSION}}", $version).Replace("`r`n", "`n")
Set-Content -LiteralPath (Join-Path $stage "README.txt") -Value $readme -Encoding utf8

Write-Host "Packaging zip..."
if (Test-Path -LiteralPath $zipPath) { Remove-Item -LiteralPath $zipPath -Force }
Compress-Archive -Path (Join-Path $stage "*") -DestinationPath $zipPath -CompressionLevel Optimal
$hash = (Get-FileHash -LiteralPath $zipPath -Algorithm SHA256).Hash.ToLowerInvariant()
Set-Content -LiteralPath $hashPath -Value "$hash  $(Split-Path $zipPath -Leaf)" -Encoding ascii

$exeSize = [math]::Round((Get-Item -LiteralPath $exe).Length / 1MB, 1)
$zipSize = [math]::Round((Get-Item -LiteralPath $zipPath).Length / 1MB, 1)
Write-Host "Beta build ready: $stage"
Write-Host "  Scattershift.exe: $exeSize MB"
Write-Host "  Zip:          $zipPath ($zipSize MB)"
Write-Host "  SHA256:       $hash"
