# Run project Python from the repo root with QGIS GDAL/PROJ and the project .venv.
# usage:  .\scripts\py.ps1 scripts\10_build_grid.py [args]
#         .\scripts\py.ps1 -m pip list
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$qgis = 'C:\Program Files\QGIS 4.2.1'
$env:PATH = "$qgis\bin;$env:PATH"
$env:PROJ_DATA = "$qgis\share\proj"
$env:GDAL_DATA = "$qgis\apps\gdal\share\gdal"
$env:PYTHONPATH = "$root\src"
$env:PYTHONUTF8 = '1'
$py = Join-Path $root '.venv\Scripts\python.exe'
if (-not (Test-Path $py)) { $py = "$qgis\apps\Python312\python.exe" }
Push-Location $root
try {
    & $py @args
    exit $LASTEXITCODE
} finally {
    Pop-Location
}
