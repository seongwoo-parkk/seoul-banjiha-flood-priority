# 과제 트랙 실행 순서. 각 Task가 한 줄씩 추가한다
$ErrorActionPreference = 'Stop'
& "$PSScriptRoot\..\py.ps1" scripts\course\c01_unit_static.py
& "$PSScriptRoot\..\py.ps1" scripts\course\c02_e2_models.py
& "$PSScriptRoot\..\py.ps1" scripts\course\c02_e2_models.py --report
& "$PSScriptRoot\..\py.ps1" scripts\course\c03_event_rain.py
& "$PSScriptRoot\..\py.ps1" scripts\course\c04_e1_validate.py
& "$PSScriptRoot\..\py.ps1" scripts\course\c05_indicators.py
& "$PSScriptRoot\..\py.ps1" scripts\course\c08_e3_interpret.py
& "$PSScriptRoot\..\py.ps1" scripts\course\c09_e6_spatial.py
& "$PSScriptRoot\..\py.ps1" scripts\course\c11_cell_info.py
& "$PSScriptRoot\..\py.ps1" scripts\course\c06_export_web.py --out web\data
