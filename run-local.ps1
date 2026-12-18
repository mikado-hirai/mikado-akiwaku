# タスクスケジューラーから月・金 20:30 に呼ばれる
$ErrorActionPreference = 'Continue'
Set-Location -Path $PSScriptRoot
New-Item -ItemType Directory -Force -Path (Join-Path $PSScriptRoot 'logs') | Out-Null
$log = Join-Path $PSScriptRoot ("logs\" + (Get-Date -Format 'yyyy-MM-dd_HHmm') + '.log')
& 'C:\Program Files\nodejs\node.exe' (Join-Path $PSScriptRoot 'src\local.js') --mode broadcast *>> $log
