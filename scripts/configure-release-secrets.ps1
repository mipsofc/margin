param([Parameter(Mandatory)][string]$Thumbprint)
$ErrorActionPreference = 'Stop'
# Run explicitly from the release machine with GitHub CLI authenticated.
$repo = 'mipsofc/margin'
$cert = Get-Item "Cert:\CurrentUser\My\$Thumbprint"
if (!$cert.HasPrivateKey) { throw 'Missing Windows signing key.' }
$key = (Get-Content "$HOME\.tauri\margin\margin.key" -Raw).Trim()
$publicKey = (Get-Content "$HOME\.tauri\margin\margin.key.pub" -Raw).Trim()
$config = Get-Content "$PSScriptRoot/../src-tauri/tauri.conf.json" -Raw | ConvertFrom-Json
if (!$key -or $publicKey -cne $config.plugins.updater.pubkey) { throw 'Wrong updater key.' }
$bytes = New-Object byte[] 32
[Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
$password = [Convert]::ToBase64String($bytes)
$pfx = $cert.Export([Security.Cryptography.X509Certificates.X509ContentType]::Pfx, $password)
$secrets = @{
    WINDOWS_PFX_BASE64 = [Convert]::ToBase64String($pfx)
    WINDOWS_PFX_PASSWORD = $password
    TAURI_SIGNING_PRIVATE_KEY = $key
}
foreach ($name in $secrets.Keys) {
    $secrets[$name] | gh secret set $name --repo $repo
    if ($LASTEXITCODE) { throw "Could not set $name" }
}
