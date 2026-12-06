# Screen smoke test (D19): start headless Chrome with remote debugging, run tests/web/smoke.js (CDP),
# then stop only the Chrome process tree this script started.
# usage:  .\tests\web\smoke.ps1 -Url <url> -ExpectRows <n> [-Pattern <regex>] [-ExpectTiles] [-PrintOrder] [-Out <png>]
#                               [-Width <px>] [-Height <px>]
# Default pattern data-dong-row = dong rows of the #s3 per-centre table; -PrintOrder prints their dong codes in table order.
# Viewport -Width x -Height, default 1920x1080 (reference screen); 900 px or narrower uses the narrow layout (bottom sheet).
# OSM tiles are blocked by default (smoke.js Network.setBlockedURLs). -ExpectTiles lets them through:
# use it only at the designated plan steps, once, without panning the map (OSM tile usage policy).
# Prints "rows=<n> OK tiles=<k>" on success; exit code 1 on mismatch, uncaught exception or (with -ExpectTiles) no loaded tile.
param(
    [Parameter(Mandatory = $true)][string]$Url,
    [Parameter(Mandatory = $true)][int]$ExpectRows,
    [string]$Pattern = 'data-dong-row',
    [switch]$ExpectTiles,
    [switch]$PrintOrder,
    [string]$Out,
    [ValidateRange(200, 4000)][int]$Width = 1920,
    [ValidateRange(200, 4000)][int]$Height = 1080
)
$port = 9229
$chrome = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$node = Join-Path $env:LOCALAPPDATA 'Programs\portable\node\node.exe'
$profileDir = Join-Path $env:TEMP 'course_smoke_profile'

# Refuse to run if something already listens on the port: never attach to or stop a process this script did not start.
$probe = New-Object System.Net.Sockets.TcpClient
try { $busy = $probe.ConnectAsync('127.0.0.1', $port).Wait(300) } catch { $busy = $false } finally { $probe.Dispose() }
if ($busy) {
    Write-Host "FAIL port $port is already in use; stop that process first"
    exit 2
}

$chromeArgs = @('--headless=new', "--remote-debugging-port=$port", "--user-data-dir=`"$profileDir`"",
    '--no-first-run', '--no-default-browser-check', 'about:blank')
$proc = Start-Process -FilePath $chrome -ArgumentList $chromeArgs -PassThru -WindowStyle Hidden
if (-not $proc) {
    Write-Host 'FAIL could not start Chrome'
    exit 2
}

# The regex goes to node as UTF-8 base64 so quotes and non-ASCII text survive Windows PowerShell 5.1 argument passing.
$patternB64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($Pattern))
$smokeArgs = @((Join-Path $PSScriptRoot 'smoke.js'), '--url', $Url, '--expect-rows', "$ExpectRows",
    '--pattern-b64', $patternB64, '--port', "$port", '--width', "$Width", '--height', "$Height")
if ($ExpectTiles) { $smokeArgs += '--expect-tiles' }
if ($PrintOrder) { $smokeArgs += '--print-order' }
if ($Out) { $smokeArgs += @('--out', $Out) }

$code = 1
try {
    & $node @smokeArgs
    $code = $LASTEXITCODE
} finally {
    if (-not $proc.HasExited) { & taskkill.exe /PID $proc.Id /T /F | Out-Null }
    $null = $proc.WaitForExit(10000)
}
exit $code
