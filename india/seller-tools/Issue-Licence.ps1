$ErrorActionPreference = 'Stop'
$machine = Read-Host 'Customer Machine ID (copy from login or Settings)'
$term = Read-Host 'Validity: 1y, 5y, or lifetime'
$customer = Read-Host 'Customer / store name'
$runtime = Get-Command node.exe -ErrorAction SilentlyContinue
if ($runtime) { & $runtime.Source (Join-Path $PSScriptRoot 'licence.js') issue $machine $term $customer }
else {
    $electron = Join-Path $PSScriptRoot '../node_modules/electron/dist/electron.exe'
    if (-not (Test-Path -LiteralPath $electron)) { throw 'Node.js or the owner workspace Electron runtime is required.' }
    $env:ELECTRON_RUN_AS_NODE = '1'
    try { & $electron (Join-Path $PSScriptRoot 'licence.js') issue $machine $term $customer }
    finally { Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue }
}
Read-Host 'Copy the complete PSI1 key above. Press Enter to close'
