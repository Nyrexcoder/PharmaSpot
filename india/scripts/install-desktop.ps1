$ErrorActionPreference = 'Stop'
$source = Join-Path $PSScriptRoot 'app'
$target = if ($env:PHARMASPOT_INSTALL_DIR) { [IO.Path]::GetFullPath($env:PHARMASPOT_INSTALL_DIR) } else { Join-Path $env:LOCALAPPDATA 'Programs\PharmaSpotIndia' }
if ([IO.Path]::GetFileName($target) -ne 'PharmaSpotIndia') { throw 'Install folder must end with PharmaSpotIndia.' }
if ($target.StartsWith('\\')) { throw 'Choose a local install folder.' }
$exe = Join-Path $target 'PharmaOne.exe'
if (Get-Process -Name PharmaOne,PharmaSpotIndia -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe }) { throw 'Close PharmaSpot India before upgrading.' }
$manifest = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'SHA256.json') -Raw | ConvertFrom-Json
foreach ($entry in $manifest.files.PSObject.Properties) {
    $file = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot $entry.Name))
    if (-not $file.StartsWith($PSScriptRoot + [IO.Path]::DirectorySeparatorChar)) { throw 'Invalid package path.' }
    if ((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash.ToLowerInvariant() -ne $entry.Value) { throw "Package integrity failed: $($entry.Name)" }
}
New-Item -ItemType Directory -Path $target -Force | Out-Null
& robocopy.exe $source $target /E /R:1 /W:1 /NFL /NDL /NJH /NJS /NP
if ($LASTEXITCODE -ge 8) { throw "Program installation failed ($LASTEXITCODE). Store data was preserved." }
$installedFiles = @($manifest.files.PSObject.Properties.Name | Where-Object { $_.StartsWith('app/') } | ForEach-Object { $_.Substring(4) })
$installedFiles | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $target 'installed-files.json')
if (-not $env:PHARMASPOT_INSTALL_NO_SHORTCUTS) {
    $wsh = New-Object -ComObject WScript.Shell
    foreach ($folder in @([Environment]::GetFolderPath('Desktop'), (Join-Path ([Environment]::GetFolderPath('StartMenu')) 'Programs'))) {
        $shortcut = $wsh.CreateShortcut((Join-Path $folder 'Pharma One.lnk'))
        $shortcut.TargetPath = $exe
        $shortcut.IconLocation = Join-Path $target 'resources/app/public/branding/pharma-one.ico'
        $shortcut.WorkingDirectory = $target
        $shortcut.Save()
    }
}
Write-Output "Installed Pharma One $($manifest.version): $exe"
Write-Output 'Store database, accounts and backups were preserved. Launch Pharma One to start.'
exit 0
