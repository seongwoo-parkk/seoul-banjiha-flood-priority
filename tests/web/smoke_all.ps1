# Full screen smoke list (F16): runs tests/web/smoke.ps1 once per line, in order, and prints OK/FAIL per line.
# usage:  .\tests\web\smoke_all.ps1 -Base "http://127.0.0.1:8787/web/" [-Width 1920] [-Height 1080]
# Lines: default (empty hash: no gu chosen yet, so the gu prompt and no zones or dong rows), the same screen with Eunpyeong chosen,
# two old bookmarks (#s3 and #s4 with rain=u60, view=risk_seoul), #s1 #s2 #s7 #s8 #s5 #s9 #s6,
# past storm p2025, virtual storm, virtual storm centred outside the selected gu (Gangnam deep link with the Eunpyeong centre:
# the outside_gu notice line), zone panel (none and storm), #s4 dong page.
# Expected counts that depend on the data come from tests/web/count.mjs (inscope, dongs, topcell, dongtop, dongitems) and
# view_evidence.S5_TABLE_COUNT; the rest are fixed by the page (goal paragraph 1, source links 6, evidence tables 1/4/3,
# limits 15, implications 3, panel rows 7, plus the rain row in a scenario 8, outside-gu notice 1).
# OSM tiles stay blocked (smoke.ps1 default). Run from any folder; the repository root is two levels above this script.
# Exit code 0 when every line is OK, 1 when any line fails (or an expected count cannot be computed).
param(
    [Parameter(Mandatory = $true)][string]$Base,
    [ValidateRange(200, 4000)][int]$Width = 1920,
    [ValidateRange(200, 4000)][int]$Height = 1080
)
$node = Join-Path $env:LOCALAPPDATA 'Programs\portable\node\node.exe'
$smoke = Join-Path $PSScriptRoot 'smoke.ps1'
$repo = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent

Push-Location $repo
try {
    # count.mjs one value (number or id); throws when count.mjs refuses the arguments
    function Get-Count {
        $v = & $node 'tests/web/count.mjs' @args
        if ($LASTEXITCODE -ne 0 -or -not "$v".Trim()) { throw "count.mjs $($args -join ' ') failed" }
        return "$v".Trim()
    }

    $gu = '11380'
    $storm = 'storm:37.6176,126.9227,90,3'
    $inScope = 'class="[^"]*in-scope'
    # start of the outside_gu notice text (view_scenario NOTICE_TEXT), built from code points so this file stays ASCII
    # (Windows PowerShell 5.1 reads a BOM-less script in the ANSI code page); smoke.ps1 passes it to node as UTF-8 base64
    $outsideGu = -join (@(0xAC15, 0xC6B0, 0x20, 0xC911, 0xC2EC, 0xC774, 0x20, 0xACE0, 0xB978, 0x20, 0xAD6C, 0x20, 0xBC16) | ForEach-Object { [char]$_ })
    try {
        $top = Get-Count topcell $gu
        $dongTop = Get-Count dongtop $gu
        $s5 = "$(& $node -e "import('./web/js/view_evidence.js').then((m) => console.log(m.S5_TABLE_COUNT))")".Trim()
        if ($LASTEXITCODE -ne 0 -or $s5 -notmatch '^\d+$') { throw 'S5_TABLE_COUNT failed' }
        $cases = @(
            @('default (empty hash): gu prompt', '', 'data-prompt="gu"', 1),
            @('default (empty hash): no zones before a gu is chosen', '', $inScope, 0),
            @('default (empty hash): no dong rows before a gu is chosen', '', 'data-dong-row', 0),
            @('gu chosen: in-scope zones', "#s3/gu=$gu/rain=none/budget=5/view=risk_gu", $inScope, (Get-Count inscope $gu none 5)),
            @('gu chosen: dong rows', "#s3/gu=$gu/rain=none/budget=5/view=risk_gu", 'data-dong-row', (Get-Count dongs $gu)),
            @('old bookmark #s3 u60 risk_seoul', "#s3/gu=$gu/rain=u60/budget=10/view=risk_seoul", $inScope, (Get-Count inscope $gu none 10)),
            @('old bookmark #s4 u60 risk_seoul', "#s4/gu=$gu/rain=u60/budget=10/dong=$dongTop/view=risk_seoul", 'data-zone-item',
                (Get-Count dongitems $gu none 10 $dongTop)),
            @('#s1 goal paragraph', '#s1', 'class="goal"', 1),
            @('#s2 source links', '#s2', 'class="src"', 6),
            @('#s7 indicator tables', '#s7', 'data-ev="s7"', 1),
            @('#s8 spatial tables', '#s8', 'data-ev="s8"', 4),
            @('#s5 validation tables', '#s5', 'data-ev="s5"', $s5),
            @('#s9 rain scenario tables', '#s9', 'data-ev="s9"', 3),
            @('#s6 limits', '#s6', 'data-limit=', 15),
            @('#s6 implications', '#s6', 'data-implication=', 3),
            @('past storm p2025: in-scope zones', "#s3/gu=$gu/rain=p2025/budget=10/view=risk_gu", $inScope, (Get-Count inscope $gu p2025 10)),
            @('virtual storm: in-scope zones', "#s3/gu=$gu/rain=$storm/budget=10/view=risk_gu", $inScope, (Get-Count inscope $gu $storm 10)),
            @('virtual storm centred outside the gu (deep link): notice', "#s3/gu=11680/rain=$storm/budget=10/view=risk_gu", $outsideGu, 1),
            @('zone panel rows', "#s3/gu=$gu/rain=none/budget=5/cell=$top/view=risk_gu", 'data-panel-row', 7),
            @('zone panel rows, virtual storm', "#s3/gu=$gu/rain=$storm/budget=10/cell=$top/view=risk_gu", 'data-panel-row', 8),
            @('#s4 dong page zone items', "#s4/gu=$gu/rain=none/budget=10/dong=$dongTop/view=risk_gu", 'data-zone-item',
                (Get-Count dongitems $gu none 10 $dongTop))
        )
    } catch {
        Write-Host "FAIL expected counts: $($_.Exception.Message)"
        exit 1
    }

    $failed = 0
    $i = 0
    foreach ($c in $cases) {
        $i += 1
        $name, $hash, $pattern, $expect = $c
        $out = & $smoke -Url "$Base$hash" -ExpectRows ([int]$expect) -Pattern $pattern -Width $Width -Height $Height
        $code = $LASTEXITCODE
        $result = (@($out) | Where-Object { "$_" -match '^rows=' } | Select-Object -Last 1)
        if (-not $result) { $result = (@($out) -join ' ').Trim() }
        $status = if ($code -eq 0) { 'OK  ' } else { 'FAIL' }
        if ($code -ne 0) { $failed += 1 }
        Write-Host ("{0} {1,2}. {2} | {3} | /{4}/ expect {5} -> {6}" -f $status, $i, $name, $(if ($hash) { $hash } else { '(empty)' }), $pattern, $expect, $result)
    }
    Write-Host ("{0} of {1} lines OK ({2}x{3})" -f ($cases.Count - $failed), $cases.Count, $Width, $Height)
    if ($failed -gt 0) { exit 1 }
    exit 0
} finally {
    Pop-Location
}
