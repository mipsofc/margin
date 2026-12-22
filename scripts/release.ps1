param(
    [Parameter(Mandatory)][string]$Version,
    [Parameter(Mandatory)][string]$Thumbprint
)
$ErrorActionPreference = 'Stop'
$env:MARGIN_SIGNER = $Thumbprint
if (!$env:TAURI_SIGNING_PRIVATE_KEY) {
    $env:TAURI_SIGNING_PRIVATE_KEY = (Resolve-Path "$HOME\.tauri\margin\margin.key").Path
}
$sign = @{
    cmd = 'powershell.exe'
    args = @('-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',"$PSScriptRoot\sign-windows.ps1",'%1')
}
$config = @{
    version = $Version
    bundle = @{ createUpdaterArtifacts = $true; windows = @{ signCommand = $sign } }
}
$configFile = Join-Path $PSScriptRoot '../src-tauri/target/release-config.json'
New-Item -ItemType Directory -Force (Split-Path $configFile) | Out-Null
$config | ConvertTo-Json -Depth 8 | Set-Content $configFile -Encoding ascii
npm.cmd run tauri -- build --config $configFile --ci
if ($LASTEXITCODE) { throw 'Packaging failed.' }
$folder = 'src-tauri/target/release/bundle/nsis'
$file = Get-Item "$folder/Margin_${Version}_x64-setup.exe"
if ((Get-AuthenticodeSignature $file.FullName).SignerCertificate.Thumbprint -ne $Thumbprint) {
    throw 'Installer does not have the expected Windows signature.'
}
$manifest = @{
    version = $Version
    pub_date = [DateTime]::UtcNow.ToString('o')
    platforms = @{
        'windows-x86_64' = @{
            signature = (Get-Content "$($file.FullName).sig" -Raw).Trim()
            url = "https://github.com/mipsofc/margin/releases/download/v$Version/$($file.Name)"
        }
    }
}
$manifest | ConvertTo-Json -Depth 5 | Set-Content "$folder/latest.json" -Encoding ascii
cargo run --release --manifest-path src-tauri/Cargo.toml --example verify_update --features custom-protocol
if ($LASTEXITCODE) { throw 'Update signature verification failed.' }
