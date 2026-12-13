# Full screen smoke list (F16): runs tests/web/smoke.ps1 once per line, in order, and prints OK/FAIL per line.
# usage:  .\tests\web\smoke_all.ps1 -Base "http://127.0.0.1:8787/web/" [-Width 1920] [-Height 1080]
# Lines: default (empty hash: no gu chosen yet, so the gu prompt and no zones or dong rows), the same screen with Eunpyeong chosen,
# two old bookmarks (#s3 and #s4 with rain=u60, view=risk_seoul), #s1 #s2 #s7 #s8 #s5 #s9 #s6,
# past storm p2025, virtual storm, virtual storm centred outside the selected gu (Gangnam deep link with the Eunpyeong centre:
# the outside_gu notice line), zone panel (none and storm), #s4 dong page, #s11 course tab rows (screen v3 Task 6),
# #s10 reference entries (screen v3 Task 7, appended last so the earlier line numbers stay), then the forecast lines (forecast task 5:
# the 24 h forecast on a static server without functions shows the failure line once, the 60 mm assumption shows the inspect action
# level once, the zone panel under the 40 mm assumption has the rain row), then the ranking-method flow lines (explain task 4:
# six steps in box 3-7 of #s7 and six in the collapsed #s3 box, each place with its own marker prefix), then the street photo
# link line (roadview task 5a: the zone card carries one Kakao roadview link at every width, drawn only when a zone is open),
# then the color basis lines (explain task 3: six condition bar rows in the default view and the two bar | radar switch buttons),
# then the glossary lines (explain task 6b: one term dialog in the page, and the term-button marker on the #s5 and #s11 section
# elements once drawn; each pattern names its own section because #s11 and the collapsed #s3 flow box are marked at start-up),
# then the roadview mini window lines (roadview task 5b: on a static server without functions the window opens at once as loading
# and falls back to error after the 400 ms delay, so the state marker is loading or error once; the Kakao roadview link address is
# counted twice = the zone card link (every width, task 5a) + the window fallback link), then the topic button line (glossary
# redesign task 3: on the default screen 4 fixed buttons next to the section titles in index.html + 4 in the course tab header
# card + 3 in the R3 R4 R5 group heads = 11, since #s11 is drawn at start-up), then the upcoming-rain band lines (12-13 user decision:
# the default rain scenario is the 3-day KMA forecast and the band above the map grid carries it; a hash without rain opens that default,
# which on a static server without functions takes the existing failure path once (failure line, no-rain order, no band); the 60 mm
# assumption shows the band, also while the zone card is docked in the right column). The 60 mm line counts the inspect level label once:
# it is in the band head (the action box in the band has no title line since 12-13).
# Expected counts that depend on the data come from tests/web/count.mjs (inscope, dongs, topcell, dongtop, dongitems) and
# view_evidence.S5_TABLE_COUNT; the course rows come from view_course.COURSE_ROWS.length; the reference entries from the
# entries of refs.REF_GROUPS; the rest are fixed by the page
# (goal paragraph 1, source links 6, evidence tables 1/4/4 (forecast task 6 added the #s9 rain-rate table), limits 15,
# implications 3, panel rows 8 (explain task 3 added the color basis row), plus the rain row in a scenario 9, outside-gu notice 1,
# flow steps 6 per place, color basis bar rows 6 and switch buttons 2).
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
    # forecast task 5: the forecast failure status line (view_scenario forecastFailedText) and the inspect action level label
    # (forecast actionLevel, shown once in the upcoming-rain band head), built from code points like the line above
    $fcFail = -join (@(0xC608, 0xBCF4, 0xB97C, 0x20, 0xBD88, 0xB7EC, 0xC624, 0xC9C0, 0x20, 0xBABB, 0xD588, 0xC2B5, 0xB2C8, 0xB2E4) | ForEach-Object { [char]$_ })
    $inspectLabel = -join (@(0xC0AC, 0xC804, 0x20, 0xC810, 0xAC80, 0xB7, 0xC5F0, 0xB77D, 0x20, 0xAD8C, 0xACE0) | ForEach-Object { [char]$_ })
    # upcoming-rain band shown = the band element without the hidden attribute (index.html #s3-upcoming; the label value is left open
    # so this file stays ASCII). The docked line also needs the zone-docked class on #s3 before the band
    $bandShown = '<section id="s3-upcoming" class="upcoming" aria-label="[^"]+">'
    $dockedBand = '<section id="s3"[^>]*class="[^"]*zone-docked[^"]*"[^>]*>[\s\S]*' + $bandShown
    try {
        $top = Get-Count topcell $gu
        $dongTop = Get-Count dongtop $gu
        $s5 = "$(& $node -e "import('./web/js/view_evidence.js').then((m) => console.log(m.S5_TABLE_COUNT))")".Trim()
        if ($LASTEXITCODE -ne 0 -or $s5 -notmatch '^\d+$') { throw 'S5_TABLE_COUNT failed' }
        $course = "$(& $node -e "import('./web/js/view_course.js').then((m) => console.log(m.COURSE_ROWS.length))")".Trim()
        if ($LASTEXITCODE -ne 0 -or $course -notmatch '^\d+$') { throw 'COURSE_ROWS.length failed' }
        $refs = "$(& $node -e "import('./web/js/refs.js').then((m) => console.log(m.REF_GROUPS.flatMap((g) => g.refs).length))")".Trim()
        if ($LASTEXITCODE -ne 0 -or $refs -notmatch '^\d+$') { throw 'REF_GROUPS entries failed' }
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
            @('#s9 rain scenario tables', '#s9', 'data-ev="s9"', 4),
            @('#s6 limits', '#s6', 'data-limit=', 15),
            @('#s6 implications', '#s6', 'data-implication=', 3),
            @('past storm p2025: in-scope zones', "#s3/gu=$gu/rain=p2025/budget=10/view=risk_gu", $inScope, (Get-Count inscope $gu p2025 10)),
            @('virtual storm: in-scope zones', "#s3/gu=$gu/rain=$storm/budget=10/view=risk_gu", $inScope, (Get-Count inscope $gu $storm 10)),
            @('virtual storm centred outside the gu (deep link): notice', "#s3/gu=11680/rain=$storm/budget=10/view=risk_gu", $outsideGu, 1),
            @('zone panel rows', "#s3/gu=$gu/rain=none/budget=5/cell=$top/view=risk_gu", 'data-panel-row', 8),
            @('zone panel rows, virtual storm', "#s3/gu=$gu/rain=$storm/budget=10/cell=$top/view=risk_gu", 'data-panel-row', 9),
            @('#s4 dong page zone items', "#s4/gu=$gu/rain=none/budget=10/dong=$dongTop/view=risk_gu", 'data-zone-item',
                (Get-Count dongitems $gu none 10 $dongTop)),
            @('#s11 course rows', '#s11', 'data-course-row', $course),
            @('#s10 references', '#s10', 'data-ref', $refs),
            @('forecast 24 h on a static server (no functions): failure line', "#s3/gu=$gu/rain=fc24/budget=10/view=risk_gu", $fcFail, 1),
            @('assumed forecast 60 mm: inspect action level', "#s3/gu=$gu/rain=fx60/budget=10/view=risk_gu", $inspectLabel, 1),
            @('zone panel rows, assumed forecast 40 mm', "#s3/gu=$gu/rain=fx40/budget=10/cell=$top/view=risk_gu", 'data-panel-row', 9),
            @('#s7 ranking-method flow steps (box 3-7)', '#s7', 'data-flow-step="s7-', 6),
            @('#s3 ranking-method flow steps (collapsed box)', "#s3/gu=$gu/rain=none/budget=5/view=risk_gu", 'data-flow-step="s3-', 6),
            @('zone card street photo link (Kakao roadview, new window)', "#s3/gu=$gu/rain=none/budget=5/cell=$top/view=risk_gu", 'data-street-link="kakao"', 1),
            @('zone card color basis: six condition bar rows (default view)', "#s3/gu=$gu/rain=none/budget=5/cell=$top/view=risk_gu", 'data-why-row', 6),
            @('zone card color basis: bar | radar switch buttons', "#s3/gu=$gu/rain=none/budget=5/cell=$top/view=risk_gu", 'data-why-view', 2),
            @('glossary: one term dialog on the page', '', '<dialog id="term-dialog"', 1),
            @('glossary: term buttons attached in #s5', '#s5', '<section id="s5"[^>]*data-terms="1"', 1),
            @('glossary: term buttons attached in #s11', '#s11', '<section id="s11"[^>]*data-terms="1"', 1),
            @('roadview window on a static server (no functions): loading or error', "#s3/gu=$gu/rain=none/budget=5/cell=$top/view=risk_gu", 'data-rv-state="(loading|error)"', 1),
            @('roadview fallback: Kakao roadview link in the card and in the window', "#s3/gu=$gu/rain=none/budget=5/cell=$top/view=risk_gu", 'map\.kakao\.com/link/roadview/', 2),
            @('topic buttons on the page', '', 'class="topic-btn"', 11),
            @('default rain (no rain in the hash) on a static server: forecast failure line', "#s3/gu=$gu/budget=5/view=risk_gu", $fcFail, 1),
            @('default rain on a static server: in-scope zones of the no-rain order', "#s3/gu=$gu/budget=5/view=risk_gu", $inScope, (Get-Count inscope $gu none 5)),
            @('default rain on a static server: no upcoming-rain band (failure path)', "#s3/gu=$gu/budget=5/view=risk_gu", $bandShown, 0),
            @('assumed forecast 60 mm: upcoming-rain band shown', "#s3/gu=$gu/rain=fx60/budget=10/view=risk_gu", $bandShown, 1),
            @('assumed forecast 60 mm, zone card docked: upcoming-rain band still shown', "#s3/gu=$gu/rain=fx60/budget=10/cell=$top/view=risk_gu", $dockedBand, 1)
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
